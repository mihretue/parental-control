import { FormEvent, useState } from 'react';
import { api } from '../api';
import { errorText } from '../useApi';

export function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'contact' | 'code'>('contact');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);

  const who = () => (contact.includes('@') ? { email: contact.trim() } : { phone: contact.trim() });

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ devCode?: string }>('/auth/otp/request', { method: 'POST', body: { ...who(), language: 'en' } });
      setDevCode(res.devCode ?? null);
      setStep('code');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ accessToken: string; user: { role: string } }>('/auth/otp/verify', {
        method: 'POST',
        body: { ...who(), code },
      });
      if (res.user.role !== 'admin') {
        setError('This account is not an admin. Run "npm run make-admin" on the server first.');
        return;
      }
      onLogin(res.accessToken);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={step === 'contact' ? requestCode : verify}>
        <h1>Admin sign-in</h1>
        {step === 'contact' ? (
          <>
            <label>
              Phone or email
              <input autoFocus value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0911223344" />
            </label>
            <button disabled={busy || !contact.trim()}>Send code</button>
          </>
        ) : (
          <>
            <p className="muted">Enter the 6-digit code sent to {contact}.</p>
            {devCode && <p className="hint">Development code: {devCode}</p>}
            <label>
              Code
              <input
                autoFocus
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </label>
            <button disabled={busy || code.length !== 6}>Sign in</button>
            <button type="button" className="link" onClick={() => setStep('contact')}>
              Use a different number
            </button>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
