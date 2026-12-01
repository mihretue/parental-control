import { Stats } from '../api';
import { useApi } from '../useApi';

export function Overview({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, error, loading, reload } = useApi<Stats>('/admin/stats', onUnauthorized);

  const tiles: [string, number | undefined, string?][] = [
    ['Parents', data?.parents],
    ['Families', data?.families],
    ['Premium families', data?.premium, data ? `${pct(data.premium, data.families)} of families` : undefined],
    ['Children', data?.children],
    ['Paired devices', data?.devices],
    ['Devices active (24 h)', data?.activeDevices24h, data ? `${pct(data.activeDevices24h, data.devices)} of devices` : undefined],
    ['Alerts (24 h)', data?.alerts24h],
  ];

  return (
    <section>
      <header className="page-head">
        <h2>Overview</h2>
        <button className="secondary" onClick={reload} disabled={loading}>
          Refresh
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      <div className="tiles">
        {tiles.map(([label, value, sub]) => (
          <div className="tile" key={label}>
            <div className="tile-label">{label}</div>
            <div className="tile-value">{value ?? '–'}</div>
            {sub && <div className="tile-sub">{sub}</div>}
          </div>
        ))}
      </div>
      <h3>Blocklist versions</h3>
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th>Version</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(data?.blocklists ?? {}).map(([cat, v]) => (
            <tr key={cat}>
              <td>{cat}</td>
              <td>{v}</td>
            </tr>
          ))}
          {data && !Object.keys(data.blocklists).length && (
            <tr>
              <td colSpan={2} className="muted">
                No lists loaded yet. Add domains on the Blocklists page or run "npm run blocklist:import".
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

function pct(part: number, whole: number) {
  return whole ? `${Math.round((part / whole) * 100)}%` : '0%';
}
