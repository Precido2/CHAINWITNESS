import Anthropic from '@anthropic-ai/sdk';

/** Minimal shape the backend needs. Mirrors the frontend Investigation type, kept loose on purpose. */
export interface EvidenceInvestigation {
  kind?: string;
  network: string;
  address: string;
  addressType: string;
  summary: string;
  risk: { score: number; rating: string; coverage: number; notes: string[] };
  findings: { id: string; title: string; detail: string; status: string; severity: string; category: string; value?: string; evidence: string[] }[];
  unavailable: { id: string; title: string; reason: string }[];
  contract?: Record<string, unknown>;
  liquidity?: { status: string; note: string; pools: unknown[] };
  holders?: { status: string; method: string; top: { address: string; percent: number }[] };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatReply {
  reply: string;
  fallback: boolean;
  model?: string;
}

const SYSTEM_RULES = `You are the ChainWitness Investigator. You explain on-chain investigation results to a user in plain English.

Rules you must follow:
- Answer ONLY from the EVIDENCE JSON provided. Do not use outside knowledge about the project, token or team.
- Cite the finding titles you rely on. Mention each finding's status (Verified, Inferred, Unavailable, Failed).
- If the evidence does not answer the question, say so plainly and name the check that would answer it.
- Never say a project is safe, a scam, or a rug pull. Describe what the evidence shows and what permissions could be abused in principle.
- Missing data is not a pass. An Unavailable check means you do not know.
- Keep answers short: a few sentences or a short list.
- The risk score was computed by a deterministic formula. Do not change or recalculate it.`;

export function aiEnabled(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function answerWithModel(inv: EvidenceInvestigation, question: string, history: ChatTurn[]): Promise<ChatReply> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
  const system = `${SYSTEM_RULES}\n\nEVIDENCE:\n${JSON.stringify(compactEvidence(inv), null, 1)}`;
  const messages = [...history.slice(-8), { role: 'user' as const, content: question }];
  const res = await client.messages.create({ model, max_tokens: 700, system, messages });
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('\n').trim();
  return { reply: text || 'The model returned no text. Try rephrasing the question.', fallback: false, model };
}

/** Keeps the evidence payload bounded so the prompt stays small. */
function compactEvidence(inv: EvidenceInvestigation) {
  return {
    network: inv.network,
    address: inv.address,
    classification: inv.addressType,
    kind: inv.kind ?? 'real',
    summary: inv.summary,
    risk: inv.risk,
    findings: inv.findings.slice(0, 60).map((f) => ({ title: f.title, status: f.status, severity: f.severity, category: f.category, detail: f.detail, value: f.value, evidence: f.evidence.slice(0, 3) })),
    unavailable: inv.unavailable.slice(0, 30),
    contract: inv.contract,
    liquidity: inv.liquidity && { status: inv.liquidity.status, note: inv.liquidity.note, pools: inv.liquidity.pools.slice(0, 5) },
    holders: inv.holders && { status: inv.holders.status, method: inv.holders.method, top: inv.holders.top.slice(0, 5) },
  };
}

/**
 * Deterministic fallback used when no ANTHROPIC_API_KEY is configured.
 * It matches the question to relevant findings and quotes them. It does not invent claims.
 */
const TOPICS: { match: RegExp; label: string; pick: (f: EvidenceInvestigation['findings'][number]) => boolean; unavailable: RegExp; next: string }[] = [
  { match: /mint|supply|dilut/i, label: 'Minting', pick: (f) => /mint|supply/i.test(f.title + f.id) || f.category === 'token_authority', unavailable: /mint/i, next: 'Check who holds the mint key and whether it is a multisig or timelock.' },
  { match: /freez|frozen|blacklist|blocked|restrict/i, label: 'Freezing / blacklisting', pick: (f) => /freez|blacklist|restrict/i.test(f.title + f.id), unavailable: /freez|blacklist/i, next: 'Review the freeze and blacklist authorities and whether they can act on any holder.' },
  { match: /liquid|pool|pull|rug|remove/i, label: 'Liquidity', pick: (f) => f.category === 'liquidity', unavailable: /liquid/i, next: 'Verify the pool on the DEX and check whether LP tokens are locked or burned.' },
  { match: /upgrad|proxy|implementation|change the code/i, label: 'Upgradeability', pick: (f) => /proxy|upgrad/i.test(f.title + f.id), unavailable: /proxy|upgrad/i, next: 'Check who can upgrade the proxy and whether upgrades go through a timelock.' },
  { match: /owner|control|who|admin|privileg/i, label: 'Control / ownership', pick: (f) => f.category === 'admin_privileges' || /owner/i.test(f.title + f.id), unavailable: /owner|admin/i, next: 'Identify the owner account and check whether it is a multisig.' },
  { match: /holder|concentrat|whale|top/i, label: 'Holder concentration', pick: (f) => f.category === 'holder_concentration', unavailable: /holder/i, next: 'Use a full explorer index to get the complete holder list.' },
  { match: /pause|halt|stop/i, label: 'Pausing', pick: (f) => /pause/i.test(f.title + f.id), unavailable: /pause/i, next: 'Check who can pause and whether the pause is currently active.' },
];

export function answerFromEvidence(inv: EvidenceInvestigation, question: string): ChatReply {
  const topic = TOPICS.find((t) => t.match.test(question));
  const header = 'AI is not configured on this server (no ANTHROPIC_API_KEY). Answering from the evidence directly:\n\n';
  if (!topic) {
    const list = inv.findings.filter((f) => f.status !== 'Unavailable').slice(0, 6).map((f) => `• ${f.title} [${f.status}]`).join('\n');
    return {
      fallback: true,
      reply: `${header}I can't match that question to a specific check. Try asking about minting, freezing, liquidity, upgradeability, control, holders or pausing.\n\nKey findings:\n${list || '• None with evidence.'}`,
    };
  }
  const relevant = inv.findings.filter(topic.pick);
  const unavailable = inv.unavailable.filter((u) => topic.unavailable.test(u.id + u.title));
  if (relevant.length === 0 && unavailable.length === 0) {
    return { fallback: true, reply: `${header}**${topic.label}:** the investigation has no evidence on this. That is not enough to answer. ${topic.next}` };
  }
  const lines = relevant.map((f) => `• **${f.title}** [${f.status}, ${f.severity}]: ${f.detail}${f.value ? ` (${f.value})` : ''}`);
  const gaps = unavailable.map((u) => `• **${u.title}** [Unavailable]: ${u.reason}`);
  return {
    fallback: true,
    reply: `${header}**${topic.label}**\n${lines.join('\n') || '• No evidence was found for this topic.'}${gaps.length ? `\n\nNot verified:\n${gaps.join('\n')}` : ''}\n\nNext step: ${topic.next}`,
  };
}
