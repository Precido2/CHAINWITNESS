import type { Category, Finding, RiskBreakdownItem, RiskScore, Severity } from '../types';

/**
 * Transparent, deterministic risk formula. The AI never computes or edits scores.
 *
 * Each category has a maximum weight (weights sum to 100).
 * Each Verified or Inferred finding contributes a severity fraction of its
 * category weight:
 *   info 0, low 0.25, medium 0.5, high 0.75, critical 1.0
 * Category points = min(weight, sum of contributions).
 * Score = sum of category points, rounded.
 *
 * Unavailable and Failed checks add NO risk and are NOT counted as passes.
 * They reduce `coverage`, which is shown next to the score.
 *
 * Rating bands: 0–24 Low, 25–49 Moderate, 50–74 High, 75–100 Critical.
 */
export const CATEGORY_WEIGHTS: Record<Category, { label: string; weight: number }> = {
  contract_security: { label: 'Contract security', weight: 20 },
  admin_privileges: { label: 'Admin privileges', weight: 25 },
  liquidity: { label: 'Liquidity', weight: 20 },
  holder_concentration: { label: 'Holder concentration', weight: 15 },
  wallet_behaviour: { label: 'Wallet behaviour', weight: 10 },
  token_authority: { label: 'Token authority', weight: 10 },
};

export const SEVERITY_FRACTION: Record<Severity, number> = {
  info: 0,
  low: 0.25,
  medium: 0.5,
  high: 0.75,
  critical: 1,
};

export function ratingFor(score: number): RiskScore['rating'] {
  if (score >= 75) return 'Critical';
  if (score >= 50) return 'High';
  if (score >= 25) return 'Moderate';
  return 'Low';
}

export function scoreFindings(
  findings: Finding[],
  unavailableByCategory: Partial<Record<Category, number>> = {},
  extraNotes: string[] = [],
): RiskScore {
  const breakdown: RiskBreakdownItem[] = (Object.keys(CATEGORY_WEIGHTS) as Category[]).map((category) => {
    const { label, weight } = CATEGORY_WEIGHTS[category];
    const inCategory = findings.filter((f) => f.category === category);
    const evaluated = inCategory.filter((f) => f.status === 'Verified' || f.status === 'Inferred').length;
    const unavailable = inCategory.filter((f) => f.status === 'Unavailable' || f.status === 'Failed').length + (unavailableByCategory[category] ?? 0);
    const raw = inCategory
      .filter((f) => f.status === 'Verified' || f.status === 'Inferred')
      .reduce((sum, f) => sum + SEVERITY_FRACTION[f.severity] * weight, 0);
    return { category, label, weight, points: Math.min(weight, Math.round(raw * 10) / 10), evaluated, unavailable };
  });

  const total = breakdown.reduce((s, b) => s + b.points, 0);
  const score = Math.min(100, Math.round(total));

  const counted = breakdown.reduce((s, b) => s + b.evaluated + b.unavailable, 0);
  const good = breakdown.reduce((s, b) => s + b.evaluated, 0);
  const coverage = counted === 0 ? 0 : good / counted;

  const notes = [...extraNotes];
  if (coverage < 1) notes.push(`${Math.round((1 - coverage) * 100)}% of checks returned no evidence. Those checks are not counted as passed.`);
  if (counted === 0) notes.push('No checks returned evidence, so no score can be trusted.');

  return { score, rating: ratingFor(score), coverage, breakdown, notes };
}
