import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Download } from 'lucide-react';
import { EmptyState, ErrorBanner, KV, SectionTitle, Spinner } from '../components/ui';
import { investigateTransaction } from '../lib/tx';
import { downloadText, transactionText } from '../lib/report';
import { shortHash } from '../lib/validate';
import type { TransactionReport } from '../lib/types';

export default function TransactionPage() {
  const { hash = '' } = useParams();
  const [tx, setTx] = useState<TransactionReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    investigateTransaction(hash)
      .then((r) => live && setTx(r))
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [hash]);

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-muted" role="status">
        <Spinner /> Reading the transaction
      </div>
    );
  }
  if (error || !tx) {
    return (
      <div className="space-y-6">
        <Title hash={hash} />
        <ErrorBanner message={error ?? 'The transaction could not be loaded.'} />
        <Link to="/" className="btn btn-secondary">Back to search</Link>
      </div>
    );
  }

  const statusTone = tx.status === 'Success' ? 'text-ok' : tx.status === 'Reverted' ? 'text-bad' : 'text-warn';

  async function copyHash() {
    try {
      await navigator.clipboard.writeText(tx!.hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className={`text-sm font-medium ${statusTone}`}>{tx.status === 'Success' ? 'Succeeded' : tx.status === 'Reverted' ? 'Reverted' : 'Pending'}</div>
          <Title hash={tx.hash} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={copyHash}>
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy hash'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => downloadText(`chainwitness-tx-${tx.hash.slice(0, 10)}.txt`, transactionText(tx))}>
            <Download size={15} /> Download
          </button>
        </div>
      </header>

      <section aria-labelledby="tx-details">
        <SectionTitle>
          <span id="tx-details">Details</span>
        </SectionTitle>
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <KV label="Block" value={tx.blockNumber !== undefined ? tx.blockNumber.toLocaleString('en-US') : 'Not yet included'} mono />
          <KV label="Time (UTC)" value={tx.timestamp ? new Date(tx.timestamp).toUTCString() : 'Unknown'} />
          <KV label="Value" value={`${tx.valueAvax} AVAX`} mono />
          <KV label="Fee" value={tx.feeAvax ? `${tx.feeAvax} AVAX` : 'Unknown'} mono />
          <KV label="Gas used" value={tx.gasUsed ?? 'Unknown'} mono />
          <KV label="Method" value={tx.method ?? (tx.selector ? `Unnamed call (${tx.selector})` : 'Plain transfer')} />
          <KV label="Input data" value={`${tx.inputBytes} bytes`} />
        </dl>
      </section>

      <section aria-labelledby="parties">
        <SectionTitle>
          <span id="parties">Parties</span>
        </SectionTitle>
        <ul className="divide-y divide-line border-y border-line">
          <Party label="Sender" address={tx.from} />
          <Party label="Recipient" address={tx.to} fallback={tx.createdContract ? `New contract ${tx.createdContract}` : 'Contract creation'} isContract={tx.toIsContract} />
          {tx.createdContract && <Party label="Created contract" address={tx.createdContract} />}
        </ul>
      </section>

      {!tx.to && !tx.createdContract && (
        <EmptyState title="No recipient">This transaction did not name a recipient.</EmptyState>
      )}
    </div>
  );
}

function Title({ hash }: { hash: string }) {
  return (
    <h1 className="mt-2 break-all text-2xl font-semibold tracking-tight sm:text-3xl" title={hash}>
      <span className="mono text-xl sm:text-2xl">{shortHash(hash)}</span>
      <span className="sr-only"> {hash}</span>
    </h1>
  );
}

function Party({ label, address, fallback, isContract }: { label: string; address: string | null; fallback?: string; isContract?: boolean }) {
  return (
    <li className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-xs text-muted">{label}{isContract ? ' · contract' : ''}</div>
        {address ? (
          <div className="mono mt-1 break-all text-sm">{address}</div>
        ) : (
          <div className="mt-1 text-sm">{fallback}</div>
        )}
      </div>
      {address && (
        <Link to={`/?q=${address}`} className="shrink-0 text-sm text-accent hover:underline">
          Investigate
        </Link>
      )}
    </li>
  );
}

