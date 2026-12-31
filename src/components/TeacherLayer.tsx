import { memo, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, HelpCircle, MessageCircle } from 'lucide-react';
import RamezAvatar from './RamezAvatar';
import { TeacherInlineText } from './TeacherText';
import { teacherMessagePlainText } from './TeacherRichText';
import { withNextAction } from './coach/nextAction';
import type { Emotion, WaitSpec } from '../types/scene';
import type { SheetState } from './coach/CoachSheet';
import { CoachSheet } from './coach/CoachSheet';
import { CoachConversation } from './coach/CoachConversation';
import { CoachActions } from './coach/CoachActions';
import { CoachAsk } from './coach/CoachAsk';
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
  /** يعرض نص الدرس دون إضافة أو استبدال جملة الإجراء التالي. */
  verbatim?: boolean;
  forceExpanded?: boolean;
  forceCompact?: boolean;
  taskLabel?: string;
  sceneKey: string | number;
  studentTyping?: boolean;
  /** عمرو يكتب في المحرر: تنزل الورقة الموسّعة حتى يُرى ما يكتب. */
  teacherTyping?: boolean;
  interaction?: ReactNode;
  interactionNeedsEditor?: boolean;
  chat?: ReactNode;
  chatBusy?: boolean;
  connectionError?: boolean;
  onReadingChange?: (reading: boolean) => void;
  onNext: () => void;
  onPrevious: () => void;
  onChoice: (id: string) => void;
  onShow: () => void;
  onDontUnderstand: () => void;
  /** زر «لم أفهم» الدائم بجانب «التالي». */
  onExplain?: () => void;
  onRetry?: () => void;
  nextAlwaysAvailable?: boolean;
  openSheetSignal?: number;
}

/** مهلة ما بعد كل حرف (بالمللي ثانية): إيقاع يشبه كتابة إنسان. */
function typingDelay(character: string, index: number): number {
  // كلام المعلم سريع؛ البطء محجوز لتعديلاته على الكود.
  if (character === '\n') return 90;
  if (/[.!?؟]/.test(character)) return 80;
  if (/[,،:؛]/.test(character)) return 45;
  if (character === ' ') return 8;
  return 6 + ((index * 37) % 5);
}

function TeacherLayer({
  message,
  emotion,
  waitingForNext,
  waiting = null,
  choices,
  canGoBack,
  visible,
  compact = false,
  verbatim = false,
  forceExpanded = false,
  forceCompact = false,
  taskLabel,
  sceneKey,
  studentTyping = false,
  teacherTyping = false,
  interaction,
  interactionNeedsEditor = false,
  chat,
  chatBusy = false,
  connectionError = false,
  onReadingChange,
  onNext,
  onPrevious,
  onChoice,
  onShow,
  onExplain, onDontUnderstand,
  onRetry,
  nextAlwaysAvailable = false,
  openSheetSignal = 0,
}: TeacherLayerProps) {
  const reducedMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [activeMessage, setActiveMessage] = useState(message);
  const [revealedCount, setRevealedCount] = useState(reducedMotion ? withNextAction(message, waiting).length : 0);
  const [revealing, setRevealing] = useState(Boolean(message) && !reducedMotion);
  const [sheet, setSheet] = useState<SheetState>(compact || forceCompact ? 'collapsed' : 'peek');
  const [machine, dispatch] = useReducer(coachMachineReducer, { status: 'idle' });
  const activeRef = useRef(message);
  const countRef = useRef(revealedCount);
  const revealFrameRef = useRef(0);
  const shellRef = useRef<HTMLElement>(null);
  // The engine's current wait owns the action suffix; message text stays raw.
  const displayMessage = useMemo(() => (verbatim ? activeMessage : withNextAction(activeMessage, waiting)), [activeMessage, waiting, verbatim]);

  useEffect(() => {
    activeRef.current = activeMessage;
  }, [activeMessage]);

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
    activeRef.current = message;
    countRef.current = 0;
    setRevealedCount(0);
    setActiveMessage(message);
    setRevealing(!reducedMotion);
  }, [message, reducedMotion, studentTyping]);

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
    const characters = Array.from(displayMessage);
    let due = performance.now() + typingDelay(characters[startCount - 1] ?? '', startCount);
    const tick = (now: number) => {
      let next = countRef.current;
      while (next < total && now >= due) {
        due += typingDelay(characters[next] ?? '', next);
        next += 1;
      }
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
    if (teacherTyping) setSheet((current) => current === 'expanded' ? 'peek' : current);
  }, [teacherTyping]);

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

  useEffect(() => () => cancelAnimationFrame(revealFrameRef.current), []);

  const visibleMessage = reducedMotion ? displayMessage : Array.from(displayMessage).slice(0, revealedCount).join('');
  const compactMode = compact || forceCompact;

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
        : onDontUnderstand;
  const collapsedLabel = revealing ? 'أظهر' : (waitingForNext || nextAlwaysAvailable) ? 'التالي' : 'ساعدني';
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
            {revealing ? <MessageCircle size={18} aria-hidden="true" /> : (waitingForNext || nextAlwaysAvailable) ? <ChevronLeft size={18} aria-hidden="true" /> : <HelpCircle size={18} aria-hidden="true" />}
            <span className="sr-only">{collapsedLabel}</span>
          </button>
        </div>
        <CoachConversation
          message={visibleMessage}
          revealing={revealing}
          interaction={interactionContent}
          emotion={emotion}
          status={machine.status}
        />
        <CoachActions
          status={machine.status}
          canGoBack={canGoBack}
          nextDisabled={waiting?.event === 'run'}
          nextAvailable={nextAlwaysAvailable}
          onPrevious={onPrevious}
          onNext={onNext}
          onReveal={revealAll}
          onExplain={onExplain}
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
    && previous.openSheetSignal === next.openSheetSignal
    && previous.taskLabel === next.taskLabel
    && previous.sceneKey === next.sceneKey
    && previous.studentTyping === next.studentTyping
    && previous.teacherTyping === next.teacherTyping
    && previous.interaction === next.interaction
    && previous.interactionNeedsEditor === next.interactionNeedsEditor
    && previous.chat === next.chat
    && previous.chatBusy === next.chatBusy
    && previous.connectionError === next.connectionError;
}

export default memo(TeacherLayer, sameTeacherProps);
