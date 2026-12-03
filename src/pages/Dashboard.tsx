import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Loader2, Search, ShieldCheck, XCircle } from 'lucide-react';
import RpcSettings from '../components/RpcSettings';
import { Card, EmptyState, ErrorBanner, RatingBadge, SectionTitle, Spinner, StatusBadge, DemoTag, SeverityText } from '../components/ui';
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

  const latest = history[0];
  const latestFindings = useMemo(() => {
    if (!latest) return [];
    const ranked = [...latest.findings].filter((f) => f.status !== 'Unavailable');
    const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 } as const;
    return ranked.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 5);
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
      setNotice(`That address looks like a ${check.network === 'solana' ? 'Solana' : 'Avalanche'} address, so the network was switched to match.`);
    }
    setRunning(true);
    setSteps([]);
    try {
      const inv = await investigate(target, address, {
        onStep: (s) =>
          setSteps((prev) => {
            if (s.label.startsWith('Scanning blocks')) return [...prev.filter((p) => !p.label.startsWith('Scanning blocks')), s];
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
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Don't trust the token. <span className="text-accent">Investigate it.</span></h1>
        <p className="text-muted mt-2 max-w-2xl text-sm">Paste an Avalanche C-Chain or Solana address. ChainWitness reads public on-chain data, runs checks, scores risk with a visible formula and explains what it found.</p>
      </header>

      <Card glow>
        <form onSubmit={onSubmit} className="space-y-4" aria-label="Start an investigation">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <label htmlFor="address" className="sr-only">Address</label>
              <input
                id="address"
                className="input w-full pl-10 pr-3 py-3 mono text-sm"
                placeholder="0x… or Solana address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={running}
              />
            </div>
            <div className="flex gap-3">
              <label htmlFor="network" className="sr-only">Network</label>
              <select id="network" className="input px-3 py-3 text-sm" value={network} onChange={(e) => setNetwork(e.target.value as Network)} disabled={running}>
                <option value="avalanche">Avalanche C-Chain</option>
                <option value="solana">Solana</option>
              </select>
              <button type="submit" disabled={running || !address.trim()} className="btn-primary px-5 py-3 text-sm whitespace-nowrap inline-flex items-center gap-2">
                {running ? <Loader2 size={16} className="animate-spin" /> : null}
                START INVESTIGATION
              </button>
            </div>
          </div>
          <RpcSettings network={network} />
        </form>

        {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
        {notice && <p className="mt-3 text-xs text-warn">{notice}</p>}

        {(running || steps.length > 0) && (
          <ol className="mt-5 grid gap-2 sm:grid-cols-2" aria-live="polite" aria-label="Investigation progress">
            {steps.length === 0 && (
              <li className="flex items-center gap-2.5 text-sm text-muted"><Spinner /> Starting…</li>
            )}
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-2.5 text-sm rounded-lg border border-line bg-bg2 px-3 py-2">
                <StepIcon status={s.status} />
                <span className={s.status === 'running' ? 'text-text' : 'text-muted'}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <SectionTitle aside={history.length > 0 && <Link to="/history" className="text-xs text-accent hover:underline">View all</Link>}>Recent investigations</SectionTitle>
            {history.length === 0 ? (
              <EmptyState icon={<ShieldCheck size={22} />} title="No investigations yet">
                Results are stored only in this browser. Start one above, or open the demo below to see what a report looks like.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {history.slice(0, 5).map((i) => (
                  <li key={i.id}>
                    <Link to={`/investigations/${i.id}`} className="flex items-center gap-3 py-3 px-1 rounded-lg hover:bg-white/[0.03] transition-colors">
                      <div className="min-w-0 flex-1">
                        <div className="mono text-sm truncate">{shortAddress(i.address)}</div>
                        <div className="text-xs text-muted">{i.network === 'avalanche' ? 'Avalanche' : 'Solana'} · {i.addressType} · {new Date(i.startedAt).toLocaleString()}</div>
                      </div>
                      <RatingBadge rating={i.risk.rating} />
                      <span className="mono text-sm w-10 text-right">{i.risk.score}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle>Latest findings</SectionTitle>
            {!latest ? (
              <EmptyState icon={<AlertTriangle size={22} />} title="No findings yet">Findings from your latest investigation will appear here.</EmptyState>
            ) : latestFindings.length === 0 ? (
              <EmptyState icon={<AlertTriangle size={22} />} title="No evidenced findings">The latest investigation returned no findings with evidence.</EmptyState>
            ) : (
              <ul className="space-y-2.5">
                {latestFindings.map((f) => (
                  <li key={f.id} className="flex items-start gap-3 rounded-lg border border-line bg-bg2 p-3">
                    <div className="flex flex-col gap-1 min-w-[78px]"><StatusBadge status={f.status} /><SeverityText severity={f.severity} /></div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{f.title}</div>
                      <div className="text-xs text-muted mt-0.5 leading-relaxed">{f.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <SectionTitle>Totals</SectionTitle>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-3xl font-semibold mono">{history.length}</div>
                <div className="text-xs text-muted mt-1">Saved investigations</div>
              </div>
              <div>
                <div className="text-3xl font-semibold mono">{history.filter((h) => h.risk.rating === 'High' || h.risk.rating === 'Critical').length}</div>
                <div className="text-xs text-muted mt-1">High or critical</div>
              </div>
            </div>
            {history.length === 0 && <p className="text-xs text-muted mt-4">Counts show real saved investigations only. Nothing is estimated.</p>}
          </Card>

          <Card className="border-warn/30">
            <div className="flex items-center justify-between mb-3">
              <SectionTitle>Demo</SectionTitle>
              <DemoTag />
            </div>
            <p className="text-sm text-muted mb-4">A hand-written example report with a contract that has owner, mint and proxy powers. It is not real data and is never saved to history.</p>
            <Link to={`/investigations/${DEMO_INVESTIGATION.id}`} className="btn-ghost inline-flex items-center gap-2 px-3 py-2 text-sm">
              Open demo report <ArrowRight size={14} />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StepIcon({ status }: { status?: 'running' | 'done' | 'skipped' | 'failed' }) {
  if (status === 'done') return <CheckCircle2 size={16} className="text-ok shrink-0" />;
  if (status === 'failed') return <XCircle size={16} className="text-bad shrink-0" />;
  if (status === 'skipped') return <Circle size={16} className="text-muted shrink-0" />;
  if (status === 'running') return <Spinner />;
  return <Circle size={16} className="text-muted/50 shrink-0" />;
}
