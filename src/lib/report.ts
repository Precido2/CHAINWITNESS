import type { Investigation } from './types';

const NETWORK_NAME = { avalanche: 'Avalanche C-Chain', solana: 'Solana' } as const;

/** Renders an investigation as a Markdown report. Used for export and copy. */
export function toMarkdown(inv: Investigation): string {
  const lines: string[] = [];
  const demo = inv.kind === 'demo' ? ' (DEMO — synthetic data)' : '';
  lines.push(`# ChainWitness report${demo}`, '');
  lines.push(`- **Address:** \`${inv.address}\``);
  lines.push(`- **Network:** ${NETWORK_NAME[inv.network]}`);
  lines.push(`- **Timestamp:** ${inv.finishedAt ?? inv.startedAt}`);
  lines.push(`- **Classification:** ${inv.addressType}`);
  if (inv.rpcUrl) lines.push(`- **RPC used:** ${inv.rpcUrl}`);
  lines.push('', `## Risk score: ${inv.risk.score}/100 (${inv.risk.rating})`, `Coverage: ${Math.round(inv.risk.coverage * 100)}% of checks returned evidence.`, '');
  lines.push('This is an indicator, not a guarantee. It is not a verdict that the project is safe or a scam.', '');
  lines.push('| Category | Points | Max | Evidence | Unavailable |', '|---|---|---|---|---|');
  for (const b of inv.risk.breakdown) lines.push(`| ${b.label} | ${b.points} | ${b.weight} | ${b.evaluated} | ${b.unavailable} |`);
  if (inv.risk.notes.length) {
    lines.push('', '### Notes');
    for (const n of inv.risk.notes) lines.push(`- ${n}`);
  }
  lines.push('', '## Summary', inv.summary, '');
  if (inv.contract) {
    const c = inv.contract;
    lines.push('## Contract info');
    lines.push(`- Name / symbol: ${c.name ?? '—'} / ${c.symbol ?? '—'}`, `- Decimals: ${c.decimals ?? '—'}`, `- Total supply: ${c.totalSupply ?? '—'}`);
    lines.push(`- Owner: ${c.owner ?? '—'}`, `- Paused: ${c.paused ?? '—'}`, `- Proxy: ${c.isProxy ?? '—'}${c.implementation ? ` (implementation ${c.implementation})` : ''}`, '');
  }
  if (inv.findings.length) {
    lines.push('## Findings');
    for (const f of inv.findings) lines.push(`- **[${f.status}] ${f.title}** (${f.severity}): ${f.detail}${f.value ? ` Value: \`${f.value}\`` : ''}`);
    lines.push('');
  }
  if (inv.liquidity) {
    lines.push('## Liquidity', `Status: ${inv.liquidity.status}. ${inv.liquidity.note}`, '');
  }
  if (inv.holders) {
    lines.push('## Holders', `Method: ${inv.holders.method} (${inv.holders.status})`);
    for (const h of inv.holders.top) lines.push(`- \`${h.address}\`: ${h.percent}%`);
    lines.push('');
  }
  if (inv.wallet) {
    lines.push('## Wallet intel', `- Balance: ${inv.wallet.balanceNative}`, `- Nonce: ${inv.wallet.nonce}`, `- Scanned blocks: ${inv.wallet.scanFromBlock}–${inv.wallet.scanFromBlock + inv.wallet.blocksScanned - 1}`);
    if (inv.wallet.fundingSource) lines.push(`- Earliest inbound in window: \`${inv.wallet.fundingSource}\``);
    for (const t of inv.wallet.transactions.slice(0, 50)) lines.push(`- ${t.direction} \`${t.hash}\` block ${t.blockNumber}`);
    lines.push('');
  }
  lines.push('## Unavailable checks');
  if (inv.unavailable.length === 0) lines.push('None.');
  for (const u of inv.unavailable) lines.push(`- **${u.title}:** ${u.reason}`);
  lines.push('', '## Technical evidence');
  for (const f of inv.findings) if (f.evidence.length) lines.push(`- ${f.title}: ${f.evidence.join('; ')}`);
  lines.push('', '## Next steps');
  lines.push('- Check whether privileged owner/admin accounts are multisigs or timelocks.', '- Review the upgrade path and who can upgrade the proxy, if any.', '- Verify liquidity on the DEX yourself and check whether it is locked.', '- Check holder distribution on a block explorer with a full index.', '- Consider the original source code and audits. This report does not replace them.');
  return lines.join('\n');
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
