# ChainWitness

**Don't trust the token. Investigate it.**

ChainWitness investigates tokens, smart contracts and wallets on **Avalanche C-Chain** (priority) and **Solana** using live on-chain data, then scores risk with a visible formula and explains the findings in plain English.

## Quick start

```bash
npm install
cp .env.example .env        # optional: add ANTHROPIC_API_KEY for the AI Investigator
npm run dev                 # API on :8787, web on :5173
```

Open http://localhost:5173.

### Production

```bash
npm run build               # type-checks, builds the frontend to dist/
npm start                   # serves the API and dist/ on API_PORT (or PORT, then 8787)
```

Deploy `npm run build && npm start` to any Node 20+ host. Set `ANTHROPIC_API_KEY` and `SOLANA_RPC_URL` as server environment variables.

### Tests

```bash
npm test                    # unit tests for the risk formula
npm run typecheck
```

## What it does

| Page | Contents |
|---|---|
| Dashboard | Address search, network selector, START INVESTIGATION with live progress, recent investigations, totals, latest findings, labelled demo |
| Investigation | Risk score with per-category breakdown, findings grouped by status, contract / liquidity / holder / wallet sections, Ask the Investigator, report export |
| Wallet Intel | Balances, recent transactions, funding trail (window), known-contract interactions, relationship graph |
| History | Past real investigations stored in this browser, with delete and clear |
| Methodology | Pipeline, evidence labels, scoring formula, checks, limitations |

Pipeline: validate address → detect type → fetch data → run checks → score risk → AI explanation → report.

## Evidence rules

Every finding carries one status:

- **Verified**: read directly from chain state or an RPC response.
- **Inferred**: derived from bytecode patterns or a limited view. A signal, not proof.
- **Unavailable**: the check could not run or returned nothing. Never counted as a pass.
- **Failed**: the check ran and errored.

Missing data never counts as a passed check. Unavailable checks add no risk points but lower the **coverage** figure shown next to the score.

## Risk score

Transparent and computed in code (`src/lib/risk/score.ts`). The AI never scores.

- Each Verified or Inferred finding contributes a severity share of its category weight: info 0%, low 25%, medium 50%, high 75%, critical 100%.
- A category is capped at its weight. The total is the score, 0–100.
- Categories and max points: Contract security 20 · Admin privileges 25 · Liquidity 20 · Holder concentration 15 · Wallet behaviour 10 · Token authority 10.
- Bands: 0–24 Low · 25–49 Moderate · 50–74 High · 75–100 Critical.

A score is an indicator from visible rules, not a guarantee. A low score does not mean a project is safe.

## Architecture

```
src/
  lib/
    avalanche/   client, contract checks (owner, paused, EIP-1967 proxy, selector scan, WAVAX pools), wallet scan
    solana/      mint/freeze authorities, supply, top token accounts, balances, signatures
    risk/        scoring formula + tests
    investigate.ts  orchestrator: validate → detect → fetch → check → score
    report.ts    Markdown export
    storage.ts   localStorage history (real investigations only)
    demo.ts      clearly labelled synthetic demo (never saved)
    chains.ts    RPC defaults, custom RPC overrides
  pages/ components/   React UI (Tailwind, Recharts, Lucide)
server/
  index.ts       Express: /api/chat, /api/rpc/solana, /api/health, serves dist/
  ai.ts          Claude call with evidence-only prompt + deterministic fallback
```

- **AI calls go through the backend.** The browser sends one investigation's structured evidence and your question. The model key never leaves the server.
- **Solana RPC goes through a proxy** (`/api/rpc/solana`) because public Solana endpoints reject browser origins with 403.
- **Avalanche RPC is called from the browser** by default. Public endpoints allow it.
- **Custom RPCs:** each user can set their own endpoint per network in the UI. It is stored only in that browser.
- **Persistence:** localStorage only. No Supabase, so there is no server-side history.

## AI Investigator

- With `ANTHROPIC_API_KEY`: answers via Claude, using only the evidence JSON for that investigation. It cites findings and their status, says when evidence is insufficient, and never calls a project safe or a scam.
- Without a key: a deterministic, evidence-only answer. It matches the question to findings and quotes them. It is labelled as such.
- Rate limit: 30 questions per minute per IP.

## Known limitations

These are real constraints of public RPC, not bugs. They are shown in the app as Unavailable rather than estimated.

1. **Avalanche holder concentration is not computed.** A correct holder list needs every Transfer event since deployment. Public RPC limits make that unreliable without an indexer.
2. **Avalanche creator / deployer history is not available.** Finding the creating transaction needs an explorer index.
3. **Verified source code status is not checked.** It is an explorer feature.
4. **Wallet history is a recent window.** Avalanche scans the last 100 blocks. The true first funder and full history may be older.
5. **Token transfer history is not shown** on Wallet Intel for the same reason as (1).
6. **Liquidity coverage is narrow.** Only WAVAX pairs on Trader Joe v1 and Pangolin factories are checked. Other DEXes and quote tokens are not.
7. **Selector scans are signals.** Functions can be renamed or hidden behind proxies and access control. OPCODE-level checks (DELEGATECALL, SELFDESTRUCT) are deliberately not reported because raw byte matching gives too many false positives.
8. **Solana wallet graph and history are limited** to the 25 most recent signatures. Parsed transactions are not fetched.
9. **Solana holder concentration** uses the top 20 token accounts. Owners with several token accounts can look less concentrated than they are.
10. **Public RPCs rate-limit** (HTTP 429). A rate-limited check becomes Unavailable with the error text. Use your own RPC endpoint for heavier scans.
11. **Upgrade authority of Solana programs** is not checked.

## Data rules

- Never fabricated. Empty states replace estimated stats.
- The **demo investigation is hand-written synthetic data**, labelled DEMO in every view, and is never saved to history.
- Wallet graph edges come only from real observed native transfers in the scanned window.

## Environment

See `.env.example`. Server-side only: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `API_PORT`/`PORT`, `SOLANA_RPC_URL`. No secret keys are read by the frontend.

## Known build notes

- The production JS bundle is about 1.2 MB (≈366 kB gzip), mostly Solana web3.js and Recharts. Route-level code splitting would reduce the initial load.
- The dev server script pins `API_PORT=8787` in `package.json`, which is a POSIX shell form. On Windows, set `API_PORT` in your environment instead.
