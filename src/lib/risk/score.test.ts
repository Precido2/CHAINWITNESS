import { describe, expect, it } from 'vitest';
import { ratingFor, scoreFindings } from './score';
import type { Finding } from '../types';

const f = (over: Partial<Finding>): Finding => ({
  id: 'x',
  title: 't',
  detail: 'd',
  category: 'admin_privileges',
  status: 'Verified',
  severity: 'high',
  evidence: [],
  ...over,
});

describe('scoreFindings', () => {
  it('returns zero for no findings but reports zero coverage', () => {
    const r = scoreFindings([]);
    expect(r.score).toBe(0);
    expect(r.coverage).toBe(0);
    expect(r.notes.length).toBeGreaterThan(0);
  });

  it('does not count Unavailable checks as risk or as passes', () => {
    const r = scoreFindings([
      f({ id: 'a', status: 'Unavailable', severity: 'critical' }),
      f({ id: 'b', status: 'Verified', severity: 'info', category: 'liquidity' }),
    ]);
    expect(r.score).toBe(0);
    expect(r.coverage).toBeCloseTo(0.5);
  });

  it('caps each category at its weight', () => {
    const r = scoreFindings([
      f({ id: 'a', severity: 'critical', category: 'admin_privileges' }),
      f({ id: 'b', severity: 'critical', category: 'admin_privileges' }),
    ]);
    const admin = r.breakdown.find((b) => b.category === 'admin_privileges')!;
    expect(admin.points).toBe(25);
    expect(r.score).toBe(25);
  });

  it('adds category points and rounds the total', () => {
    const r = scoreFindings([
      f({ id: 'a', severity: 'medium', category: 'holder_concentration' }), // 0.5 * 15 = 7.5
      f({ id: 'b', severity: 'low', category: 'liquidity' }), // 0.25 * 20 = 5
    ]);
    expect(r.score).toBe(13); // 12.5 rounds to 13
    expect(r.rating).toBe('Low');
  });

  it('maps score bands to ratings', () => {
    expect(ratingFor(0)).toBe('Low');
    expect(ratingFor(24)).toBe('Low');
    expect(ratingFor(25)).toBe('Moderate');
    expect(ratingFor(50)).toBe('High');
    expect(ratingFor(75)).toBe('Critical');
    expect(ratingFor(100)).toBe('Critical');
  });
});
