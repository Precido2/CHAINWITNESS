import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Send, User } from 'lucide-react';
import { askInvestigator } from '../lib/api';
import type { ChatMessage, Investigation } from '../lib/types';
import { Card, SectionTitle, Spinner } from './ui';

const SUGGESTED = [
  'Can the dev mint more?',
  'Can holders be frozen?',
  'Can liquidity be pulled?',
  'Is it upgradeable?',
  'Who controls it?',
  'What should I check next?',
];

export default function ChatPanel({ investigation }: { investigation: Investigation }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: `Ask me about this ${investigation.addressType.toLowerCase()}. I answer only from the evidence in this investigation, and I will say when that is not enough.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: ChatMessage[] = [...messages, { role: 'user', content: q }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError(null);
    try {
      const r = await askInvestigator(investigation, q, messages.filter((m) => m !== messages[0]));
      setMessages((m) => [...m, { role: 'assistant', content: r.reply, fallback: r.fallback }]);
      if (r.error) setError(r.error);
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
    <Card>
      <SectionTitle>Ask the Investigator</SectionTitle>
      <div className="flex flex-wrap gap-2 mb-4">
        {SUGGESTED.map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => send(s)} className="btn-ghost text-xs px-3 py-1.5 disabled:opacity-40">
            {s}
          </button>
        ))}
      </div>
      <div className="max-h-96 overflow-y-auto space-y-3 pr-1" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && <Bot size={18} className="mt-1 shrink-0 text-accent" />}
            <div className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap max-w-[85%] ${m.role === 'user' ? 'bg-accent/15 border border-accent/30' : 'bg-bg2 border border-line'}`}>
              {m.content}
              {m.fallback && <div className="mt-2 text-[11px] text-muted">Evidence-only answer (AI not configured)</div>}
            </div>
            {m.role === 'user' && <User size={18} className="mt-1 shrink-0 text-muted" />}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner /> Checking the evidence…
          </div>
        )}
        <div ref={endRef} />
      </div>
      {error && <p className="mt-3 text-xs text-warn">{error}</p>}
      <form onSubmit={onSubmit} className="mt-4 flex gap-2">
        <label htmlFor="chat-input" className="sr-only">Ask a question about this investigation</label>
        <input
          id="chat-input"
          className="input flex-1 px-3.5 py-2.5 text-sm"
          placeholder="Ask about permissions, liquidity, holders…"
          value={input}
          maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn-primary px-4 py-2.5 inline-flex items-center gap-2 text-sm">
          <Send size={15} /> Ask
        </button>
      </form>
    </Card>
  );
}
