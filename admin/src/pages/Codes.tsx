import { FormEvent, useState } from 'react';
import { api, ApiError } from '../api';
import { errorText } from '../useApi';

export function Codes({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [count, setCount] = useState(20);
  const [days, setDays] = useState(30);
  const [batch, setBatch] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ codes: string[] }>('/admin/activation-codes', {
        method: 'POST',
        body: { count, days, ...(batch.trim() ? { batch: batch.trim() } : {}) },
      });
      setCodes(res.codes);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) onUnauthorized();
      else setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function downloadCsv() {
    const csv = ['code,days,batch', ...codes.map((c) => `${c},${days},${batch.trim()}`)].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `activation-codes-${batch.trim() || 'batch'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section>
      <header className="page-head">
        <h2>Activation codes</h2>
      </header>
      <p className="muted">
        Codes for agents, schools or Telebirr sales. A parent enters one in the app to get Premium; days stack on top of any
        time they already have. Each code works once.
      </p>
      <form className="card form" onSubmit={generate}>
        <div className="row">
          <label>
            How many
            <input type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Number(e.target.value))} />
          </label>
          <label>
            Premium days each
            <input type="number" min={1} max={730} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          </label>
          <label className="grow">
            Batch name (optional)
            <input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="school-bole-dec-2026" />
          </label>
        </div>
        <button disabled={busy}>Generate codes</button>
        {error && <p className="error">{error}</p>}
      </form>

      {codes.length > 0 && (
        <div className="card">
          <div className="page-head">
            <h3>
              {codes.length} new codes · {days} days each
            </h3>
            <div className="row">
              <button className="secondary" onClick={() => navigator.clipboard?.writeText(codes.join('\n'))}>
                Copy all
              </button>
              <button onClick={downloadCsv}>Download CSV</button>
            </div>
          </div>
          <p className="muted">Save them now: they aren't shown again here.</p>
          <div className="codes">
            {codes.map((c) => (
              <span className="mono code" key={c}>
                {c}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
