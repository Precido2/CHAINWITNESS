import type { ReactNode } from 'react';
import type { Status, Severity } from '../lib/types';
import { ratingFor } from '../lib/risk/score';

const STATUS_STYLE: Record<Status, string> = {
  Verified: 'text-ok border-ok/40 bg-ok/10',
  Inferred: 'text-warn border-warn/40 bg-warn/10',
  Unavailable: 'text-muted border-muted/40 bg-white/5',
  Failed: 'text-bad border-bad/40 bg-bad/10',
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[status]}`}>{status}</span>;
}

const SEV_STYLE: Record<Severity, string> = {
  info: 'text-muted',
  low: 'text-ok',
  medium: 'text-warn',
  high: 'text-accent',
  critical: 'text-bad',
};

export function SeverityText({ severity }: { severity: Severity }) {
  return <span className={`text-[11px] uppercase tracking-wider font-semibold ${SEV_STYLE[severity]}`}>{severity}</span>;
}

const RATING_STYLE: Record<ReturnType<typeof ratingFor>, string> = {
  Low: 'text-ok border-ok/40 bg-ok/10',
  Moderate: 'text-warn border-warn/40 bg-warn/10',
  High: 'text-accent border-accent/40 bg-accent/10',
  Critical: 'text-bad border-bad/50 bg-bad/15',
};

export function RatingBadge({ rating }: { rating: ReturnType<typeof ratingFor> }) {
  return <span className={`inline-flex rounded-md border px-2.5 py-0.5 text-xs font-semibold ${RATING_STYLE[rating]}`}>{rating}</span>;
}

export function Card({ children, className = '', glow = false }: { children: ReactNode; className?: string; glow?: boolean }) {
  return <section className={`card p-5 ${glow ? 'card-glow' : ''} ${className}`}>{children}</section>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">{children}</h2>
      {aside}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-10 px-4">
      <div className="grid place-items-center size-12 rounded-xl border border-line bg-bg2 text-accent">{icon}</div>
      <div className="font-medium">{title}</div>
      {children && <div className="text-sm text-muted max-w-md">{children}</div>}
      {action}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">
      {message}
    </div>
  );
}

export function KV({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <dt className="text-[11px] uppercase tracking-wider text-muted">{label}</dt>
      <dd className={`text-sm break-all ${mono ? 'mono' : ''}`}>{value}</dd>
    </div>
  );
}

export function Spinner() {
  return <span className="inline-block size-4 rounded-full border-2 border-accent/30 border-t-accent animate-spin" aria-hidden />;
}

export function DemoTag() {
  return <span className="rounded-md border border-warn/50 bg-warn/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-warn">Demo: synthetic data</span>;
}
