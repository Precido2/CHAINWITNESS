import type { ChatMessage, Investigation } from './types';

/** Shown to visitors. Operational detail stays in the server logs. */
export const SERVICE_UNAVAILABLE = 'This feature is temporarily unavailable. Try again in a few minutes.';

export interface ChatResponse {
  reply: string;
  fallback: boolean;
}

/** Sends the structured report and a question to the backend. The browser never holds a model key. */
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
    throw new Error(SERVICE_UNAVAILABLE);
  }
  const isJson = res.headers.get('content-type')?.includes('application/json') ?? false;
  if (!isJson) throw new Error(SERVICE_UNAVAILABLE);
  const data = (await res.json()) as Partial<ChatResponse> & { error?: string };
  if (!data.reply) throw new Error(data.error ?? 'The assistant could not answer. Try rephrasing the question.');
  return { reply: data.reply, fallback: !!data.fallback };
}

/** True when the service answers its health route. */
export async function serviceOnline(): Promise<boolean> {
  try {
    const r = await fetch('/api/health');
    return r.headers.get('content-type')?.includes('application/json') === true && r.ok;
  } catch {
    return false;
  }
}

/** Turns low-level failures into a message a visitor can act on. Raw error text is never shown. */
export function friendlyChainError(message: string): string {
  if (/failed to fetch|networkerror|load failed|timeout|timed out/i.test(message)) {
    return 'The network did not respond. Check your connection, then try again. You can also set a different RPC endpoint in settings.';
  }
  if (/429|rate/i.test(message)) return 'The network is rate-limiting requests right now. Wait a moment and try again.';
  if (/invalid|not a valid/i.test(message)) return message;
  return 'The lookup could not be completed. Try again shortly.';
}
