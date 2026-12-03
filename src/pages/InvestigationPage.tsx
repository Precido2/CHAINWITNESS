import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChatPanel from '../components/ChatPanel';
import { Card, DemoTag, EmptyState, KV, RatingBadge, SectionTitle, SeverityText, StatusBadge } from '../components/ui';
import { DEMO_INVESTIGATION } from '../lib/demo';
import { getInvestigation } from '../lib/storage';
import { downloadText, toMarkdown } from '../lib/report';
import { CATEGORY_WEIGHTS } from '../lib/risk/score';
import { shortAddress } from '../lib/validate';
import type { Finding, Investigation, Status } from '../lib/types';

const STATUS_ORDER: Status[] = ['Verified', 'Inferred', 'Unavailable', 'Failed'];

export default function InvestigationPage() {
  const { id = '' } = useParams();
  const inv: Investigation | undefined = id === DEMO_INVESTIGATION.id ? DEMO_INVESTIGATION : getInvestigation(id);

  if (!inv) {
    return (
      <Card>
        <EmptyState title="Investigation not found" action={<Link to="/" className="btn btn-secondary">Back to investigate</Link>}>
          It may have been deleted, or it was saved in another browser. History is stored locally.
        </EmptyState>
      </Card>
    );
  }
  return <Results inv={inv} />;
}

function Results({ inv }: { inv: Investigation }) {
  const isDemo = inv.kind === 'demo';
  const explorer = inv.network === 'avalanche' ? `https://snowtrace.io/address/${inv.address}` : `https://solscan.io/account/${inv.address}`;
  const networkName = inv.network === 'avalanche' ? 'Avalanche C-Chain' : 'Solana';

  return (
    <div className="space-y-8">
      {/* Header: identity on the left, every action on the right. */}
      <header className="flex flex-col gap-5 border-b border-line pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {isDemo && <DemoTag />}
            <span>{networkName}</span>
            <span aria-hidden="true">/</span>
            <span>{inv.addressType}</span>
            <span aria-hidden="true">/</span>
            <time dateTime={inv.finishedAt ?? inv.startedAt}>{new Date(inv.finishedAt ?? inv.startedAt).toLocaleString()}</time>
          </div>
          <h1 className="mono mt-2 break-all text-lg font-semibold sm:text-xl">{inv.address}</h1>
          {!isDemo && (
            <a href={explorer} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-sm text-muted hover:text-text">
              View on block explorer
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {inv.wallet && !isDemo && (
            <Link to={`/wallet/${inv.network}/${inv.address}`} className="btn btn-secondary">Wallet intel</Link>
          )}
          <ShareButtons inv={inv} />
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="summary-heading">
            <SectionTitle>
              <span id="summary-heading">Summary</span>
            </SectionTitle>
            <p className="text-[15px] leading-relaxed text-text/90">{inv.summary}</p>
            {inv.steps.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {inv.steps.map((s) => (
                  <li key={s.label} className={s.status === 'failed' ? 'text-bad' : undefined}>
                    {s.label}{s.status === 'failed' ? ' (failed)' : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="findings-heading">
            <SectionTitle>
              <span id="findings-heading">Findings</span>
            </SectionTitle>
            <FindingsList findings={inv.findings} />
          </section>

          {inv.contract && <ContractSection inv={inv} />}

          {inv.liquidity && (
            <section aria-labelledby="liq-heading">
              <SectionTitle aside={<StatusBadge status={inv.liquidity.status} />}>
                <span id="liq-heading">Liquidity</span>
              </SectionTitle>
              {inv.liquidity.pools.length === 0 ? (
                <p className="text-sm text-muted">{inv.liquidity.note}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-muted">
                      <tr className="border-b border-line">
                        <th className="py-2 pr-4 font-normal">Exchange</th>
                        <th className="py-2 pr-4 font-normal">Pair</th>
                        <th className="py-2 font-normal text-right">WAVAX reserve</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inv.liquidity.pools.map((p, i) => {
                        const pool = p as { dex: string; pair: string; reserveQuote: string };
                        return (
                          <tr key={i} className="border-b border-line last:border-0">
                            <td className="py-2.5 pr-4">{pool.dex}</td>
                            <td className="mono py-2.5 pr-4 text-xs text-muted break-all">{shortAddress(pool.pair)}</td>
                            <td className="mono py-2.5 text-right">{(Number(pool.reserveQuote) / 1e18).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {inv.liquidity.pools.length > 0 && <p className="mt-3 text-xs text-muted">{inv.liquidity.note}</p>}
            </section>
          )}

          {inv.holders && (
            <section aria-labelledby="holders-heading">
              <SectionTitle aside={<StatusBadge status={inv.holders.status} />}>
                <span id="holders-heading">Holders</span>
              </SectionTitle>
              <HolderChart holders={inv.holders.top} />
              <p className="mt-2 text-xs text-muted">{inv.holders.method}</p>
            </section>
          )}

          {inv.wallet && (
            <section aria-labelledby="wallet-heading">
              <SectionTitle>
                <span id="wallet-heading">Wallet</span>
              </SectionTitle>
              <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                <KV label="Balance" value={`${Number(inv.wallet.balanceNative).toFixed(4)} ${inv.network === 'avalanche' ? 'AVAX' : 'SOL'}`} />
                <KV label="Transactions in window" value={inv.wallet.transactions.length} />
                {inv.wallet.fundingSource && <KV label="Earliest inbound in window" value={shortAddress(inv.wallet.fundingSource)} mono />}
              </dl>
            </section>
          )}

          <ReportSection inv={inv} />
        </div>

        <aside className="space-y-10 lg:sticky lg:top-20 lg:self-start" aria-label="Score and assistant">
          <ScorePanel inv={inv} />
          <section aria-labelledby="unavail-heading">
            <SectionTitle>
              <span id="unavail-heading">Not verified</span>
            </SectionTitle>
            {inv.unavailable.length === 0 ? (
              <p className="text-sm text-muted">Every check returned evidence.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line text-sm">
                {inv.unavailable.map((u) => (
                  <li key={u.id} className="py-3">
                    <div className="font-medium">{u.title}</div>
                    <div className="mt-0.5 text-xs text-muted">{u.reason}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <ChatPanel investigation={inv} />
        </aside>
      </div>
    </div>
  );
}

function ScorePanel({ inv }: { inv: Investigation }) {
  const { score, rating, coverage, breakdown, notes } = inv.risk;
  return (
    <section aria-labelledby="score-heading" className="border-b border-line pb-8 lg:border-b-0 lg:pb-0">
      <SectionTitle>
        <span id="score-heading">Risk score</span>
      </SectionTitle>
      <div className="flex items-end gap-3">
        <span className="mono text-5xl font-semibold leading-none tabular-nums">{score}</span>
        <span className="pb-1 text-sm text-muted">/ 100</span>
        <span className="ml-auto pb-1"><RatingBadge rating={rating} /></span>
      </div>
      <p className="mt-2 text-xs text-muted">
        Checks with evidence: {Math.round(coverage * 100)}%. An indicator from visible rules, not a guarantee.
      </p>

      <ul className="mt-5 space-y-3.5">
        {breakdown.map((b) => (
          <li key={b.category}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{b.label}</span>
              <span className="mono text-xs text-muted tabular-nums">
                {b.points} / {b.weight}
                {b.unavailable > 0 ? ` · ${b.unavailable} not verified` : ''}
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={b.weight} aria-valuenow={b.points}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(b.points / b.weight) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {notes.length > 0 && (
        <ul className="mt-5 space-y-1.5 text-xs text-muted">
          {notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
      <details className="mt-4 text-xs text-muted">
        <summary className="cursor-pointer hover:text-text">How the score is calculated</summary>
        <p className="mt-2 leading-relaxed">
          Each verified or inferred finding adds a share of its category weight by severity: low 25%, medium 50%, high 75%, critical 100%.
          Category points are capped at the maximum shown. Maximums: {Object.values(CATEGORY_WEIGHTS).map((c) => `${c.label} ${c.weight}`).join(', ')}.
        </p>
      </details>
    </section>
  );
}

function FindingsList({ findings }: { findings: Finding[] }) {
  const groups = STATUS_ORDER.map((s) => ({ status: s, items: findings.filter((f) => f.status === s) })).filter((g) => g.items.length);
  if (groups.length === 0) return <EmptyState title="No findings">Nothing was returned for this address.</EmptyState>;
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <div key={g.status}>
          <h3 className="mb-2 text-xs text-muted">{g.status} · {g.items.length}</h3>
          <ul className="divide-y divide-line border-y border-line">
            {g.items.map((f) => (
              <li key={f.id} className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{f.title}</div>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{f.detail}</p>
                  {f.value && <div className="mono mt-1.5 break-all text-xs text-text/80">{f.value}</div>}
                  {f.evidence.length > 0 && (
                    <details className="mt-1.5">
                      <summary className="cursor-pointer text-xs text-muted hover:text-text">Evidence</summary>
                      <ul className="mono mt-1.5 space-y-0.5 break-all text-[11px] text-muted">
                        {f.evidence.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    </details>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 pt-0.5">
                  <SeverityText severity={f.severity} />
                  <StatusBadge status={f.status} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ContractSection({ inv }: { inv: Investigation }) {
  const c = inv.contract!;
  return (
    <section aria-labelledby="contract-heading">
      <SectionTitle>
        <span id="contract-heading">Contract</span>
      </SectionTitle>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        <KV label="Name" value={c.name ?? '—'} />
        <KV label="Symbol" value={c.symbol ?? '—'} />
        <KV label="Decimals" value={c.decimals ?? '—'} />
        <KV label="Bytecode" value={`${c.bytecodeSize} bytes`} />
        <KV label="Owner" value={c.owner ?? '—'} mono />
        <KV label="Paused" value={c.paused === undefined ? '—' : c.paused ? 'Yes' : 'No'} />
        <KV label="Proxy" value={c.isProxy === undefined ? '—' : c.isProxy ? 'Yes (EIP-1967)' : 'No'} />
        <KV label="Implementation" value={c.implementation ?? '—'} mono />
      </dl>
      <div className="mt-6">
        <h3 className="mb-2 text-xs text-muted">Privileged functions found in bytecode</h3>
        {c.detectedPrivileges.length ? (
          <ul className="mono flex flex-wrap gap-2 text-xs">
            {c.detectedPrivileges.map((p) => <li key={p} className="rounded border border-line-strong px-2 py-1">{p}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-muted">None of the scanned signatures matched. This does not rule out other privileged functions.</p>
        )}
      </div>
    </section>
  );
}

function HolderChart({ holders }: { holders: { address: string; percent: number }[] }) {
  const data = useMemo(() => holders.map((h, i) => ({ name: `${i + 1}`, pct: h.percent, addr: h.address })), [holders]);
  if (!data.length) return <p className="text-sm text-muted">No holder data.</p>;
  return (
    <div className="h-44">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
          <XAxis dataKey="name" tick={{ fill: '#9298a5', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#9298a5', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.03)' }}
            contentStyle={{ background: '#171a22', border: '1px solid #252936', borderRadius: 6, fontSize: 12 }}
            formatter={(v: number) => `${v}%`}
            labelFormatter={(_, p) => (p?.[0]?.payload as { addr?: string })?.addr ?? ''}
          />
          <Bar dataKey="pct" radius={[2, 2, 0, 0]}>
            {data.map((_, i) => <Cell key={i} fill={i === 0 ? '#f05a36' : '#5d6370'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ShareButtons({ inv }: { inv: Investigation }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `ChainWitness: ${inv.address}`, text: inv.summary, url });
        return;
      } catch {
        return; // cancelled
      }
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" className="btn btn-secondary" onClick={share}>
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}

function ReportSection({ inv }: { inv: Investigation }) {
  const [copied, setCopied] = useState(false);
  const markdown = useMemo(() => toMarkdown(inv), [inv]);
  const base = inv.kind === 'demo' ? 'demo' : inv.address.slice(0, 10);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="report-heading" className="border-t border-line pt-8">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="report-heading" className="text-sm font-semibold">Report</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={copyReport}>{copied ? 'Copied' : 'Copy'}</button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`chainwitness-${base}.md`, markdown, 'text/markdown')}>Download Markdown</button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`chainwitness-${base}.json`, JSON.stringify(inv, null, 2), 'application/json')}>Download JSON</button>
        </div>
      </div>
      <pre className="mono max-h-96 overflow-auto rounded-md border border-line bg-surface p-4 text-xs leading-relaxed text-muted whitespace-pre-wrap break-words" tabIndex={0}>
        {markdown}
      </pre>
      <p className="mt-2 text-xs text-muted">Exports are a snapshot of this investigation at the time it ran.</p>
    </section>
  );
}
