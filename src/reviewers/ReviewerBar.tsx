import { useState } from 'react';
import { LogOut, RotateCcw, ShieldCheck, UserRound, X } from 'lucide-react';
import { clearMyProgress, type ReviewerUser } from './storageScope';

interface ReviewerBarProps {
  user: ReviewerUser;
  onLogout: () => void;
}

export default function ReviewerBar({ user, onLogout }: ReviewerBarProps) {
  const [resetOpen, setResetOpen] = useState(false);

  const resetProgress = () => {
    clearMyProgress();
    window.location.hash = 'home';
    window.location.reload();
  };

  return (
    <>
      <aside className="reviewer-session-bar" aria-label="مساحة المراجع">
        <span className="reviewer-session-name"><ShieldCheck size={15} aria-hidden="true" /><strong>{user.name}</strong><small>جلسة مراجعة</small></span>
        <span className="reviewer-rec-state" title="تسجيل الشاشة يبدأ تلقائياً عند الدخول ويستمر حتى الخروج"><i aria-hidden="true" />تسجيل الجلسة</span>
        <button type="button" onClick={() => setResetOpen(true)}><RotateCcw size={15} aria-hidden="true" />حذف تقدمي</button>
        <button type="button" onClick={onLogout} aria-label="تسجيل الخروج"><LogOut size={15} aria-hidden="true" /><span>خروج</span></button>
      </aside>

      {resetOpen && (
        <div className="reviewer-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setResetOpen(false); }}>
          <section className="reviewer-modal" role="dialog" aria-modal="true" aria-labelledby="reviewer-modal-title">
            <header>
              <div>
                <span className="reviewer-login-badge"><UserRound size={14} aria-hidden="true" />{user.name}</span>
                <h2 id="reviewer-modal-title">حذف تقدمك؟</h2>
              </div>
              <button type="button" className="round-icon-button" onClick={() => setResetOpen(false)} aria-label="إغلاق"><X size={18} /></button>
            </header>
            <div>
              <p>سيُحذف تقدمك في التحديات وكودك وجلسات الدروس من هذا المتصفح فقط. تبقى سجلات المراجعة والفيديو محفوظة لدى المشرف.</p>
              <div className="reviewer-modal-actions">
                <button type="button" className="delete-progress-button" onClick={resetProgress}><RotateCcw size={16} />احذف تقدمي وابدأ من جديد</button>
                <button type="button" className="secondary-button" onClick={() => setResetOpen(false)}>إبقاء تقدمي</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
