import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bookmark, Search, Wallet as WalletIcon } from 'lucide-react';
import RelationshipGraph from '../components/RelationshipGraph';
import { EmptyState, ErrorBanner, KV, SectionTitle, Spinner } from '../components/ui';
import { avalancheClient, errorText } from '../lib/avalanche/client';
import { scanWallet } from '../lib/avalanche/wallet';
import { activeRpc } from '../lib/chains';
import { friendlyChainError } from '../lib/api';
import { classifyInput, shortAddress, normaliseAddress } from '../lib/validate';
import { addToWatchlist, isWatched, removeFromWatchlist } from '../lib/storage';
import { formatAmount } from '../lib/format';
import type { Address } from 'viem';
import type { WalletIntel } from '../lib/types';

type LoadState =
  | { kind: 'idle' }
  | { kind: 'loading'; progress?: string }
  | { kind: 'error'; message: string }
  | { kind: 'contract' }
  | { kind: 'ready'; wallet: WalletIntel };

export default function WalletPage() {
  const { address } = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>({ kind: 'idle' });
  const [watched, setWatched] = useState(() => (address ? isWatched(address) : false));

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    setState({ kind: 'loading' });
    setWatched(isWatched(address));

    (async () => {
      try {
        const client = avalancheClient(activeRpc());
        const code = await client.getCode({ address: address as Address });
        if (cancelled) return;
        if (code && code !== '0x') {
          setState({ kind: 'contract' });
          return;
        }
        const wallet = await scanWallet(client, address as Address, 100, (n, t) => {
          if (!cancelled) setState({ kind: 'loading', progress: `Scanning block ${n} of ${t}` });
        });
        if (!cancelled) setState({ kind: 'ready', wallet });
      } catch (e) {
        if (!cancelled) setState({ kind: 'error', message: friendlyChainError(errorText(e)) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [address]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const check = classifyInput(query);
    if (!check.ok || check.kind !== 'address') {
      setFormError(check.ok ? 'Enter a wallet address, not a transaction hash.' : check.error);
      return;
    }
    navigate(`/wallet/${normaliseAddress(query)}`);
  }

  function toggleWatch() {
    if (!address) return;
    if (watched) removeFromWatchlist(address);
    else addToWatchlist(address);
    setWatched(!watched);
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">Wallet activity</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Balance, recent transfers and counterparties for an Avalanche wallet. Only the most recent blocks are checked.
          </p>
        </div>
        {address && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={toggleWatch}>
              <Bookmark size={15} /> {watched ? 'Watching' : 'Watch'}
            </button>
            <Link to={`/?q=${address}`} className="btn btn-primary">Investigate</Link>
          </div>
        )}
      </header>

      <form onSubmit={onSubmit} aria-label="Look up a wallet" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="wallet-q" className="sr-only">Wallet address</label>
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="wallet-q"
            className="input mono h-11 w-full pl-10 pr-3 text-sm"
            placeholder="0x…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            spellCheck={false}
            autoComplete="off"
          />
        </div>
        <button type="submit" disabled={!query.trim()} className="btn btn-secondary h-11">Look up</button>
      </form>
      {formError && <p role="alert" className="text-sm text-warn">{formError}</p>}

      {!address ? (
        <EmptyState icon={<WalletIcon size={22} />} title="No wallet selected">
          Enter an address above, or open one from a report.
        </EmptyState>
      ) : (
        <>
          <p className="mono break-all text-sm text-muted">{address}</p>
          {state.kind === 'loading' && (
            <div className="flex items-center gap-3 py-10 text-sm text-muted" role="status">
              <Spinner /> {state.progress ?? 'Loading wallet activity'}
            </div>
          )}
          {state.kind === 'error' && <ErrorBanner message={state.message} />}
          {state.kind === 'contract' && (
            <EmptyState title="This is a contract, not a wallet" action={<Link to={`/?q=${address}`} className="btn btn-secondary">Investigate the contract</Link>}>
              Contracts are reported on the investigation page.
            </EmptyState>
          )}
          {state.kind === 'ready' && <WalletView wallet={state.wallet} address={address} />}
        </>
      )}
    </div>
  );
}

function WalletView({ wallet, address }: { wallet: WalletIntel; address: string }) {
  return (
    <div className="space-y-12">
      <dl className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
        <div className="bg-card p-5">
          <dt className="text-xs text-muted">Balance</dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums">{Number(wallet.balanceNative).toFixed(4)} <span className="text-base text-muted">AVAX</span></dd>
        </div>
        <div className="bg-card p-5">
          <dt className="text-xs text-muted">Transactions sent</dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums">{wallet.nonce}</dd>
        </div>
        <div className="bg-card p-5">
          <dt className="text-xs text-muted">Recent transfers</dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums">{wallet.transactions.length}</dd>
          <dd className="mt-1 text-xs text-muted">in the last {wallet.blocksScanned} blocks</dd>
        </div>
      </dl>

      <div className="grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="funding-h">
          <SectionTitle>
            <span id="funding-h">Funding source</span>
          </SectionTitle>
          {wallet.fundingSource ? (
            <div className="space-y-3">
              <p className="text-sm text-muted">
                The first incoming AVAX transfer in the checked blocks. The true first funder may be older.
              </p>
              <div className="mono break-all rounded-md border border-line bg-surface p-3 text-sm">{wallet.fundingSource}</div>
              <Link to={`/?q=${wallet.fundingSource}`} className="inline-block text-sm text-accent hover:underline">Investigate this address</Link>
            </div>
          ) : (
            <p className="text-sm text-muted">No incoming AVAX transfer was found in the checked blocks.</p>
          )}
        </section>

        <section aria-labelledby="known-h">
          <SectionTitle>
            <span id="known-h">Known contracts used</span>
          </SectionTitle>
          {wallet.knownContractsTouched.length ? (
            <ul className="space-y-2 text-sm">
              {wallet.knownContractsTouched.map((k) => <li key={k} className="mono break-all text-xs">{k}</li>)}
            </ul>
          ) : (
            <p className="text-sm text-muted">No interactions with the known contracts in the checked blocks.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="tokens-h">
        <SectionTitle>
          <span id="tokens-h">Token transfers</span>
        </SectionTitle>
        <p className="text-sm text-muted">
          Not shown. Token transfer history needs an indexed history, which this version does not have, so no partial list is displayed.
        </p>
      </section>

      <section aria-labelledby="tx-h">
        <SectionTitle>
          <span id="tx-h">Transfers</span>
        </SectionTitle>
        {wallet.transactions.length === 0 ? (
          <EmptyState title="No transfers in the checked blocks">
            No native AVAX transfers involved this address in the last {wallet.blocksScanned} blocks.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-normal">Transaction</th>
                  <th className="py-2 pr-4 font-normal">Direction</th>
                  <th className="py-2 pr-4 font-normal">Counterparty</th>
                  <th className="py-2 pr-4 text-right font-normal">Value</th>
                  <th className="py-2 text-right font-normal">Block</th>
                </tr>
              </thead>
              <tbody>
                {wallet.transactions.slice(0, 50).map((t) => (
                  <tr key={t.hash} className="border-b border-line last:border-0 hover:bg-white/[0.02]">
                    <td className="py-3 pr-4">
                      <Link to={`/transactions/${t.hash}`} className="mono text-xs text-accent hover:underline">{shortAddress(t.hash)}</Link>
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted">{t.direction === 'in' ? 'Received' : t.direction === 'out' ? 'Sent' : 'Self'}</td>
                    <td className="mono py-3 pr-4 text-xs">{t.direction === 'in' ? shortAddress(t.from) : t.to ? shortAddress(t.to) : '—'}</td>
                    <td className="mono py-3 pr-4 text-right text-xs tabular-nums">{formatAmount(BigInt(Math.round(Number(t.valueNative) * 1e18)), 18, 4)}</td>
                    <td className="mono py-3 text-right text-xs tabular-nums">{t.blockNumber.toLocaleString('en-US')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="graph-h">
        <SectionTitle>
          <span id="graph-h">Counterparties</span>
        </SectionTitle>
        <RelationshipGraph centre={address} txs={wallet.transactions} />
        <p className="mt-3 text-xs text-muted">Each line is a transfer seen in the checked blocks.</p>
      </section>

      <KV label="Address" value={address} mono />
    </div>
  );
}
