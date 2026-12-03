import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Copy, Download, FileJson, Link2, Share2 } from 'lucide-react';
import ChatPanel from '../components/ChatPanel';
import { Card, DemoTag, EmptyState, KV, RatingBadge, SectionTitle, SeverityText, StatusBadge } from '../components/ui';
import { DEMO_INVESTIGATION } from '../lib/demo';
import { getInvestigation } from '../lib/storage';
import { downloadText, toMarkdown } from '../lib/report';
import { CATEGORY_WEIGHTS } from '../lib/risk/score';
import { shortAddress } from '../lib/validate';
import type { Finding, Investigation, Status } from '../lib/types';
import { AlertTriangle } from 'lucide-react';

const STATUS_ORDER: Status[] = ['Verified', 'Inferred', 'Unavailable', 'Failed'];

export default function InvestigationPage() {
  const { id = '' } = useParams();
  const inv: Investigation | undefined = id === DEMO_INVESTIGATION.id ? DEMO_INVESTIGATION : getInvestigation(id);

  if (!inv) {
    return (
      <Card>
        <EmptyState icon={<AlertTriangle size={22} />} title="Investigation not found" action={<Link to="/" className="btn-ghost px-4 py-2 text-sm">Back to dashboard</Link>}>
          It may have been deleted, or it was saved in a different browser. History is stored locally.
        </EmptyState>
      </Card>
    );
  }
  return <Results inv={inv} />;
}

function Results({ inv }: { inv: Investigation }) {
  const isDemo = inv.kind === 'demo';
  const explorer = inv.network === 'avalanche' ? `https://snowtrace.io/address/${inv.address}` : `https://solscan.io/account/${inv.address}`;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {isDemo && <DemoTag />}
            <span className="text-xs uppercase tracking-wider text-muted">{inv.network === 'avalanche' ? 'Avalanche C-Chain' : 'Solana'}</span>
            <span className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{inv.addressType}</span>
          </div>
          <h1 className="mono text-lg sm:text-xl break-all">{inv.address}</h1>
          <p className="text-xs text-muted mt-1">
            {new Date(inv.finishedAt ?? inv.startedAt).toLocaleString()} ·{' '}
            {isDemo ? <span>Synthetic example</span> : <a className="text-accent hover:underline" href={explorer} target="_blank" rel="noreferrer">View on explorer</a>}
          </p>
        </div>
        <div className="flex gap-2">
          {inv.wallet && !isDemo && (
            <Link to={`/wallet/${inv.network}/${inv.address}`} className="btn-ghost px-3 py-2 text-sm">Wallet intel</Link>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <RiskCard inv={inv} />
        <Card className="lg:col-span-2">
          <SectionTitle>Summary</SectionTitle>
          <p className="text-sm leading-relaxed">{inv.summary}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {inv.steps.map((s) => (
              <span key={s.label} className={`text-[11px] rounded-md border px-2 py-0.5 ${s.status === 'done' ? 'border-ok/30 text-ok' : s.status === 'failed' ? 'border-bad/30 text-bad' : 'border-line text-muted'}`}>
                {s.status === 'done' ? '✓' : s.status === 'failed' ? '✕' : '·'} {s.label}
              </span>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Findings</SectionTitle>
          <FindingsList findings={inv.findings} />
        </Card>
        <div className="space-y-6">
          {inv.contract && <ContractCard inv={inv} />}
          {inv.liquidity && (
            <Card>
              <SectionTitle aside={<StatusBadge status={inv.liquidity.status} />}>Liquidity</SectionTitle>
              {inv.liquidity.pools.length === 0 ? (
                <p className="text-sm text-muted">{inv.liquidity.note}</p>
              ) : (
                <ul className="space-y-3">
                  {inv.liquidity.pools.map((p, i) => {
                    const pool = p as { dex: string; pair: string; reserveQuote: string };
                    return (
                      <li key={i} className="rounded-lg border border-line bg-bg2 p-3 text-sm">
                        <div className="font-medium">{pool.dex}</div>
                        <div className="mono text-xs text-muted break-all">{pool.pair}</div>
                        <div className="text-xs mt-1">WAVAX reserve: <span className="mono">{(Number(pool.reserveQuote) / 1e18).toFixed(2)}</span></div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="text-xs text-muted mt-3">{inv.liquidity.note}</p>
            </Card>
          )}
          {inv.holders && (
            <Card>
              <SectionTitle aside={<StatusBadge status={inv.holders.status} />}>Holders</SectionTitle>
              <HolderChart holders={inv.holders.top} />
              <p className="text-xs text-muted mt-2">{inv.holders.method}</p>
            </Card>
          )}
          {inv.wallet && (
            <Card>
              <SectionTitle>Wallet snapshot</SectionTitle>
              <dl className="grid grid-cols-2 gap-4">
                <KV label="Balance" value={`${Number(inv.wallet.balanceNative).toFixed(4)} ${inv.network === 'avalanche' ? 'AVAX' : 'SOL'}`} />
                <KV label="Transactions" value={inv.wallet.transactions.length} />
                {inv.wallet.fundingSource && <KV label="Earliest inbound (window)" value={shortAddress(inv.wallet.fundingSource)} mono />}
              </dl>
            </Card>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Unavailable checks</SectionTitle>
          {inv.unavailable.length === 0 ? (
            <p className="text-sm text-muted">Every check returned evidence.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {inv.unavailable.map((u) => (
                <li key={u.id} className="border-l-2 border-line pl-3">
                  <div className="font-medium">{u.title}</div>
                  <div className="text-xs text-muted">{u.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <ChatPanel investigation={inv} />
      </div>

      <ReportCard inv={inv} />
    </div>
  );
}

function RiskCard({ inv }: { inv: Investigation }) {
  const { score, rating, coverage, breakdown, notes } = inv.risk;
  const color = rating === 'Low' ? '#22c55e' : rating === 'Moderate' ? '#f59e0b' : rating === 'High' ? '#f05a36' : '#ef4444';
  const pie = [{ name: 'score', value: score }, { name: 'rest', value: 100 - score }];
  return (
    <Card glow>
      <SectionTitle>Risk score</SectionTitle>
      <div className="relative mx-auto h-44 w-44">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={pie} dataKey="value" innerRadius="78%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive>
              <Cell fill={color} />
              <Cell fill="#242835" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-4xl font-semibold mono" style={{ textShadow: `0 0 18px ${color}66` }}>{score}</div>
            <div className="text-[11px] text-muted">of 100</div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 mt-3">
        <RatingBadge rating={rating} />
        <span className="text-xs text-muted">Coverage {Math.round(coverage * 100)}%</span>
      </div>
      <p className="text-[11px] text-muted text-center mt-3">An indicator from visible rules, not a guarantee.</p>
      <div className="mt-5 space-y-3">
        {breakdown.map((b) => (
          <div key={b.category}>
            <div className="flex justify-between text-xs mb-1">
              <span>{b.label}</span>
              <span className="mono text-muted">{b.points}/{b.weight}{b.unavailable > 0 ? ` · ${b.unavailable} n/a` : ''}</span>
            </div>
            <div className="h-1.5 rounded-full bg-line overflow-hidden" role="meter" aria-label={b.label} aria-valuemin={0} aria-valuemax={b.weight} aria-valuenow={b.points}>
              <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(b.points / b.weight) * 100}%`, background: b.points / b.weight > 0.5 ? '#f05a36' : '#f59e0b' }} />
            </div>
          </div>
        ))}
      </div>
      {notes.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-[11px] text-muted list-disc pl-4">
          {notes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
      )}
      <p className="text-[10px] text-muted mt-3">Max points per category: {Object.values(CATEGORY_WEIGHTS).map((c) => `${c.label} ${c.weight}`).join(' · ')}</p>
    </Card>
  );
}

function FindingsList({ findings }: { findings: Finding[] }) {
  const groups = STATUS_ORDER.map((s) => ({ status: s, items: findings.filter((f) => f.status === s) })).filter((g) => g.items.length);
  if (groups.length === 0) return <EmptyState icon={<AlertTriangle size={22} />} title="No findings">Nothing was returned for this address.</EmptyState>;
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.status}>
          <div className="text-[11px] uppercase tracking-wider text-muted mb-2">{g.status} ({g.items.length})</div>
          <ul className="space-y-2">
            {g.items.map((f) => (
              <li key={f.id} className="rounded-lg border border-line bg-bg2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-sm">{f.title}</div>
                  <SeverityText severity={f.severity} />
                </div>
                <p className="text-xs text-muted mt-1 leading-relaxed">{f.detail}</p>
                {f.value && <div className="mono text-[11px] mt-1.5 break-all text-text/80">{f.value}</div>}
                {f.evidence.length > 0 && (
                  <details className="mt-1.5">
                    <summary className="text-[11px] text-muted cursor-pointer hover:text-text">Evidence</summary>
                    <ul className="mono text-[10px] text-muted mt-1 space-y-0.5 break-all">{f.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ContractCard({ inv }: { inv: Investigation }) {
  const c = inv.contract!;
  return (
    <Card>
      <SectionTitle>Contract</SectionTitle>
      <dl className="grid grid-cols-2 gap-4">
        <KV label="Name" value={c.name ?? '—'} />
        <KV label="Symbol" value={c.symbol ?? '—'} />
        <KV label="Decimals" value={c.decimals ?? '—'} />
        <KV label="Bytecode" value={`${c.bytecodeSize} bytes`} />
        <KV label="Owner" value={c.owner ?? '—'} mono />
        <KV label="Paused" value={c.paused === undefined ? '—' : c.paused ? 'Yes' : 'No'} />
        <KV label="Proxy" value={c.isProxy === undefined ? '—' : c.isProxy ? 'Yes (EIP-1967)' : 'No'} />
        <KV label="Implementation" value={c.implementation ?? '—'} mono />
      </dl>
      <div className="mt-4">
        <div className="text-[11px] uppercase tracking-wider text-muted mb-2">Privileged selectors detected</div>
        {c.detectedPrivileges.length ? (
          <div className="flex flex-wrap gap-1.5">
            {c.detectedPrivileges.map((p) => <span key={p} className="mono text-[11px] rounded border border-accent/30 bg-accent/10 px-2 py-0.5">{p}</span>)}
          </div>
        ) : <p className="text-xs text-muted">None of the scanned selectors matched. This does not rule out other privileged functions.</p>}
      </div>
    </Card>
  );
}

function HolderChart({ holders }: { holders: { address: string; percent: number }[] }) {
  if (!holders.length) return <p className="text-sm text-muted">No holder data.</p>;
  const data = holders.map((h, i) => ({ name: `#${i + 1}`, pct: h.percent, addr: h.address }));
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
          <XAxis dataKey="name" tick={{ fill: '#9298a5', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#9298a5', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} contentStyle={{ background: '#171a22', border: '1px solid #242835', borderRadius: 8, fontSize: 12 }} formatter={(v: number) => `${v}%`} labelFormatter={(_, p) => (p?.[0]?.payload as { addr?: string })?.addr ?? ''} />
          <Bar dataKey="pct" radius={[4, 4, 0, 0]}>
            {data.map((_, i) => <Cell key={i} fill={i === 0 ? '#f05a36' : '#E84142'} fillOpacity={1 - i * 0.06} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ReportCard({ inv }: { inv: Investigation }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const markdown = useMemo(() => toMarkdown(inv), [inv]);
  const base = inv.kind === 'demo' ? 'demo' : inv.address.slice(0, 10);
  const link = typeof window !== 'undefined' ? window.location.href : '';

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setShareMsg('Clipboard access was blocked. Select the text manually.');
    }
  }

  async function share() {
    const data = { title: `ChainWitness: ${inv.address}`, text: inv.summary, url: link };
    if (navigator.share) {
      try {
        await navigator.share(data);
      } catch {
        /* user cancelled */
      }
    } else {
      await copy('link', link);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <SectionTitle>Report</SectionTitle>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5" onClick={() => copy('link', link)}>
            {copied === 'link' ? <Check size={14} /> : <Link2 size={14} />} Copy link
          </button>
          <button className="btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5" onClick={share}>
            <Share2 size={14} /> Share
          </button>
          <button className="btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5" onClick={() => copy('md', markdown)}>
            {copied === 'md' ? <Check size={14} /> : <Copy size={14} />} Copy report
          </button>
          <button className="btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5" onClick={() => downloadText(`chainwitness-${base}.md`, markdown, 'text/markdown')}>
            <Download size={14} /> .md
          </button>
          <button className="btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5" onClick={() => downloadText(`chainwitness-${base}.json`, JSON.stringify(inv, null, 2), 'application/json')}>
            <FileJson size={14} /> .json
          </button>
        </div>
      </div>
      {shareMsg && <p className="text-xs text-warn mb-3">{shareMsg}</p>}
      <pre className="max-h-96 overflow-auto rounded-lg border border-line bg-bg2 p-4 text-[11px] leading-relaxed text-muted whitespace-pre-wrap break-words mono" tabIndex={0}>
        {markdown}
      </pre>
      <p className="text-[11px] text-muted mt-2">The link opens this investigation from this browser's saved history. Demo links only work in this app. Exports are snapshots.</p>
    </Card>
  );
}
