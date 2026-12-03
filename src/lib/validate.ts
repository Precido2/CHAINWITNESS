import { PublicKey } from '@solana/web3.js';
import { isAddress } from 'viem';
import type { Network } from './types';

export type AddressKind = { ok: true; network: Network } | { ok: false; error: string };

const EVM_RE = /^0x[0-9a-fA-F]{40}$/;
const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Detects which network an address belongs to. Returns an error when unknown. */
export function detectNetwork(input: string, _preferred: Network): AddressKind {
  const value = input.trim();
  if (!value) return { ok: false, error: 'Enter an address to investigate.' };
  if (value.startsWith('0x') || value.startsWith('0X')) {
    if (!EVM_RE.test(value) || !isAddress(value, { strict: false })) {
      return { ok: false, error: 'This looks like an EVM address but is malformed. Expected 0x followed by 40 hex characters.' };
    }
    return { ok: true, network: 'avalanche' };
  }
  if (BASE58_RE.test(value)) {
    try {
      // Both on-curve wallets and off-curve PDAs/programs are valid Solana addresses.
      new PublicKey(value);
      return { ok: true, network: 'solana' };
    } catch {
      return { ok: false, error: 'Not a valid Solana address (base58 check failed).' };
    }
  }
  return { ok: false, error: 'Unrecognised address format. Use a 0x… Avalanche C-Chain address or a base58 Solana address.' };
}

export function normaliseAddress(input: string, network: Network): string {
  const v = input.trim();
  return network === 'avalanche' ? v.toLowerCase() : v;
}

export function shortAddress(a: string): string {
  return a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}
