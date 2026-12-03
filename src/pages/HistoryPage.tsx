import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GitCompare, History, Trash2 } from 'lucide-react';
import { EmptyState, RatingBadge, SectionTitle } from '../components/ui';
import { clearInvestigations, deleteInvestigation, loadInvestigations } from '../lib/storage';
import type { Investigation, RiskScore } from '../lib/types';

type Sort = 'newest' | 'oldest' | 'score';
const RATINGS: RiskScore['rating'][] = ['Low', 'Moderate', 'High', 'Critical'];

export default function HistoryPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Investigation[]>(() => loadInvestigations());
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState<RiskScore['rating'] | 'All'>('All');
  const [sort, setSort] = useState<Sort>('newest');
  const [picked, setPicked] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter(
      (i) =>
        (rating === 'All' || i.risk.rating === rating) &&
        (!q || i.address.includes(q) || (i.contract?.name ?? '').toLowerCase().includes(q) || (i.contract?.symbol ?? '').toLowerCase().includes(q)),
    );
    const sorted = [...filtered];
    if (sort === 'newest') sorted.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (sort === 'oldest') sorted.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    if (sort === 'score') sorted.sort((a, b) => b.risk.score - a.risk.score);
    return sorted;
  }, [items, query, rating, sort]);

  function remove(id: string) {
    deleteInvestigation(id);
    setItems(loadInvestigations());
    setPicked((p) => p.filter((x) => x !== id));
  }

  function togglePick(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]));
  }

  function clearAll() {
    clearInvestigations();
    setItems([]);
    setPicked([]);
    setConfirmClear(false);
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">History</h1>
          <p className="mt-2 text-sm text-muted">Reports saved in this browser. Nothing here is sent anywhere.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={picked.length !== 2}
            onClick={() => navigate(`/compare?a=${picked[0]}&b=${picked[1]}`)}
          >
            <GitCompare size={15} /> Compare {picked.length === 2 ? 'selected' : `(${picked.length} of 2)`}
          </button>
          {items.length > 0 && !confirmClear && (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(true)}>Clear history</button>
          )}
          {confirmClear && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(false)}>Cancel</button>
              <button type="button" className="btn h-9 border border-bad/50 text-bad hover:bg-bad/10" onClick={clearAll}>Delete all reports</button>
            </>
          )}
        </div>
      </header>

      {items.length > 0 && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label htmlFor="filter" className="sr-only">Search reports</label>
          <input
            id="filter"
            className="input h-10 w-full px-3.5 text-sm lg:max-w-xs"
            placeholder="Search by address or name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by rating">
            {(['All', ...RATINGS] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRating(r)}
                aria-pressed={rating === r}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  rating === r ? 'border-accent/60 bg-accent/10 text-text' : 'border-line-strong text-muted hover:text-text'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <label htmlFor="sort" className="sr-only">Sort</label>
          <select id="sort" className="input h-10 px-3 text-sm lg:ml-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="score">Highest score</option>
          </select>
        </div>
      )}

      <section aria-labelledby="list-h">
        <SectionTitle aside={items.length > 0 && <span className="text-xs text-muted">{shown.length} of {items.length}</span>}>
          <span id="list-h">Reports</span>
        </SectionTitle>
        {items.length === 0 ? (
          <EmptyState icon={<History size={22} />} title="No reports yet" action={<Link to="/" className="btn btn-primary">Start a search</Link>}>
            Reports you run will appear here.
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState title="No matches">Nothing matches these filters.</EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {shown.map((i) => {
              const isPicked = picked.includes(i.id);
              return (
                <li key={i.id} className="flex items-center gap-4 py-4">
                  <label className="flex shrink-0 cursor-pointer items-center">
                    <input
                      type="checkbox"
                      checked={isPicked}
                      onChange={() => togglePick(i.id)}
                      className="size-4 accent-[#f05a36]"
                      aria-label={`Select ${i.address} to compare`}
                    />
                  </label>
                  <Link to={`/investigations/${i.id}`} className="group min-w-0 flex-1">
                    <div className="truncate text-sm font-medium group-hover:text-accent">
                      {i.contract?.name ? `${i.contract.name} (${i.contract.symbol ?? '—'})` : i.addressType}
                    </div>
                    <div className="mono mt-0.5 truncate text-xs text-muted">{i.address}</div>
                    <div className="mt-1 text-xs text-muted">{new Date(i.startedAt).toLocaleString()}</div>
                  </Link>
                  <RatingBadge rating={i.risk.rating} />
                  <span className="mono w-8 text-right text-sm tabular-nums">{i.risk.score}</span>
                  <button
                    type="button"
                    aria-label={`Delete report for ${i.address}`}
                    onClick={() => remove(i.id)}
                    className="rounded-md p-2 text-muted transition-colors hover:bg-bad/10 hover:text-bad"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
