export type Network = 'avalanche' | 'solana';

/** Evidence status. Missing data is never treated as a pass. */
export type Status = 'Verified' | 'Inferred' | 'Unavailable' | 'Failed';

export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type Category =
  | 'contract_security'
  | 'admin_privileges'
  | 'liquidity'
  | 'holder_concentration'
  | 'wallet_behaviour'
  | 'token_authority';

export interface Finding {
  id: string;
  title: string;
  /** Plain-English explanation. */
  detail: string;
  category: Category | 'classification';
  status: Status;
  severity: Severity;
  /** Optional value shown in the UI, e.g. owner address or top-holder %. */
  value?: string;
  /** Raw evidence: tx hashes, call names, account addresses, RPC method. */
  evidence: string[];
}

export interface UnavailableCheck {
  id: string;
  title: string;
  reason: string;
}

export interface ContractInfo {
  isContract: boolean;
  bytecodeSize: number;
  name?: string;
  symbol?: string;
  decimals?: number;
  totalSupply?: string;
  owner?: string;
  paused?: boolean;
  isProxy?: boolean;
  implementation?: string;
  admin?: string;
  hasDelegatecall?: boolean;
  hasSelfdestruct?: boolean;
  detectedPrivileges: string[];
}

export interface HolderInfo {
  address: string;
  balance: string;
  percent: number;
}

export interface PoolInfo {
  dex: string;
  pair: string;
  quoteToken: string;
  reserveToken: string;
  reserveQuote: string;
}

export interface WalletTx {
  hash: string;
  from: string;
  to: string | null;
  valueNative: string;
  blockNumber: number;
  direction: 'in' | 'out' | 'self';
}

export interface WalletIntel {
  balanceNative: string;
  nonce: number;
  blocksScanned: number;
  scanFromBlock: number;
  transactions: WalletTx[];
  /** Earliest incoming native transfer found in the scanned window. */
  fundingSource?: string;
  knownContractsTouched: string[];
}

export interface RiskBreakdownItem {
  category: Category;
  label: string;
  weight: number;
  points: number;
  evaluated: number;
  unavailable: number;
}

export interface RiskScore {
  score: number;
  rating: 'Low' | 'Moderate' | 'High' | 'Critical';
  coverage: number; // 0..1 share of checks that returned evidence
  breakdown: RiskBreakdownItem[];
  notes: string[];
}

export interface Investigation {
  id: string;
  kind: 'real' | 'demo';
  network: Network;
  address: string;
  addressType: 'EOA' | 'Contract' | 'Token' | 'Wallet' | 'Program' | 'Mint' | 'Account';
  rpcUrl?: string;
  startedAt: string;
  finishedAt?: string;
  findings: Finding[];
  unavailable: UnavailableCheck[];
  contract?: ContractInfo;
  holders?: { totalSupply?: string; top: HolderInfo[]; method: string; status: Status };
  liquidity?: { pools: PoolInfo[]; status: Status; note: string };
  wallet?: WalletIntel;
  risk: RiskScore;
  summary: string;
  steps: { label: string; status: 'done' | 'skipped' | 'failed' }[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** True when the reply came from deterministic fallback, not the model. */
  fallback?: boolean;
}
