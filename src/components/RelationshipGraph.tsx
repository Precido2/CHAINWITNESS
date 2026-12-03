import { useMemo, useState } from 'react';
import { shortAddress } from '../lib/validate';
import type { WalletTx } from '../lib/types';

/**
 * Graph is built ONLY from real transactions in the scanned window.
 * Each edge = at least one observed native transfer between the centre address and a counterparty.
 */
export default function RelationshipGraph({ centre, txs }: { centre: string; txs: WalletTx[] }) {
  const [hover, setHover] = useState<string | null>(null);

  const nodes = useMemo(() => {
    const counts = new Map<string, { inbound: number; outbound: number }>();
    for (const t of txs) {
      if (t.direction === 'self' || !t.to) continue;
      const other = t.direction === 'in' ? t.from : t.to;
      if (!other || other.toLowerCase() === centre.toLowerCase()) continue;
      const c = counts.get(other) ?? { inbound: 0, outbound: 0 };
      if (t.direction === 'in') c.inbound++;
      else c.outbound++;
      counts.set(other, c);
    }
    return [...counts.entries()].sort((a, b) => b[1].inbound + b[1].outbound - (a[1].inbound + a[1].outbound)).slice(0, 14);
  }, [txs, centre]);

  if (nodes.length === 0) {
    return <p className="text-sm text-muted py-6 text-center">No counterparties in the scanned window, so there are no relationships to draw.</p>;
  }

  const W = 560;
  const H = 360;
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.min(cx, cy) - 56;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Counterparty relationship graph">
        <defs>
          <radialGradient id="centre-glow">
            <stop offset="0%" stopColor="#f05a36" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#f05a36" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={70} fill="url(#centre-glow)" />
        {nodes.map(([addr, c], i) => {
          const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
          const x = cx + R * Math.cos(angle);
          const y = cy + R * Math.sin(angle);
          const isIn = c.inbound > 0;
          const isOut = c.outbound > 0;
          const color = isIn && isOut ? '#f05a36' : isIn ? '#22c55e' : '#9298a5';
          const active = hover === addr;
          return (
            <g key={addr} onMouseEnter={() => setHover(addr)} onMouseLeave={() => setHover(null)} className="cursor-default">
              <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeOpacity={active ? 0.9 : 0.35} strokeWidth={1 + Math.min(4, c.inbound + c.outbound)} />
              <circle cx={x} cy={y} r={active ? 10 : 7} fill={color} fillOpacity={0.9} />
              <text x={x} y={y + (Math.sin(angle) > 0 ? 22 : -14)} textAnchor="middle" className="fill-muted" fontSize="10" fontFamily="ui-monospace, monospace">
                {shortAddress(addr)}
              </text>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={22} fill="#f05a36" />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fill="#fff" fontWeight="600">
          WALLET
        </text>
      </svg>
      <div className="flex flex-wrap gap-4 text-[11px] text-muted mt-2 justify-center">
        <span><span className="inline-block size-2 rounded-full bg-ok mr-1.5" />received from</span>
        <span><span className="inline-block size-2 rounded-full bg-muted mr-1.5" />sent to</span>
        <span><span className="inline-block size-2 rounded-full bg-accent mr-1.5" />both</span>
      </div>
      {hover && (
        <div className="mt-3 text-xs text-muted mono break-all text-center">
          {hover} · {nodes.find(([a]) => a === hover)?.[1].inbound ?? 0} in · {nodes.find(([a]) => a === hover)?.[1].outbound ?? 0} out
        </div>
      )}
    </div>
  );
}
