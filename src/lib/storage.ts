import type { Investigation, WatchEntry } from './types';

const KEY = 'chainwitness.investigations';
const WATCH_KEY = 'chainwitness.watchlist';
const MAX = 200;

function read<T>(key: string, fallback: T): T {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/** Real Avalanche investigations only. The demo is never persisted. */
export function loadInvestigations(): Investigation[] {
  const all = read<Investigation[]>(KEY, []);
  return Array.isArray(all) ? all.filter((i) => i.kind === 'real' && i.network === 'avalanche') : [];
}

export function saveInvestigation(inv: Investigation) {
  const all = loadInvestigations().filter((i) => i.id !== inv.id);
  all.unshift(inv);
  localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
}

export function updateInvestigation(id: string, patch: Partial<Pick<Investigation, 'notes'>>) {
  const all = loadInvestigations().map((i) => (i.id === id ? { ...i, ...patch } : i));
  localStorage.setItem(KEY, JSON.stringify(all));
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

export function loadWatchlist(): WatchEntry[] {
  const list = read<WatchEntry[]>(WATCH_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveWatchlist(list: WatchEntry[]) {
  localStorage.setItem(WATCH_KEY, JSON.stringify(list));
}

export function isWatched(address: string): boolean {
  return loadWatchlist().some((w) => w.address === address.toLowerCase());
}

export function addToWatchlist(address: string) {
  const a = address.toLowerCase();
  const list = loadWatchlist();
  if (list.some((w) => w.address === a)) return;
  list.unshift({ address: a, addedAt: new Date().toISOString() });
  saveWatchlist(list);
}

export function removeFromWatchlist(address: string) {
  saveWatchlist(loadWatchlist().filter((w) => w.address !== address.toLowerCase()));
}

/** Records the outcome of the latest check so the watchlist can show score changes. */
export function recordWatchCheck(inv: Investigation) {
  const list = loadWatchlist().map((w) =>
    w.address === inv.address
      ? { ...w, lastInvestigationId: inv.id, lastScore: inv.risk.score, lastRating: inv.risk.rating, lastCheckedAt: inv.finishedAt }
      : w,
  );
  saveWatchlist(list);
}
