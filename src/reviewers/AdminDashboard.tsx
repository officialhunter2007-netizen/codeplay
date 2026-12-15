import { useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Bug, CheckCircle2, Clock3, FileWarning, LogOut, MessageCircle, Pause,
  Play, RefreshCw, ShieldCheck, TimerOff, UserRound, XCircle,
} from 'lucide-react';
import Logo from '../components/Logo';
import type { ReviewerUser } from './storageScope';

interface ReviewEvent {
  at: string;
  type: string;
  label: string;
  scene: string;
  page: string;
}

interface SessionReview {
  id: string;
  startedAt: string;
  endedAt: string;
  activeSeconds: number;
  idleSeconds: number;
  hiddenSeconds: number;
  activeRatio: number;
  actions: number;
  codeChanges: number;
  runs: number;
  successes: number;
  scenes: number;
  questions: number;
  feedback: number;
  score: number;
  segments: Array<'active' | 'idle' | 'hidden'>;
  events: ReviewEvent[];
}

interface ReviewerOverview {
  id: string;
  name: string;
  sessionsCount: number;
  activeSeconds: number;
  idleSeconds: number;
  hiddenSeconds: number;
  activeRatio: number;
  actions: number;
  codeChanges: number;
  runs: number;
  successes: number;
  scenes: number;
  questions: number;
  feedbackCount: number;
  messagesCount: number;
  diligenceScore: number;
  status: string;
  statusTone: 'good' | 'warn' | 'bad' | 'idle';
  lastSeen: string | null;
  sessions: SessionReview[];
}

interface FeedbackEntry {
  ts: string;
  reviewer: string;
  reviewerName: string;
  category: string;
  message: string;
  page: string;
  scene: string;
  session: string;
}

interface ReviewerQuestion {
  ts: string;
  reviewer: string;
  reviewerName: string;
  message: string;
  page: string;
  scene: string;
  session: string;
}

interface ReviewOverview {
  generatedAt: string;
  reviewers: ReviewerOverview[];
  feedback: FeedbackEntry[];
  messages: ReviewerQuestion[];
  totals: { sessions: number; activeSeconds: number; feedback: number; messages: number; monitoredReviewers: number };
}

interface AdminDashboardProps {
  user: ReviewerUser;
  onLogout: () => void;
}

function duration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} ث`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} د`;
  const hours = Math.floor(minutes / 60);
  return `${hours} س ${minutes % 60} د`;
}

function dateTime(value: string | null): string {
  if (!value) return 'لا يوجد نشاط';
  return new Intl.DateTimeFormat('ar-EG', {
    dateStyle: 'medium', timeStyle: 'short', numberingSystem: 'latn',
  }).format(new Date(value));
}

function percent(value: number): string {
  return `${Math.round(value * 100)}٪`;
}

export default function AdminDashboard({ user, onLogout }: AdminDashboardProps) {
  const [data, setData] = useState<ReviewOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedReviewer, setSelectedReviewer] = useState<string>('');
  const [selectedSession, setSelectedSession] = useState<SessionReview | null>(null);
  const [replayIndex, setReplayIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/overview?refresh=1', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('تعذّر تحميل لوحة المراجعة.');
      const overview = await response.json() as ReviewOverview;
      setData(overview);
      setSelectedReviewer((current) => current || overview.reviewers[0]?.id || '');
    } catch {
      setError('تعذّر تحميل بيانات المراجعين. أعد المحاولة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    if (!playing || !selectedSession?.events.length) return;
    const timer = window.setInterval(() => {
      setReplayIndex((current) => {
        if (current + 1 >= selectedSession.events.length) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, selectedSession]);

  const reviewer = useMemo(
    () => data?.reviewers.find((item) => item.id === selectedReviewer) ?? data?.reviewers[0],
    [data, selectedReviewer],
  );

  const openSession = (session: SessionReview) => {
    setSelectedSession(session);
    setReplayIndex(0);
    setPlaying(false);
  };

  return (
    <div className="review-admin" dir="rtl">
      <header className="review-admin-header">
        <div className="review-admin-brand"><Logo /><span><ShieldCheck size={16} aria-hidden="true" />لوحة دراسة المراجعين</span></div>
        <div className="review-admin-header-actions">
          <span className="review-admin-founder"><UserRound size={16} aria-hidden="true" />{user.name}</span>
          <button type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={16} aria-hidden="true" />تحديث</button>
          <button type="button" onClick={onLogout}><LogOut size={16} aria-hidden="true" />خروج</button>
        </div>
      </header>

      <main className="review-admin-main">
        <section className="review-admin-hero">
          <div>
            <span className="reviewer-login-eyebrow">مراقبة مستقلة لكل جلسة</span>
            <h1>اعرف من جرّب فعلاً، ومن ترك الصفحة مفتوحة.</h1>
            <p>القلب الزمني يعتمد على النبضات والنشاط الحقيقي: تعديل الكود، التشغيل، الأسئلة، المشاهد، والبلاغات. لا يعرض كودات الطلاب الخام.</p>
          </div>
          <div className="review-admin-totals">
            <article><Activity size={18} /><strong>{data?.totals.monitoredReviewers ?? 0}</strong><span>مراجعين نشطاء</span></article>
            <article><Clock3 size={18} /><strong>{duration(data?.totals.activeSeconds ?? 0)}</strong><span>وقت عمل حقيقي</span></article>
            <article><MessageCircle size={18} /><strong>{data?.totals.messages ?? 0}</strong><span>أسئلة للمعلم</span></article>
            <article><Bug size={18} /><strong>{data?.totals.feedback ?? 0}</strong><span>بلاغات مستلمة</span></article>
          </div>
        </section>

        {error && <div className="review-admin-error" role="alert"><AlertTriangle size={18} />{error}</div>}

        <section className="review-admin-reviewers" aria-label="ملفات المراجعين">
          {data?.reviewers.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`review-admin-reviewer is-${item.statusTone}${reviewer?.id === item.id ? ' is-selected' : ''}`}
              onClick={() => { setSelectedReviewer(item.id); setSelectedSession(null); }}
            >
              <span className="review-admin-avatar">{item.name.slice(0, 1)}</span>
              <span className="review-admin-reviewer-copy">
                <strong>{item.name}</strong>
                <small>{item.status}</small>
              </span>
              <span className="review-admin-score"><strong>{item.diligenceScore}</strong><small>درجة الاجتهاد</small></span>
              <span className="review-admin-mini"><strong>{duration(item.activeSeconds)}</strong><small>عمل فعلي</small></span>
            </button>
          ))}
        </section>

        {reviewer && (
          <section className="review-admin-detail">
            <header className="review-admin-detail-header">
              <div>
                <span className={`review-status-pill is-${reviewer.statusTone}`}><ShieldCheck size={14} aria-hidden="true" />{reviewer.status}</span>
                <h2>{reviewer.name}</h2>
                <p>آخر ظهور: {dateTime(reviewer.lastSeen)} · {reviewer.sessionsCount} جلسة مسجلة</p>
              </div>
              <div className="review-admin-ratio">
                <span>نسبة الوقت النشط</span>
                <strong>{percent(reviewer.activeRatio)}</strong>
              </div>
            </header>

            <div className="review-admin-metrics">
              <article><Activity size={17} /><span>وقت العمل</span><strong>{duration(reviewer.activeSeconds)}</strong></article>
              <article><TimerOff size={17} /><span>وقت الخمول</span><strong>{duration(reviewer.idleSeconds)}</strong></article>
              <article><Clock3 size={17} /><span>خلف الصفحة</span><strong>{duration(reviewer.hiddenSeconds)}</strong></article>
              <article><CheckCircle2 size={17} /><span>تشغيلات ناجحة</span><strong>{reviewer.successes} / {reviewer.runs}</strong></article>
              <article><Play size={17} /><span>تعديلات الكود</span><strong>{reviewer.codeChanges}</strong></article>
              <article><FileWarning size={17} /><span>بلاغات / أسئلة</span><strong>{reviewer.feedbackCount} / {reviewer.messagesCount}</strong></article>
            </div>

            <div className="review-admin-sessions">
              <div className="review-admin-section-title">
                <h3>الجلسات</h3>
                <small>اضغط جلسة لعرض القلب الزمني وإعادة الأحداث.</small>
              </div>
              {reviewer.sessions.length === 0 ? (
                <p className="review-admin-empty"><XCircle size={17} />لم تبدأ جلسة موثقة بعد.</p>
              ) : reviewer.sessions.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  className={`review-session-row${selectedSession?.id === session.id ? ' is-selected' : ''}`}
                  onClick={() => openSession(session)}
                >
                  <span className="review-session-time">
                    <strong>{dateTime(session.startedAt)}</strong>
                    <small>{session.actions} فعل حقيقي · {duration(session.activeSeconds)} نشاط</small>
                  </span>
                  <span className="review-session-strip" aria-label="شريط نشاط الجلسة">
                    {session.segments.length ? session.segments.map((segment, index) => (
                      <i key={index} className={`is-${segment}`} />
                    )) : <i className="is-idle" />}
                  </span>
                  <span className="review-session-score">{session.score}</span>
                </button>
              ))}
            </div>

            {selectedSession && (
              <section className="review-replay" aria-label="إعادة أحداث الجلسة">
                <header>
                  <div>
                    <span className="reviewer-login-eyebrow">جلسة {dateTime(selectedSession.startedAt)}</span>
                    <h3>إعادة الأحداث بالوقت</h3>
                  </div>
                  <button type="button" className="primary-button" onClick={() => setPlaying((value) => !value)}>
                    {playing ? <Pause size={15} /> : <Play size={15} />}
                    {playing ? 'إيقاف' : 'تشغيل'}
                  </button>
                </header>
                <div className="review-replay-current" role="status">
                  <strong>{dateTime(selectedSession.events[replayIndex]?.at ?? selectedSession.startedAt)}</strong>
                  <span>{selectedSession.events[replayIndex]?.label ?? 'لا توجد أحداث قابلة للعرض.'}</span>
                  {selectedSession.events[replayIndex]?.scene && <small>المشهد: {selectedSession.events[replayIndex]?.scene}</small>}
                </div>
                <div className="review-replay-track">
                  {selectedSession.events.map((event, index) => (
                    <button
                      key={`${event.at}-${index}`}
                      type="button"
                      className={index === replayIndex ? 'is-current' : ''}
                      title={`${dateTime(event.at)} — ${event.label}`}
                      onClick={() => { setReplayIndex(index); setPlaying(false); }}
                    />
                  ))}
                </div>
              </section>
            )}
          </section>
        )}

        <section className="review-admin-feedback" aria-label="أسئلة المراجعين للمعلم">
          <div className="review-admin-section-title">
            <h2>أسئلة المراجعين للمعلم</h2>
            <small>النص الكامل لما كتبه المراجعون في خانة «اسأل المعلم» أثناء التحديات.</small>
          </div>
          {!data?.messages.length ? (
            <p className="review-admin-empty"><MessageCircle size={17} />لا توجد أسئلة مراجعين مسجلة بعد.</p>
          ) : (
            <div className="review-feedback-list">
              {data.messages.map((item) => (
                <article key={`${item.ts}-${item.reviewer}-${item.message.slice(0, 12)}`}>
                  <header>
                    <span className="review-status-pill is-good"><MessageCircle size={13} aria-hidden="true" />سؤال للمعلم</span>
                    <strong>{item.reviewerName}</strong>
                    <time>{dateTime(item.ts)}</time>
                  </header>
                  <p>{item.message}</p>
                  <footer>
                    <span>الصفحة: {item.page || 'غير محددة'}</span>
                    {item.scene && <span>المشهد: {item.scene}</span>}
                  </footer>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="review-admin-feedback" aria-label="بلاغات المراجعين">
          <div className="review-admin-section-title">
            <h2>بلاغات تستحق الدراسة</h2>
            <small>ما كتبه المراجعون عن الواجهة والشرح والأداء.</small>
          </div>
          {!data?.feedback.length ? (
            <p className="review-admin-empty"><Bug size={17} />لا توجد بلاغات بعد.</p>
          ) : (
            <div className="review-feedback-list">
              {data.feedback.map((item) => (
                <article key={`${item.ts}-${item.reviewer}-${item.message.slice(0, 12)}`}>
                  <header>
                    <span className={`review-status-pill is-${item.category === 'أداء' ? 'warn' : 'good'}`}>{item.category}</span>
                    <strong>{item.reviewerName}</strong>
                    <time>{dateTime(item.ts)}</time>
                  </header>
                  <p>{item.message}</p>
                  <footer>
                    <span>الصفحة: {item.page || 'غير محددة'}</span>
                    {item.scene && <span>المشهد: {item.scene}</span>}
                  </footer>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
