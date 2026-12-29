import { useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import Logo from '../components/Logo';
import { resetTelemetrySession } from '../engine/telemetry';
import {
  bindActiveReviewer,
  clearActiveReviewer,
  loginReviewer,
  loginStudent,
  type ReviewerUser,
} from './storageScope';

interface LoginScreenProps {
  onLoggedIn: (user: ReviewerUser) => void;
}

export default function LoginScreen({ onLoggedIn }: LoginScreenProps) {
  const [mode, setMode] = useState<'choose' | 'reviewer'>('choose');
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

  const enterAsStudent = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    const result = await loginStudent();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    clearActiveReviewer();
    resetTelemetrySession();
    onLoggedIn(result.user);
  };

  return (
    <main className="reviewer-login" dir="rtl">
      <section className="reviewer-login-card is-minimal" aria-labelledby="reviewer-login-title">
        <header className="reviewer-login-header">
          <Logo />
        </header>

        {mode === 'choose' ? (
          <div className="reviewer-entry-choice">
            <h1 id="reviewer-login-title">مرحباً بك في CodePlay</h1>
            <p>اختر طريقة الدخول:</p>
            <div className="reviewer-entry-actions">
              <button type="button" className="primary-button reviewer-login-submit" disabled={busy} onClick={() => { setError(''); setMode('reviewer'); }}>
                الدخول كمدقق
              </button>
              <button type="button" className="secondary-button reviewer-login-submit" disabled={busy} onClick={() => void enterAsStudent()}>
                {busy ? 'دخول…' : 'الدخول كطالب'}
              </button>
            </div>
            {error && <p className="reviewer-login-error" role="alert">{error}</p>}
            <p className="reviewer-entry-note">تُسجَّل جلسات المدققين (الشاشة والصوت عند تفعيله)، ويُسجَّل نشاط الطالب داخل التطبيق باسمه لتحسين الدروس.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="reviewer-minimal-form">
            <h1 id="reviewer-login-title">كلمة مرور المدقق</h1>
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
                autoFocus
              />
            </label>
            {error && <p className="reviewer-login-error" role="alert">{error}</p>}
            <button className="primary-button reviewer-login-submit" type="submit" disabled={busy || password.length === 0}>
              {busy ? 'دخول…' : 'دخول'}
            </button>
            <button type="button" className="reviewer-entry-back" onClick={() => { setMode('choose'); setPassword(''); setError(''); }}>
              العودة لاختيار طريقة الدخول
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
