export const AVALANCHE_CHAIN_ID = 43114;

/** Public default endpoint. Users can replace it in the advanced settings. */
export const DEFAULT_RPC = 'https://api.avax.network/ext/bc/C/rpc';

/** Known DEX factories and WAVAX on Avalanche C-Chain, used to look up liquidity pairs. */
export const WAVAX = '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7';
export const DEX_FACTORIES = [
  { name: 'Trader Joe v1', address: '0x9Ad6C38BE94206cA50bb0d90783181662f0Cfa10' },
  { name: 'Pangolin', address: '0xefa94DE7a4656D787667C749f7E1223D71E9FD88' },
] as const;

const RPC_KEY = 'chainwitness.rpc';

export function loadCustomRpc(): string {
  try {
    return (JSON.parse(localStorage.getItem(RPC_KEY) ?? '{}') as { url?: string }).url ?? '';
  } catch {
    return '';
  }
}

export function saveCustomRpc(url: string) {
  if (!url) localStorage.removeItem(RPC_KEY);
  else localStorage.setItem(RPC_KEY, JSON.stringify({ url }));
}

export function activeRpc(): string {
  return loadCustomRpc() || DEFAULT_RPC;
}

export function isValidRpcUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
