import { Bookmark, GitCompare, History, Info, Search, Wallet } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Wordmark } from './Logo';

const LINKS = [
  { to: '/', label: 'Investigate', short: 'Search', icon: Search, end: true },
  { to: '/watchlist', label: 'Watchlist', short: 'Watch', icon: Bookmark, end: false },
  { to: '/wallet', label: 'Wallet', short: 'Wallet', icon: Wallet, end: false },
  { to: '/history', label: 'History', short: 'History', icon: History, end: false },
  { to: '/compare', label: 'Compare', short: 'Compare', icon: GitCompare, end: false },
  { to: '/about', label: 'Methodology', short: 'Method', icon: Info, end: false },
];

export default function Layout() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur-md relative">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" className="shrink-0" aria-label="ChainWitness home">
            <Wordmark />
          </NavLink>
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {LINKS.map((l) => (
              <NavLink
                key={l.label}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm transition-colors ${
                    isActive ? 'bg-white/[0.06] text-text' : 'text-muted hover:bg-white/[0.03] hover:text-text'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_rgba(240,90,54,0.9)]" aria-hidden="true" />
            Avalanche C-Chain
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-[linear-gradient(90deg,transparent,rgba(240,90,54,0.6),transparent)]" aria-hidden="true" />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:py-12 lg:pb-16">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-bg/95 backdrop-blur-md lg:hidden" aria-label="Primary mobile">
        {LINKS.map((l) => (
          <NavLink
            key={l.label}
            to={l.to}
            end={l.end}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[10px] ${isActive ? 'text-accent' : 'text-muted'}`}
          >
            <l.icon size={18} strokeWidth={1.75} />
            {l.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
