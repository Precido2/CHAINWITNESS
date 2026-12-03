import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { aiEnabled, answerFromEvidence, answerWithModel, type ChatTurn, type EvidenceInvestigation } from './ai';

const app = express();
const PORT = Number(process.env.API_PORT ?? process.env.PORT ?? 8787);
const SOLANA_UPSTREAM = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

app.use(express.json({ limit: '256kb' }));

// Simple in-memory rate limit per IP to protect the model key and upstream RPC quotas.
const hits = new Map<string, number[]>();
function rateLimited(ip: string, max = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ai: aiEnabled() });
});

/**
 * Solana JSON-RPC proxy. Public Solana endpoints reject browser-origin requests (403),
 * so the browser calls this route and the server forwards to SOLANA_RPC_URL.
 * Only JSON-RPC POST bodies are forwarded.
 */
app.post('/api/rpc/solana', async (req, res) => {
  if (rateLimited(req.ip ?? 'unknown', 240)) {
    res.status(429).json({ error: 'Too many RPC requests. Slow down and try again.' });
    return;
  }
  const body = req.body as { jsonrpc?: unknown; method?: unknown } | undefined;
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    res.status(400).json({ error: 'Expected a JSON-RPC 2.0 request.' });
    return;
  }
  try {
    const upstream = await fetch(SOLANA_UPSTREAM, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    res.status(upstream.status).type('application/json').send(await upstream.text());
  } catch (err) {
    console.error('[rpc/solana] upstream failed:', (err as Error).message);
    res.status(502).json({ error: 'The Solana RPC upstream is unreachable.' });
  }
});

app.post('/api/chat', async (req, res) => {
  if (rateLimited(req.ip ?? 'unknown')) {
    res.status(429).json({ error: 'Too many questions. Wait a minute and try again.' });
    return;
  }
  const body = req.body as { investigation?: EvidenceInvestigation; question?: unknown; history?: unknown };
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 1000) : '';
  if (!body.investigation || !question) {
    res.status(400).json({ error: 'A question and an investigation are required.' });
    return;
  }
  const history: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .filter((m): m is ChatTurn => !!m && ['user', 'assistant'].includes((m as ChatTurn).role) && typeof (m as ChatTurn).content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    : [];

  try {
    const reply = aiEnabled()
      ? await answerWithModel(body.investigation, question, history)
      : answerFromEvidence(body.investigation, question);
    res.json(reply);
  } catch (err) {
    // Log server-side only. The client gets a generic message, never the key or raw SDK error.
    console.error('[chat] model call failed:', (err as Error).message);
    const fallback = answerFromEvidence(body.investigation, question);
    res.status(502).json({ ...fallback, error: 'The AI service failed. Showing the evidence-only answer instead.' });
  }
});

// Serve the built frontend in production (after `npm run build`).
const here = dirname(fileURLToPath(import.meta.url));
const distDir = join(here, '..', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir, { index: 'index.html', maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(distDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`ChainWitness on http://localhost:${PORT} (AI ${aiEnabled() ? 'enabled' : 'disabled, evidence-only fallback'}, frontend ${existsSync(distDir) ? 'served from dist' : 'not built (use npm run dev)'})`);
});
