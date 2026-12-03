import type { Address } from 'viem';
import { activeRpc } from './chains';
import { avalancheClient, errorText } from './avalanche/client';
import { analyseContract } from './avalanche/inspect';
import { scanWallet } from './avalanche/wallet';
import { classifyInput, normaliseAddress } from './validate';
import { scoreFindings } from './risk/score';
import { formatAmount, sentence } from './format';
import { friendlyChainError } from './api';
import type { Category, Finding, Investigation, Status, UnavailableCheck } from './types';

export type StepUpdate = { label: string; status: 'running' | 'done' | 'failed' };

/** Maps an unavailable check to the risk category it affects, so coverage is shown per category. */
function categoryForUnavailable(id: string): Category {
  if (/owner|paused/.test(id)) return 'admin_privileges';
  if (/liquidity/.test(id)) return 'liquidity';
  if (/holders/.test(id)) return 'holder_concentration';
  if (/wallet/.test(id)) return 'wallet_behaviour';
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

const ZERO = '0x0000000000000000000000000000000000000000';

/** Runs the full address investigation. Progress is reported through onStep. */
export async function investigate(rawAddress: string, opts: { onStep?: (s: StepUpdate) => void } = {}): Promise<Investigation> {
  const step = (label: string, status: StepUpdate['status']) => opts.onStep?.({ label, status });
  const startedAt = new Date().toISOString();

  step('Checking the address', 'running');
  const check = classifyInput(rawAddress);
  if (!check.ok || check.kind !== 'address') {
    step('Checking the address', 'failed');
    throw new Error(check.ok ? 'Enter an address, not a transaction hash.' : check.error);
  }
  const address = normaliseAddress(rawAddress);
  step('Checking the address', 'done');

  const findings: Finding[] = [];
  const unavailable: UnavailableCheck[] = [];
  let contract: Investigation['contract'];
  let liquidity: Investigation['liquidity'];
  let wallet: Investigation['wallet'];
  let addressType: Investigation['addressType'] = 'Wallet';
  let summary = '';

  const client = avalancheClient(activeRpc());
  step('Reading the chain', 'running');
  let code: string;
  let balance: bigint;
  try {
    [code, balance] = await Promise.all([
      client.getCode({ address: address as Address }).then((c) => c ?? '0x'),
      client.getBalance({ address: address as Address }),
    ]);
  } catch (e) {
    step('Reading the chain', 'failed');
    throw new Error(friendlyChainError(errorText(e)));
  }
  const isContract = code !== '0x' && code.length > 2;
  const avax = `${formatAmount(balance, 18)} AVAX`;
  findings.push({
    id: 'classification',
    title: isContract ? 'Smart contract' : 'Wallet address',
    detail: isContract
      ? `This address holds contract code (${(code.length - 2) / 2} bytes).`
      : 'No contract code is deployed here, so this is a wallet address.',
    category: 'classification',
    status: 'Verified',
    severity: 'info',
    value: `Balance ${avax}`,
    evidence: ['Read from the chain'],
  });
  step('Reading the chain', 'done');

  if (isContract) {
    addressType = 'Contract';
    step('Running contract checks', 'running');
    const a = await analyseContract(client, address as Address, code);
    findings.push(...a.findings);
    unavailable.push(...a.unavailable);
    contract = a.contract;
    liquidity = { pools: a.pools, status: a.liquidityStatus, note: a.liquidityNote };
    if (contract.name || contract.symbol) addressType = 'Token';
    summary = sentence([
      contract.symbol
        ? `${contract.name ?? contract.symbol} (${contract.symbol}) is a token on Avalanche C-Chain.`
        : 'This contract is on Avalanche C-Chain.',
      !contract.owner
        ? 'No owner function was found.'
        : contract.owner.toLowerCase() === ZERO
          ? 'Ownership is renounced.'
          : `The owner account ${contract.owner} is active.`,
      contract.isProxy && 'It is an upgradeable proxy.',
      contract.detectedPrivileges.length
        ? `Privileged functions were found in the contract code: ${contract.detectedPrivileges.join(', ')}.`
        : 'No common privileged functions were found in the contract code.',
      `Liquidity: ${liquidity.note}`,
    ]);
    step('Running contract checks', 'done');
  } else {
    step('Scanning recent activity', 'running');
    try {
      wallet = await scanWallet(client, address as Address, 100, (n, t) =>
        opts.onStep?.({ label: `Scanning block ${n} of ${t}`, status: 'running' }),
      );
      findings.push({
        id: 'wallet-activity',
        title: `${wallet.transactions.length} transfers in the last ${wallet.blocksScanned} blocks`,
        detail: 'Native AVAX transfers sent or received by this address in the recent window.',
        category: 'wallet_behaviour',
        status: 'Verified',
        severity: 'info',
        value: `${wallet.transactions.length} transfers`,
        evidence: ['Read from the chain'],
      });
      if (wallet.fundingSource) {
        findings.push({
          id: 'wallet-funding',
          title: 'Earliest inbound transfer in the window',
          detail: 'The first incoming AVAX transfer inside the scanned window. It may not be the true first funder.',
          category: 'wallet_behaviour',
          status: 'Verified',
          severity: 'info',
          value: wallet.fundingSource,
          evidence: ['Read from the chain'],
        });
      }
      if (wallet.knownContractsTouched.length) {
        findings.push({
          id: 'wallet-known',
          title: 'Used known Avalanche contracts',
          detail: wallet.knownContractsTouched.join('; '),
          category: 'wallet_behaviour',
          status: 'Verified',
          severity: 'info',
          evidence: ['Read from the chain'],
        });
      }
      step('Scanning recent activity', 'done');
    } catch (e) {
      unavailable.push({ id: 'wallet-scan', title: 'Recent activity', reason: friendlyChainError(errorText(e)) });
      step('Scanning recent activity', 'failed');
    }
    summary = `Wallet on Avalanche C-Chain holding ${avax}. ${
      wallet ? `${wallet.transactions.length} native transfers in the last ${wallet.blocksScanned} blocks.` : 'Recent activity could not be loaded.'
    }`;
    unavailable.push({ id: 'wallet-history', title: 'Full transaction history', reason: 'Only the most recent blocks are checked. Older activity needs an indexed history.' });
  }

  step('Scoring risk', 'running');
  const allFindings = [...findings, ...unavailableFindings(unavailable)];
  const risk = scoreFindings(allFindings);
  if (isContract && (addressType === 'Token' || addressType === 'Contract')) {
    risk.notes.push('Holder concentration and creation history need an indexed history, so they are shown as not verified.');
  }
  step('Scoring risk', 'done');

  return {
    id: newId(),
    kind: 'real',
    network: 'avalanche',
    address,
    addressType,
    startedAt,
    finishedAt: new Date().toISOString(),
    findings: allFindings,
    unavailable,
    contract,
    liquidity,
    wallet,
    risk,
    summary,
  };
}
