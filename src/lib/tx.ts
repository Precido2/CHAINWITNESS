import { formatUnits, toFunctionSelector, type Hex } from 'viem';
import { avalancheClient, errorText } from './avalanche/client';
import { activeRpc } from './chains';
import { friendlyChainError } from './api';
import type { TransactionReport } from './types';

/** Common method signatures. A selector is named only when it matches exactly; otherwise it is left unnamed. */
const KNOWN_SIGNATURES = [
  'transfer(address,uint256)',
  'approve(address,uint256)',
  'transferFrom(address,address,uint256)',
  'mint(address,uint256)',
  'burn(uint256)',
  'pause()',
  'unpause()',
  'transferOwnership(address)',
  'renounceOwnership()',
  'upgradeTo(address)',
  'upgradeToAndCall(address,bytes)',
  'deposit()',
  'withdraw(uint256)',
  'swapExactTokensForTokens(uint256,uint256,address[],address,uint256)',
  'swapExactAVAXForTokens(uint256,address[],address,uint256)',
];
const KNOWN_METHODS: Record<string, string> = Object.fromEntries(
  KNOWN_SIGNATURES.map((sig) => [toFunctionSelector(sig).toLowerCase(), sig]),
);

export async function investigateTransaction(hash: string): Promise<TransactionReport> {
  const client = avalancheClient(activeRpc());
  const h = hash as Hex;
  let tx: Awaited<ReturnType<typeof client.getTransaction>>;
  let receipt: Awaited<ReturnType<typeof client.getTransactionReceipt>> | null = null;
  try {
    tx = await client.getTransaction({ hash: h });
  } catch (e) {
    const msg = errorText(e);
    if (/not found|could not be found/i.test(msg)) throw new Error('No transaction with this hash was found on Avalanche C-Chain.');
    throw new Error(friendlyChainError(msg));
  }
  try {
    receipt = await client.getTransactionReceipt({ hash: h });
  } catch {
    receipt = null; // still pending or not indexed yet
  }

  const block = receipt ? await client.getBlock({ blockNumber: receipt.blockNumber }).catch(() => null) : null;
  const to = tx.to ?? null;
  const toCode = to ? await client.getCode({ address: to }).catch(() => undefined) : undefined;
  const selector = tx.input.length >= 10 ? tx.input.slice(0, 10).toLowerCase() : undefined;
  const fee = receipt ? receipt.gasUsed * (receipt.effectiveGasPrice ?? tx.gasPrice ?? 0n) : undefined;

  return {
    hash,
    status: !receipt ? 'Pending' : receipt.status === 'success' ? 'Success' : 'Reverted',
    blockNumber: receipt ? Number(receipt.blockNumber) : undefined,
    timestamp: block ? new Date(Number(block.timestamp) * 1000).toISOString() : undefined,
    from: tx.from.toLowerCase(),
    to: to ? to.toLowerCase() : null,
    createdContract: receipt?.contractAddress ?? undefined,
    valueAvax: formatUnits(tx.value, 18),
    feeAvax: fee !== undefined ? formatUnits(fee, 18) : undefined,
    gasUsed: receipt?.gasUsed.toString(),
    method: selector ? KNOWN_METHODS[selector] : undefined,
    selector,
    inputBytes: Math.max(0, (tx.input.length - 2) / 2),
    toIsContract: !!toCode && toCode !== '0x',
    checkedAt: new Date().toISOString(),
  };
}
