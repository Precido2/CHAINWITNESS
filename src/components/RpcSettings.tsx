import { useState } from 'react';
import { Settings2 } from 'lucide-react';
import { DEFAULT_RPC, isValidRpcUrl, loadRpcOverrides, saveRpcOverrides } from '../lib/chains';
import type { Network } from '../lib/types';

export default function RpcSettings({ network, onChange }: { network: Network; onChange?: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(() => loadRpcOverrides()[network] ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function save() {
    const v = value.trim();
    if (v && !isValidRpcUrl(v)) {
      setErr('Enter a full http(s) URL.');
      return;
    }
    const o = loadRpcOverrides();
    if (v) o[network] = v;
    else delete o[network];
    saveRpcOverrides(o);
    setErr(null);
    setSaved(v ? 'Custom RPC saved in this browser.' : 'Using default RPC.');
    onChange?.(v);
  }

  return (
    <div className="text-sm">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-1.5 text-muted hover:text-text transition-colors">
        <Settings2 size={14} /> RPC endpoint
      </button>
      {open && (
        <div className="mt-3 panel p-4 space-y-2">
          <label htmlFor={`rpc-${network}`} className="block text-xs text-muted">
            {network === 'avalanche' ? 'Avalanche C-Chain' : 'Solana'} RPC URL (default: <span className="mono">{DEFAULT_RPC[network]}</span>)
          </label>
          <div className="flex gap-2">
            <input id={`rpc-${network}`} className="input flex-1 px-3 py-2 mono text-xs" placeholder="https://…" value={value} onChange={(e) => setValue(e.target.value)} />
            <button type="button" onClick={save} className="btn btn-secondary h-9 text-xs">Save</button>
          </div>
          {err && <p className="text-xs text-bad">{err}</p>}
          {saved && !err && <p className="text-xs text-ok">{saved}</p>}
          <p className="text-[11px] text-muted">Stored only in this browser. Public RPCs may rate-limit scans. Use your own endpoint for heavier wallet scans.</p>
        </div>
      )}
    </div>
  );
}
