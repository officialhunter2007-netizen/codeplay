import { useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import Logo from '../components/Logo';
import { resetTelemetrySession } from '../engine/telemetry';
import {
  bindActiveReviewer,
  clearActiveReviewer,
  loginReviewer,
  type ReviewerUser,
} from './storageScope';

interface LoginScreenProps {
  onLoggedIn: (user: ReviewerUser) => void;
}

export default function LoginScreen({ onLoggedIn }: LoginScreenProps) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError('');
    const result = await loginReviewer(password);
    setBusy(false);
    if (!result.ok) {
      setError('الرمز غير صحيح.');
      setPassword('');
      return;
    }
    if (result.user.role === 'reviewer' && !result.user.guest) {
      bindActiveReviewer(result.user.id);
      resetTelemetrySession();
    } else {
      clearActiveReviewer();
    }
    onLoggedIn(result.user);
  };

  return (
    <main className="reviewer-login" dir="rtl">
      <section className="reviewer-login-card is-minimal" aria-labelledby="reviewer-login-title">
        <header className="reviewer-login-header">
          <Logo />
        </header>

        <form onSubmit={submit} className="reviewer-minimal-form">
          <h1 id="reviewer-login-title">كلمة المرور</h1>
          <label className="reviewer-password-field">
            <LockKeyhole size={18} aria-hidden="true" />
            <span className="sr-only">كلمة المرور</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              inputMode="numeric"
              placeholder="كلمة المرور"
              maxLength={120}
              required
            />
          </label>
          {error && <p className="reviewer-login-error" role="alert">{error}</p>}
          <button className="primary-button reviewer-login-submit" type="submit" disabled={busy || password.length === 0}>
            {busy ? 'دخول…' : 'دخول'}
          </button>
        </form>
      </section>
    </main>
  );
}
