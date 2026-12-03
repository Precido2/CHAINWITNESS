import { parseAbi, toFunctionSelector, zeroAddress, type Address, type PublicClient } from 'viem';
import { DEX_FACTORIES, WAVAX } from '../chains';
import type { ContractInfo, Finding, PoolInfo, Status, UnavailableCheck } from '../types';
import { errorText, isRevert } from './client';

/** EIP-1967 storage slots. */
const IMPLEMENTATION_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const ADMIN_SLOT = '0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';

/** Privileged function signatures we look for in bytecode. Selectors are computed, not hardcoded. */
export const PRIVILEGED_SIGNATURES: { sig: string; label: string; kind: 'mint' | 'pause' | 'blacklist' | 'freeze' | 'upgrade' | 'ownership' | 'burn' }[] = [
  { sig: 'mint(address,uint256)', label: 'mint(address,uint256)', kind: 'mint' },
  { sig: 'mint(uint256)', label: 'mint(uint256)', kind: 'mint' },
  { sig: 'pause()', label: 'pause()', kind: 'pause' },
  { sig: 'unpause()', label: 'unpause()', kind: 'pause' },
  { sig: 'blacklist(address)', label: 'blacklist(address)', kind: 'blacklist' },
  { sig: 'addToBlacklist(address)', label: 'addToBlacklist(address)', kind: 'blacklist' },
  { sig: 'freeze(address)', label: 'freeze(address)', kind: 'freeze' },
  { sig: 'upgradeTo(address)', label: 'upgradeTo(address)', kind: 'upgrade' },
  { sig: 'upgradeToAndCall(address,bytes)', label: 'upgradeToAndCall(address,bytes)', kind: 'upgrade' },
  { sig: 'transferOwnership(address)', label: 'transferOwnership(address)', kind: 'ownership' },
  { sig: 'renounceOwnership()', label: 'renounceOwnership()', kind: 'ownership' },
  { sig: 'burn(address,uint256)', label: 'burn(address,uint256)', kind: 'burn' },
];

const abi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function owner() view returns (address)',
  'function paused() view returns (bool)',
  'function getPair(address,address) view returns (address)',
  'function getReserves() view returns (uint112,uint112,uint32)',
  'function token0() view returns (address)',
]);

export interface ContractAnalysis {
  contract: ContractInfo;
  findings: Finding[];
  unavailable: UnavailableCheck[];
  pools: PoolInfo[];
  liquidityStatus: Status;
  liquidityNote: string;
}

function bytecodeHasSelector(code: string, sig: string): boolean {
  // PUSH4 (0x63) followed by the 4-byte selector: a strong signal the function is dispatched.
  const selector = toFunctionSelector(sig).slice(2).toLowerCase();
  return code.toLowerCase().includes(`63${selector}`);
}

/** Checks one readable value. Returns undefined when the function is absent; throws on RPC failure. */
async function tryRead<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; absent: boolean; reason: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    return { ok: false, absent: isRevert(e), reason: errorText(e) };
  }
}

export async function analyseContract(client: PublicClient, address: Address, code: string): Promise<ContractAnalysis> {
  const findings: Finding[] = [];
  const unavailable: UnavailableCheck[] = [];
  const contract: ContractInfo = {
    isContract: true,
    bytecodeSize: (code.length - 2) / 2,
    detectedPrivileges: [],
  };

  // ---- Token metadata ----
  const [name, symbol, decimals, supply] = await Promise.all([
    tryRead(() => client.readContract({ address, abi, functionName: 'name' })),
    tryRead(() => client.readContract({ address, abi, functionName: 'symbol' })),
    tryRead(() => client.readContract({ address, abi, functionName: 'decimals' })),
    tryRead(() => client.readContract({ address, abi, functionName: 'totalSupply' })),
  ]);
  if (name.ok) contract.name = name.value;
  if (symbol.ok) contract.symbol = symbol.value;
  if (decimals.ok) contract.decimals = Number(decimals.value);
  if (supply.ok) contract.totalSupply = supply.value.toString();
  const isToken = supply.ok && decimals.ok;
  if (!isToken) {
    unavailable.push({ id: 'token-metadata', title: 'Token metadata', reason: 'Contract does not expose a standard ERC-20 totalSupply/decimals. It may not be a fungible token.' });
  }

  // ---- Ownership ----
  const owner = await tryRead(() => client.readContract({ address, abi, functionName: 'owner' }));
  if (owner.ok) {
    contract.owner = owner.value;
    if (owner.value.toLowerCase() === zeroAddress) {
      findings.push({ id: 'owner-renounced', title: 'Ownership renounced', detail: 'owner() returns the zero address, so no single owner account can call owner-only functions.', category: 'admin_privileges', status: 'Verified', severity: 'info', value: owner.value, evidence: ['eth_call owner()'] });
    } else {
      findings.push({ id: 'owner-set', title: 'Active owner account', detail: 'A single owner address controls owner-only functions. Check whether it is a multisig or an EOA, and what those functions can do.', category: 'admin_privileges', status: 'Verified', severity: 'medium', value: owner.value, evidence: ['eth_call owner()'] });
    }
  } else if (owner.absent) {
    findings.push({ id: 'owner-absent', title: 'No owner() function', detail: 'The contract does not expose owner(). Ownership may be handled by a different access-control scheme, so this is not proof of decentralisation.', category: 'admin_privileges', status: 'Inferred', severity: 'info', evidence: ['eth_call owner() reverted'] });
  } else {
    unavailable.push({ id: 'owner', title: 'Owner', reason: owner.reason });
  }

  // ---- Pausable ----
  const paused = await tryRead(() => client.readContract({ address, abi, functionName: 'paused' }));
  if (paused.ok) {
    contract.paused = paused.value;
    findings.push({
      id: 'paused-state',
      title: paused.value ? 'Contract is currently paused' : 'Pause function present, contract not paused',
      detail: paused.value ? 'Transfers or functions may be blocked right now by a pause switch controlled by privileged accounts.' : 'A pause switch exists. Privileged accounts could halt the contract later.',
      category: 'admin_privileges',
      status: 'Verified',
      severity: paused.value ? 'high' : 'low',
      evidence: ['eth_call paused()'],
    });
  } else if (!paused.absent) {
    unavailable.push({ id: 'paused', title: 'Pause state', reason: paused.reason });
  }

  // ---- Proxy / upgradeability (EIP-1967) ----
  const [implRaw, adminRaw] = await Promise.all([
    tryRead(() => client.getStorageAt({ address, slot: IMPLEMENTATION_SLOT })),
    tryRead(() => client.getStorageAt({ address, slot: ADMIN_SLOT })),
  ]);
  if (implRaw.ok) {
    const impl = implRaw.value && BigInt(implRaw.value) !== 0n ? (`0x${BigInt(implRaw.value).toString(16).padStart(40, '0')}` as Address) : undefined;
    contract.isProxy = !!impl;
    contract.implementation = impl;
    if (impl) {
      findings.push({ id: 'proxy', title: 'Upgradeable proxy (EIP-1967)', detail: 'The contract forwards calls to an implementation that can be replaced. The logic can change after you review it. Upgrade rights are the key risk.', category: 'contract_security', status: 'Verified', severity: 'high', value: impl, evidence: [`getStorageAt ${IMPLEMENTATION_SLOT.slice(0, 10)}…`] });
    } else {
      findings.push({ id: 'proxy-none', title: 'Not an EIP-1967 proxy', detail: 'The implementation storage slot is empty. This does not rule out other upgrade patterns.', category: 'contract_security', status: 'Inferred', severity: 'info', evidence: ['getStorageAt EIP-1967 implementation slot'] });
    }
  } else {
    unavailable.push({ id: 'proxy', title: 'Proxy / upgradeability', reason: implRaw.reason });
  }
  if (adminRaw.ok && adminRaw.value && BigInt(adminRaw.value) !== 0n) {
    contract.admin = `0x${BigInt(adminRaw.value).toString(16).padStart(40, '0')}`;
  }

  // ---- Bytecode scan for privileged functions ----
  for (const p of PRIVILEGED_SIGNATURES) {
    if (bytecodeHasSelector(code, p.sig)) contract.detectedPrivileges.push(p.label);
  }
  const has = (k: string) => PRIVILEGED_SIGNATURES.filter((p) => p.kind === k && contract.detectedPrivileges.includes(p.label)).map((p) => p.label);
  const mintFns = has('mint');
  const blacklistFns = has('blacklist');
  const freezeFns = has('freeze');
  const upgradeFns = has('upgrade');
  const burnFns = has('burn');
  const ownershipFns = has('ownership');

  const addPriv = (id: string, title: string, fns: string[], severity: Finding['severity'], detail: string, category: Finding['category']) => {
    if (fns.length === 0) return;
    findings.push({ id, title, detail, category, status: 'Inferred', severity, value: fns.join(', '), evidence: ['bytecode 4-byte selector scan (PUSH4)'] });
  };
  addPriv('mint', 'Mint capability', mintFns, 'high', 'A mint function is present, so the supply may increase after you buy. Check who can call it.', 'admin_privileges');
  addPriv('blacklist', 'Blacklist / address restriction', blacklistFns, 'high', 'Functions exist that can restrict specific addresses. Holders could be blocked from selling.', 'admin_privileges');
  addPriv('freeze', 'Freeze capability', freezeFns, 'high', 'A freeze function exists. Specific holder balances could be locked.', 'admin_privileges');
  addPriv('upgrade', 'Upgrade function in bytecode', upgradeFns, 'medium', 'Upgrade functions are present in the bytecode.', 'contract_security');
  addPriv('burn', 'Privileged burn', burnFns, 'low', 'A burn function that takes an address may be able to destroy another holder’s tokens.', 'admin_privileges');
  addPriv('ownership', 'Ownership transfer functions', ownershipFns, 'low', 'Ownership can be moved or renounced by the owner.', 'admin_privileges');

  // Opcode-level checks (DELEGATECALL / SELFDESTRUCT) are not reported: raw byte matching
  // produces too many false positives from embedded data to be honest evidence.

  // ---- Liquidity pools on known DEXes ----
  const pools: PoolInfo[] = [];
  let liqStatus: Status = 'Unavailable';
  let liqNote = 'Liquidity was not checked.';
  if (isToken) {
    const results = await Promise.all(
      DEX_FACTORIES.map((f) =>
        tryRead(() => client.readContract({ address: f.address as Address, abi, functionName: 'getPair', args: [address, WAVAX as Address] })).then((r) => ({ f, r })),
      ),
    );
    let anyError = false;
    for (const { f, r } of results) {
      if (!r.ok) {
        if (!r.absent) anyError = true;
        continue;
      }
      if (r.value.toLowerCase() === zeroAddress) continue;
      try {
        const [reserves, token0] = await Promise.all([
          client.readContract({ address: r.value, abi, functionName: 'getReserves' }),
          client.readContract({ address: r.value, abi, functionName: 'token0' }),
        ]);
        const isToken0 = token0.toLowerCase() === address.toLowerCase();
        const tokenReserve = isToken0 ? reserves[0] : reserves[1];
        const wavaxReserve = isToken0 ? reserves[1] : reserves[0];
        pools.push({
          dex: f.name,
          pair: r.value,
          quoteToken: 'WAVAX',
          reserveToken: tokenReserve.toString(),
          reserveQuote: wavaxReserve.toString(),
        });
      } catch (e) {
        anyError = true;
        liqNote = errorText(e);
      }
    }
    if (pools.length > 0) {
      liqStatus = 'Verified';
      liqNote = `Found ${pools.length} WAVAX pair(s) on checked factories. Reserves are a snapshot, and liquidity can be removed at any time.`;
      const thin = pools.some((p) => BigInt(p.reserveQuote) < 50n * 10n ** 18n);
      findings.push({ id: 'liq-pools', title: `${pools.length} WAVAX pool(s) found`, detail: liqNote, category: 'liquidity', status: 'Verified', severity: thin ? 'high' : 'info', value: pools.map((p) => `${p.dex}: ${p.pair}`).join('; '), evidence: pools.map((p) => `getPair ${p.dex} → ${p.pair}`) });
      if (thin) {
        findings.push({ id: 'liq-thin', title: 'Thin WAVAX liquidity', detail: 'At least one pool holds less than 50 WAVAX. Small sells can move the price sharply.', category: 'liquidity', status: 'Inferred', severity: 'high', evidence: pools.map((p) => `${p.pair} reserveWAVAX=${p.reserveQuote}`) });
      }
    } else if (anyError) {
      liqStatus = 'Unavailable';
      liqNote = 'One or more DEX factory lookups failed, so the absence of a pool cannot be confirmed.';
      unavailable.push({ id: 'liquidity', title: 'Liquidity pools', reason: liqNote });
    } else {
      liqStatus = 'Inferred';
      liqNote = 'No WAVAX pair on the checked factories (Trader Joe v1, Pangolin). Other DEXes or other quote tokens are not covered.';
      findings.push({ id: 'liq-none', title: 'No WAVAX pool on checked DEXes', detail: liqNote, category: 'liquidity', status: 'Inferred', severity: 'medium', evidence: DEX_FACTORIES.map((f) => `getPair(${f.name})=0x0`) });
    }
  } else {
    liqNote = 'Not a fungible token, so liquidity pools were not checked.';
    unavailable.push({ id: 'liquidity-na', title: 'Liquidity pools', reason: liqNote });
  }

  // ---- Checks the public RPC cannot answer ----
  unavailable.push(
    { id: 'creator', title: 'Contract creator and deployer history', reason: 'Requires an explorer index. Standard RPC cannot find the creating transaction without a full scan.' },
    { id: 'holders', title: 'Holder concentration', reason: 'A full holder list needs every Transfer event since deployment. Public RPC limits make this unreliable without an indexer, so no estimate is shown.' },
    { id: 'source-verification', title: 'Verified source code', reason: 'Source verification status is an explorer feature, not available over RPC.' },
  );

  return { contract, findings, unavailable, pools, liquidityStatus: liqStatus, liquidityNote: liqNote };
}
