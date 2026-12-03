import { Card, SectionTitle, StatusBadge } from '../components/ui';
import { CATEGORY_WEIGHTS, SEVERITY_FRACTION } from '../lib/risk/score';

export default function AboutPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Methodology</h1>
        <p className="text-muted text-sm mt-1">How ChainWitness collects data, checks it and scores risk. Read the limitations before you rely on a result.</p>
      </header>

      <Card>
        <SectionTitle>Pipeline</SectionTitle>
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-muted">
          <li><span className="text-text">Validate</span>: check the address format and detect the network.</li>
          <li><span className="text-text">Detect</span>: contract or wallet (Avalanche via code size, Solana via account owner).</li>
          <li><span className="text-text">Fetch</span>: read on-chain data from the RPC you chose (default public endpoints).</li>
          <li><span className="text-text">Check</span>: run each check and label it with a status.</li>
          <li><span className="text-text">Score</span>: apply the formula below in code. The AI never scores.</li>
          <li><span className="text-text">Explain</span>: the AI Investigator answers from the stored evidence only, when enabled.</li>
          <li><span className="text-text">Report</span>: export as Markdown or JSON.</li>
        </ol>
      </Card>

      <Card>
        <SectionTitle>Evidence labels</SectionTitle>
        <div className="space-y-3 text-sm text-muted">
          <div className="flex gap-3"><StatusBadge status="Verified" /> Read directly from chain state or an RPC response.</div>
          <div className="flex gap-3"><StatusBadge status="Inferred" /> Derived from bytecode patterns or a limited view. It is a signal, not proof.</div>
          <div className="flex gap-3"><StatusBadge status="Unavailable" /> The check could not be run or returned no data. This is never counted as a pass.</div>
          <div className="flex gap-3"><StatusBadge status="Failed" /> A check ran and errored.</div>
        </div>
      </Card>

      <Card>
        <SectionTitle>Risk formula</SectionTitle>
        <p className="text-sm text-muted mb-4">Each Verified or Inferred finding adds a share of its category weight, based on severity. A category is capped at its weight. The total is the score (0–100). Unavailable checks add no risk and reduce coverage.</p>
        <div className="grid grid-cols-5 gap-2 mb-4 text-center text-xs">
          {(Object.entries(SEVERITY_FRACTION) as [string, number][]).map(([sev, f]) => (
            <div key={sev} className="rounded-lg border border-line bg-bg2 py-2">
              <div className="uppercase tracking-wider text-muted text-[10px]">{sev}</div>
              <div className="mono mt-1">{f * 100}%</div>
            </div>
          ))}
        </div>
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-muted text-left"><tr><th className="py-2 font-medium">Category</th><th className="py-2 font-medium text-right">Max points</th></tr></thead>
          <tbody className="divide-y divide-line">
            {Object.values(CATEGORY_WEIGHTS).map((c) => (
              <tr key={c.label}><td className="py-2">{c.label}</td><td className="py-2 text-right mono">{c.weight}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-muted mt-4"><span className="text-text">Bands:</span> 0–24 Low · 25–49 Moderate · 50–74 High · 75–100 Critical.</p>
        <p className="text-xs text-muted mt-2">A score is an indicator from visible rules, not a guarantee. A low score does not mean a project is safe.</p>
      </Card>

      <Card>
        <SectionTitle>Avalanche checks</SectionTitle>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted">
          <li>EOA vs contract, AVAX balance, nonce.</li>
          <li>ERC-20 metadata: name, symbol, decimals, total supply.</li>
          <li>Owner (owner()), renounced status, paused state.</li>
          <li>Upgradeable proxy via EIP-1967 implementation and admin slots.</li>
          <li>Privileged functions found by PUSH4 selector scan: mint, pause, blacklist, freeze, upgrade, burn, ownership.</li>
          <li>WAVAX pairs on Trader Joe v1 and Pangolin factories, with reserves.</li>
          <li>Native transfers in the last 100 blocks for wallets, with the earliest inbound transfer in that window.</li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Solana checks</SectionTitle>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted">
          <li>Account owner, executable flag, mint vs wallet classification.</li>
          <li>Mint and freeze authorities, and whether one key holds both.</li>
          <li>Token supply and decimals.</li>
          <li>Top 20 token accounts and their share of supply.</li>
          <li>SOL balance and the 25 most recent signatures.</li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Known limitations</SectionTitle>
        <ul className="list-disc pl-5 space-y-2 text-sm text-muted">
          <li><span className="text-text">No full holder analysis on Avalanche.</span> A correct holder list needs every Transfer event since deployment. Public RPC cannot provide that reliably, so holder concentration is reported as Unavailable.</li>
          <li><span className="text-text">Wallet history is a recent window.</span> Avalanche scans the last 100 blocks. The first funder and full history may be older.</li>
          <li><span className="text-text">No contract creator or source verification.</span> These need an explorer index.</li>
          <li><span className="text-text">Selector scans are signals.</span> Functions can be named differently or hidden behind proxies and access control.</li>
          <li><span className="text-text">Liquidity is limited to the listed DEX factories and WAVAX pairs.</span> Other DEXes and quote tokens are not checked.</li>
          <li><span className="text-text">Solana token transfer and graph detail is limited</span> to the most recent signatures.</li>
          <li><span className="text-text">Public RPCs rate-limit.</span> Set your own endpoint in the RPC settings for heavier scans.</li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Data and privacy</SectionTitle>
        <p className="text-sm text-muted">Investigations are saved only in this browser (localStorage). The AI route receives the structured evidence for one investigation and your question. It never receives API keys from the browser, and no model key is shipped to the frontend.</p>
      </Card>
    </div>
  );
}
