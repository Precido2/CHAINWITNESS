import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GitCompare } from 'lucide-react';
import { EmptyState, RatingBadge, SectionTitle } from '../components/ui';
import { loadInvestigations } from '../lib/storage';
import { formatAmount } from '../lib/format';
import type { Investigation } from '../lib/types';

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const reports = useMemo(() => loadInvestigations(), []);
  const a = reports.find((r) => r.id === params.get('a'));
  const b = reports.find((r) => r.id === params.get('b'));

  function choose(slot: 'a' | 'b', id: string) {
    const next = new URLSearchParams(params);
    if (id) next.set(slot, id);
    else next.delete(slot);
    setParams(next, { replace: true });
  }

  if (reports.length < 2) {
    return (
      <div className="space-y-8">
        <Header />
        <EmptyState icon={<GitCompare size={22} />} title="You need two saved reports" action={<Link to="/" className="btn btn-primary">Start a search</Link>}>
          Compare works with reports saved in this browser. Run two investigations first.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <Header />

      <div className="grid gap-4 sm:grid-cols-2">
        <Picker label="First report" value={a?.id ?? ''} reports={reports} onChange={(id) => choose('a', id)} />
        <Picker label="Second report" value={b?.id ?? ''} reports={reports} onChange={(id) => choose('b', id)} />
      </div>

      {a && b ? <Diff a={a} b={b} /> : <p className="text-sm text-muted">Choose two reports to compare them.</p>}
    </div>
  );
}

function Header() {
  return (
    <header>
      <h1 className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">Compare reports</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Put two saved reports side by side. Useful for a token before and after an upgrade, or two similar projects.
      </p>
    </header>
  );
}

function Picker({ label, value, reports, onChange }: { label: string; value: string; reports: Investigation[]; onChange: (id: string) => void }) {
  const id = `pick-${label.replace(/\s+/g, '-').toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      <select id={id} className="input h-11 w-full px-3 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a report</option>
        {reports.map((r) => (
          <option key={r.id} value={r.id}>
            {(r.contract?.symbol ? `${r.contract.symbol} · ` : '') + r.address.slice(0, 10) + '…' + r.address.slice(-4)} · {new Date(r.startedAt).toLocaleDateString()}
          </option>
        ))}
      </select>
    </div>
  );
}

function Diff({ a, b }: { a: Investigation; b: Investigation }) {
  const rows: { label: string; left: string; right: string; differs: boolean }[] = [];
  const add = (label: string, l: string, r: string) => rows.push({ label, left: l, right: r, differs: l !== r });

  add('Name', a.contract?.name ?? '—', b.contract?.name ?? '—');
  add('Score', String(a.risk.score), String(b.risk.score));
  add('Rating', a.risk.rating, b.risk.rating);
  add('Checks with evidence', `${Math.round(a.risk.coverage * 100)}%`, `${Math.round(b.risk.coverage * 100)}%`);
  add('Owner', a.contract?.owner ? shortZero(a.contract.owner) : 'Not exposed', b.contract?.owner ? shortZero(b.contract.owner) : 'Not exposed');
  add('Paused', yn(a.contract?.paused), yn(b.contract?.paused));
  add('Upgradeable proxy', yn(a.contract?.isProxy), yn(b.contract?.isProxy));
  add('Total supply', supply(a), supply(b));
  add('Liquidity pools', String(a.liquidity?.pools.length ?? 0), String(b.liquidity?.pools.length ?? 0));
  add('Privileged functions', String(a.contract?.detectedPrivileges.length ?? 0), String(b.contract?.detectedPrivileges.length ?? 0));

  const titlesA = new Set(a.findings.filter((f) => f.status !== 'Unavailable').map((f) => f.title));
  const titlesB = new Set(b.findings.filter((f) => f.status !== 'Unavailable').map((f) => f.title));
  const onlyA = [...titlesA].filter((t) => !titlesB.has(t));
  const onlyB = [...titlesB].filter((t) => !titlesA.has(t));

  return (
    <div className="space-y-12">
      <section aria-labelledby="table-h">
        <SectionTitle>
          <span id="table-h">Side by side</span>
        </SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pr-4 font-normal">Measure</th>
                <th className="py-2 pr-4 font-normal">{a.contract?.symbol ?? shortZero(a.address)}</th>
                <th className="py-2 font-normal">{b.contract?.symbol ?? shortZero(b.address)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-line last:border-0">
                  <td className="py-3 pr-4 text-muted">{r.label}</td>
                  <td className={`py-3 pr-4 tabular-nums ${r.differs ? 'text-text' : ''}`}>{r.left}</td>
                  <td className={`py-3 tabular-nums ${r.differs ? 'text-text' : ''}`}>{r.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <RatingBadge rating={a.risk.rating} />
          <RatingBadge rating={b.risk.rating} />
        </div>
      </section>

      <section aria-labelledby="diff-h">
        <SectionTitle>
          <span id="diff-h">Findings that differ</span>
        </SectionTitle>
        {onlyA.length === 0 && onlyB.length === 0 ? (
          <p className="text-sm text-muted">Both reports have the same set of findings.</p>
        ) : (
          <div className="grid gap-8 sm:grid-cols-2">
            <FindingList heading={a.contract?.symbol ?? 'First report'} items={onlyA} />
            <FindingList heading={b.contract?.symbol ?? 'Second report'} items={onlyB} />
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link to={`/investigations/${a.id}`} className="btn btn-secondary">Open first report</Link>
        <Link to={`/investigations/${b.id}`} className="btn btn-secondary">Open second report</Link>
      </div>
    </div>
  );
}

function FindingList({ heading, items }: { heading: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">Only in {heading}</h3>
      {items.length ? (
        <ul className="space-y-2 text-sm text-muted">{items.map((t) => <li key={t}>{t}</li>)}</ul>
      ) : (
        <p className="text-sm text-muted">None.</p>
      )}
    </div>
  );
}

function yn(v: boolean | undefined) {
  return v === undefined ? 'Not exposed' : v ? 'Yes' : 'No';
}

function shortZero(a: string) {
  return a === '0x0000000000000000000000000000000000000000' ? 'Renounced' : `${a.slice(0, 8)}…${a.slice(-4)}`;
}

function supply(inv: Investigation) {
  const c = inv.contract;
  if (!c?.totalSupply || c.decimals === undefined) return 'Not exposed';
  return formatAmount(c.totalSupply, c.decimals, 0);
}
