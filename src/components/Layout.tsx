import { History, Home, Info, Wallet } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Wordmark } from './Logo';

const LINKS = [
  { to: '/', label: 'Investigate', short: 'Investigate', icon: Home, end: true },
  { to: '/wallet', label: 'Wallet', short: 'Wallet', icon: Wallet, end: false },
  { to: '/history', label: 'History', short: 'History', icon: History, end: false },
  { to: '/about', label: 'Methodology', short: 'Method', icon: Info, end: false },
];

export default function Layout() {
  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-px after:opacity-80 after:[background:linear-gradient(90deg,transparent,rgba(240,90,54,0.7),transparent)] relative">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" className="shrink-0" aria-label="ChainWitness home">
            <Wordmark />
          </NavLink>
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {LINKS.map((l) => (
              <NavLink
                key={l.label}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `relative px-3 h-14 inline-flex items-center text-sm transition-colors ${
                    isActive ? 'text-text' : 'text-muted hover:text-text'
                  } ${isActive ? "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-accent" : ''}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <span className="ml-auto hidden text-xs text-muted sm:inline">Public on-chain data</span>
        </div>
      </header>

      <main className="flex-1 w-full mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 pb-28 md:pb-12">
        <Outlet />
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-4 border-t border-line bg-bg/95 backdrop-blur" aria-label="Primary mobile">
        {LINKS.map((l) => (
          <NavLink
            key={l.label}
            to={l.to}
            end={l.end}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] ${isActive ? 'text-accent' : 'text-muted'}`}
          >
            <l.icon size={18} />
            {l.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
