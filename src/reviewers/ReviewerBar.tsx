import { useState, type FormEvent } from 'react';
import { Bug, LogOut, RotateCcw, ShieldCheck, UserRound, X } from 'lucide-react';
import { clearMyProgress, type ReviewerUser } from './storageScope';

interface ReviewerBarProps {
  user: ReviewerUser;
  onLogout: () => void;
}

interface SceneContext {
  scene?: string;
}

const categories = ['واجهة', 'شرح المعلم', 'أداء', 'سلوك غير متوقع', 'أخرى'] as const;

export default function ReviewerBar({ user, onLogout }: ReviewerBarProps) {
  const [open, setOpen] = useState<'feedback' | 'reset' | null>(null);
  const [category, setCategory] = useState<(typeof categories)[number]>('واجهة');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');

  const scene = (window as Window & { __CODEPLAY_CONTEXT__?: SceneContext }).__CODEPLAY_CONTEXT__?.scene ?? '';

  const submitFeedback = async (event: FormEvent) => {
    event.preventDefault();
    if (sending || message.trim().length < 3) return;
    setSending(true);
    setStatus('');
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          message: message.trim(),
          page: window.location.hash.replace(/^#/, '') || 'home',
          scene,
        }),
      });
      const body = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (!response.ok || !body.ok) {
        setStatus(body.error ?? 'لم يصل البلاغ. حاول مرة أخرى.');
        return;
      }
      setMessage('');
      setStatus('وصل البلاغ إلى المؤسس مع وقت الجلسة والمشهد.');
    } catch {
      setStatus('تعذّر إرسال البلاغ. تحقق من الاتصال.');
    } finally {
      setSending(false);
    }
  };

  const resetProgress = () => {
    clearMyProgress();
    window.location.hash = 'home';
    window.location.reload();
  };

  return (
    <>
      <aside className="reviewer-session-bar" aria-label="مساحة المراجع">
        <span className="reviewer-session-name"><ShieldCheck size={15} aria-hidden="true" /><strong>{user.name}</strong><small>جلسة مراجعة</small></span>
        <button type="button" onClick={() => setOpen('feedback')}><Bug size={15} aria-hidden="true" />إبلاغ عن عيب</button>
        <button type="button" onClick={() => setOpen('reset')}><RotateCcw size={15} aria-hidden="true" />حذف تقدمي</button>
        <button type="button" onClick={onLogout} aria-label="تسجيل الخروج"><LogOut size={15} aria-hidden="true" /><span>خروج</span></button>
      </aside>

      {open && (
        <div className="reviewer-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(null); }}>
          <section className="reviewer-modal" role="dialog" aria-modal="true" aria-labelledby="reviewer-modal-title">
            <header>
              <div>
                <span className="reviewer-login-badge"><UserRound size={14} aria-hidden="true" />{user.name}</span>
                <h2 id="reviewer-modal-title">{open === 'feedback' ? 'أبلغ المعلم عمرو عن عيب' : 'حذف تقدمك؟'}</h2>
              </div>
              <button type="button" className="round-icon-button" onClick={() => setOpen(null)} aria-label="إغلاق"><X size={18} /></button>
            </header>

            {open === 'feedback' ? (
              <form onSubmit={submitFeedback}>
                <label>
                  <span>نوع الملاحظة</span>
                  <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
                    {categories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>
                  <span>ما الذي حدث؟</span>
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={5}
                    maxLength={4_000}
                    placeholder="اكتب الخطأ، ماذا توقعت، وما الخطوات التي سبقته."
                    required
                  />
                </label>
                <p className="reviewer-modal-hint">يُرسل اسمك، وقت الجلسة، الصفحة، والمشهد. لا يُرسل كود الطالب.</p>
                {status && <p className="reviewer-modal-status" role="status">{status}</p>}
                <div className="reviewer-modal-actions">
                  <button type="submit" className="primary-button" disabled={sending || message.trim().length < 3}>{sending ? 'أرسل…' : 'أرسل البلاغ'}</button>
                  <button type="button" className="secondary-button" onClick={() => setOpen(null)}>إلغاء</button>
                </div>
              </form>
            ) : (
              <div>
                <p>سيُحذف تقدمك في التحديات وكودك وجلسات الدروس من هذا المتصفح فقط. تبقى سجلات المراجعة والبلاغات محفوظة لدى المؤسس.</p>
                <div className="reviewer-modal-actions">
                  <button type="button" className="delete-progress-button" onClick={resetProgress}><RotateCcw size={16} />احذف تقدمي وابدأ من جديد</button>
                  <button type="button" className="secondary-button" onClick={() => setOpen(null)}>إبقاء تقدمي</button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
