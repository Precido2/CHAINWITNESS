import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Check, GitCompare, ReceiptText, Wallet } from 'lucide-react';

import RpcSettings from '../components/RpcSettings';
import { EmptyState, ErrorBanner, RatingBadge, SectionTitle, Spinner } from '../components/ui';
import { investigate, type StepUpdate } from '../lib/investigate';
import { classifyInput, shortAddress } from '../lib/validate';
import { loadInvestigations, loadWatchlist, saveInvestigation, recordWatchCheck } from '../lib/storage';
import { DEMO_INVESTIGATION } from '../lib/demo';
import type { Investigation } from '../lib/types';

const TOOLS = [
  { to: '/watchlist', title: 'Watchlist', text: 'Keep addresses you care about and re-check them in one click.', icon: Bookmark },
  { to: '/wallet', title: 'Wallet activity', text: 'Balance, recent transfers and counterparties for a wallet.', icon: Wallet },
  { to: '/compare', title: 'Compare reports', text: 'Put two saved reports side by side to see what changed.', icon: GitCompare },
] as const;

export default function Dashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [input, setInput] = useState(() => searchParams.get('q') ?? '');
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<StepUpdate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [history] = useState<Investigation[]>(() => loadInvestigations());
  const [watchCount] = useState(() => loadWatchlist().length);

  const detected = input.trim() ? classifyInput(input) : null;
  const isTx = detected?.ok && detected.kind === 'transaction';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const check = classifyInput(input);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    if (check.kind === 'transaction') {
      navigate(`/transactions/${input.trim().toLowerCase()}`);
      return;
    }
    setRunning(true);
    setSteps([]);
    try {
      const inv = await investigate(input, {
        onStep: (s) =>
          setSteps((prev) => {
            const key = s.label.startsWith('Scanning block') ? 'Scanning block' : s.label;
            return [...prev.filter((p) => (key === 'Scanning block' ? !p.label.startsWith('Scanning block') : p.label !== key)), s];
          }),
      });
      saveInvestigation(inv);
      recordWatchCheck(inv);
      navigate(`/investigations/${inv.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  }

  const highRisk = history.filter((h) => h.risk.rating === 'High' || h.risk.rating === 'Critical').length;

  return (
    <div className="space-y-14">
      <section aria-labelledby="start-heading" className="max-w-3xl">
        <p className="text-sm font-medium text-accent">Avalanche C-Chain</p>
        <h1 id="start-heading" className="text-glow mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Investigate before you trust
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          Check a token, contract, wallet or transaction. Every result shows what was verified, what was inferred, and what could not be checked.
        </p>

        <form onSubmit={onSubmit} className="mt-8" aria-label="Investigate an address or transaction">
          <label htmlFor="query" className="mb-2 block text-sm font-medium">Address or transaction hash</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="query"
              className="input mono h-12 min-w-0 flex-1 px-4 text-sm"
              placeholder="0x…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              disabled={running}
              aria-describedby="query-hint"
            />
            <button type="submit" disabled={running || !input.trim()} className="btn btn-primary h-12 min-w-[12rem] px-6">
              {running && <Spinner />}
              {isTx ? 'Check transaction' : 'Start investigation'}
            </button>
          </div>
          <div id="query-hint" className="mt-2 flex min-h-5 items-center justify-between gap-4 text-xs text-muted">
            <span>
              {detected?.ok
                ? detected.kind === 'transaction'
                  ? 'Transaction hash detected.'
                  : 'Address detected. The full report runs on the address.'
                : detected
                  ? <span className="text-warn">{detected.error}</span>
                  : 'Paste an address (0x…, 40 hex characters) or a transaction hash (0x…, 64 hex characters).'}
            </span>
          </div>
          <div className="mt-3">
            <RpcSettings />
          </div>
        </form>

        {error && <div className="mt-6"><ErrorBanner message={error} /></div>}

        {(running || steps.length > 0) && (
          <ol className="panel mt-6 divide-y divide-line" aria-live="polite" aria-label="Investigation progress">
            {steps.length === 0 && <li className="flex items-center gap-3 px-4 py-3 text-sm text-muted"><Spinner /> Starting</li>}
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-3 px-4 py-3 text-sm">
                <StepIcon status={s.status} />
                <span className={s.status === 'running' ? 'text-text' : 'text-muted'}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="tools-heading">
        <SectionTitle>
          <span id="tools-heading">Tools</span>
        </SectionTitle>
        <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map((t) => (
            <Link key={t.to} to={t.to} className="group flex flex-col gap-3 bg-card p-5 transition-colors hover:bg-[#1b1e27]">
              <t.icon size={18} className="text-accent" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <span className="font-medium">{t.title}</span>
                <ArrowUpRight size={15} className="text-muted transition-colors group-hover:text-text" aria-hidden="true" />
              </div>
              <p className="text-sm leading-relaxed text-muted">{t.text}</p>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => document.getElementById('query')?.focus()}
            className="group flex flex-col gap-3 bg-card p-5 text-left transition-colors hover:bg-[#1b1e27]"
          >
            <ReceiptText size={18} className="text-accent" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <span className="font-medium">Transaction check</span>
              <ArrowUpRight size={15} className="text-muted transition-colors group-hover:text-text" aria-hidden="true" />
            </div>
            <p className="text-sm leading-relaxed text-muted">Paste a transaction hash above to see its status, parties, value, fee and the method called.</p>
          </button>
        </div>
      </section>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_260px]">
        <section aria-labelledby="recent-heading" className="min-w-0">
          <SectionTitle
            aside={history.length > 0 && <Link to="/history" className="text-sm text-muted hover:text-text">All reports</Link>}
          >
            <span id="recent-heading">Recent reports</span>
          </SectionTitle>
          {history.length === 0 ? (
            <EmptyState title="No reports yet">
              Reports are saved in this browser only. Start with an address above, or open the sample report to see the layout.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {history.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link to={`/investigations/${i.id}`} className="flex items-center gap-4 px-1 py-4 transition-colors hover:bg-white/[0.02]">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{i.contract?.name ? `${i.contract.name} (${i.contract.symbol ?? '—'})` : shortAddress(i.address)}</div>
                      <div className="mono mt-0.5 truncate text-xs text-muted">{i.address}</div>
                    </div>
                    <div className="hidden text-xs text-muted sm:block">{new Date(i.startedAt).toLocaleDateString()}</div>
                    <RatingBadge rating={i.risk.rating} />
                    <span className="mono w-8 text-right text-sm tabular-nums">{i.risk.score}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-8" aria-label="Summary">
          <dl className="space-y-6">
            <div>
              <dt className="text-xs text-muted">Saved reports</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{history.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Rated high or critical</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{highRisk}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">On your watchlist</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{watchCount}</dd>
            </div>
          </dl>
          <div className="border-t border-line pt-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Check size={15} className="text-ok" aria-hidden="true" /> Sample report
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              A synthetic report that shows the layout. It is not real data and is never saved.
            </p>
            <Link to={`/investigations/${DEMO_INVESTIGATION.id}`} className="mt-3 inline-block text-sm text-accent hover:underline">
              Open sample report
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StepIcon({ status }: { status: 'running' | 'done' | 'failed' }) {
  if (status === 'done') return <Check size={15} className="shrink-0 text-ok" aria-label="Done" />;
  if (status === 'failed') return <span className="size-2 shrink-0 rounded-full bg-bad" aria-label="Failed" />;
  return <Spinner />;
}
