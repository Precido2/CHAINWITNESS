import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiAvailable, API_MISSING_MESSAGE } from '../lib/api';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Circle, X } from 'lucide-react';
import RpcSettings from '../components/RpcSettings';
import { DemoTag, EmptyState, ErrorBanner, RatingBadge, SectionTitle, SeverityText, Spinner, StatusBadge } from '../components/ui';
import { investigate, type StepUpdate } from '../lib/investigate';
import { detectNetwork, shortAddress } from '../lib/validate';
import { loadInvestigations, saveInvestigation } from '../lib/storage';
import { DEMO_INVESTIGATION } from '../lib/demo';
import type { Investigation, Network } from '../lib/types';

export default function Dashboard() {
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [network, setNetwork] = useState<Network>('avalanche');
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<StepUpdate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [history] = useState<Investigation[]>(() => loadInvestigations());
  const [apiUp, setApiUp] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    apiAvailable().then((r) => live && setApiUp(r.ok));
    return () => {
      live = false;
    };
  }, []);

  const latest = history[0];
  const latestFindings = useMemo(() => {
    if (!latest) return [];
    const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 } as const;
    return latest.findings
      .filter((f) => f.status !== 'Unavailable')
      .sort((a, b) => order[a.severity] - order[b.severity])
      .slice(0, 5);
  }, [latest]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const check = detectNetwork(address, network);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    let target = network;
    if (check.network !== network) {
      target = check.network;
      setNetwork(check.network);
      setNotice(`This is a ${check.network === 'solana' ? 'Solana' : 'Avalanche'} address. The network was switched to match.`);
    }
    setRunning(true);
    setSteps([]);
    try {
      const inv = await investigate(target, address, {
        onStep: (s) =>
          setSteps((prev) => {
            if (s.label.startsWith('Scanning block')) return [...prev.filter((p) => !p.label.startsWith('Scanning block')), s];
            return [...prev.filter((p) => p.label !== s.label), s];
          }),
      });
      saveInvestigation(inv);
      navigate(`/investigations/${inv.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-10">
        <section aria-labelledby="start-heading">
          <h1 id="start-heading" className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">Investigate an address</h1>
          {apiUp === false && (
            <div role="status" className="mt-5 rounded-md border border-warn/40 bg-warn/5 px-4 py-3 text-sm">
              <div className="font-medium text-text">API offline</div>
              <p className="mt-1 text-muted">{API_MISSING_MESSAGE}</p>
            </div>
          )}
          <p className="mt-1.5 text-sm text-muted">
            Enter a token, contract or wallet. Checks run against public chain data, and each result shows its source and status.
          </p>

          <form onSubmit={onSubmit} className="mt-6" aria-label="Start an investigation">
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-0">
              <label htmlFor="address" className="sr-only">Address</label>
              <input
                id="address"
                className="input mono h-11 w-full min-w-0 px-3.5 text-sm sm:flex-1 sm:rounded-r-none"
                placeholder="0x… or Solana address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={running}
              />
              <div className="flex gap-2 sm:gap-0">
                <label htmlFor="network" className="sr-only">Network</label>
                <select
                  id="network"
                  className="input h-11 w-full px-3 text-sm sm:w-auto sm:rounded-none sm:border-l-0"
                  value={network}
                  onChange={(e) => setNetwork(e.target.value as Network)}
                  disabled={running}
                >
                  <option value="avalanche">Avalanche C-Chain</option>
                  <option value="solana">Solana</option>
                </select>
                <button type="submit" disabled={running || !address.trim()} className="btn btn-primary h-11 px-5 sm:rounded-l-none">
                  {running && <Spinner />}
                  Start investigation
                </button>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <RpcSettings network={network} />
            </div>
          </form>

          {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
          {notice && <p className="mt-3 text-sm text-muted">{notice}</p>}

          {(running || steps.length > 0) && (
            <ol className="mt-6 divide-y divide-line rounded-md border border-line" aria-live="polite" aria-label="Investigation progress">
              {steps.length === 0 && (
                <li className="flex items-center gap-3 px-4 py-3 text-sm text-muted"><Spinner /> Starting</li>
              )}
              {steps.map((s) => (
                <li key={s.label} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <StepIcon status={s.status} />
                  <span className={s.status === 'running' ? 'text-text' : 'text-muted'}>{s.label}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="recent-heading">
          <SectionTitle
            aside={history.length > 0 && <Link to="/history" className="text-sm text-muted hover:text-text">All investigations</Link>}
          >
            <span id="recent-heading">Recent investigations</span>
          </SectionTitle>
          {history.length === 0 ? (
            <EmptyState title="No investigations yet">
              Results are saved in this browser only. Start one above, or open the demo report to see the format.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {history.slice(0, 5).map((i) => (
                <li key={i.id}>
                  <Link to={`/investigations/${i.id}`} className="flex items-center gap-4 py-3.5 px-1 hover:bg-white/[0.02] transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="mono text-sm truncate">{shortAddress(i.address)}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {i.network === 'avalanche' ? 'Avalanche' : 'Solana'} · {i.addressType} · {new Date(i.startedAt).toLocaleString()}
                      </div>
                    </div>
                    <RatingBadge rating={i.risk.rating} />
                    <span className="mono w-8 text-right text-sm">{i.risk.score}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {latest && (
          <section aria-labelledby="findings-heading">
            <SectionTitle>
              <span id="findings-heading">Latest findings</span>
            </SectionTitle>
            {latestFindings.length === 0 ? (
              <p className="text-sm text-muted">The latest investigation has no findings with evidence.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {latestFindings.map((f) => (
                  <li key={f.id} className="grid grid-cols-[88px_1fr] gap-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <StatusBadge status={f.status} />
                      <SeverityText severity={f.severity} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{f.title}</div>
                      <div className="mt-0.5 text-sm text-muted">{f.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <aside className="space-y-8 lg:pt-1" aria-label="Summary">
        <div>
          <div className="text-xs text-muted">Saved investigations</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{history.length}</div>
          <div className="mt-1 text-xs text-muted">
            {history.filter((h) => h.risk.rating === 'High' || h.risk.rating === 'Critical').length} rated High or Critical
          </div>
        </div>
        <div className="border-t border-line pt-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Sample report</span>
            <DemoTag />
          </div>
          <p className="mt-2 text-sm text-muted">A synthetic contract used to show the report layout. It is not real data and is never saved.</p>
          <Link to={`/investigations/${DEMO_INVESTIGATION.id}`} className="mt-3 inline-block text-sm text-accent hover:underline">
            Open sample report
          </Link>
        </div>
      </aside>
    </div>
  );
}

function StepIcon({ status }: { status: 'running' | 'done' | 'skipped' | 'failed' }) {
  if (status === 'done') return <Check size={15} className="text-ok shrink-0" aria-label="Done" />;
  if (status === 'failed') return <X size={15} className="text-bad shrink-0" aria-label="Failed" />;
  if (status === 'skipped') return <Circle size={15} className="text-muted shrink-0" aria-label="Skipped" />;
  return <Spinner />;
}
