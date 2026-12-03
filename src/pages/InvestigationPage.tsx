import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChatPanel from '../components/ChatPanel';
import { Card, DemoTag, EmptyState, KV, RatingBadge, SectionTitle, SeverityText, StatusBadge } from '../components/ui';
import { DEMO_INVESTIGATION } from '../lib/demo';
import { getInvestigation } from '../lib/storage';
import { buildReport, downloadText, reportFileName, toPlainText, type ReportSection } from '../lib/report';
import { CATEGORY_WEIGHTS } from '../lib/risk/score';
import { shortAddress } from '../lib/validate';
import { formatAmount } from '../lib/format';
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
  const report = useMemo(() => buildReport(inv), [inv]);
  const explorer = inv.network === 'avalanche' ? `https://snowtrace.io/address/${inv.address}` : `https://solscan.io/account/${inv.address}`;
  const verified = inv.findings.filter((f) => f.status === 'Verified').length;
  const inferred = inv.findings.filter((f) => f.status === 'Inferred').length;
  const notVerified = inv.findings.filter((f) => f.status === 'Unavailable' || f.status === 'Failed').length;

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted">
            {isDemo && <DemoTag />}
            <span>{inv.network === 'avalanche' ? 'Avalanche C-Chain' : 'Solana'}</span>
            <span aria-hidden="true" className="text-line-strong">|</span>
            <span>{inv.addressType}</span>
            <span aria-hidden="true" className="text-line-strong">|</span>
            <time dateTime={inv.finishedAt ?? inv.startedAt}>{new Date(inv.finishedAt ?? inv.startedAt).toLocaleString()}</time>
          </div>
          <h1 className="text-glow mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{report.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="mono break-all text-muted">{inv.address}</span>
            {!isDemo && (
              <a href={explorer} target="_blank" rel="noreferrer" className="text-accent hover:underline">Block explorer</a>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:shrink-0">
          {inv.wallet && !isDemo && <Link to={`/wallet/${inv.network}/${inv.address}`} className="btn btn-secondary">Wallet intel</Link>}
          <ShareButton inv={inv} />
          <Link to="/" className="btn btn-primary">New investigation</Link>
        </div>
      </header>

      <section aria-label="Verdict" className="panel grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
        <div className="p-5">
          <div className="text-xs text-muted">Risk score</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className={`mono text-4xl font-semibold leading-none tabular-nums ${ratingTone(inv.risk.rating)}`}>{inv.risk.score}</span>
            <span className="text-sm text-muted">/ 100</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-muted">Rating</div>
          <div className="mt-2"><RatingBadge rating={inv.risk.rating} /></div>
        </div>
        <div className="p-5">
          <div className="text-xs text-muted">Checks with evidence</div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">{Math.round(inv.risk.coverage * 100)}%</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-muted">Findings</div>
          <div className="mt-2 text-sm tabular-nums">
            <span className="text-ok">{verified} verified</span>
            <span className="text-muted"> · {inferred} inferred · {notVerified} not verified</span>
          </div>
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="summary-h">
            <SectionTitle>
              <span id="summary-h">Summary</span>
            </SectionTitle>
            <p className="text-[15px] leading-relaxed text-text/90">{inv.summary}</p>
            {inv.steps.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                {inv.steps.map((s) => (
                  <li key={s.label} className={s.status === 'failed' ? 'text-bad' : undefined}>
                    {s.label}{s.status === 'failed' ? ' (failed)' : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="findings-h">
            <SectionTitle>
              <span id="findings-h">Findings</span>
            </SectionTitle>
            <FindingsList findings={inv.findings} />
          </section>

          {inv.contract && <ContractSection inv={inv} />}
          {inv.liquidity && <LiquiditySection inv={inv} />}

          {inv.holders && (
            <section aria-labelledby="holders-h">
              <SectionTitle aside={<StatusBadge status={inv.holders.status} />}>
                <span id="holders-h">Holders</span>
              </SectionTitle>
              <HolderChart holders={inv.holders.top} />
              <p className="mt-2 text-xs text-muted">{inv.holders.method}</p>
            </section>
          )}

          {inv.wallet && (
            <section aria-labelledby="wallet-h">
              <SectionTitle>
                <span id="wallet-h">Wallet</span>
              </SectionTitle>
              <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                <KV label="Balance" value={`${Number(inv.wallet.balanceNative).toFixed(4)} ${inv.network === 'avalanche' ? 'AVAX' : 'SOL'}`} />
                <KV label="Transactions in window" value={inv.wallet.transactions.length} />
                {inv.wallet.fundingSource && <KV label="Earliest inbound in window" value={shortAddress(inv.wallet.fundingSource)} mono />}
              </dl>
            </section>
          )}

          <ReportSection inv={inv} sections={report.sections} />
        </div>

        <aside className="space-y-12 lg:sticky lg:top-20 lg:self-start" aria-label="Score and assistant">
          <ScorePanel inv={inv} />
          <section aria-labelledby="unverified-h">
            <SectionTitle>
              <span id="unverified-h">Not verified</span>
            </SectionTitle>
            {inv.unavailable.length === 0 ? (
              <p className="text-sm text-muted">Every check returned evidence.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line text-sm">
                {inv.unavailable.map((u) => (
                  <li key={u.id} className="py-3">
                    <div className="font-medium">{u.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-muted">{u.reason}</div>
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

/** Score colour and matching glow, one tone per rating. */
function ratingTone(rating: Investigation['risk']['rating']) {
  switch (rating) {
    case 'Low':
      return 'text-ok text-glow-ok';
    case 'Moderate':
      return 'text-warn text-glow-warn';
    case 'High':
      return 'text-accent text-glow-accent';
    default:
      return 'text-bad text-glow-bad';
  }
}

function ScorePanel({ inv }: { inv: Investigation }) {
  const { breakdown, notes } = inv.risk;
  return (
    <section aria-labelledby="score-h">
      <SectionTitle>
        <span id="score-h">Score breakdown</span>
      </SectionTitle>
      <ul className="space-y-4">
        {breakdown.map((b) => (
          <li key={b.category}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{b.label}</span>
              <span className="mono text-xs text-muted tabular-nums">
                {b.points} of {b.weight}
                {b.unavailable > 0 ? ` · ${b.unavailable} not verified` : ''}
              </span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={b.weight} aria-valuenow={b.points}>
              <div className="h-full rounded-full bg-accent" style={{ width: `${(b.points / b.weight) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <ul className="mt-5 space-y-1.5 text-xs leading-relaxed text-muted">
          {notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
      <details className="mt-4 text-xs text-muted">
        <summary className="cursor-pointer hover:text-text">How the score is calculated</summary>
        <p className="mt-2 leading-relaxed">
          Each verified or inferred finding adds a share of its category weight by severity: low 25%, medium 50%, high 75%, critical 100%.
          Category points are capped at the maximum. Maximums: {Object.values(CATEGORY_WEIGHTS).map((c) => `${c.label} ${c.weight}`).join(', ')}.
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
          <h3 className="mb-1 text-sm font-medium text-muted">{g.status} ({g.items.length})</h3>
          <ul className="divide-y divide-line border-y border-line">
            {g.items.map((f) => (
              <li key={f.id} className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{f.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{f.detail}</p>
                  {f.value && <div className="mono mt-2 break-all text-xs text-text/80">{f.value}</div>}
                  {f.evidence.length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-muted hover:text-text">Evidence</summary>
                      <ul className="mono mt-2 space-y-1 break-all text-[11px] text-muted">
                        {f.evidence.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    </details>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5 pt-0.5">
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
    <section aria-labelledby="contract-h">
      <SectionTitle>
        <span id="contract-h">Contract</span>
      </SectionTitle>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        <KV label="Name" value={c.name ?? 'Not exposed'} />
        <KV label="Symbol" value={c.symbol ?? 'Not exposed'} />
        <KV label="Decimals" value={c.decimals ?? 'Not exposed'} />
        <KV label="Bytecode" value={`${c.bytecodeSize} bytes`} />
        <KV label="Owner" value={c.owner ?? 'Not exposed'} mono />
        <KV label="Paused" value={c.paused === undefined ? 'Not exposed' : c.paused ? 'Yes' : 'No'} />
        <KV label="Upgradeable proxy" value={c.isProxy === undefined ? 'Not checked' : c.isProxy ? 'Yes (EIP-1967)' : 'No'} />
        <KV label="Implementation" value={c.implementation ?? 'None'} mono />
      </dl>
      <div className="mt-6">
        <h3 className="mb-2 text-sm font-medium text-muted">Privileged functions found in bytecode</h3>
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

function LiquiditySection({ inv }: { inv: Investigation }) {
  const liq = inv.liquidity!;
  return (
    <section aria-labelledby="liq-h">
      <SectionTitle aside={<StatusBadge status={liq.status} />}>
        <span id="liq-h">Liquidity</span>
      </SectionTitle>
      {liq.pools.length === 0 ? (
        <p className="text-sm text-muted">{liq.note}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 font-normal">Exchange</th>
                <th className="py-2 pr-4 font-normal">Pair</th>
                <th className="py-2 text-right font-normal">WAVAX reserve</th>
              </tr>
            </thead>
            <tbody>
              {liq.pools.map((p, i) => {
                const pool = p as { dex: string; pair: string; reserveQuote: string };
                return (
                  <tr key={i} className="border-b border-line last:border-0">
                    <td className="py-3 pr-4">{pool.dex}</td>
                    <td className="mono py-3 pr-4 text-xs text-muted">{shortAddress(pool.pair)}</td>
                    <td className="mono py-3 text-right tabular-nums">{formatAmount(pool.reserveQuote, 18, 2)} WAVAX</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {liq.pools.length > 0 && <p className="mt-3 text-xs leading-relaxed text-muted">{liq.note}</p>}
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

function ShareButton({ inv }: { inv: Investigation }) {
  const [label, setLabel] = useState('Share');
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `ChainWitness: ${inv.address}`, text: inv.summary, url });
        return;
      } catch {
        return; // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setLabel('Link copied');
    } catch {
      setLabel('Copy failed');
    }
    setTimeout(() => setLabel('Share'), 1500);
  }
  return (
    <button type="button" className="btn btn-secondary" onClick={share}>
      {label}
    </button>
  );
}

function ReportSection({ inv, sections }: { inv: Investigation; sections: ReportSection[] }) {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => toPlainText(buildReport(inv)), [inv]);
  const base = reportFileName(inv);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="report-h" className="border-t border-line pt-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="report-h" className="text-glow text-lg font-semibold">Full report</h2>
          <p className="mt-1 text-sm text-muted">A snapshot of this investigation as it ran. Copy it or download it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={copy}>{copied ? 'Copied' : 'Copy text'}</button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`${base}.txt`, text)}>Download .txt</button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`${base}.json`, JSON.stringify(inv, null, 2), 'application/json')}>Download .json</button>
        </div>
      </div>

      <div className="space-y-10">
        {sections.map((s) => (
          <div key={s.id}>
            <h3 className="mb-3 border-b border-line pb-2 text-sm font-semibold">{s.title}</h3>
            {s.fields && s.fields.length > 0 && (
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[minmax(0,180px)_1fr]">
                {s.fields.map((f, i) => (
                  <div key={`${f.label}-${i}`} className="contents">
                    <dt className="text-sm text-muted">{f.label}</dt>
                    <dd className="mono break-all text-sm text-text/90">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {s.lines && s.lines.length > 0 && (
              <ul className={`space-y-1.5 text-sm leading-relaxed text-text/85 ${s.fields?.length ? 'mt-4' : ''}`}>
                {s.lines.map((l, i) => (
                  <li key={i} className={l.startsWith('    ') ? 'pl-4 text-muted' : ''}>{l.trim()}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
