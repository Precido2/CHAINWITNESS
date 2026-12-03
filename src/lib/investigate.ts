import type { Address } from 'viem';
import { rpcFor } from './chains';
import { formatAmount, sentence } from './format';
import { friendlyChainError } from './api';
import { avalancheClient, errorText } from './avalanche/client';
import { analyseContract } from './avalanche/inspect';
import { scanWallet } from './avalanche/wallet';
import { analyseSolana } from './solana/inspect';
import { detectNetwork, normaliseAddress } from './validate';
import { scoreFindings } from './risk/score';
import type { Category, Finding, Investigation, Network, Status, UnavailableCheck } from './types';

export type StepUpdate = { label: string; status: 'running' | 'done' | 'skipped' | 'failed' };

/** Maps an unavailable check to the risk category it affects, so coverage is shown per category. */
function categoryForUnavailable(id: string): Category {
  if (/owner|paused|program-authority/.test(id)) return 'admin_privileges';
  if (/liquidity/.test(id)) return 'liquidity';
  if (/holders/.test(id)) return 'holder_concentration';
  if (/sol-balance|sol-history|wallet/.test(id)) return 'wallet_behaviour';
  if (/creator-sol/.test(id)) return 'token_authority';
  return 'contract_security';
}

function unavailableFindings(list: UnavailableCheck[]): Finding[] {
  return list.map((u) => ({
    id: `unavailable-${u.id}`,
    title: u.title,
    detail: u.reason,
    category: categoryForUnavailable(u.id),
    status: 'Unavailable' as Status,
    severity: 'info' as const,
    evidence: [],
  }));
}

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function investigate(
  network: Network,
  rawAddress: string,
  opts: { rpcUrl?: string; onStep?: (s: StepUpdate) => void } = {},
): Promise<Investigation> {
  const steps: Investigation['steps'] = [];
  const step = (label: string, status: StepUpdate['status']) => {
    opts.onStep?.({ label, status });
    if (status === 'done' || status === 'failed' || status === 'skipped') steps.push({ label, status });
  };
  const startedAt = new Date().toISOString();
  const rpcUrl = rpcFor(network, opts.rpcUrl);

  step('Validate address', 'running');
  const check = detectNetwork(rawAddress, network);
  if (!check.ok) {
    step('Validate address', 'failed');
    throw new Error(check.error);
  }
  if (check.network !== network) {
    throw new Error(`This address belongs to ${check.network === 'solana' ? 'Solana' : 'Avalanche C-Chain'}. Switch the network selector to match.`);
  }
  const address = normaliseAddress(rawAddress, network);
  step('Validate address', 'done');

  const findings: Finding[] = [];
  const unavailable: UnavailableCheck[] = [];
  let contract: Investigation['contract'];
  let holders: Investigation['holders'];
  let liquidity: Investigation['liquidity'];
  let wallet: Investigation['wallet'];
  let addressType: Investigation['addressType'] = 'Wallet';
  let summary = '';

  if (network === 'avalanche') {
    const client = avalancheClient(rpcUrl);
    step('Detect address type', 'running');
    let code: string;
    let balance: bigint;
    try {
      [code, balance] = await Promise.all([client.getCode({ address: address as Address }).then((c) => c ?? '0x'), client.getBalance({ address: address as Address })]);
    } catch (e) {
      step('Detect address type', 'failed');
      throw new Error(`Avalanche RPC unreachable at ${rpcUrl}: ${errorText(e)}`);
    }
    const isContract = code !== '0x' && code.length > 2;
    findings.push({
      id: 'classification',
      title: isContract ? 'Smart contract' : 'Externally owned account (EOA)',
      detail: isContract ? `This address has ${(code.length - 2) / 2} bytes of contract code.` : 'No contract code is deployed at this address. It is a wallet-style account.',
      category: 'classification',
      status: 'Verified',
      severity: 'info',
      value: `${formatAmount(balance, 18)} AVAX balance`,
      evidence: ['eth_getCode', 'eth_getBalance'],
    });
    step('Detect address type', 'done');

    if (isContract) {
      addressType = 'Contract';
      step('Fetch contract data and run permission checks', 'running');
      const a = await analyseContract(client, address as Address, code);
      findings.push(...a.findings);
      unavailable.push(...a.unavailable);
      contract = a.contract;
      liquidity = { pools: a.pools, status: a.liquidityStatus, note: a.liquidityNote };
      if (contract.name || contract.symbol) addressType = 'Token';
      step('Fetch contract data and run permission checks', 'done');
      summary = sentence([
        contract.symbol ? `${contract.name ?? contract.symbol} (${contract.symbol}) is a token on Avalanche C-Chain.` : "This contract is on Avalanche C-Chain.",
        !contract.owner ? "No owner() function was found." : contract.owner.toLowerCase() === "0x0000000000000000000000000000000000000000" ? "Ownership is renounced." : `The owner account ${contract.owner} is active.`,
        contract.isProxy && "It is an upgradeable proxy.",
        contract.detectedPrivileges.length ? `Privileged functions found in bytecode: ${contract.detectedPrivileges.join(", ")}.` : "No scanned privileged functions were found.",
        `Liquidity: ${liquidity.note}`,
      ]);
    } else {
      step('Scan recent wallet activity', 'running');
      try {
        wallet = await scanWallet(client, address as Address, 100, (n, t) => opts.onStep?.({ label: `Scanning blocks ${n}/${t}`, status: 'running' }));
        findings.push({ id: 'wallet-activity', title: `${wallet.transactions.length} native transfers in last ${wallet.blocksScanned} blocks`, detail: 'Transactions where this address was sender or recipient. Older history is not covered by the public RPC scan.', category: 'wallet_behaviour', status: 'Verified', severity: 'info', value: `${wallet.transactions.length} txs`, evidence: wallet.transactions.slice(0, 5).map((t) => t.hash) });
        if (wallet.fundingSource) {
          findings.push({ id: 'wallet-funding', title: 'Earliest inbound transfer in window', detail: `First incoming AVAX transfer inside the scanned window came from ${wallet.fundingSource}. This is not necessarily the true first funder.`, category: 'wallet_behaviour', status: 'Verified', severity: 'info', value: wallet.fundingSource, evidence: [`from ${wallet.fundingSource}`] });
        }
        if (wallet.knownContractsTouched.length) {
          findings.push({ id: 'wallet-known', title: 'Interacted with known contracts', detail: wallet.knownContractsTouched.join('; '), category: 'wallet_behaviour', status: 'Verified', severity: 'info', evidence: wallet.knownContractsTouched });
        }
        step('Scan recent wallet activity', 'done');
      } catch (e) {
        unavailable.push({ id: 'wallet-scan', title: 'Wallet activity scan', reason: errorText(e) });
        step('Scan recent wallet activity', 'failed');
      }
      summary = `Externally owned account on Avalanche C-Chain holding ${formatAmount(balance, 18)} AVAX. ${wallet ? `${wallet.transactions.length} native transfers in the last ${wallet.blocksScanned} blocks.` : 'Activity scan unavailable.'}`;
      unavailable.push({ id: 'wallet-history', title: 'Full transaction history', reason: 'Public RPC has no address index. Only the recent block window is scanned.' });
    }
  } else {
    step('Detect address type', 'running');
    step('Detect address type', 'done');
    step('Fetch on-chain data and run checks', 'running');
    try {
      const s = await analyseSolana(rpcUrl, address);
      addressType = s.addressType;
      findings.push(...s.findings);
      unavailable.push(...s.unavailable);
      holders = s.holders;
      wallet = s.wallet;
      summary = s.summary;
      step('Fetch on-chain data and run checks', 'done');
    } catch (e) {
      step('Fetch on-chain data and run checks', 'failed');
      throw new Error(`Solana lookup failed: ${friendlyChainError(errorText(e))}`);
    }
  }

  step('Score risk', 'running');
  const allFindings = [...findings, ...unavailableFindings(unavailable)];
  const notes: string[] = [];
  const risk = scoreFindings(allFindings, {}, notes);
  // Holder-only Unavailable entries are represented via findings above, so no extra counts are added.
  step('Score risk', 'done');

  if (network === 'avalanche' && (addressType === 'Token' || addressType === 'Contract')) {
    notes.push('Holder concentration and creator history are not available over public Avalanche RPC. Those checks are reported as Unavailable.');
  }

  return {
    id: newId(),
    kind: 'real',
    network,
    address,
    addressType,
    rpcUrl: opts.rpcUrl || undefined,
    startedAt,
    finishedAt: new Date().toISOString(),
    findings: allFindings,
    unavailable,
    contract,
    holders,
    liquidity,
    wallet,
    risk: { ...risk, notes: [...risk.notes, ...notes] },
    summary,
    steps,
  };
}
