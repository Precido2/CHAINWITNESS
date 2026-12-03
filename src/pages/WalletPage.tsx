import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, Network as NetworkIcon, Search } from 'lucide-react';
import RelationshipGraph from '../components/RelationshipGraph';
import RpcSettings from '../components/RpcSettings';
import { Card, EmptyState, ErrorBanner, KV, SectionTitle, Spinner, StatusBadge } from '../components/ui';
import { avalancheClient, errorText } from '../lib/avalanche/client';
import { scanWallet } from '../lib/avalanche/wallet';
import { analyseSolana } from '../lib/solana/inspect';
import { rpcFor } from '../lib/chains';
import { detectNetwork, shortAddress } from '../lib/validate';
import type { Address } from 'viem';
import type { Network, WalletIntel } from '../lib/types';

type LoadState =
  | { kind: 'idle' }
  | { kind: 'loading'; progress?: string }
  | { kind: 'error'; message: string }
  | { kind: 'contract'; message: string }
  | { kind: 'ready'; wallet: WalletIntel | null; solanaNote?: string };

export default function WalletPage() {
  const params = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>({ kind: 'idle' });
  const [reloadKey, setReloadKey] = useState(0);
  const network = (params.network as Network | undefined) ?? undefined;
  const address = params.address;

  useEffect(() => {
    if (!network || !address) return;
    let cancelled = false;
    setState({ kind: 'loading' });

    (async () => {
      try {
        const rpc = rpcFor(network);
        if (network === 'avalanche') {
          const client = avalancheClient(rpc);
          const code = await client.getCode({ address: address as Address });
          if (cancelled) return;
          if (code && code !== '0x') {
            setState({ kind: 'contract', message: 'This is a contract, not a wallet. Use the investigation report instead.' });
            return;
          }
          const wallet = await scanWallet(client, address as Address, 100, (n, t) => {
            if (!cancelled) setState({ kind: 'loading', progress: `Scanning block ${n} of ${t}` });
          });
          if (!cancelled) setState({ kind: 'ready', wallet });
        } else {
          const s = await analyseSolana(rpc, address);
          if (cancelled) return;
          if (s.addressType !== 'Wallet' && s.addressType !== 'Account') {
            setState({ kind: 'contract', message: `This Solana address is a ${s.addressType.toLowerCase()}. Use the investigation report for token details.` });
            return;
          }
          setState({
            kind: 'ready',
            wallet: s.wallet ?? null,
            solanaNote: 'Solana graph needs parsed transaction details, which this version does not fetch. Only the 25 most recent signatures are listed.',
          });
        }
      } catch (e) {
        if (!cancelled) setState({ kind: 'error', message: errorText(e) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [network, address, reloadKey]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const check = detectNetwork(query, 'avalanche');
    if (!check.ok) return setFormError(check.error);
    navigate(`/wallet/${check.network}/${query.trim().toLowerCase().startsWith('0x') ? query.trim().toLowerCase() : query.trim()}`);
  }

  const search = (
    <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-3" aria-label="Look up a wallet">
      <div className="relative flex-1">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <label htmlFor="wallet-q" className="sr-only">Wallet address</label>
        <input id="wallet-q" className="input w-full pl-10 pr-3 py-2.5 mono text-sm" placeholder="0x… or Solana wallet" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <button type="submit" disabled={!query.trim()} className="btn-primary px-5 py-2.5 text-sm">Look up</button>
    </form>
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Wallet Intelligence</h1>
        <p className="text-muted text-sm mt-1">Balances, recent transactions and counterparties, read live from public RPC.</p>
      </header>

      <Card>
        {search}
        {formError && <p className="text-xs text-bad mt-2">{formError}</p>}
        <div className="mt-3"><RpcSettings network={network ?? 'avalanche'} onChange={() => setReloadKey((k) => k + 1)} /></div>
      </Card>

      {!network || !address ? (
        <Card>
          <EmptyState icon={<NetworkIcon size={22} />} title="No wallet selected">Enter an address above. You can also start from an investigation report.</EmptyState>
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">Wallet</span>
            <code className="mono text-xs break-all">{address}</code>
            <span className="text-xs text-muted">· {network === 'avalanche' ? 'Avalanche' : 'Solana'}</span>
          </div>

          {state.kind === 'loading' && (
            <Card><div className="flex items-center gap-3 text-sm text-muted py-6 justify-center"><Spinner /> {state.progress ?? 'Loading wallet data…'}</div></Card>
          )}
          {state.kind === 'error' && <ErrorBanner message={`Could not load this wallet: ${state.message}. Check the RPC endpoint and try again.`} />}
          {state.kind === 'contract' && (
            <Card><EmptyState icon={<NetworkIcon size={22} />} title="Not a wallet" action={<Link to="/" className="btn-ghost px-4 py-2 text-sm">Investigate it instead</Link>}>{state.message}</EmptyState></Card>
          )}
          {state.kind === 'ready' && <WalletView wallet={state.wallet} network={network} address={address} solanaNote={state.solanaNote} />}
        </>
      )}
    </div>
  );
}

function WalletView({ wallet, network, address, solanaNote }: { wallet: WalletIntel | null; network: Network; address: string; solanaNote?: string }) {
  const unit = network === 'avalanche' ? 'AVAX' : 'SOL';
  const explorerTx = (hash: string) => (network === 'avalanche' ? `https://snowtrace.io/tx/${hash}` : `https://solscan.io/tx/${hash}`);
  if (!wallet) return <Card><EmptyState icon={<NetworkIcon size={22} />} title="No wallet data">The RPC returned no balance or history for this address.</EmptyState></Card>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <KV label={`Balance (${unit})`} value={<span className="text-2xl font-semibold">{Number(wallet.balanceNative).toFixed(4)}</span>} />
        </Card>
        <Card>
          <KV label={network === 'avalanche' ? 'Nonce (sent txs)' : 'Recent signatures'} value={<span className="text-2xl font-semibold">{network === 'avalanche' ? wallet.nonce : wallet.transactions.length}</span>} />
        </Card>
        <Card>
          <KV label="Scanned window" value={network === 'avalanche' ? `${wallet.blocksScanned} blocks (from ${wallet.scanFromBlock})` : 'Last 25 signatures'} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Funding trail</SectionTitle>
          {wallet.fundingSource ? (
            <div className="space-y-2 text-sm">
              <p className="text-muted text-xs">Earliest inbound AVAX transfer <em>inside the scanned window</em>. The true first funder may be older.</p>
              <div className="mono break-all rounded-lg border border-line bg-bg2 p-3 text-xs">{wallet.fundingSource}</div>
              <StatusBadge status="Verified" />
            </div>
          ) : (
            <p className="text-sm text-muted">{network === 'avalanche' ? 'No inbound native transfer found in the scanned window.' : 'Funding trail is not derived for Solana in this version.'}</p>
          )}
        </Card>
        <Card>
          <SectionTitle>Known contract interactions</SectionTitle>
          {wallet.knownContractsTouched.length ? (
            <ul className="space-y-1.5 text-sm">{wallet.knownContractsTouched.map((k) => <li key={k} className="mono text-xs break-all">{k}</li>)}</ul>
          ) : <p className="text-sm text-muted">No interactions with the known contracts list (WAVAX, Trader Joe v1, Pangolin) in the scanned window.</p>}
        </Card>
      </div>

      <Card>
        <SectionTitle>Token transfers</SectionTitle>
        <p className="text-sm text-muted">Not available. Token transfer history needs an explorer index or log scan that public RPC cannot provide reliably. This section is intentionally empty rather than estimated.</p>
        <div className="mt-2"><StatusBadge status="Unavailable" /></div>
      </Card>

      <Card>
        <SectionTitle>Transactions</SectionTitle>
        {wallet.transactions.length === 0 ? (
          <EmptyState icon={<NetworkIcon size={22} />} title="No transactions in the scanned window">
            {network === 'avalanche' ? `No native transfers touched this address in the last ${wallet.blocksScanned} blocks. Older history is not covered.` : 'This account has no recent signatures.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm min-w-[520px]">
              <thead className="text-[11px] uppercase tracking-wider text-muted text-left">
                <tr><th className="px-2 py-2 font-medium">Hash</th><th className="px-2 py-2 font-medium">Direction</th><th className="px-2 py-2 font-medium">Counterparty</th><th className="px-2 py-2 font-medium text-right">Value</th><th className="px-2 py-2 font-medium text-right">Block</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {wallet.transactions.slice(0, 50).map((t) => (
                  <tr key={t.hash} className="hover:bg-white/[0.02]">
                    <td className="px-2 py-2 mono text-xs"><a href={explorerTx(t.hash)} target="_blank" rel="noreferrer" className="hover:text-accent inline-flex items-center gap-1">{shortAddress(t.hash)} <ExternalLink size={11} /></a></td>
                    <td className="px-2 py-2 text-xs">{t.direction === 'in' ? 'In' : t.direction === 'out' ? 'Out' : t.direction === 'self' ? 'Self/Program' : ''}</td>
                    <td className="px-2 py-2 mono text-xs">{t.direction === 'in' ? shortAddress(t.from) : t.to ? shortAddress(t.to) : '—'}</td>
                    <td className="px-2 py-2 mono text-xs text-right">{network === 'avalanche' ? `${Number(t.valueNative).toFixed(4)}` : '—'}</td>
                    <td className="px-2 py-2 mono text-xs text-right">{t.blockNumber || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>Relationship graph</SectionTitle>
        {solanaNote && network === 'solana' ? <p className="text-sm text-muted">{solanaNote}</p> : <RelationshipGraph centre={address} txs={wallet.transactions} />}
        <p className="text-[11px] text-muted mt-3">Every edge is backed by a real native transfer in the scanned window. No edges are inferred.</p>
      </Card>
    </div>
  );
}
