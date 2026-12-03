import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { isValidRpcUrl, loadCustomRpc, saveCustomRpc } from '../lib/chains';

/** Advanced setting: use your own Avalanche endpoint. The default is not shown. */
export default function RpcSettings({ onChange }: { onChange?: () => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(() => loadCustomRpc());
  const [status, setStatus] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);

  function save() {
    const v = value.trim();
    if (v && !isValidRpcUrl(v)) {
      setStatus({ tone: 'bad', text: 'Enter a full https:// URL.' });
      return;
    }
    saveCustomRpc(v);
    setStatus({ tone: 'ok', text: v ? 'Saved. Lookups will use this endpoint in this browser.' : 'Reset to the default endpoint.' });
    onChange?.();
  }

  return (
    <div className="text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 text-muted transition-colors hover:text-text"
      >
        <SlidersHorizontal size={14} aria-hidden="true" /> Advanced
      </button>
      {open && (
        <div className="panel mt-3 space-y-3 p-4">
          <label htmlFor="rpc-url" className="block text-sm font-medium">Custom network endpoint</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="rpc-url"
              className="input mono h-9 min-w-0 flex-1 px-3 text-xs"
              placeholder="https://"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <button type="button" onClick={save} className="btn btn-secondary h-9">Save</button>
          </div>
          {status && <p className={`text-xs ${status.tone === 'ok' ? 'text-ok' : 'text-bad'}`}>{status.text}</p>}
          <p className="text-xs text-muted">Stored only in this browser. Use your own endpoint for large scans.</p>
        </div>
      )}
    </div>
  );
}
