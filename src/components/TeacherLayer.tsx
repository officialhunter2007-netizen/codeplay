import { memo, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, HelpCircle, Lightbulb, MessageCircle } from 'lucide-react';
import RamezAvatar from './RamezAvatar';
import { TeacherInlineText } from './TeacherText';
import { spokenTeacherMessage, teacherMessagePlainText } from './TeacherRichText';
import { withNextAction } from './coach/nextAction';
import type { Emotion, WaitSpec } from '../types/scene';
import type { SheetState } from './coach/CoachSheet';
import { CoachSheet } from './coach/CoachSheet';
import { CoachConversation } from './coach/CoachConversation';
import { CoachActions } from './coach/CoachActions';
import { CoachAsk } from './coach/CoachAsk';
import { CoachMenu } from './coach/CoachMenu';
import { appendCoachHistory, loadCoachHistory, saveCoachHistory } from '../state/coachHistory';
import { coachMachineReducer } from '../state/coachMachine';

interface Choice { id: string; label: string; next?: string }

export interface TeacherLayerProps {
  message: string;
  emotion: Emotion;
  waitingForNext: boolean;
  waiting?: WaitSpec | null;
  choices: Choice[];
  canGoBack: boolean;
  visible: boolean;
  compact?: boolean;
  forceExpanded?: boolean;
  forceCompact?: boolean;
  taskLabel?: string;
  sceneKey: string | number;
  historyKey?: string;
  studentTyping?: boolean;
  interaction?: ReactNode;
  interactionNeedsEditor?: boolean;
  chat?: ReactNode;
  chatBusy?: boolean;
  connectionError?: boolean;
  hintAvailable?: boolean;
  onHint?: () => void;
  onReadingChange?: (reading: boolean) => void;
  onNext: () => void;
  onPrevious: () => void;
  onReplay: () => void;
  onChoice: (id: string) => void;
  onHide: () => void;
  onShow: () => void;
  onDontUnderstand: () => void;
  onRetry?: () => void;
  nextAlwaysAvailable?: boolean;
  nextLabel?: string;
  openSheetSignal?: number;
}

const CHARS_PER_SECOND = 40;

function TeacherLayer({
  message,
  emotion,
  waitingForNext,
  waiting = null,
  choices,
  canGoBack,
  visible,
  compact = false,
  forceExpanded = false,
  forceCompact = false,
  taskLabel,
  sceneKey,
  historyKey = 'first-word',
  studentTyping = false,
  interaction,
  interactionNeedsEditor = false,
  chat,
  chatBusy = false,
  connectionError = false,
  hintAvailable = false,
  onHint,
  onReadingChange,
  onNext,
  onPrevious,
  onReplay,
  onChoice,
  onHide,
  onShow,
  onDontUnderstand,
  onRetry,
  nextAlwaysAvailable = false,
  nextLabel = 'التالي',
  openSheetSignal = 0,
}: TeacherLayerProps) {
  const reducedMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [activeMessage, setActiveMessage] = useState(message);
  const [history, setHistory] = useState<string[]>(() => loadCoachHistory(historyKey));
  const [revealedCount, setRevealedCount] = useState(reducedMotion ? withNextAction(message, waiting).length : 0);
  const [revealing, setRevealing] = useState(Boolean(message) && !reducedMotion);
  const [speaking, setSpeaking] = useState(false);
  const [slowReply, setSlowReply] = useState(false);
  const [sheet, setSheet] = useState<SheetState>(compact || forceCompact ? 'collapsed' : 'peek');
  const [machine, dispatch] = useReducer(coachMachineReducer, { status: 'idle' });
  const activeRef = useRef(message);
  const countRef = useRef(revealedCount);
  const revealFrameRef = useRef(0);
  const revealStartRef = useRef(0);
  const revealStartCountRef = useRef(0);
  const historyKeyRef = useRef(historyKey);
  const shellRef = useRef<HTMLElement>(null);
  // The engine's current wait owns the action suffix; message text stays raw.
  const displayMessage = useMemo(() => withNextAction(activeMessage, waiting), [activeMessage, waiting]);

  useEffect(() => {
    activeRef.current = activeMessage;
  }, [activeMessage]);

  useEffect(() => {
    if (historyKeyRef.current === historyKey) return;
    historyKeyRef.current = historyKey;
    setHistory(loadCoachHistory(historyKey));
    activeRef.current = '';
    setActiveMessage(message);
    countRef.current = 0;
    setRevealedCount(0);
    setRevealing(Boolean(message) && !reducedMotion);
  }, [historyKey, message, reducedMotion]);

  useEffect(() => {
    const previous = activeRef.current;
    // لا تبدّل النص تحت يدي الطالب؛ يعاد تقييم أحدث message فور هدوء الكتابة.
    if (studentTyping && message !== previous) return;
    if (!message) {
      setActiveMessage('');
      setRevealing(false);
      setRevealedCount(0);
      return;
    }
    if (message === previous) return;
    if (previous && message.startsWith(previous)) {
      setActiveMessage(message);
      setRevealing(!reducedMotion);
      return;
    }
    if (previous && previous.startsWith(message)) return;
    if (previous) {
      setHistory((items) => appendCoachHistory(items, previous));
    }
    activeRef.current = message;
    countRef.current = 0;
    setRevealedCount(0);
    setActiveMessage(message);
    setRevealing(!reducedMotion);
  }, [message, reducedMotion, studentTyping]);

  useEffect(() => {
    saveCoachHistory(historyKey, appendCoachHistory(history, displayMessage));
  }, [history, displayMessage, historyKey]);

  useEffect(() => {
    if (!displayMessage) {
      setRevealing(false);
      return;
    }
    const total = Array.from(displayMessage).length;
    if (reducedMotion) {
      countRef.current = total;
      setRevealedCount(total);
      setRevealing(false);
      return;
    }
    if (countRef.current > total) {
      countRef.current = total;
      setRevealedCount(total);
      setRevealing(false);
      return;
    }
    if (!revealing) {
      if (countRef.current < total) setRevealing(true);
      return;
    }
    const startCount = countRef.current;
    revealStartRef.current = performance.now();
    revealStartCountRef.current = startCount;
    const tick = (now: number) => {
      const next = Math.min(total, startCount + Math.floor(((now - revealStartRef.current) / 1000) * CHARS_PER_SECOND));
      if (next !== countRef.current) {
        countRef.current = next;
        setRevealedCount(next);
      }
      if (next >= total) {
        setRevealing(false);
        return;
      }
      revealFrameRef.current = requestAnimationFrame(tick);
    };
    revealFrameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(revealFrameRef.current);
  }, [displayMessage, revealing, reducedMotion]);

  useEffect(() => {
    onReadingChange?.(revealing);
  }, [revealing, onReadingChange]);

  const revealAll = () => {
    const total = Array.from(displayMessage).length;
    countRef.current = total;
    setRevealedCount(total);
    setRevealing(false);
  };

  useEffect(() => {
    if (!compact && !forceCompact) return;
    setSheet('collapsed');
  }, [compact, forceCompact]);

  useEffect(() => {
    if (compact || forceCompact || !activeMessage) return;
    setSheet((current) => current === 'expanded' ? current : 'peek');
  }, [activeMessage, sceneKey, compact, forceCompact]);

  useEffect(() => {
    if (!interaction || compact || forceCompact) return;
    setSheet(interactionNeedsEditor ? 'peek' : 'expanded');
  }, [interaction, interactionNeedsEditor, compact, forceCompact]);

  useEffect(() => {
    if (forceExpanded && !compact && !forceCompact) setSheet('expanded');
  }, [forceExpanded, compact, forceCompact]);
  useEffect(() => {
    if (openSheetSignal > 0 && !compact && !forceCompact) setSheet('expanded');
  }, [openSheetSignal, compact, forceCompact]);

  useEffect(() => {
    if (sheet !== 'expanded') return;
    window.history.pushState({ ...(window.history.state ?? {}), coachSheet: true }, '');
    const onPopState = () => setSheet('peek');
    const onPointerDown = (event: PointerEvent) => {
      if (!shellRef.current?.contains(event.target as Node)) setSheet('peek');
    };
    window.addEventListener('popstate', onPopState);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [sheet]);

  useEffect(() => {
    if (connectionError) dispatch({ type: 'connection_error' });
    else if (chatBusy) dispatch({ type: 'response_started' });
    else if (revealing) dispatch({ type: 'reveal_started' });
    else if (interaction || choices.length > 0) dispatch({ type: 'interaction_opened' });
    else if (waitingForNext) dispatch({ type: 'waiting_next' });
    else if (waiting && waiting.event !== 'next') dispatch({ type: 'waiting_task' });
    else dispatch({ type: 'idle' });
  }, [connectionError, chatBusy, revealing, interaction, choices.length, waitingForNext, waiting]);

  useEffect(() => {
    if (!chatBusy) {
      setSlowReply(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowReply(true), 8000);
    return () => window.clearTimeout(timer);
  }, [chatBusy]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(revealFrameRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const toggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spokenTeacherMessage(displayMessage));
    utterance.lang = 'ar-SA';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const fullHistory = useMemo(() => appendCoachHistory(history, displayMessage), [history, displayMessage]);
  const visibleMessage = reducedMotion ? displayMessage : Array.from(displayMessage).slice(0, revealedCount).join('');
  const compactMode = compact || forceCompact;

  const menu = (
    <CoachMenu
      messages={fullHistory}
      speaking={speaking}
      onReplay={onReplay}
      onToggleSpeech={toggleSpeech}
      onHide={onHide}
    />
  );

  if (!visible) {
    return (
      <aside className="teacher-layer is-collapsed" data-coach-dock data-emotion={emotion} aria-label="المعلم عمرو مخفي">
        <button className="teacher-recall" onClick={onShow} aria-label="إظهار عمرو" title="إظهار عمرو">
          <RamezAvatar emotion={emotion} compact />
          <span className="sr-only">إظهار عمرو</span>
        </button>
      </aside>
    );
  }

  const primaryCollapsed = revealing ? revealAll
    : (waitingForNext || nextAlwaysAvailable) ? onNext
      : hintAvailable ? onHint
        : onDontUnderstand;
  const collapsedLabel = revealing ? 'أظهر' : (waitingForNext || nextAlwaysAvailable) ? 'التالي' : hintAvailable ? 'تلميح' : 'ساعدني';
  const interactionContent = choices.length > 0 ? (
    <div className="coach-choices" role="group" aria-label="اختيارات عمرو">
      {choices.map((choice) => (
        <button key={choice.id} type="button" onClick={() => onChoice(choice.id)}>
          <TeacherInlineText text={choice.label} />
        </button>
      ))}
    </div>
  ) : interaction;

  return (
    <section
      ref={shellRef}
      className={`teacher-layer coach-shell is-sheet-${sheet}${compactMode ? ' is-compact' : ''}${forceExpanded ? ' is-sheet-expanded' : ''}`}
      data-coach-dock
      data-coach-status={machine.status}
      data-emotion={emotion}
      aria-label="المعلم عمرو"
      aria-live="off"
    >
      <CoachSheet state={sheet} onChange={setSheet}>
        <div className="coach-collapsed-preview">
          <span className="coach-collapsed-avatar"><RamezAvatar emotion={emotion} compact /></span>
          <button type="button" className="coach-collapsed-copy teacher-task-copy" onClick={() => setSheet('expanded')} aria-label="عرض رسالة عمرو">
            <strong>عمرو</strong>
            <span>{teacherMessagePlainText(displayMessage).slice(0, 90)}</span>
          </button>
          <button type="button" className="coach-collapsed-action" onClick={primaryCollapsed} aria-label={collapsedLabel}>
            {revealing ? <MessageCircle size={18} aria-hidden="true" /> : (waitingForNext || nextAlwaysAvailable) ? <ChevronLeft size={18} aria-hidden="true" /> : hintAvailable ? <Lightbulb size={18} aria-hidden="true" /> : <HelpCircle size={18} aria-hidden="true" />}
            <span className="sr-only">{collapsedLabel}</span>
          </button>
        </div>
        <CoachConversation
          message={visibleMessage}
          revealing={revealing}
          interaction={interactionContent}
          emotion={emotion}
          status={machine.status}
          slowNotice={slowReply ? 'أحتاج لحظات إضافية للرد. الخدمة مزدحمة مؤقتًا؛ انتظر قليلًا من فضلك.' : undefined}
        />
        <CoachActions
          status={machine.status}
          canGoBack={canGoBack}
          hintAvailable={hintAvailable}
          nextDisabled={waiting?.event === 'run'}
          nextAvailable={nextAlwaysAvailable}
          nextLabel={nextLabel}
          menu={menu}
          onPrevious={onPrevious}
          onNext={onNext}
          onReveal={revealAll}
          onHint={() => onHint?.()}
          onRetry={() => { if (onRetry) onRetry(); else onDontUnderstand(); }}
        />
        {chat && <CoachAsk>{chat}</CoachAsk>}
      </CoachSheet>
      <button type="button" className="teacher-handle-reopen" onClick={() => setSheet('expanded')} aria-label="فتح سؤال عمرو"><MessageCircle size={17} aria-hidden="true" /></button>
    </section>
  );
}

function sameTeacherProps(previous: TeacherLayerProps, next: TeacherLayerProps): boolean {
  return previous.message === next.message
    && previous.emotion === next.emotion
    && previous.waitingForNext === next.waitingForNext
    && previous.waiting === next.waiting
    && previous.choices === next.choices
    && previous.canGoBack === next.canGoBack
    && previous.visible === next.visible
    && previous.compact === next.compact
    && previous.forceCompact === next.forceCompact
    && previous.forceExpanded === next.forceExpanded
    && previous.nextAlwaysAvailable === next.nextAlwaysAvailable
    && previous.nextLabel === next.nextLabel
    && previous.openSheetSignal === next.openSheetSignal
    && previous.taskLabel === next.taskLabel
    && previous.sceneKey === next.sceneKey
    && previous.historyKey === next.historyKey
    && previous.studentTyping === next.studentTyping
    && previous.interaction === next.interaction
    && previous.interactionNeedsEditor === next.interactionNeedsEditor
    && previous.chat === next.chat
    && previous.chatBusy === next.chatBusy
    && previous.connectionError === next.connectionError
    && previous.hintAvailable === next.hintAvailable;
}

export default memo(TeacherLayer, sameTeacherProps);
