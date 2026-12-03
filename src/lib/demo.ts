import { scoreFindings } from './risk/score';
import type { Finding, Investigation } from './types';

/**
 * SAMPLE REPORT. Synthetic, hand-written example data for showing the layout.
 * It does not come from any chain. It is never saved to history and is always labelled.
 */
const findings: Finding[] = [
  { id: 'sample-class', title: 'Smart contract', detail: 'Contract code is deployed at this address.', category: 'classification', status: 'Verified', severity: 'info', evidence: ['Sample'] },
  { id: 'sample-owner', title: 'Active owner account', detail: 'A single owner address controls owner-only functions.', category: 'admin_privileges', status: 'Verified', severity: 'medium', value: '0x…0001', evidence: ['Sample'] },
  { id: 'sample-mint', title: 'Mint capability', detail: 'A mint function is present in the contract code, so supply may increase.', category: 'admin_privileges', status: 'Inferred', severity: 'high', value: 'mint(address,uint256)', evidence: ['Sample'] },
  { id: 'sample-proxy', title: 'Upgradeable proxy', detail: 'The logic can be replaced after review.', category: 'contract_security', status: 'Verified', severity: 'high', value: '0x…0002', evidence: ['Sample'] },
  { id: 'sample-pool', title: '1 WAVAX pool found', detail: 'A pair on a known exchange with a thin WAVAX reserve.', category: 'liquidity', status: 'Verified', severity: 'info', value: 'Pangolin', evidence: ['Sample'] },
  { id: 'sample-thin', title: 'Thin WAVAX liquidity', detail: 'The pool holds less than 50 WAVAX. Small sells can move the price sharply.', category: 'liquidity', status: 'Inferred', severity: 'high', evidence: ['Sample'] },
  { id: 'sample-pause', title: 'Pause switch is off', detail: 'A pause function exists and is currently not active.', category: 'admin_privileges', status: 'Verified', severity: 'low', evidence: ['Sample'] },
];

const risk = scoreFindings(findings, {}, ['Sample data. Not a real investigation.']);

export const DEMO_INVESTIGATION: Investigation = {
  id: 'sample-investigation',
  kind: 'demo',
  network: 'avalanche',
  address: '0x5a1e0000000000000000000000000000000000d0',
  addressType: 'Token',
  startedAt: '2026-01-01T00:00:00.000Z',
  finishedAt: '2026-01-01T00:00:01.000Z',
  findings,
  unavailable: [{ id: 'holders', title: 'Holder concentration', reason: 'Not computed in the sample.' }],
  contract: {
    isContract: true,
    bytecodeSize: 9000,
    name: 'Sample Token',
    symbol: 'SMPL',
    decimals: 18,
    totalSupply: '1000000000000000000000000',
    owner: '0x0000000000000000000000000000000000000001',
    paused: false,
    isProxy: true,
    implementation: '0x0000000000000000000000000000000000000002',
    detectedPrivileges: ['mint(address,uint256)', 'pause()'],
  },
  liquidity: {
    pools: [{ dex: 'Pangolin', pair: '0x0000000000000000000000000000000000000003', quoteToken: 'WAVAX', reserveToken: '0', reserveQuote: '12000000000000000000' }],
    status: 'Verified',
    note: 'Sample data.',
  },
  risk,
  summary: 'Sample report of a token with an active owner, mint capability and an upgradeable proxy. It does not describe any real token.',
};
