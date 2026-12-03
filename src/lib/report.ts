import { formatAmount, yesNo } from './format';
import type { Investigation, TransactionReport } from './types';

export interface ReportField {
  label: string;
  value: string;
}

export interface ReportSection {
  id: string;
  title: string;
  fields?: ReportField[];
  lines?: string[];
}

export interface Report {
  title: string;
  subtitle: string;
  sections: ReportSection[];
}

const ZERO = '0x0000000000000000000000000000000000000000';

function when(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
}

/** Builds the report once. Plain text, the on-page view and downloads all read from this. */
export function buildReport(inv: Investigation): Report {
  const c = inv.contract;
  const tokenName = c?.name && c?.symbol ? `${c.name} (${c.symbol})` : c?.symbol ?? c?.name;
  const title = tokenName ? `${tokenName} report` : `${inv.addressType} report`;
  const subtitle = `${inv.address} · Avalanche C-Chain`;
  const sections: ReportSection[] = [];

  sections.push({
    id: 'overview',
    title: 'Overview',
    fields: [
      { label: 'Address', value: inv.address },
      { label: 'Classification', value: inv.addressType },
      { label: 'Checked', value: when(inv.finishedAt ?? inv.startedAt) },
      ...(inv.kind === 'demo' ? [{ label: 'Data', value: 'Sample. Not a real investigation.' }] : []),
    ],
  });

  sections.push({
    id: 'score',
    title: 'Risk score',
    fields: [
      { label: 'Score', value: `${inv.risk.score} of 100 (${inv.risk.rating})` },
      { label: 'Checks with evidence', value: `${Math.round(inv.risk.coverage * 100)}%` },
      ...inv.risk.breakdown.map((b) => ({
        label: b.label,
        value: `${b.points} of ${b.weight}${b.unavailable ? `, ${b.unavailable} not verified` : ''}`,
      })),
    ],
    lines: [
      'An indicator from visible rules, not a guarantee. It does not say a project is safe or a scam.',
      ...inv.risk.notes,
    ],
  });

  sections.push({ id: 'summary', title: 'Summary', lines: [inv.summary] });

  if (c) {
    const supply =
      c.totalSupply !== undefined && c.decimals !== undefined ? formatAmount(c.totalSupply, c.decimals) : 'Not exposed';
    sections.push({
      id: 'contract',
      title: 'Contract',
      fields: [
        { label: 'Name', value: c.name ?? 'Not exposed' },
        { label: 'Symbol', value: c.symbol ?? 'Not exposed' },
        { label: 'Decimals', value: c.decimals !== undefined ? String(c.decimals) : 'Not exposed' },
        { label: 'Total supply', value: supply },
        { label: 'Owner', value: !c.owner ? 'Not exposed' : c.owner.toLowerCase() === ZERO ? 'Renounced' : c.owner },
        { label: 'Paused', value: c.paused === undefined ? 'Not exposed' : yesNo(c.paused) },
        { label: 'Upgradeable proxy', value: yesNo(c.isProxy, 'Not checked') },
        ...(c.admin ? [{ label: 'Proxy admin', value: c.admin }] : []),
        {
          label: 'Privileged functions',
          value: c.detectedPrivileges.length ? c.detectedPrivileges.join(', ') : 'None found in the contract code',
        },
      ],
    });
  }

  sections.push({
    id: 'findings',
    title: 'Findings',
    lines: inv.findings.length
      ? inv.findings.flatMap((f) => [
          `${f.title}  [${f.status}, ${f.severity}]`,
          `    ${f.detail}`,
          ...(f.value ? [`    Value: ${f.value}`] : []),
        ])
      : ['No findings were returned.'],
  });

  if (inv.liquidity) {
    sections.push({
      id: 'liquidity',
      title: 'Liquidity',
      fields: [
        { label: 'Status', value: inv.liquidity.status },
        ...inv.liquidity.pools.map((p) => {
          const pool = p as { dex: string; pair: string; reserveQuote: string };
          return { label: pool.dex, value: `${pool.pair}, ${formatAmount(pool.reserveQuote, 18, 2)} WAVAX reserve` };
        }),
      ],
      lines: [inv.liquidity.note],
    });
  }

  if (inv.wallet) {
    sections.push({
      id: 'wallet',
      title: 'Wallet activity',
      fields: [
        { label: 'Balance', value: `${Number(inv.wallet.balanceNative).toFixed(4)} AVAX` },
        { label: 'Transfers in window', value: String(inv.wallet.transactions.length) },
        ...(inv.wallet.fundingSource ? [{ label: 'Earliest inbound in window', value: inv.wallet.fundingSource }] : []),
      ],
    });
  }

  sections.push({
    id: 'unverified',
    title: 'Not verified',
    fields: inv.unavailable.length ? inv.unavailable.map((u) => ({ label: u.title, value: u.reason })) : undefined,
    lines: inv.unavailable.length ? undefined : ['Every check returned evidence.'],
  });

  sections.push({
    id: 'next',
    title: 'Next steps',
    lines: [
      'Check whether privileged owner or admin accounts are multisigs or timelocks.',
      'Review who can upgrade any proxy, and whether upgrades are delayed.',
      'Confirm the liquidity pools on the exchange, and whether LP tokens are locked or burned.',
      'Read the source code and any audits. This report does not replace them.',
    ],
  });

  if (inv.notes?.trim()) {
    sections.push({ id: 'notes', title: 'Your notes', lines: inv.notes.trim().split('\n') });
  }

  return { title, subtitle, sections };
}

/** Plain text with no markup. Safe to paste into a document or ticket. */
export function toPlainText(r: Report): string {
  const out: string[] = [];
  const pad = Math.min(24, Math.max(12, ...r.sections.flatMap((s) => (s.fields ?? []).map((f) => f.label.length))));
  out.push(r.title, r.subtitle, '');
  for (const s of r.sections) {
    out.push(s.title.toUpperCase(), '-'.repeat(s.title.length), '');
    for (const f of s.fields ?? []) out.push(`${f.label.padEnd(pad)}  ${f.value}`);
    if (s.fields?.length && s.lines?.length) out.push('');
    for (const l of s.lines ?? []) out.push(l);
    out.push('');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** Findings as CSV, for spreadsheets. */
export function findingsCsv(inv: Investigation): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [['Title', 'Status', 'Severity', 'Category', 'Detail', 'Value'].join(',')];
  for (const f of inv.findings) rows.push([f.title, f.status, f.severity, f.category, f.detail, f.value ?? ''].map(esc).join(','));
  return rows.join('\n') + '\n';
}

/** Transaction check as plain text. */
export function transactionText(t: TransactionReport): string {
  const rows: ReportField[] = [
    { label: 'Transaction', value: t.hash },
    { label: 'Status', value: t.status },
    { label: 'Block', value: t.blockNumber !== undefined ? String(t.blockNumber) : 'Not yet included' },
    { label: 'Time', value: t.timestamp ? when(t.timestamp) : 'Unknown' },
    { label: 'From', value: t.from },
    { label: 'To', value: t.to ?? 'Contract creation' },
    { label: 'Value', value: `${t.valueAvax} AVAX` },
    { label: 'Fee', value: t.feeAvax ? `${t.feeAvax} AVAX` : 'Unknown' },
    { label: 'Method', value: t.method ?? (t.selector ? `Unnamed (${t.selector})` : 'None') },
  ];
  if (t.createdContract) rows.push({ label: 'Created contract', value: t.createdContract });
  return toPlainText({ title: 'Transaction check', subtitle: t.hash, sections: [{ id: 'tx', title: 'Details', fields: rows }] });
}

export function reportFileName(inv: Investigation): string {
  const base = inv.kind === 'demo' ? 'sample' : inv.address.slice(0, 10);
  return `chainwitness-${base}`;
}

export function downloadText(filename: string, content: string, type = 'text/plain') {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
