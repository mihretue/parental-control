import { useState } from 'react';
import { api, CATEGORIES, Category, Stats } from '../api';
import { errorText, useApi } from '../useApi';

/** Split pasted text (one per line or comma-separated) into entries; the server validates each. */
function entries(text: string): string[] {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function Blocklists({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, reload } = useApi<Stats>('/admin/stats', onUnauthorized);
  const [category, setCategory] = useState<Category>('gambling');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(mode: 'add' | 'remove') {
    const domains = entries(text);
    if (!domains.length) return;
    if (mode === 'remove' && !window.confirm(`Remove ${domains.length} domain(s) from "${category}"?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === 'add') {
        const res = await api<{ added: number; skipped: number; version: number }>(`/admin/blocklists/${category}`, {
          method: 'POST',
          body: { domains, source: 'admin' },
        });
        setMessage(
          `Added ${res.added} new domain(s) to "${category}"` +
            (res.skipped ? `, skipped ${res.skipped} invalid` : '') +
            `. List version is now ${res.version}; phones pick it up on their next sync.`,
        );
      } else {
        const res = await api<{ removed: number; version: number }>(`/admin/blocklists/${category}`, {
          method: 'DELETE',
          body: { domains },
        });
        setMessage(`Removed ${res.removed} domain(s) from "${category}". List version is now ${res.version}.`);
      }
      setText('');
      await reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const count = entries(text).length;

  return (
    <section>
      <header className="page-head">
        <h2>Blocklists</h2>
      </header>
      <p className="muted">
        Add local sites the public lists miss, such as Ethiopian betting sites and Amharic adult sites. Paste one site per line;
        "https://", "www." and paths are removed automatically. Blocking a site also blocks its subdomains. For large
        public lists, use <span className="mono">npm run blocklist:import</span> on the server.
      </p>
      <div className="card form">
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c} {data?.blocklists[c] !== undefined ? `(version ${data.blocklists[c]})` : '(empty)'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sites
          <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={'betsite.et\nexample-casino.com'} />
        </label>
        <div className="row">
          <button disabled={busy || !count} onClick={() => submit('add')}>
            Add {count || ''} to {category}
          </button>
          <button className="danger" disabled={busy || !count} onClick={() => submit('remove')}>
            Remove from {category}
          </button>
        </div>
        {message && <p className="notice">{message}</p>}
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  );
}
