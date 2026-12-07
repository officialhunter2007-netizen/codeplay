import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, HelpCircle, History, MessageCircle, RotateCcw, SkipForward, Sparkles, VolumeX } from 'lucide-react';
import RamezAvatar from './RamezAvatar';
import { ar } from '../i18n/ar';
import type { Emotion } from '../types/scene';

interface Choice {
  id: string;
  label: string;
}

interface TeacherLayerProps {
  message: string;
  emotion: Emotion;
  waitingForNext: boolean;
  choices: Choice[];
  canSkip: boolean;
  canGoBack: boolean;
  visible: boolean;
  compact?: boolean;
  forceExpanded?: boolean;
  forceCompact?: boolean;
  taskLabel?: string;
  sceneKey: string | number;
  studentTyping?: boolean;
  interaction?: ReactNode;
  chat?: ReactNode;
  onNext: () => void;
  onPrevious: () => void;
  onReplay: () => void;
  onSkip: () => void;
  onChoice: (id: string) => void;
  onHide: () => void;
  onShow: () => void;
  onDontUnderstand: () => void;
}

/** Splits a teacher message into plain-text and inline-code segments. */
function parseMessage(text: string): Array<{ type: 'text' | 'code'; value: string }> {
  // Matches: backtick-wrapped code, <<, >>, common C++ keywords/symbols
  const CODE_RE = /(`[^`]+`|<<|>>|(?:#include\s*<[^>]*>)|\bint main\(\)|\breturn 0;|\b(?:cout|cin|endl|std|using namespace std)\b|(?<![a-zA-Z])[{}();](?![a-zA-Z]))/g;
  const result: Array<{ type: 'text' | 'code'; value: string }> = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = CODE_RE.exec(text)) !== null) {
    if (match.index > last) result.push({ type: 'text', value: text.slice(last, match.index) });
    const raw = match[0];
    const val = raw.startsWith('`') && raw.endsWith('`') ? raw.slice(1, -1) : raw;
    result.push({ type: 'code', value: val });
    last = match.index + raw.length;
  }
  if (last < text.length) result.push({ type: 'text', value: text.slice(last) });
  return result.filter((s) => s.value !== '');
}

function MessageDisplay({ text, typing, visibleCount }: { text: string; typing: boolean; visibleCount: number }) {
  const segments = useMemo(() => parseMessage(text), [text]);
  let charsSeen = 0;
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < segments.length; i++) {
    if (charsSeen >= visibleCount) break;
    const seg = segments[i];
    const chars = Array.from(seg.value);
    const remaining = visibleCount - charsSeen;
    const sliced = chars.slice(0, remaining).join('');
    if (sliced) {
      nodes.push(
        seg.type === 'code'
          ? <code key={i} className="teacher-inline-code">{sliced}</code>
          : <span key={i}>{sliced}</span>
      );
    }
    charsSeen += chars.length;
  }
  return (
    <p className="teacher-message">
      {nodes}
      {typing && <span className="typing-caret" aria-hidden="true" />}
    </p>
  );
}


  message,
  emotion,
  waitingForNext,
  choices,
  canSkip,
  canGoBack,
  visible,
  compact = false,
  forceExpanded = false,
  forceCompact = false,
  taskLabel,
  sceneKey,
  studentTyping = false,
  interaction,
  chat,
  onNext,
  onPrevious,
  onReplay,
  onSkip,
  onChoice,
  onHide,
  onShow,
  onDontUnderstand,
}: TeacherLayerProps) {
  const [displayMessage, setDisplayMessage] = useState(message);
  const [pendingMessage, setPendingMessage] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const characters = useMemo(() => Array.from(displayMessage), [displayMessage]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const typingDoneRef = useRef(true);
  const pendingRef = useRef('');

  // Guard: only swap message when student NOT typing AND typewriter finished
  useEffect(() => {
    if (studentTyping) {
      if (message !== displayMessage) { setPendingMessage(true); pendingRef.current = message; }
      return;
    }
    if (typingDoneRef.current) {
      setPendingMessage(false);
      pendingRef.current = '';
      setDisplayMessage(message);
    } else {
      if (message !== displayMessage) { setPendingMessage(true); pendingRef.current = message; }
    }
  }, [message, studentTyping, displayMessage]);

  useEffect(() => {
    setExpanded(false);
    setHistoryOpen(false);
  }, [sceneKey]);

  useEffect(() => {
    if (!displayMessage) return;
    setMessages((current) => [...current.filter((item) => item !== displayMessage), displayMessage].slice(-10));
  }, [displayMessage]);

  useEffect(() => {
    setVisibleCount(0);
    typingDoneRef.current = false;
    if (!displayMessage) { typingDoneRef.current = true; return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisibleCount(characters.length);
      typingDoneRef.current = true;
      return;
    }
    const timer = window.setInterval(() => {
      setVisibleCount((c) => {
        if (c >= characters.length) {
          window.clearInterval(timer);
          typingDoneRef.current = true;
          if (pendingRef.current && pendingRef.current !== displayMessage) {
            const next = pendingRef.current;
            pendingRef.current = '';
            window.setTimeout(() => { setPendingMessage(false); setDisplayMessage(next); }, 0);
          }
          return c;
        }
        return c + 1;
      });
    }, 22);
    return () => window.clearInterval(timer);
  }, [characters, displayMessage]); // eslint-disable-line react-hooks/exhaustive-deps

  const typing = visibleCount < characters.length;
  const reveal = () => { setVisibleCount(characters.length); typingDoneRef.current = true; };
  useEffect(() => {
    if (!forceCompact && (forceExpanded || interaction)) setExpanded(true);
    else if (compact) setExpanded(false);
  }, [compact, forceCompact, forceExpanded, interaction]);

  const compactMode = compact && (forceCompact || (!expanded && !forceExpanded && !interaction));
  const summary = taskLabel || displayMessage.split(/[.!؟]/)[0] || ar.dontUnderstand;

  const historyPanel = historyOpen && (
    <ol className="teacher-history" aria-label="آخر رسائل رامز">
      {messages.slice().reverse().map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
    </ol>
  );

  if (!visible) {
    return (
      <section className="teacher-layer is-collapsed" data-coach-dock aria-label="المعلم رامز">
        <button className="teacher-recall" onClick={onShow} aria-label={ar.showTeacher} title={ar.showTeacher}>
          <RamezAvatar emotion="happy" compact />
          <Sparkles size={15} />
        </button>
        <span>رامز هادئ حتى تستدعيه</span>
      </section>
    );
  }

  if (compactMode) {
    return (
      <section className="teacher-layer is-compact" data-coach-dock aria-label="مهمة رامز الحالية" aria-live="polite">
        <div className="teacher-task-strip">
          <RamezAvatar emotion={emotion} compact />
          {pendingMessage && <i className="teacher-pending-dot teacher-pending-compact" aria-label="رسالة تنتظر هدوء الكتابة" />}
          <div className={`teacher-task-copy ${studentTyping ? 'is-student-typing' : ''}`}>
            <span>{studentTyping ? 'المهمة' : 'رسالة رامز'}</span>
            <p>{studentTyping ? summary : displayMessage}</p>
          </div>
          <div className="teacher-task-actions">
            <button onClick={() => setExpanded(true)}><RotateCcw size={14} />أعد الشرح</button>
            {chat && <button className="teacher-icon-button" onClick={() => { setExpanded(true); setChatOpen(true); }} aria-label="اسأل رامز" title="اسأل رامز"><MessageCircle size={16} /></button>}
            <button className="teacher-icon-button" onClick={() => setHistoryOpen((open) => !open)} aria-label="سجل الرسائل" title="سجل الرسائل"><History size={16} /></button>
            <button className="teacher-icon-button" onClick={onHide} aria-label="اهدأ يا رامز" title="اهدأ يا رامز"><VolumeX size={16} /></button>
          </div>
        </div>
        {historyPanel}
      </section>
    );
  }

  return (
    <section className="teacher-layer" data-coach-dock aria-label="المعلم رامز" aria-live="polite">
      {studentTyping && (
        <div className="teacher-task-strip teacher-typing-task" aria-label="المهمة الحالية أثناء الكتابة">
          <span>المهمة</span><p>{summary}</p>
          {pendingMessage && <i className="teacher-pending-dot" aria-label="رسالة تنتظر هدوء الكتابة" />}
        </div>
      )}
      <div className="teacher-person">
        <div className="teacher-avatar-frame">
          <RamezAvatar emotion={emotion} speaking={typing} />
          <span className="teacher-online-dot" aria-hidden="true" />
        </div>
        <div className="teacher-identity">
          <strong>رامز</strong>
          <small>معلم C++</small>
        </div>
        {pendingMessage && <span className="teacher-pending-dot teacher-pending-person" role="status" aria-label="رسالة جديدة تنتظر انتهاء كتابتك" />}
      </div>
      <div className="teacher-bubble-wrap">
        <div className={`teacher-bubble ${typing ? 'is-typing' : ''}`} role="group" aria-label="رسالة المعلم">
          <MessageDisplay text={displayMessage} typing={typing} visibleCount={visibleCount} />
          {typing && (
            <button className="teacher-text-reveal" onClick={reveal}>إظهار النص كاملاً</button>
          )}
          {choices.length > 0 && !typing && !interaction && (
            <div className="teacher-choices">
              {choices.map((choice) => (
                <button key={choice.id} onClick={() => onChoice(choice.id)}>{choice.label}</button>
              ))}
            </div>
          )}
          {interaction}
          {chatOpen && chat}
          <div className="teacher-controls">
            <div className="teacher-secondary-controls">
              {canGoBack && <button onClick={onPrevious} className="teacher-icon-button" title={ar.previous} aria-label={ar.previous}><ChevronLeft size={16} /></button>}
              <button onClick={onReplay} className="teacher-icon-button" title={ar.replay} aria-label={ar.replay}><RotateCcw size={15} /></button>
              <button onClick={onDontUnderstand} className="teacher-icon-button help-button" title={ar.dontUnderstand} aria-label={ar.dontUnderstand}><HelpCircle size={16} /></button>
              {chat && <button onClick={() => setChatOpen((open) => !open)} className="teacher-icon-button" title="اسأل رامز" aria-label="اسأل رامز"><MessageCircle size={16} /></button>}
              <button onClick={() => setHistoryOpen((open) => !open)} className="teacher-icon-button" title="سجل الرسائل" aria-label="سجل الرسائل"><History size={16} /></button>
              {canSkip && <button onClick={onSkip} className="teacher-skip"><SkipForward size={14} />{ar.skip}</button>}
            </div>
            {waitingForNext && (
              <button className="teacher-next" onClick={() => typing ? reveal() : onNext()}>
                {typing ? 'عرض كامل' : ar.next}<ChevronLeft size={17} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="teacher-dock-footer">
        {compact && <button onClick={() => setExpanded(false)}>شارة المهمة</button>}
        <button onClick={onHide}><VolumeX size={14} />اهدأ يا رامز</button>
      </div>
      {historyPanel}
    </section>
  );
}

function propsEqual(previous: TeacherLayerProps, next: TeacherLayerProps) {
  return previous.message === next.message
    && previous.emotion === next.emotion
    && previous.waitingForNext === next.waitingForNext
    && previous.canSkip === next.canSkip
    && previous.canGoBack === next.canGoBack
    && previous.visible === next.visible
    && previous.compact === next.compact
    && previous.forceExpanded === next.forceExpanded
    && previous.forceCompact === next.forceCompact
    && previous.taskLabel === next.taskLabel
    && previous.sceneKey === next.sceneKey
    && previous.studentTyping === next.studentTyping
    && previous.interaction === next.interaction
    && previous.chat === next.chat
    && previous.choices === next.choices;
}

export default memo(TeacherLayer, propsEqual);
