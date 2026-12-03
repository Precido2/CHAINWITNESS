import type { Address, PublicClient } from 'viem';
import { DEX_FACTORIES, WAVAX } from '../chains';
import type { WalletIntel, WalletTx } from '../types';

export const WALLET_SCAN_BLOCKS = 100;

const KNOWN_CONTRACTS: Record<string, string> = {
  [WAVAX.toLowerCase()]: 'Wrapped AVAX (WAVAX)',
  ...Object.fromEntries(DEX_FACTORIES.map((f) => [f.address.toLowerCase(), f.name])),
};

/**
 * Scans the most recent blocks for native-AVAX transactions touching `address`.
 * Public RPC gives no address index, so history beyond the window is NOT covered.
 */
export async function scanWallet(client: PublicClient, address: Address, blocks = WALLET_SCAN_BLOCKS, onProgress?: (n: number, total: number) => void): Promise<WalletIntel> {
  const [balance, nonce, head] = await Promise.all([
    client.getBalance({ address }),
    client.getTransactionCount({ address }),
    client.getBlockNumber(),
  ]);
  const from = head > BigInt(blocks) ? head - BigInt(blocks) + 1n : 0n;
  const txs: WalletTx[] = [];
  const me = address.toLowerCase();
  const total = Number(head - from + 1n);
  let done = 0;

  // Fetch in small parallel batches to stay within public RPC limits.
  for (let start = from; start <= head; start += 5n) {
    const batch: bigint[] = [];
    for (let b = start; b < start + 5n && b <= head; b++) batch.push(b);
    const blocksData = await Promise.all(batch.map((n) => client.getBlock({ blockNumber: n, includeTransactions: true })));
    for (const block of blocksData) {
      for (const tx of block.transactions) {
        if (typeof tx === 'string') continue;
        const f = tx.from.toLowerCase();
        const t = tx.to?.toLowerCase() ?? null;
        if (f !== me && t !== me) continue;
        const direction: WalletTx['direction'] = f === me && t === me ? 'self' : f === me ? 'out' : 'in';
        txs.push({ hash: tx.hash, from: tx.from, to: tx.to ?? null, valueNative: (Number(tx.value) / 1e18).toString(), blockNumber: Number(block.number), direction });
      }
    }
    done += batch.length;
    onProgress?.(done, total);
  }

  const incoming = txs.filter((t) => t.direction === 'in' && Number(t.valueNative) > 0);
  const fundingSource = incoming.length ? incoming[0].from : undefined;

  // Check whether any counterparty in the window is a known contract. Only real txs are reported.
  const counterparties = [...new Set(txs.map((t) => (t.direction === 'out' ? t.to : t.from)).filter(Boolean) as string[])];
  const knownContractsTouched: string[] = [];
  for (const cp of counterparties.slice(0, 40)) {
    const label = KNOWN_CONTRACTS[cp.toLowerCase()];
    if (label) knownContractsTouched.push(`${label} (${cp})`);
  }

  return {
    balanceNative: (Number(balance) / 1e18).toString(),
    nonce,
    blocksScanned: total,
    scanFromBlock: Number(from),
    transactions: txs.sort((a, b) => b.blockNumber - a.blockNumber),
    fundingSource,
    knownContractsTouched,
  };
}
