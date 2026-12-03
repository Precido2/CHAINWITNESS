import type { ChatMessage, Investigation } from './types';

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
    throw new Error('The ChainWitness API is not reachable. Start it with `npm run dev` or `npm start`.');
  }
  const data = (await res.json().catch(() => ({}))) as Partial<ChatResponse> & { error?: string };
  if (!data.reply) throw new Error(data.error ?? `The assistant request failed (HTTP ${res.status}).`);
  return { reply: data.reply, fallback: !!data.fallback, error: data.error };
}

export async function apiHealth(): Promise<{ ok: boolean; ai: boolean } | null> {
  try {
    const r = await fetch('/api/health');
    return (await r.json()) as { ok: boolean; ai: boolean };
  } catch {
    return null;
  }
}
