import { createPublicClient, http, type PublicClient } from 'viem';
import { avalanche } from 'viem/chains';

export function avalancheClient(rpcUrl: string): PublicClient {
  return createPublicClient({ chain: avalanche, transport: http(rpcUrl, { timeout: 15_000, retryCount: 1 }) });
}

/** Distinguishes "function not implemented / reverted" (absence of evidence) from RPC/network failure. */
export function isRevert(err: unknown): boolean {
  const e = err as { name?: string; message?: string } | undefined;
  const name = e?.name ?? '';
  const msg = e?.message ?? '';
  return /Revert|ZeroData|ExecutionError/i.test(name) || /reverted|execution reverted/i.test(msg);
}

export function errorText(err: unknown): string {
  const e = err as { shortMessage?: string; message?: string } | undefined;
  return (e?.shortMessage ?? e?.message ?? 'unknown error').split('\n')[0].slice(0, 200);
}
