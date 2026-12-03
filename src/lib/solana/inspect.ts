import { Connection, PublicKey } from '@solana/web3.js';
import type { Finding, HolderInfo, Status, UnavailableCheck, WalletIntel, WalletTx, Severity } from '../types';

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const SYSTEM_PROGRAM = '11111111111111111111111111111111';

export interface SolanaAnalysis {
  addressType: 'Wallet' | 'Mint' | 'Program' | 'Account';
  findings: Finding[];
  unavailable: UnavailableCheck[];
  holders?: { totalSupply: string; top: HolderInfo[]; method: string; status: Status };
  wallet?: WalletIntel;
  summary: string;
  unavailableByCategory: Record<string, number>;
}

function sevForShare(p: number): Severity {
  if (p >= 50) return 'critical';
  if (p >= 20) return 'high';
  if (p >= 10) return 'medium';
  return 'low';
}

async function safe<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; reason: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    return { ok: false, reason: ((e as Error).message ?? 'unknown error').slice(0, 200) };
  }
}

export async function analyseSolana(rpcUrl: string, addressStr: string): Promise<SolanaAnalysis> {
  const conn = new Connection(rpcUrl, 'confirmed');
  const address = new PublicKey(addressStr);
  const findings: Finding[] = [];
  const unavailable: UnavailableCheck[] = [];

  const info = await safe(() => conn.getParsedAccountInfo(address));
  if (!info.ok) {
    throw new Error(`Solana RPC failed to return account info: ${info.reason}`);
  }
  const acc = info.value.value;
  const owner = acc?.owner.toBase58() ?? SYSTEM_PROGRAM;
  const parsed = acc && 'parsed' in acc.data ? (acc.data as { parsed: { type?: string; info: Record<string, unknown> } }).parsed : undefined;
  const isMint = (owner === TOKEN_PROGRAM || owner === TOKEN_2022_PROGRAM) && parsed?.type === 'mint';
  const isExecutable = !!acc?.executable;

  findings.push({
    id: 'account-type',
    title: `Account owner: ${owner === SYSTEM_PROGRAM ? 'System Program (wallet)' : owner}`,
    detail: isMint ? 'This is a token mint account.' : isExecutable ? 'This account is an executable program.' : owner === SYSTEM_PROGRAM ? 'Owned by the System Program, so it is a standard wallet account.' : 'Owned by a program. Account data is program-specific.',
    category: 'classification',
    status: 'Verified',
    severity: 'info',
    evidence: [`getParsedAccountInfo owner=${owner}`],
  });

  if (isMint) {
    const i = parsed!.info as {
      mintAuthority: string | null;
      freezeAuthority: string | null;
      supply: string;
      decimals: number;
    };
    const supply = i.supply;
    const mintAuth = i.mintAuthority;
    const freezeAuth = i.freezeAuthority;

    findings.push(
      mintAuth
        ? { id: 'mint-auth', title: 'Mint authority active', detail: 'Someone can mint new tokens, which dilutes holders. Check whether this is a multisig or a single key.', category: 'token_authority', status: 'Verified', severity: 'high', value: mintAuth, evidence: ['mint.mintAuthority'] }
        : { id: 'mint-auth', title: 'Mint authority revoked', detail: 'No account can mint more tokens. The supply is fixed.', category: 'token_authority', status: 'Verified', severity: 'info', evidence: ['mint.mintAuthority = null'] },
    );
    findings.push(
      freezeAuth
        ? { id: 'freeze-auth', title: 'Freeze authority active', detail: 'Someone can freeze token accounts, which blocks transfers for those holders.', category: 'token_authority', status: 'Verified', severity: 'high', value: freezeAuth, evidence: ['mint.freezeAuthority'] }
        : { id: 'freeze-auth', title: 'Freeze authority revoked', detail: 'No account can freeze holder balances.', category: 'token_authority', status: 'Verified', severity: 'info', evidence: ['mint.freezeAuthority = null'] },
    );
    if (mintAuth && freezeAuth && mintAuth === freezeAuth) {
      findings.push({ id: 'authority-setup', title: 'Single key holds both mint and freeze', detail: 'One account can both inflate supply and freeze holders. This is a concentrated authority setup.', category: 'token_authority', status: 'Verified', severity: 'high', value: mintAuth, evidence: ['mint and freeze authority are equal'] });
    }
    findings.push({ id: 'supply', title: 'Token supply', detail: `Current supply is ${supply} base units with ${i.decimals} decimals.`, category: 'classification', status: 'Verified', severity: 'info', value: supply, evidence: ['mint.supply'] });

    const largest = await safe(() => conn.getTokenLargestAccounts(address));
    if (largest.ok && largest.value.value.length > 0 && BigInt(supply) > 0n) {
      const top = largest.value.value.slice(0, 10);
      const holders: HolderInfo[] = [];
      for (const h of top) {
        const pct = (Number(h.amount) / Number(supply)) * 100;
        holders.push({ address: h.address.toBase58(), balance: h.amount, percent: Math.round(pct * 100) / 100 });
      }
      const topPct = holders[0].percent;
      findings.push({
        id: 'holder-top',
        title: `Largest token account holds ${topPct.toFixed(2)}%`,
        detail: 'Computed from the 20 largest token accounts. Those token accounts may belong to a few owners, so the real concentration can be higher.',
        category: 'holder_concentration',
        status: 'Verified',
        severity: sevForShare(topPct),
        value: `${topPct.toFixed(2)}%`,
        evidence: [`getTokenLargestAccounts top account ${holders[0].address}`],
      });
      const top10 = holders.reduce((s, h) => s + h.percent, 0);
      findings.push({ id: 'holder-top10', title: `Top ${holders.length} token accounts hold ${top10.toFixed(2)}%`, detail: 'Sum of the largest token accounts shown above.', category: 'holder_concentration', status: 'Verified', severity: sevForShare(top10), value: `${top10.toFixed(2)}%`, evidence: ['getTokenLargestAccounts'] });
      return {
        addressType: 'Mint',
        findings,
        unavailable: [
          { id: 'creator-sol', title: 'Mint creator and deployment history', reason: 'Standard RPC does not index who created the mint. Requires an explorer index.' },
        ],
        holders: { totalSupply: supply, top: holders, method: 'getTokenLargestAccounts (top 20 token accounts)', status: 'Verified' },
        summary: `Token mint on Solana. ${mintAuth ? 'Mint authority is active.' : 'Mint authority is revoked.'} ${freezeAuth ? 'Freeze authority is active.' : 'Freeze authority is revoked.'} Largest token account holds ${topPct.toFixed(2)}%.`,
        unavailableByCategory: {},
      };
    }
    unavailable.push({ id: 'holders-sol', title: 'Holder concentration', reason: largest.ok ? 'No token accounts returned for this mint.' : `getTokenLargestAccounts failed: ${largest.reason}` });
    return {
      addressType: 'Mint',
      findings,
      unavailable,
      summary: `Token mint on Solana. ${mintAuth ? 'Mint authority is active.' : 'Mint authority is revoked.'} ${freezeAuth ? 'Freeze authority is active.' : 'Freeze authority is revoked.'}`,
      unavailableByCategory: { holder_concentration: 1 },
    };
  }

  if (isExecutable) {
    unavailable.push({ id: 'program-authority', title: 'Upgrade authority', reason: 'Reading the upgrade authority needs the BPF loader program data account. Not checked in this version.' });
    return { addressType: 'Program', findings, unavailable, summary: 'Executable Solana program. Upgrade authority was not checked.', unavailableByCategory: {} };
  }

  const wallet = await solanaWalletNote(conn, address, addressStr, true);
  return {
    addressType: owner === SYSTEM_PROGRAM ? 'Wallet' : 'Account',
    findings: [...findings, ...wallet.findings],
    unavailable: [...unavailable, ...wallet.unavailable],
    wallet: wallet.wallet,
    summary: `Solana ${owner === SYSTEM_PROGRAM ? 'wallet' : 'account'} with ${wallet.wallet ? `${wallet.wallet.balanceNative} SOL` : 'unknown balance'}. ${wallet.wallet ? `${wallet.wallet.transactions.length} recent signatures.` : ''}`,
    unavailableByCategory: {},
  };
}

async function solanaWalletNote(conn: Connection, address: PublicKey, addressStr: string, includeHistory: boolean) {
  const findings: Finding[] = [];
  const unavailable: UnavailableCheck[] = [];
  let wallet: WalletIntel | undefined;
  const bal = await safe(() => conn.getBalance(address));
  const sigs = includeHistory ? await safe(() => conn.getSignaturesForAddress(address, { limit: 25 })) : undefined;
  if (bal.ok) {
    const txs: WalletTx[] = (sigs && sigs.ok ? sigs.value : []).map((s) => ({
      hash: s.signature,
      from: addressStr,
      to: null,
      valueNative: '0',
      blockNumber: s.slot,
      direction: 'self' as const,
    }));
    wallet = {
      balanceNative: (bal.value / 1e9).toString(),
      nonce: 0,
      blocksScanned: 0,
      scanFromBlock: 0,
      transactions: txs,
      knownContractsTouched: [],
    };
    findings.push({ id: 'sol-balance', title: 'SOL balance', detail: `${(bal.value / 1e9).toFixed(4)} SOL held by this account.`, category: 'wallet_behaviour', status: 'Verified', severity: 'info', value: `${(bal.value / 1e9).toFixed(4)} SOL`, evidence: ['getBalance'] });
  } else {
    unavailable.push({ id: 'sol-balance', title: 'SOL balance', reason: bal.reason });
  }
  if (includeHistory) {
    if (sigs?.ok) {
      findings.push({ id: 'sol-history', title: `${sigs.value.length} recent signatures`, detail: 'Most recent transactions for this account (up to 25). Older history is not fetched.', category: 'wallet_behaviour', status: 'Verified', severity: 'info', evidence: ['getSignaturesForAddress limit=25'] });
    } else {
      unavailable.push({ id: 'sol-history', title: 'Transaction history', reason: sigs?.reason ?? 'not fetched' });
    }
  }
  return { findings, unavailable, wallet };
}
