import type { Network } from './types';

export const AVALANCHE_CHAIN_ID = 43114;

export const DEFAULT_RPC: Record<Network, string> = {
  avalanche: 'https://api.avax.network/ext/bc/C/rpc',
  solana: 'https://api.mainnet-beta.solana.com',
};

/** Known DEX factories and WAVAX on Avalanche C-Chain, used to look up liquidity pairs. */
export const WAVAX = '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7';
export const DEX_FACTORIES = [
  { name: 'Trader Joe v1', address: '0x9Ad6C38BE94206cA50bb0d90783181662f0Cfa10' },
  { name: 'Pangolin', address: '0xefa94DE7a4656D787667C749f7E1223D71E9FD88' },
] as const;

const RPC_KEY = 'chainwitness.rpc';

export type RpcOverrides = Partial<Record<Network, string>>;

export function loadRpcOverrides(): RpcOverrides {
  try {
    return JSON.parse(localStorage.getItem(RPC_KEY) ?? '{}') as RpcOverrides;
  } catch {
    return {};
  }
}

export function saveRpcOverrides(o: RpcOverrides) {
  localStorage.setItem(RPC_KEY, JSON.stringify(o));
}

/**
 * Resolves the RPC endpoint. A user override wins. Otherwise Solana goes through the
 * backend proxy (/api/rpc/solana), because public Solana endpoints reject browser origins.
 * Node (tests and scripts) has no window, so it uses the public default directly.
 */
export function rpcFor(network: Network, override?: string): string {
  const custom = (override && override.trim()) || loadRpcOverrides()[network];
  if (custom) return custom;
  if (network === 'solana' && typeof window !== 'undefined') return `${window.location.origin}/api/rpc/solana`;
  return DEFAULT_RPC[network];
}

export function isValidRpcUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
