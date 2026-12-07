import { useState, type FormEvent } from 'react';
import { Check, ChevronLeft, CircleHelp, Lightbulb, Play, Search, Send, SkipForward, X } from 'lucide-react';
import type { PredictionSession } from '../engine/prediction';

export function PredictionCard({ session, busy, onChoice, onDirect, onSkip }: {
  session: PredictionSession;
  busy: boolean;
  onChoice: (optionId: string) => void;
  onDirect: () => void;
  onSkip: () => void;
}) {
  return (
    <section className="learning-card prediction-card" aria-label="توقع قبل التشغيل" data-learning-card="prediction">
      <div className="learning-card-heading"><CircleHelp size={18} /><strong>ماذا تتوقع أن يظهر؟</strong></div>
      <p>نفّذنا الكود بأمان. اختر توقعك، ثم سنكشف النتيجة ونقارنها معاً.</p>
      <div className="learning-options">
        {session.options.map((option) => (
          <button key={option.id} disabled={busy} onClick={() => onChoice(option.id)} dir="auto">{option.label}</button>
        ))}
      </div>
      <div className="learning-card-actions">
        <button className="learning-primary" disabled={busy} onClick={onDirect}><Play size={15} />{busy ? 'لحظة…' : 'أظهر النتيجة'}</button>
        <button onClick={onSkip} disabled={busy}><SkipForward size={14} />شغّل مباشرة في المرات القادمة</button>
      </div>
    </section>
  );
}

export interface QuickCheckOption {
  id: string;
  label: string;
  correct?: boolean;
  misconception_id?: string;
  explanation?: string;
  actualOutput?: string;
}
export interface QuickCheckQuestion {
  id: string;
  concept: string;
  type: string;
  prompt: string;
  code?: string;
  options: QuickCheckOption[];
  correctLine?: number;
}

export function QuickCheckCard({ question, busy, onAnswer, onSkip }: {
  question: QuickCheckQuestion;
  busy: boolean;
  onAnswer: (option: QuickCheckOption) => void;
  onSkip: () => void;
}) {
  return (
    <section className="learning-card" aria-label="فحص فهم سريع" data-learning-card="quick-check">
      <div className="learning-card-heading"><Check size={18} /><strong>نقرّب الفكرة بسؤال صغير</strong></div>
      <p>{question.prompt}</p>
      {question.code && <pre className="learning-code" dir="ltr">{question.code}</pre>}
      <div className="learning-options">
        {question.options.map((option) => <button key={option.id} disabled={busy} onClick={() => onAnswer(option)}>{option.label}</button>)}
      </div>
      <div className="learning-card-actions"><button onClick={onSkip}><SkipForward size={14} />تخطَّ السؤال</button></div>
    </section>
  );
}

const interests = [
  ['football', 'كرة القدم'], ['games', 'الألعاب'], ['space', 'الفضاء'], ['cars', 'السيارات'],
  ['animals', 'الحيوانات'], ['cooking', 'الطبخ'], ['music', 'الموسيقى'], ['none', 'لا شيء محدد'],
] as const;

export function InterestCard({ selected, onToggle, onSave, onSkip }: {
  selected: string[];
  onToggle: (id: string) => void;
  onSave: () => void;
  onSkip: () => void;
}) {
  return (
    <section className="learning-card" aria-label="اختيار أمثلة مفضلة" data-learning-card="interests">
      <div className="learning-card-heading"><Lightbulb size={18} /><strong>اختر أمثلة تقترب منك</strong></div>
      <p>اختر واحداً أو اثنين. ستظهر في بعض الأمثلة فقط، ويمكنك تغييرها لاحقاً.</p>
      <div className="interest-grid">
        {interests.map(([id, label]) => <button key={id} className={selected.includes(id) ? 'is-selected' : ''} onClick={() => onToggle(id)} aria-pressed={selected.includes(id)}>{label}</button>)}
      </div>
      <div className="learning-card-actions">
        <button className="learning-primary" onClick={onSave}>حفظ الاختيار</button>
        <button onClick={onSkip}>أفضّل أمثلة محايدة</button>
      </div>
    </section>
  );
}

export interface BugHuntState {
  id: string;
  title: string;
  expectedOutput: string;
  phase: 'find' | 'fix';
  hint: string;
  hintLevel: number;
  selectedLine?: number;
  foundCount: number;
}

export function BugHuntCard({ bug, onHint, onSkip, onRestore }: {
  bug: BugHuntState;
  onHint: () => void;
  onSkip: () => void;
  onRestore: () => void;
}) {
  return (
    <section className="learning-card" aria-label="ابحث عن الخطأ" data-learning-card="bug-hunt">
      <div className="learning-card-heading"><Search size={18} /><strong>{bug.title}</strong><span>القبض على {bug.foundCount}</span></div>
      <p>{bug.phase === 'find' ? 'هذا البرنامج لا يحقق الهدف. المس رقم السطر المشتبه به في المحرر.' : 'أصبت موضع الخلل! أصلحه في المحرر ثم شغّل البرنامج.'}</p>
      <div className="bug-target"><span>الهدف</span><pre dir="ltr">{bug.expectedOutput}</pre></div>
      {bug.selectedLine && bug.phase === 'find' && <p className="bug-selection">اخترت السطر {bug.selectedLine}. جرّب أو اطلب تلميحاً.</p>}
      {bug.hint && <p className="bug-hint">{bug.hint}</p>}
      <div className="learning-card-actions">
        <button className="learning-primary" onClick={onHint}><Lightbulb size={14} />تلميح {Math.min(4, bug.hintLevel + 1)} / 4</button>
        <button onClick={onRestore}>استعادة الكود</button>
        <button onClick={onSkip}><X size={14} />إنهاء الجولة</button>
      </div>
    </section>
  );
}

export function DirectorChat({ busy, onSend }: { busy: boolean; onSend: (question: string) => Promise<void> }) {
  const [question, setQuestion] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const clean = question.trim();
    if (!clean || busy) return;
    setQuestion('');
    void onSend(clean);
  };
  return (
    <form className="director-chat" onSubmit={submit}>
      <label htmlFor="ramez-question">اسأل رامز عن الكود الحالي</label>
      <div><input id="ramez-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={500} placeholder="مثلاً: لماذا ظهرت النجوم ملتصقة؟" /><button disabled={busy || !question.trim()} aria-label="إرسال السؤال">{busy ? <span className="chat-thinking">…</span> : <Send size={16} />}</button></div>
      <small>لا ترسل اسماً كاملاً أو بريداً أو أي بيانات شخصية.</small>
    </form>
  );
}

export function TapLineCard({ question, onSkip }: { question: string; onSkip: () => void }) {
  return <section className="learning-card" data-learning-card="tap-line"><div className="learning-card-heading"><ChevronLeft size={18} /><strong>{question}</strong></div><p>المس رقم السطر من عمود الأرقام؛ مساحة اللمس كبيرة ولن يتغير الكود.</p><div className="learning-card-actions"><button onClick={onSkip}>تخطَّ</button></div></section>;
}
