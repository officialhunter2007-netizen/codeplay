import { useEffect, useRef, useState } from 'react';
import CodeEditor, { type CodeEditorHandle } from '../components/CodeEditor';
import { telemetrySessionId } from '../engine/telemetry';

type Exec = { ok: boolean; stdout: string; stderr: string; compileOutput: string; exitCode: number | null; timedOut: boolean; durationMs: number; error?: string };
type Goal = { id: string; title: string; mastered: boolean; why?: string };
type View = { sessionId: string; docVersion: number; code: string; execution: Exec | null; goals: Goal[]; completed: boolean };
type Call = { id: string; name: string; args?: Record<string, unknown> };
type ToolResult = { callId: string; ok: boolean; data?: unknown; error?: { code: string; hint: string } };
type TranscriptEntry = { role: 'assistant' | 'tool'; text?: string; calls?: Call[]; callId?: string; result?: ToolResult };
type PendingCard = { call: Call; prompt: string; options: Array<{ id: string; label: string }> };

/** Opt-in learner surface for the Amr agent pilot. Keeps v5 untouched and is reachable at #agent. */
export default function AgentPilotScreen({ onExit }: { onExit: () => void }) {
  const editorRef = useRef<CodeEditorHandle>(null);
  const codeRef = useRef('');
  const sessionRef = useRef<View | null>(null);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const busyRef = useRef(false);
  const [view, setView] = useState<View | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('نجهّز لك جلسة تدريب آمنة…');
  const [question, setQuestion] = useState('');
  const [card, setCard] = useState<PendingCard | null>(null);
  const [focusLabel, setFocusLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function api(path: string, body?: unknown) {
    const response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json() as Record<string, unknown>;
    if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error ?? data));
    return data;
  }

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const data = await api('/api/agent/session', {});
        if (!alive) return;
        const next = data.session as View;
        sessionRef.current = next; setView(next); setCode(next.code); codeRef.current = next.code;
        setMessage('أهلًا بك. جرّب تعديل الكود ثم اضغط تشغيل؛ سأراقب النتيجة الحقيقية وأسألك عما تكتشفه.');
      } catch { if (alive) { setError('جلسة الوكيل التجريبي غير مفعّلة على الخادم.'); setMessage('تعذّر بدء الجلسة.'); } }
    })();
    return () => { alive = false; };
  }, []);

  function syncView(next: View) { sessionRef.current = next; setView(next); }

  async function run() {
    if (busyRef.current || !sessionRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setFocusLabel('');
    try {
      const current = sessionRef.current;
      const snapshot = codeRef.current || current.code;
      const saved = await api('/api/agent/code', { sessionId: current.sessionId, code: snapshot });
      if (saved.ok !== true) throw new Error(String(saved.code ?? 'تعذر حفظ الكود'));
      const ran = await api('/api/agent/run', { sessionId: current.sessionId, docVersion: saved.docVersion });
      if (ran.ok !== true) throw new Error(String((ran.error as { message?: string } | undefined)?.message ?? 'تعذّر التشغيل'));
      const evidence = ran.evidence as { execution: Exec };
      syncView(ran.session as View);
      setMessage(evidence.execution.ok ? 'ظهرت نتيجتك. أقرأها الآن…' : 'توقف التشغيل. لنقرأ الخطأ معًا…');
      await askAgent();
    } catch { setError('تعذّر إكمال التشغيل في جلسة الوكيل. أعد المحاولة.'); setMessage('لم أستلم نتيجة واضحة.'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  async function askAgent(clientResults?: ToolResult[]) {
    const current = sessionRef.current;
    if (!current) return;
    const data = await api('/api/agent/tutor', { sessionId: current.sessionId, previousTranscript: transcriptRef.current, ...(clientResults ? { clientResults } : {}) });
    const result = data.result as { ok?: boolean; say?: string[]; pendingClientCalls?: Call[]; transcript?: TranscriptEntry[]; error?: { hint?: string } };
    if (result.transcript) transcriptRef.current = result.transcript;
    if (Array.isArray(result.say) && result.say.length) setMessage(result.say.join('\n\n'));
    else if (result.error?.hint) setMessage(result.error.hint);
    const pending = Array.isArray(result.pendingClientCalls) ? result.pendingClientCalls : [];
    if (pending[0]) await handleCall(pending[0]);
  }

  async function handleCall(call: Call) {
    if (call.name === 'focus') {
      const args = call.args ?? {};
      const target = typeof args.target === 'string' ? args.target : typeof args.line === 'number' ? `السطر ${args.line}` : 'موضع المهمة';
      setFocusLabel(target === 'editor' ? 'المحرر' : target === 'output' ? 'شاشة النتيجة' : target);
      if (args.line && editorRef.current) editorRef.current.scrollSelectionIntoView();
      if (target === 'editor') editorRef.current?.focus();
      await returnResults([{ callId: call.id, ok: true, data: { acknowledged: true, target } }]);
      return;
    }
    if (call.name === 'ask_card') {
      const args = call.args ?? {};
      const prompt = typeof args.prompt === 'string' ? args.prompt : 'ما توقعك لما سيظهر؟';
      const raw = Array.isArray(args.options) ? args.options : [];
      const options = raw.map((item, index) => { const o = item && typeof item === 'object' ? item as Record<string, unknown> : {}; return { id: typeof o.id === 'string' ? o.id : String(index), label: typeof o.label === 'string' ? o.label : String(item) }; }).filter((item) => item.label);
      if (options.length < 2) { await returnResults([{ callId: call.id, ok: false, error: { code: 'INVALID_ARGS', hint: 'تحتاج البطاقة إلى خيارين على الأقل.' } }]); return; }
      setCard({ call, prompt, options });
      return;
    }
    const hint = call.name === 'show_example' ? 'عرض المثال البصري غير مفعّل في هذه المرحلة التجريبية.' : call.name === 'propose_edit' ? 'اقتراح تعديل المحرر غير مفعّل في هذه المرحلة التجريبية.' : 'هذه الأداة غير متاحة لهذه الواجهة.';
    await returnResults([{ callId: call.id, ok: false, error: { code: 'NOT_ALLOWED', hint: `${hint} تابع بالشرح أو focus/ask_card.` } }]);
  }

  async function returnResults(results: ToolResult[]) {
    if (!results.length) return;
    busyRef.current = true; setBusy(true);
    try { await askAgent(results); } catch { setError('تعذر استمرار الحوار مع عمرو. أعد المحاولة.'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  async function answer(label: string) {
    if (!card) return;
    const current = card; setCard(null);
    await returnResults([{ callId: current.call.id, ok: true, data: { answer: label } }]);
  }

  async function sendQuestion() {
    const text = question.trim();
    if (!text || busyRef.current || !sessionRef.current) return;
    setQuestion(''); busyRef.current = true; setBusy(true);
    try {
      const current = sessionRef.current;
      const saved = await api('/api/agent/code', { sessionId: current.sessionId, code: codeRef.current || current.code });
      if (saved.ok !== true) throw new Error('save');
      transcriptRef.current = [...transcriptRef.current, { role: 'assistant', text: `سأل الطالب: ${text}` }];
      await askAgent();
    } catch { setError('تعذّر إرسال السؤال. تأكد من تفعيل جلسة الوكيل.'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  return (
    <main className="agent-pilot" dir="rtl">
      <header>
        <button type="button" onClick={onExit}>رجوع</button>
        <div><strong>عمرو · تجربة الوكيل</strong><span>{view?.completed ? 'الدرس مكتمل' : 'نموذج تجريبي مبني على أدلة التشغيل الحقيقية'}</span></div>
        <span className="agent-pilot-badge">تجريبي</span>
      </header>
      <section className="agent-pilot-body">
        <aside className="agent-pilot-teacher">
          <div className="agent-pilot-avatar">عمرو</div>
          <div className="agent-pilot-copy">{message}</div>
          {focusLabel && <div className="agent-pilot-focus">يشير عمرو الآن إلى: {focusLabel}</div>}
          {error && <div className="agent-pilot-error" role="alert">{error}</div>}
          {card && <div className="agent-pilot-card"><strong>{card.prompt}</strong><div>{card.options.map((option) => <button key={option.id} disabled={busy} onClick={() => void answer(option.label)} type="button">{option.label}</button>)}</div></div>}
          <div className="agent-pilot-ask"><input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void sendQuestion(); }} placeholder="اسأل عمرو…" disabled={busy || !view} /><button type="button" disabled={busy || !question.trim()} onClick={() => void sendQuestion()}>إرسال</button></div>
          {busy && <div className="agent-pilot-thinking">عمرو يفكر…</div>}
        </aside>
        <section className="agent-pilot-editor">
          <div className="agent-pilot-toolbar"><button type="button" onClick={() => void run()} disabled={busy || !view}>▶ تشغيل</button><button type="button" onClick={() => { const initial = sessionRef.current?.code ?? ''; codeRef.current = initial; setCode(initial); void editorRef.current?.setCode(initial, 'instant'); }} disabled={busy || !view}>إعادة ضبط</button><span>main.cpp · C++</span></div>
          {view ? <CodeEditor key={view.sessionId} ref={editorRef} initialCode={view.code} onChange={(next) => { codeRef.current = next; setCode(next); }} onStudentEdit={() => {}} onRun={() => void run()} /> : <div className="agent-pilot-loading">نجهّز الجلسة…</div>}
        </section>
        <aside className="agent-pilot-output">
          <h2>النتيجة</h2>
          <div className={view?.execution ? (view.execution.ok ? 'is-ok' : 'is-bad') : ''}>{view?.execution ? <><strong>{view.execution.ok ? 'نجح التشغيل' : view.execution.timedOut ? 'انتهت المهلة' : 'لم يكتمل التشغيل'}</strong><pre dir="ltr">{view.execution.stdout || view.execution.compileOutput || view.execution.stderr || 'لا يوجد ناتج'}</pre></> : <p>شغّل كودك لتظهر النتيجة الحقيقية هنا.</p>}</div>
          <h3>أهداف التعلم</h3>
          {view?.goals.map((goal) => <div key={goal.id} className={goal.mastered ? 'goal mastered' : 'goal'}><span>{goal.mastered ? '✓' : '○'}</span><div><strong>{goal.title}</strong>{goal.why && <small>{goal.why}</small>}</div></div>)}
          {view?.completed && <p className="agent-pilot-complete">أحسنت، أثبتت الأدلة إنجاز أهداف الدرس.</p>}
        </aside>
      </section>
    </main>
  );
}
