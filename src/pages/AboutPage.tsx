import type { ReactNode } from 'react';
import { SectionTitle, StatusBadge } from '../components/ui';
import { CATEGORY_WEIGHTS, SEVERITY_FRACTION } from '../lib/risk/score';

export default function AboutPage() {
  return (
    <div className="max-w-3xl space-y-14">
      <header>
        <h1 className="text-glow text-3xl font-semibold tracking-tight sm:text-4xl">Methodology</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          How ChainWitness reads on-chain data, labels what it finds and scores risk. Read the limitations before relying on a result.
        </p>
      </header>

      <section aria-labelledby="how-h">
        <SectionTitle>
          <span id="how-h">How a report is built</span>
        </SectionTitle>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted marker:text-muted">
          <li><span className="text-text">Check the input.</span> An address or a transaction hash is recognised and validated.</li>
          <li><span className="text-text">Read the chain.</span> Contract code, balances, ownership and token data are read directly from Avalanche C-Chain.</li>
          <li><span className="text-text">Run checks.</span> Each check returns one of the four labels below.</li>
          <li><span className="text-text">Score.</span> A fixed formula calculates the score. No AI is involved in scoring.</li>
          <li><span className="text-text">Explain.</span> The assistant answers questions using only the report.</li>
        </ol>
      </section>

      <section aria-labelledby="labels-h">
        <SectionTitle>
          <span id="labels-h">Labels</span>
        </SectionTitle>
        <dl className="divide-y divide-line border-y border-line text-sm">
          <Row label={<StatusBadge status="Verified" />} text="Read directly from the chain." />
          <Row label={<StatusBadge status="Inferred" />} text="Based on a pattern in the contract code or a limited view. A signal, not proof." />
          <Row label={<StatusBadge status="Unavailable" />} text="The check could not be completed or needs data this tool does not have. Never counted as a pass." />
          <Row label={<StatusBadge status="Failed" />} text="The check ran and did not complete." />
        </dl>
      </section>

      <section aria-labelledby="score-h">
        <SectionTitle>
          <span id="score-h">Risk score</span>
        </SectionTitle>
        <p className="text-sm leading-relaxed text-muted">
          Each verified or inferred finding adds a share of its category weight, based on severity. A category never exceeds its maximum.
          The total is the score, from 0 to 100. Checks that are not verified add no risk, but they lower the checks-with-evidence figure.
        </p>
        <div className="mt-6 grid grid-cols-5 gap-px overflow-hidden rounded-md border border-line bg-line text-center text-xs">
          {(Object.entries(SEVERITY_FRACTION) as [string, number][]).map(([sev, f]) => (
            <div key={sev} className="bg-card py-3">
              <div className="capitalize text-muted">{sev}</div>
              <div className="mono mt-1 text-sm">{f * 100}%</div>
            </div>
          ))}
        </div>
        <table className="mt-8 w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr className="border-b border-line">
              <th className="py-2 font-normal">Category</th>
              <th className="py-2 text-right font-normal">Maximum points</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(CATEGORY_WEIGHTS).map((c) => (
              <tr key={c.label} className="border-b border-line last:border-0">
                <td className="py-3">{c.label}</td>
                <td className="mono py-3 text-right tabular-nums">{c.weight}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-sm text-muted">
          <span className="text-text">Ratings.</span> 0 to 24 is Low, 25 to 49 is Moderate, 50 to 74 is High, and 75 to 100 is Critical.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          The score is an indicator from visible rules. A low score does not mean a project is safe, and a high score does not prove wrongdoing.
        </p>
      </section>

      <section aria-labelledby="checks-h">
        <SectionTitle>
          <span id="checks-h">What is checked</span>
        </SectionTitle>
        <div className="grid gap-8 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-medium">Contracts</h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
              <li>Whether an address holds code or is a wallet</li>
              <li>Token name, symbol, decimals and total supply</li>
              <li>Owner, whether ownership is renounced, and the paused state</li>
              <li>Whether the contract is an upgradeable proxy</li>
              <li>Common privileged functions, such as mint, pause, freeze and upgrade</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-medium">Liquidity and wallets</h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
              <li>WAVAX pairs on two major Avalanche exchanges, with reserves</li>
              <li>Thin liquidity, when a pair holds less than 50 WAVAX</li>
              <li>Balance and transfers in the most recent blocks for a wallet</li>
              <li>The earliest inbound transfer in that window, and known contracts used</li>
              <li>Transactions, with status, parties, value, fee and the method called</li>
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="limits-h">
        <SectionTitle>
          <span id="limits-h">Limitations</span>
        </SectionTitle>
        <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed text-muted">
          <li><span className="text-text">Holder concentration is not shown.</span> A complete holder list needs an indexed history of every transfer.</li>
          <li><span className="text-text">Creation history is not shown.</span> Finding who deployed a contract needs an indexed history.</li>
          <li><span className="text-text">Wallet activity covers recent blocks only.</span> The first funder and older activity may fall outside the window.</li>
          <li><span className="text-text">Source code is not compared.</span> Verification status and audits are not checked.</li>
          <li><span className="text-text">Pattern checks can miss things.</span> Functions can be named differently or sit behind access control.</li>
          <li><span className="text-text">Liquidity coverage is limited.</span> Only the two listed exchanges and WAVAX pairs are checked.</li>
        </ul>
      </section>

      <section aria-labelledby="privacy-h">
        <SectionTitle>
          <span id="privacy-h">Your data</span>
        </SectionTitle>
        <p className="text-sm leading-relaxed text-muted">
          Reports, notes and the watchlist are saved in your browser only. The assistant receives the report you ask about and your question, so it can answer.
          Nothing is shared between visitors. Clear your browser storage to remove everything.
        </p>
      </section>
    </div>
  );
}

function Row({ label, text }: { label: ReactNode; text: string }) {
  return (
    <div className="grid gap-2 py-3.5 sm:grid-cols-[160px_1fr] sm:gap-6">
      <dt>{label}</dt>
      <dd className="text-muted">{text}</dd>
    </div>
  );
}
