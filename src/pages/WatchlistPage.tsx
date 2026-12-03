import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, RefreshCw, Trash2 } from 'lucide-react';
import { EmptyState, ErrorBanner, RatingBadge, SectionTitle, Spinner } from '../components/ui';
import { investigate } from '../lib/investigate';
import { classifyInput, normaliseAddress, shortAddress } from '../lib/validate';
import {
  addToWatchlist,
  getInvestigation,
  loadWatchlist,
  recordWatchCheck,
  removeFromWatchlist,
  saveInvestigation,
} from '../lib/storage';
import type { WatchEntry } from '../lib/types';

export default function WatchlistPage() {
  const [entries, setEntries] = useState<WatchEntry[]>(() => loadWatchlist());
  const [query, setQuery] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [checkAll, setCheckAll] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previous, setPrevious] = useState<Record<string, number | undefined>>({});

  const refresh = () => setEntries(loadWatchlist());

  function onAdd(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const check = classifyInput(query);
    if (!check.ok || check.kind !== 'address') {
      setFormError(check.ok ? 'Enter an address, not a transaction hash.' : check.error);
      return;
    }
    addToWatchlist(normaliseAddress(query));
    setQuery('');
    refresh();
  }

  function remove(address: string) {
    removeFromWatchlist(address);
    refresh();
  }

  async function runOne(address: string): Promise<boolean> {
    const before = loadWatchlist().find((w) => w.address === address)?.lastScore;
    setPrevious((p) => ({ ...p, [address]: before }));
    setErrors((e) => {
      const next = { ...e };
      delete next[address];
      return next;
    });
    try {
      const inv = await investigate(address);
      saveInvestigation(inv);
      recordWatchCheck(inv);
      return true;
    } catch (err) {
      setErrors((e) => ({ ...e, [address]: (err as Error).message }));
      return false;
    }
  }

  async function checkOne(address: string) {
    setChecking(address);
    await runOne(address);
    setChecking(null);
    refresh();
  }

  async function checkEveryone() {
    const list = loadWatchlist();
    setCheckAll({ done: 0, total: list.length });
    for (let i = 0; i < list.length; i++) {
      await runOne(list[i].address);
      setCheckAll({ done: i + 1, total: list.length });
      refresh();
    }
    setCheckAll(null);
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">Watchlist</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Addresses you want to keep an eye on. Run a check to see the current score and whether it changed since the last check.
          </p>
        </div>
        {entries.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={checkEveryone} disabled={!!checkAll || !!checking}>
            {checkAll ? `Checking ${checkAll.done} of ${checkAll.total}` : 'Check all'}
          </button>
        )}
      </header>

      <form onSubmit={onAdd} aria-label="Add an address to the watchlist" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="watch-add" className="sr-only">Address to watch</label>
        <input
          id="watch-add"
          className="input mono h-11 flex-1 px-4 text-sm"
          placeholder="0x…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" disabled={!query.trim()} className="btn btn-primary h-11">Add to watchlist</button>
      </form>
      {formError && <p role="alert" className="text-sm text-warn">{formError}</p>}

      <section aria-labelledby="list-h">
        <SectionTitle>
          <span id="list-h">Watched addresses</span>
        </SectionTitle>
        {entries.length === 0 ? (
          <EmptyState icon={<Bookmark size={22} />} title="Nothing is being watched yet">
            Add an address above, or use Watch on any report.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {entries.map((w) => {
              const report = w.lastInvestigationId ? getInvestigation(w.lastInvestigationId) : undefined;
              const prev = previous[w.address];
              const delta = prev !== undefined && w.lastScore !== undefined ? w.lastScore - prev : undefined;
              const busy = checking === w.address || !!checkAll;
              return (
                <li key={w.address} className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="mono truncate text-sm">{shortAddress(w.address)}</span>
                      {report?.contract?.symbol && <span className="text-sm text-muted">{report.contract.symbol}</span>}
                    </div>
                    <div className="mono mt-1 break-all text-xs text-muted">{w.address}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      {w.lastScore !== undefined && w.lastRating ? (
                        <span className="flex items-center gap-2">
                          Score <span className="mono text-sm text-text">{w.lastScore}</span>
                          <RatingBadge rating={w.lastRating} />
                          {delta !== undefined && delta !== 0 && (
                            <span className={delta > 0 ? 'text-accent' : 'text-ok'}>{delta > 0 ? `up ${delta}` : `down ${Math.abs(delta)}`}</span>
                          )}
                        </span>
                      ) : (
                        <span>Not checked yet</span>
                      )}
                      {w.lastCheckedAt && <span>Checked {new Date(w.lastCheckedAt).toLocaleString()}</span>}
                    </div>
                    {errors[w.address] && <div className="mt-2"><ErrorBanner message={errors[w.address]} /></div>}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {w.lastInvestigationId && (
                      <Link to={`/investigations/${w.lastInvestigationId}`} className="btn btn-ghost">View report</Link>
                    )}
                    <button type="button" className="btn btn-secondary" onClick={() => checkOne(w.address)} disabled={busy}>
                      {checking === w.address ? <Spinner /> : <RefreshCw size={15} />} Check
                    </button>
                    <button type="button" className="btn btn-ghost" aria-label={`Remove ${w.address}`} onClick={() => remove(w.address)} disabled={busy}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
