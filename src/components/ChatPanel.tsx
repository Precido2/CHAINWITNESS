import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { askInvestigator } from '../lib/api';
import type { ChatMessage, Investigation } from '../lib/types';
import { SectionTitle, Spinner } from './ui';

const SUGGESTED = ['Can the owner mint more?', 'Can holders be frozen?', 'Can liquidity be removed?', 'Is it upgradeable?', 'Who controls it?'];

export default function ChatPanel({ investigation }: { investigation: Investigation }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Ask about this address. Answers come only from this report, and I will say when the report does not cover a question.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const history = messages.slice(1);
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setInput('');
    setBusy(true);
    setError(null);
    try {
      const r = await askInvestigator(investigation, q, history);
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, fallback: r.fallback }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <section aria-labelledby="chat-heading">
      <SectionTitle>
        <span id="chat-heading">Ask about this report</span>
      </SectionTitle>
      <div className="max-h-96 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <p key={i} className="ml-10 rounded-lg bg-white/[0.05] px-3.5 py-2.5 text-sm">{m.content}</p>
          ) : (
            <div key={i} className="mr-6 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-text/90">
              {m.content}
              {m.fallback && <div className="mt-2 text-xs text-muted">Answered from the report data.</div>}
            </div>
          ),
        )}
        {busy && <div className="flex items-center gap-2 text-sm text-muted"><Spinner /> Checking the report</div>}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-warn">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {SUGGESTED.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => send(s)}
            className="rounded-full border border-line-strong px-3 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-text disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <label htmlFor="chat-input" className="sr-only">Question about this report</label>
        <input
          id="chat-input"
          className="input h-10 min-w-0 flex-1 px-3 text-sm"
          placeholder="Ask a question"
          value={input}
          maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn btn-primary h-10 w-10 px-0" aria-label="Send question">
          <Send size={15} />
        </button>
      </form>
    </section>
  );
}
