import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Check, Download, RefreshCw } from 'lucide-react';
import ChatPanel from '../components/ChatPanel';
import { Card, DemoTag, EmptyState, KV, RatingBadge, SectionTitle, SeverityText, StatusBadge } from '../components/ui';
import { DEMO_INVESTIGATION } from '../lib/demo';
import {
  addToWatchlist,
  getInvestigation,
  isWatched,
  recordWatchCheck,
  removeFromWatchlist,
  saveInvestigation,
  updateInvestigation,
} from '../lib/storage';
import { buildReport, downloadText, findingsCsv, reportFileName, toPlainText, type ReportSection } from '../lib/report';
import { CATEGORY_WEIGHTS } from '../lib/risk/score';
import { investigate } from '../lib/investigate';
import { formatAmount } from '../lib/format';
import { shortAddress } from '../lib/validate';
import type { Finding, Investigation, Status } from '../lib/types';

const STATUS_ORDER: Status[] = ['Verified', 'Inferred', 'Unavailable', 'Failed'];

export default function InvestigationPage() {
  const { id = '' } = useParams();
  const inv: Investigation | undefined = id === DEMO_INVESTIGATION.id ? DEMO_INVESTIGATION : getInvestigation(id);

  if (!inv) {
    return (
      <Card>
        <EmptyState title="Report not found" action={<Link to="/" className="btn btn-secondary">Back to search</Link>}>
          It may have been deleted, or it was saved in another browser. Reports are stored locally.
        </EmptyState>
      </Card>
    );
  }
  return <Results key={inv.id} inv={inv} />;
}

function Results({ inv }: { inv: Investigation }) {
  const navigate = useNavigate();
  const isDemo = inv.kind === 'demo';
  const report = useMemo(() => buildReport(inv), [inv]);
  const verified = inv.findings.filter((f) => f.status === 'Verified').length;
  const inferred = inv.findings.filter((f) => f.status === 'Inferred').length;
  const notVerified = inv.findings.filter((f) => f.status === 'Unavailable' || f.status === 'Failed').length;

  const [watched, setWatched] = useState(() => isWatched(inv.address));
  const [rescanning, setRescanning] = useState(false);
  const [rescanError, setRescanError] = useState<string | null>(null);

  function toggleWatch() {
    if (watched) removeFromWatchlist(inv.address);
    else addToWatchlist(inv.address);
    setWatched(!watched);
  }

  async function rescan() {
    setRescanning(true);
    setRescanError(null);
    try {
      const fresh = await investigate(inv.address);
      saveInvestigation(fresh);
      recordWatchCheck(fresh);
      navigate(`/investigations/${fresh.id}`);
    } catch (e) {
      setRescanError((e as Error).message);
    } finally {
      setRescanning(false);
    }
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {isDemo && <DemoTag />}
            <span>{inv.addressType}</span>
            <span aria-hidden="true" className="text-line-strong">/</span>
            <time dateTime={inv.finishedAt ?? inv.startedAt}>{new Date(inv.finishedAt ?? inv.startedAt).toLocaleString()}</time>
          </div>
          <h1 className="text-glow mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{report.title}</h1>
          <p className="mono mt-2 break-all text-sm text-muted">{inv.address}</p>
        </div>
        <div className="flex flex-wrap gap-2 lg:shrink-0">
          {!isDemo && (
            <>
              <button type="button" className="btn btn-secondary" onClick={toggleWatch}>
                {watched ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                {watched ? 'Watching' : 'Watch'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={rescan} disabled={rescanning}>
                {rescanning ? <span className="size-3.5 animate-spin rounded-full border-2 border-line-strong border-t-accent" /> : <RefreshCw size={15} />}
                Run again
              </button>
            </>
          )}
          <ShareButton />
          <Link to="/" className="btn btn-primary">New search</Link>
        </div>
      </header>
      {rescanError && <p role="alert" className="text-sm text-warn">{rescanError}</p>}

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

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="summary-h">
            <SectionTitle>
              <span id="summary-h">Summary</span>
            </SectionTitle>
            <p className="text-[15px] leading-relaxed text-text/90">{inv.summary}</p>
          </section>

          <section aria-labelledby="findings-h">
            <SectionTitle>
              <span id="findings-h">Findings</span>
            </SectionTitle>
            <FindingsList findings={inv.findings} />
          </section>

          {inv.contract && <ContractSection inv={inv} />}
          {inv.liquidity && <LiquiditySection inv={inv} />}
          {inv.wallet && <WalletSection inv={inv} />}

          <NotesSection inv={inv} />

          <ReportBlock inv={inv} sections={report.sections} />
        </div>

        <aside className="space-y-12 lg:sticky lg:top-24 lg:self-start" aria-label="Score and assistant">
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
                  {f.evidence.length > 0 && <div className="mt-1.5 text-xs text-muted">{f.evidence.join(' · ')}</div>}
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
  const supply = c.totalSupply !== undefined && c.decimals !== undefined ? formatAmount(c.totalSupply, c.decimals) : 'Not exposed';
  return (
    <section aria-labelledby="contract-h">
      <SectionTitle>
        <span id="contract-h">Contract</span>
      </SectionTitle>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
        <KV label="Name" value={c.name ?? 'Not exposed'} />
        <KV label="Symbol" value={c.symbol ?? 'Not exposed'} />
        <KV label="Total supply" value={supply} mono />
        <KV label="Decimals" value={c.decimals ?? 'Not exposed'} />
        <KV label="Owner" value={c.owner ? (c.owner === '0x0000000000000000000000000000000000000000' ? 'Renounced' : c.owner) : 'Not exposed'} mono />
        <KV label="Paused" value={c.paused === undefined ? 'Not exposed' : c.paused ? 'Yes' : 'No'} />
        <KV label="Upgradeable proxy" value={c.isProxy === undefined ? 'Not checked' : c.isProxy ? 'Yes' : 'No'} />
        <KV label="Bytecode" value={`${c.bytecodeSize.toLocaleString('en-US')} bytes`} />
      </dl>
      <div className="mt-6">
        <h3 className="mb-2 text-sm font-medium text-muted">Privileged functions found in the code</h3>
        {c.detectedPrivileges.length ? (
          <ul className="mono flex flex-wrap gap-2 text-xs">
            {c.detectedPrivileges.map((p) => <li key={p} className="rounded border border-line-strong px-2 py-1">{p}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-muted">None of the common signatures matched. This does not rule out other privileged functions.</p>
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

function WalletSection({ inv }: { inv: Investigation }) {
  const w = inv.wallet!;
  return (
    <section aria-labelledby="wallet-h">
      <SectionTitle>
        <span id="wallet-h">Wallet activity</span>
      </SectionTitle>
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        <KV label="Balance" value={`${Number(w.balanceNative).toFixed(4)} AVAX`} mono />
        <KV label="Transfers in window" value={w.transactions.length} />
        <KV label="Blocks checked" value={w.blocksScanned} />
        {w.fundingSource && <KV label="Earliest inbound in window" value={shortAddress(w.fundingSource)} mono />}
      </dl>
      <Link to={`/wallet/${inv.address}`} className="mt-5 inline-block text-sm text-accent hover:underline">Open wallet activity</Link>
    </section>
  );
}

function NotesSection({ inv }: { inv: Investigation }) {
  const [text, setText] = useState(inv.notes ?? '');
  const [saved, setSaved] = useState(true);
  const isDemo = inv.kind === 'demo';

  useEffect(() => {
    if (isDemo) return;
    const t = setTimeout(() => {
      if (text !== (inv.notes ?? '')) {
        updateInvestigation(inv.id, { notes: text });
        setSaved(true);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [text, inv.id, inv.notes, isDemo]);

  if (isDemo) return null;
  return (
    <section aria-labelledby="notes-h">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="notes-h" className="flex items-center gap-3 text-base font-semibold tracking-tight">
          <span aria-hidden="true" className="h-4 w-[3px] rounded-full bg-accent shadow-[0_0_12px_rgba(240,90,54,0.7)]" />
          Your notes
        </h2>
        <span className="text-xs text-muted">{saved ? 'Saved in this browser' : 'Saving'}</span>
      </div>
      <label htmlFor="notes" className="sr-only">Notes for this report</label>
      <textarea
        id="notes"
        rows={4}
        maxLength={4000}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
        }}
        placeholder="Write what you found, what to check later, or who you spoke to."
        className="input w-full resize-y px-3.5 py-3 text-sm leading-relaxed"
      />
    </section>
  );
}

function ShareButton() {
  const [label, setLabel] = useState('Share');
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ChainWitness report', url });
        return;
      } catch {
        return;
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

function ReportBlock({ inv, sections }: { inv: Investigation; sections: ReportSection[] }) {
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
    <section aria-labelledby="report-h" className="border-t border-line pt-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="report-h" className="text-glow text-lg font-semibold">Full report</h2>
          <p className="mt-1 text-sm text-muted">A snapshot of this report. Copy it, or download it in the format you need.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={copy}>{copied ? 'Copied' : 'Copy text'}</button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`${base}.txt`, text)}>
            <Download size={15} /> Text
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`${base}-findings.csv`, findingsCsv(inv), 'text/csv')}>
            <Download size={15} /> Findings CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`${base}.json`, JSON.stringify(inv, null, 2), 'application/json')}>
            <Download size={15} /> JSON
          </button>
        </div>
      </div>

      <div className="space-y-12">
        {sections.map((s) => (
          <div key={s.id}>
            <h3 className="mb-4 flex items-center gap-2 border-b border-line pb-2 text-sm font-semibold">
              {s.id === 'findings' || s.id === 'score' ? <Check size={14} className="text-muted" aria-hidden="true" /> : null}
              {s.title}
            </h3>
            {s.fields && s.fields.length > 0 && (
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[minmax(0,200px)_1fr]">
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
