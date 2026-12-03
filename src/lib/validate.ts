import { isAddress } from 'viem';

export type InputKind = { ok: true; kind: 'address' | 'transaction' } | { ok: false; error: string };

const TX_RE = /^0x[0-9a-fA-F]{64}$/;

/** Accepts an Avalanche C-Chain address or transaction hash. Everything else gets a clear reason. */
export function classifyInput(input: string): InputKind {
  const value = input.trim();
  if (!value) return { ok: false, error: 'Enter an address or transaction hash.' };
  if (TX_RE.test(value)) return { ok: true, kind: 'transaction' };
  if (/^0x[0-9a-fA-F]*$/i.test(value) && value.length === 66) return { ok: false, error: 'This transaction hash contains characters that are not hexadecimal.' };
  if (/^0x/i.test(value)) {
    if (value.length !== 42 || !isAddress(value, { strict: false })) {
      return { ok: false, error: 'This is not a valid address. An address is 0x followed by 40 hex characters.' };
    }
    return { ok: true, kind: 'address' };
  }
  return { ok: false, error: 'Only Avalanche C-Chain addresses (0x…) and transaction hashes are supported.' };
}

export function normaliseAddress(input: string): string {
  return input.trim().toLowerCase();
}

export function shortAddress(a: string): string {
  return a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

export function shortHash(h: string): string {
  return h.length > 16 ? `${h.slice(0, 10)}…${h.slice(-6)}` : h;
}
