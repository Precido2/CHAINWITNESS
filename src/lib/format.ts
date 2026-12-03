import { formatUnits } from 'viem';

/** Formats a base-unit amount for people: 1,234,567.8901. Raw values stay in the evidence. */
export function formatAmount(raw: bigint | string | number, decimals: number, maxFraction = 4): string {
  const value = typeof raw === 'bigint' ? raw : BigInt(raw);
  const [whole, frac = ''] = formatUnits(value, decimals).split('.');
  const wholeFmt = Number(whole).toLocaleString('en-US');
  const fracTrim = frac.slice(0, maxFraction).replace(/0+$/, '');
  return fracTrim ? `${wholeFmt}.${fracTrim}` : wholeFmt;
}

export function yesNo(v: boolean | undefined, unknown = 'Not checked'): string {
  return v === undefined ? unknown : v ? 'Yes' : 'No';
}

export function sentence(parts: (string | false | undefined | null)[]): string {
  return parts.filter(Boolean).join(' ');
}
