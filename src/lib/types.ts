export type Network = 'avalanche';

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
  /** Optional value shown to the user, e.g. owner address or a count. */
  value?: string;
  /** Short, human-readable source notes. No raw call data. */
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
  addressType: 'EOA' | 'Contract' | 'Token' | 'Wallet';
  startedAt: string;
  finishedAt?: string;
  findings: Finding[];
  unavailable: UnavailableCheck[];
  contract?: ContractInfo;
  liquidity?: { pools: PoolInfo[]; status: Status; note: string };
  wallet?: WalletIntel;
  risk: RiskScore;
  summary: string;
  /** Private notes the user writes on their own report. Stored only in this browser. */
  notes?: string;
}

export interface TransactionReport {
  hash: string;
  status: 'Success' | 'Reverted' | 'Pending';
  blockNumber?: number;
  timestamp?: string;
  from: string;
  to: string | null;
  createdContract?: string;
  valueAvax: string;
  feeAvax?: string;
  gasUsed?: string;
  /** Known method name from a small built-in list, when the selector matches. */
  method?: string;
  selector?: string;
  inputBytes: number;
  toIsContract: boolean;
  checkedAt: string;
}

export interface WatchEntry {
  address: string;
  addedAt: string;
  lastInvestigationId?: string;
  lastScore?: number;
  lastRating?: RiskScore['rating'];
  lastCheckedAt?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** True when the reply came from the built-in evidence summary, not the model. */
  fallback?: boolean;
}
