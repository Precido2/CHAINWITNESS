import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { aiEnabled, answerFromEvidence, answerWithModel, type ChatTurn, type EvidenceInvestigation } from './ai';

const app = express();
const PORT = Number(process.env.API_PORT ?? process.env.PORT ?? 8787);

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Simple in-memory rate limit per IP to protect the model key.
const hits = new Map<string, number[]>();
function rateLimited(ip: string, max = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/chat', async (req, res) => {
  if (rateLimited(req.ip ?? 'unknown')) {
    res.status(429).json({ error: 'Too many questions. Wait a minute and try again.' });
    return;
  }
  const body = req.body as { investigation?: EvidenceInvestigation; question?: unknown; history?: unknown };
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 1000) : '';
  if (!body.investigation || !question) {
    res.status(400).json({ error: 'A question and a report are required.' });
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
    res.json({ reply: reply.reply, fallback: reply.fallback });
  } catch (err) {
    // Details stay in the server log. Visitors get the evidence-only answer.
    console.error('[chat] model call failed:', (err as Error).message);
    const fallback = answerFromEvidence(body.investigation, question);
    res.json({ reply: fallback.reply, fallback: true });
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
  console.log(`ChainWitness listening on port ${PORT} (assistant: ${aiEnabled() ? 'model' : 'evidence-only'})`);
});
