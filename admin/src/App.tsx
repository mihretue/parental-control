import { useCallback, useState } from 'react';
import { getToken, setToken } from './api';
import { Login } from './pages/Login';
import { Overview } from './pages/Overview';
import { Families } from './pages/Families';
import { Blocklists } from './pages/Blocklists';
import { Codes } from './pages/Codes';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'families', label: 'Families' },
  { id: 'blocklists', label: 'Blocklists' },
  { id: 'codes', label: 'Activation codes' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function App() {
  const [token, setTok] = useState(getToken());
  const [tab, setTab] = useState<Tab>('overview');

  const logout = useCallback(() => {
    setToken(null);
    setTok(null);
  }, []);

  if (!token) {
    return (
      <Login
        onLogin={(t) => {
          setToken(t);
          setTok(t);
        }}
      />
    );
  }

  return (
    <div className="shell">
      <aside>
        <div className="brand">Parental Control</div>
        <div className="brand-sub">Admin</div>
        <nav>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <button className="link" onClick={logout}>
          Sign out
        </button>
      </aside>
      <main>
        {tab === 'overview' && <Overview onUnauthorized={logout} />}
        {tab === 'families' && <Families onUnauthorized={logout} />}
        {tab === 'blocklists' && <Blocklists onUnauthorized={logout} />}
        {tab === 'codes' && <Codes onUnauthorized={logout} />}
      </main>
    </div>
  );
}
