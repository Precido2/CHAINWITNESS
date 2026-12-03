import type { ReactNode } from 'react';
import type { Severity, Status } from '../lib/types';
import { ratingFor } from '../lib/risk/score';

type Rating = ReturnType<typeof ratingFor>;

const STATUS_DOT: Record<Status, string> = {
  Verified: 'bg-ok',
  Inferred: 'bg-warn',
  Unavailable: 'bg-muted/60',
  Failed: 'bg-bad',
};

/** Status is a dot plus a plain word. Colour alone never carries the meaning. */
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={`size-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {status}
    </span>
  );
}

const SEV_TEXT: Record<Severity, string> = {
  info: 'text-muted',
  low: 'text-ok',
  medium: 'text-warn',
  high: 'text-accent',
  critical: 'text-bad',
};

export function SeverityText({ severity }: { severity: Severity }) {
  return <span className={`text-xs font-medium capitalize ${SEV_TEXT[severity]}`}>{severity}</span>;
}

const RATING_TEXT: Record<Rating, string> = {
  Low: 'text-ok',
  Moderate: 'text-warn',
  High: 'text-accent',
  Critical: 'text-bad',
};

export function RatingBadge({ rating }: { rating: Rating }) {
  return <span className={`text-sm font-semibold ${RATING_TEXT[rating]}`}>{rating}</span>;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel p-5 ${className}`}>{children}</section>;
}

/** Section heading with a small glowing accent bar. The bar is the only glow inside a section. */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-3 text-base font-semibold tracking-tight text-text">
        <span aria-hidden="true" className="h-4 w-[3px] rounded-full bg-accent shadow-[0_0_12px_rgba(240,90,54,0.7)]" />
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-4">
      {icon && <div className="mb-1 text-muted">{icon}</div>}
      <div className="text-sm font-medium">{title}</div>
      {children && <div className="text-sm text-muted max-w-md">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md border border-bad/30 bg-bad/5 px-4 py-3 text-sm text-text">
      {message}
    </div>
  );
}

export function KV({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`text-sm break-all ${mono ? 'mono' : ''}`}>{value}</dd>
    </div>
  );
}

export function Spinner() {
  return <span className="inline-block size-4 rounded-full border-2 border-line-strong border-t-accent animate-spin" aria-hidden="true" />;
}

export function DemoTag() {
  return <span className="inline-flex rounded border border-warn/40 px-2 py-0.5 text-xs font-medium text-warn">Demo data</span>;
}
