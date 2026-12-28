import { useState, type FormEvent } from 'react';
import Logo from '../components/Logo';

/** يظهر للطالب الجديد مرة واحدة قبل دخول التطبيق. */
export default function StudentNameScreen({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [name, setName] = useState('');
  // تُزال الرموز التي تفسد الكود أو رسائل المعلم.
  const clean = name.replace(/["\\`<>]/g, '').replace(/\s+/g, ' ').trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (clean.length >= 2) onSubmit(clean);
  };

  return (
    <main className="reviewer-login" dir="rtl">
      <section className="reviewer-login-card is-minimal" aria-labelledby="student-name-title">
        <header className="reviewer-login-header"><Logo /></header>
        <form onSubmit={submit} className="reviewer-minimal-form">
          <h1 id="student-name-title">ما اسمك؟</h1>
          <label className="reviewer-password-field">
            <span className="sr-only">اسمك</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="اكتب اسمك" autoComplete="given-name" maxLength={40} required autoFocus />
          </label>
          <button className="primary-button reviewer-login-submit" type="submit" disabled={clean.length < 2}>ابدأ</button>
        </form>
      </section>
    </main>
  );
}
