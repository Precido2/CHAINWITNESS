import type { ChatMessage, Investigation } from './types';

export const API_MISSING_MESSAGE =
  'The ChainWitness API is not running on this site. Solana lookups and the assistant need it. Run `npm run dev` locally, or `npm start` after `npm run build` on a server.';

export interface ChatResponse {
  reply: string;
  fallback: boolean;
  error?: string;
}

/** Sends the structured investigation and question to the backend. The browser never holds a model key. */
export async function askInvestigator(inv: Investigation, question: string, history: ChatMessage[]): Promise<ChatResponse> {
  let res: Response;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        investigation: inv,
        question,
        history: history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      }),
    });
  } catch {
    throw new Error(API_MISSING_MESSAGE);
  }
  const isJson = res.headers.get('content-type')?.includes('application/json') ?? false;
  if (!isJson || res.status === 404) throw new Error(API_MISSING_MESSAGE);
  const data = (await res.json()) as Partial<ChatResponse> & { error?: string };
  if (!data.reply) throw new Error(data.error ?? `The assistant request failed (HTTP ${res.status}).`);
  return { reply: data.reply, fallback: !!data.fallback, error: data.error };
}

/** Returns true when the API answers its health route with JSON. */
export async function apiAvailable(): Promise<{ ok: boolean; ai: boolean }> {
  try {
    const r = await fetch('/api/health');
    if (!r.headers.get('content-type')?.includes('application/json')) return { ok: false, ai: false };
    return (await r.json()) as { ok: boolean; ai: boolean };
  } catch {
    return { ok: false, ai: false };
  }
}

/** Maps low-level RPC failures to a message the user can act on. */
export function friendlyChainError(message: string): string {
  if (/\b404\b|could not be found|not found/i.test(message)) return API_MISSING_MESSAGE;
  if (/failed to fetch|networkerror|load failed/i.test(message)) return 'The RPC endpoint could not be reached. Check your connection or the RPC URL in settings.';
  return message;
}
