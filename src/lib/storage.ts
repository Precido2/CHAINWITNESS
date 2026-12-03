import type { Investigation } from './types';

const KEY = 'chainwitness.investigations';
const MAX = 200;

/** Real investigations only. The demo is never persisted, so it cannot be mistaken for real data. */
export function loadInvestigations(): Investigation[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Investigation[];
    return Array.isArray(parsed) ? parsed.filter((i) => i.kind === 'real') : [];
  } catch {
    return [];
  }
}

export function saveInvestigation(inv: Investigation) {
  const all = loadInvestigations().filter((i) => i.id !== inv.id);
  all.unshift(inv);
  localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
}

export function getInvestigation(id: string): Investigation | undefined {
  return loadInvestigations().find((i) => i.id === id);
}

export function deleteInvestigation(id: string) {
  localStorage.setItem(KEY, JSON.stringify(loadInvestigations().filter((i) => i.id !== id)));
}

export function clearInvestigations() {
  localStorage.removeItem(KEY);
}
