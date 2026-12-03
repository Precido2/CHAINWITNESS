import { describe, expect, it } from 'vitest';
import { classifyInput } from './validate';

describe('classifyInput', () => {
  it('accepts an Avalanche address', () => {
    expect(classifyInput('0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7')).toEqual({ ok: true, kind: 'address' });
  });

  it('accepts a transaction hash', () => {
    const hash = '0x' + 'ab'.repeat(32);
    expect(classifyInput(hash)).toEqual({ ok: true, kind: 'transaction' });
  });

  it('rejects Solana-style addresses with a clear reason', () => {
    const r = classifyInput('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Avalanche/);
  });

  it('rejects a short 0x value', () => {
    expect(classifyInput('0x1234').ok).toBe(false);
  });

  it('rejects empty input', () => {
    expect(classifyInput('   ').ok).toBe(false);
  });
});
