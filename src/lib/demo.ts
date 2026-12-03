import { scoreFindings } from './risk/score';
import type { Finding, Investigation } from './types';

/**
 * DEMO INVESTIGATION. This is synthetic, hand-written example data for showing the UI.
 * It does not come from any chain. It is never saved to history and is always labelled DEMO.
 */
const findings: Finding[] = [
  { id: 'demo-class', title: 'Smart contract', detail: 'Contract code is deployed here.', category: 'classification', status: 'Verified', severity: 'info', evidence: ['demo fixture'] },
  { id: 'demo-owner', title: 'Active owner account', detail: 'A single owner address controls owner-only functions.', category: 'admin_privileges', status: 'Verified', severity: 'medium', value: '0xDEMO…0001', evidence: ['demo fixture: eth_call owner()'] },
  { id: 'demo-mint', title: 'Mint capability', detail: 'A mint function is present in bytecode, so supply may increase.', category: 'admin_privileges', status: 'Inferred', severity: 'high', value: 'mint(address,uint256)', evidence: ['demo fixture: selector scan'] },
  { id: 'demo-proxy', title: 'Upgradeable proxy (EIP-1967)', detail: 'Logic can be replaced after review.', category: 'contract_security', status: 'Verified', severity: 'high', value: '0xDEMO…0002', evidence: ['demo fixture: getStorageAt'] },
  { id: 'demo-pool', title: '1 WAVAX pool found', detail: 'Pair on Pangolin with a thin WAVAX reserve.', category: 'liquidity', status: 'Verified', severity: 'high', value: 'Pangolin', evidence: ['demo fixture: getPair'] },
  { id: 'demo-holders', title: 'Holder concentration', detail: 'Not computed in the demo.', category: 'holder_concentration', status: 'Unavailable', severity: 'info', evidence: [] },
  { id: 'demo-paused', title: 'Pause switch not triggered', detail: 'A pause function exists and is currently off.', category: 'admin_privileges', status: 'Verified', severity: 'low', evidence: ['demo fixture: paused()'] },
];

const risk = scoreFindings(findings, {}, ['Demo data. Not a real investigation.']);

export const DEMO_INVESTIGATION: Investigation = {
  id: 'demo-investigation',
  kind: 'demo',
  network: 'avalanche',
  address: 'DEMO-NOT-A-REAL-ADDRESS',
  addressType: 'Token',
  startedAt: '2026-01-01T00:00:00.000Z',
  finishedAt: '2026-01-01T00:00:01.000Z',
  findings,
  unavailable: [{ id: 'holders', title: 'Holder concentration', reason: 'Demo: no holder data.' }],
  contract: {
    isContract: true,
    bytecodeSize: 9000,
    name: 'Demo Token',
    symbol: 'DEMO',
    decimals: 18,
    owner: '0xDEMO…0001',
    paused: false,
    isProxy: true,
    implementation: '0xDEMO…0002',
    detectedPrivileges: ['mint(address,uint256)', 'pause()'],
  },
  liquidity: { pools: [{ dex: 'Pangolin', pair: '0xDEMO…0003', quoteToken: 'WAVAX', reserveToken: '0', reserveQuote: '12000000000000000000' }], status: 'Verified', note: 'Demo fixture.' },
  risk,
  summary: 'DEMO: synthetic example of a contract with an active owner, mint capability and an upgradeable proxy. It does not describe any real token.',
  steps: [
    { label: 'Validate address', status: 'done' },
    { label: 'Detect address type', status: 'done' },
    { label: 'Fetch contract data', status: 'done' },
    { label: 'Score risk', status: 'done' },
  ],
};
