import { useState } from 'react';
import { api, Family } from '../api';
import { errorText, useApi } from '../useApi';

const PAGE = 50;

export function Families({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [skip, setSkip] = useState(0);
  const { data, error, loading, reload } = useApi<Family[]>(`/admin/families?skip=${skip}&take=${PAGE}`, onUnauthorized);
  const [message, setMessage] = useState<string | null>(null);

  async function grant(family: Family) {
    const input = window.prompt(`Give "${family.name}" how many days of Premium?`, '30');
    if (!input) return;
    const days = Number(input);
    if (!Number.isInteger(days) || days < 1 || days > 730) {
      setMessage('Days must be a whole number between 1 and 730.');
      return;
    }
    try {
      await api(`/admin/families/${family.id}/premium`, { method: 'POST', body: { days } });
      setMessage(`Gave ${days} days of Premium to ${family.name}.`);
      await reload();
    } catch (err) {
      setMessage(errorText(err));
    }
  }

  return (
    <section>
      <header className="page-head">
        <h2>Families</h2>
        <button className="secondary" onClick={reload} disabled={loading}>
          Refresh
        </button>
      </header>
      <p className="muted">Newest first. Use "Give Premium" for families who paid by bank transfer or cash.</p>
      {error && <p className="error">{error}</p>}
      {message && <p className="notice">{message}</p>}
      <table>
        <thead>
          <tr>
            <th>Family</th>
            <th>Plan</th>
            <th>Premium until</th>
            <th>Source</th>
            <th>Created</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {data?.map((f) => {
            const active = f.plan === 'premium' && (!f.planExpiresAt || new Date(f.planExpiresAt) > new Date());
            return (
              <tr key={f.id}>
                <td>
                  <div>{f.name}</div>
                  <div className="mono muted">{f.id}</div>
                </td>
                <td>
                  <span className={`pill ${active ? 'pill-premium' : ''}`}>{active ? 'Premium' : 'Free'}</span>
                </td>
                <td>{f.planExpiresAt ? new Date(f.planExpiresAt).toLocaleDateString() : '–'}</td>
                <td>{f.planSource ?? '–'}</td>
                <td>{new Date(f.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className="secondary" onClick={() => grant(f)}>
                    Give Premium
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="pager">
        <button className="secondary" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE))}>
          Previous
        </button>
        <button className="secondary" disabled={(data?.length ?? 0) < PAGE} onClick={() => setSkip(skip + PAGE)}>
          Next
        </button>
      </div>
    </section>
  );
}
