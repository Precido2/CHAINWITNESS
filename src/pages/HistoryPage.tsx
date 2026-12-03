import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Trash2 } from 'lucide-react';
import { Card, EmptyState, RatingBadge, SectionTitle } from '../components/ui';
import { clearInvestigations, deleteInvestigation, loadInvestigations } from '../lib/storage';
import type { Investigation } from '../lib/types';

export default function HistoryPage() {
  const [items, setItems] = useState<Investigation[]>(() => loadInvestigations());
  const [filter, setFilter] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? items.filter((i) => i.address.toLowerCase().includes(q) || i.addressType.toLowerCase().includes(q)) : items;
  }, [items, filter]);

  function remove(id: string) {
    deleteInvestigation(id);
    setItems(loadInvestigations());
  }

  function clearAll() {
    clearInvestigations();
    setItems([]);
    setConfirmClear(false);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-muted text-sm mt-1">Past investigations saved in this browser. The demo is not stored here.</p>
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmClear ? (
              <>
                <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setConfirmClear(false)}>Cancel</button>
                <button className="px-3 py-2 text-xs rounded-lg border border-bad/50 text-bad hover:bg-bad/10" onClick={clearAll}>Confirm delete all</button>
              </>
            ) : (
              <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setConfirmClear(true)}>Clear history</button>
            )}
          </div>
        )}
      </header>

      {items.length > 0 && (
        <>
          <label htmlFor="filter" className="sr-only">Filter by address or type</label>
          <input id="filter" className="input w-full sm:max-w-sm px-3 py-2.5 text-sm" placeholder="Filter by address or type" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </>
      )}

      <Card>
        {items.length === 0 ? (
          <EmptyState icon={<History size={22} />} title="No investigations yet" action={<Link to="/" className="btn-primary px-4 py-2 text-sm">Start one</Link>}>
            Investigations you run will appear here.
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState icon={<History size={22} />} title="No matches">Nothing in your history matches that filter.</EmptyState>
        ) : (
          <>
            <SectionTitle aside={<span className="text-xs text-muted">{shown.length} shown</span>}>All investigations</SectionTitle>
            <ul className="divide-y divide-line">
              {shown.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <Link to={`/investigations/${i.id}`} className="min-w-0 flex-1 group">
                    <div className="mono text-sm truncate group-hover:text-accent transition-colors">{i.address}</div>
                    <div className="text-xs text-muted">{i.network === 'avalanche' ? 'Avalanche' : 'Solana'} · {i.addressType} · {new Date(i.startedAt).toLocaleString()}</div>
                  </Link>
                  <RatingBadge rating={i.risk.rating} />
                  <span className="mono text-sm w-8 text-right">{i.risk.score}</span>
                  <button aria-label={`Delete investigation ${i.address}`} onClick={() => remove(i.id)} className="p-2 rounded-lg text-muted hover:text-bad hover:bg-bad/10 transition-colors">
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
