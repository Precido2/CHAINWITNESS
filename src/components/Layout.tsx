import { History, Home, Info, Network, Shield } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/history', label: 'History', icon: History, end: false },
  { to: '/wallet', label: 'Wallet Intel', icon: Network, end: false },
  { to: '/about', label: 'Methodology', icon: Info, end: false },
];

function navClass(active: boolean) {
  return `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
    active ? 'bg-accent/10 text-text shadow-[inset_2px_0_0_var(--color-accent)]' : 'text-muted hover:text-text hover:bg-white/5'
  }`;
}

export default function Layout() {
  return (
    <div className="flex min-h-full">
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-line bg-bg2 p-4 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-2 py-3 mb-4">
          <div className="grid place-items-center size-9 rounded-lg bg-gradient-to-br from-accent to-accent2 shadow-[0_0_20px_-4px_rgba(240,90,54,.6)]">
            <Shield size={18} className="text-white" />
          </div>
          <div>
            <div className="font-semibold tracking-tight">ChainWitness</div>
            <div className="text-[11px] text-muted">Investigate, don't trust</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {LINKS.map((l) => (
            <NavLink key={l.label} to={l.to} end={l.end} className={({ isActive }) => navClass(isActive)}>
              <l.icon size={17} />
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto text-[11px] leading-relaxed text-muted px-2">
          Indicators from public on-chain data. Not financial advice, and not a guarantee that a project is safe.
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden flex items-center gap-2 border-b border-line bg-bg2/90 backdrop-blur px-4 py-3 sticky top-0 z-20">
          <Shield size={18} className="text-accent" />
          <span className="font-semibold">ChainWitness</span>
        </header>
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-bg2/95 backdrop-blur grid grid-cols-4" aria-label="Primary">
        {LINKS.map((l) => (
          <NavLink key={l.label} to={l.to} end={l.end} className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${isActive ? 'text-accent' : 'text-muted'}`}>
            <l.icon size={19} />
            {l.label.replace(' Intel', '').replace('Methodology', 'Method')}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
