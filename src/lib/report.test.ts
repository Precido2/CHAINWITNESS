import { describe, expect, it } from 'vitest';
import { buildReport, toPlainText } from './report';
import { formatAmount } from './format';
import { DEMO_INVESTIGATION } from './demo';

describe('plain text report', () => {
  it('contains no markdown heading markers', () => {
    const text = toPlainText(buildReport(DEMO_INVESTIGATION));
    expect(text).not.toMatch(/^#/m);
    expect(text).not.toContain('## ');
  });

  it('has a titled header and the expected sections', () => {
    const text = toPlainText(buildReport(DEMO_INVESTIGATION));
    expect(text.split('\n')[0]).toContain('report');
    for (const title of ['OVERVIEW', 'RISK SCORE', 'SUMMARY', 'FINDINGS', 'NOT VERIFIED', 'NEXT STEPS']) {
      expect(text).toContain(title);
    }
  });

  it('marks the sample as not real', () => {
    expect(toPlainText(buildReport(DEMO_INVESTIGATION))).toContain('Sample. Not a real investigation.');
  });
});

describe('formatAmount', () => {
  it('formats base units with separators and trims trailing zeros', () => {
    expect(formatAmount('69420000000000000000000000000000', 18)).toBe('69,420,000,000,000');
    expect(formatAmount(1500000000000000000n, 18)).toBe('1.5');
    expect(formatAmount('30808821310611301474511', 18, 2)).toBe('30,808.82');
  });
});
