# ChainWitness

Investigate Avalanche C-Chain tokens, contracts, wallets and transactions using on-chain data. Each result shows what was verified, what was inferred, and what could not be checked.

## Run it

```bash
npm install
cp .env.example .env        # optional: ANTHROPIC_API_KEY enables the model-backed assistant
npm run dev                 # API on :8787, web on :5173
```

Production:

```bash
npm run build
npm start                   # serves the API and the built app on API_PORT (or PORT, then 8787)
```

The app needs its API server. A static host alone cannot run the assistant.

Tests: `npm test`. Typecheck: `npm run typecheck`.

## Features

- **Investigate an address.** Classifies the address, reads contract data, checks ownership, pause state, upgradeability and common privileged functions, and reads WAVAX pairs on two Avalanche exchanges. Scores risk with a fixed, published formula.
- **Transaction check.** Status, block, time, sender, recipient, value, fee, gas used, and the method called when the selector is a common one.
- **Wallet activity.** Balance, transfers in the most recent blocks, the earliest inbound transfer in that window, and known contracts used.
- **Watchlist.** Keep addresses, re-check them one at a time or all at once, and see whether the score moved.
- **Reports.** Saved locally with private notes. Export as text, findings CSV or JSON. Run again to create a fresh report.
- **Compare.** Two saved reports side by side, with the findings that differ.
- **Assistant.** Answers questions using only the report. Uses a model when `ANTHROPIC_API_KEY` is set, and a rule-based answer from the report otherwise.

## Evidence labels

- **Verified:** read directly from the chain.
- **Inferred:** based on a pattern in contract code or a limited view.
- **Unavailable:** not completed, or needs data this tool does not have. Never counted as a pass.
- **Failed:** the check ran and did not complete.

## Risk score

A fixed formula in `src/lib/risk/score.ts`. Each verified or inferred finding adds a share of its category weight by severity (low 25%, medium 50%, high 75%, critical 100%). Categories are capped:

| Category | Max |
|---|---|
| Contract security | 20 |
| Admin privileges | 25 |
| Liquidity | 20 |
| Holder concentration | 15 |
| Wallet behaviour | 10 |
| Token authority | 10 |

Bands: 0–24 Low, 25–49 Moderate, 50–74 High, 75–100 Critical. Unverified checks add no risk and lower the checks-with-evidence figure. The AI never scores.

## Limits

- Holder concentration needs an indexed transfer history. It is shown as not verified.
- Contract creation history needs an indexed history. It is shown as not verified.
- Wallet activity covers the most recent blocks only.
- Liquidity is checked only on two Avalanche exchanges, against WAVAX pairs.
- Pattern checks can miss privileged functions with unusual names.

A score is an indicator, not a guarantee. A low score does not mean a project is safe.

## Layout

```
src/
  lib/           checks, scoring, reports, storage, transaction and watchlist logic
    avalanche/   contract and wallet reads
    risk/        scoring formula and tests
  pages/         Dashboard, Results, Transaction, Wallet, Watchlist, History, Compare, Methodology
  components/    layout, UI primitives, assistant panel, graph, advanced settings
server/
  index.ts       API: /api/chat, /api/health, and the built app in production
  ai.ts          model call with a rule-based fallback
```

## Privacy

Reports, notes, the watchlist and the custom endpoint setting are stored in the browser only. The assistant receives the report you ask about and your question. The app has no accounts and no analytics.

## Environment

`.env.example` lists the only server settings: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `API_PORT`.
