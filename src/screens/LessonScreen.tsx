import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Eye,
  Flame,
  HelpCircle,
  LoaderCircle,
  Play,
  RotateCcw,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import CodeEditor, { type CodeEditorHandle } from '../components/CodeEditor';
import OutputPanel from '../components/OutputPanel';
import SymbolsBar from '../components/SymbolsBar';
import TeacherLayer from '../components/TeacherLayer';
import SpotlightOverlay from '../components/SpotlightOverlay';
import Celebration from '../components/Celebration';
import Logo from '../components/Logo';
import { SceneEngine, type SceneEngineHost } from '../engine/SceneEngine';
import { EditorMutationQueue } from '../engine/EditorMutationQueue';
import { executeCpp } from '../engine/execute';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { evaluateCheck } from '../engine/checks';
import { createLiveSnapshot, verifySnapshotAnchor, type EditorSelection, type LiveSnapshot } from '../engine/LiveSnapshot';
import { coachError, detectTriangleMistake, parseCompilerErrors, type StructuredError } from '../engine/ErrorCoach';
import { StudentObserver } from '../engine/StudentObserver';
import { alternativeExplanations, InteractionScheduler, triangleMistakeCopy, triangleVariants, variantForLevel, type Difficulty, type TriangleVariant } from '../engine/AdaptiveLearning';
import { startPrediction, revealPrediction, type PredictionSession } from '../engine/prediction';
import { streamDirector, type DirectorAction } from '../engine/director';
import { PredictionCard, QuickCheckCard, InterestCard, BugHuntCard, DirectorChat, TapLineCard, type BugHuntState, type QuickCheckQuestion, type QuickCheckOption } from '../components/LearningCards';
import { firstWordChallenge, stageForScene } from '../packs/cpp/scenes/firstWord';
import questionsBank from '../packs/cpp/curriculum/checks/questions.json';
import bugsBank from '../packs/cpp/curriculum/checks/bugs.json';
import { useProgressStore } from '../store/useProgressStore';
import { ar } from '../i18n/ar';
import type {
  CodeRange,
  Emotion,
  ExecutionResult,
  Scene,
  SpotlightTarget,
  WaitSpec,
} from '../types/scene';

interface LessonScreenProps {
  onExit: () => void;
}

interface BugEntry {
  id: string; concept: string; level: 'easy' | 'normal' | 'hard'; failure: 'compile' | 'wrong_output'; title: string;
  buggyCode: string; fixedCode: string; expectedOutput: string; bugRange: CodeRange; hints: string[]; explanation: string;
}
const questionBank = questionsBank as unknown as QuickCheckQuestion[];
const bugBank = bugsBank as unknown as BugEntry[];

const simpleHelp: Record<number, string> = {
  1: 'لا تحتاج أن تعرف أي شيء مسبقاً. اضغط «التالي» وسنمشي خطوة واحدة في كل مرة.',
  2: 'الأمر بسيط: المحرر للكتابة، وزر التشغيل للتنفيذ، ولوحة النتيجة للمشاهدة. لا تبحث عن معانٍ أخرى الآن.',
  4: 'انظر فقط إلى الجزء المضيء واقرأ جملته. اعتبر بقية الكود تجهيزاً سنعتاده لاحقاً.',
  5: 'ضع المؤشر بين علامتي التنصيص، امسح «مرحبا» واكتب اسمك مكانها. بقية السطر يبقى كما هو.',
  6: 'نحن نتعلم بتجربة «ماذا لو؟». غيّر الشيء المضيء فقط، ثم اضغط تشغيل وشاهد الرسالة دون قلق.',
  7: 'انسخ سطر cout كاملاً والصقه تحته. غيّر الكلام بين علامتي التنصيص فقط، ثم شغّل.',
  8: 'انظر لوحة الهدف. في كل سطر تزيد نجمتان، والمسافات قبل النجوم جزء من الشكل.',
};

export default function LessonScreen({ onExit }: LessonScreenProps) {
  const savedSession = useProgressStore((state) => state.session);
  const shouldShowWelcome = localStorage.getItem('codeplay-welcome-seen') !== 'true';
  const initialSession = useRef(!shouldShowWelcome && savedSession?.challengeId === firstWordChallenge.id ? savedSession : undefined);
  const showWelcomeRef = useRef(shouldShowWelcome);
  const editorRef = useRef<CodeEditorHandle>(null);
  const engineRef = useRef<SceneEngine>();
  const runCodeRef = useRef<(autoInput?: string) => Promise<void>>(async () => {});
  const codeRef = useRef(initialSession.current?.code ?? firstWordChallenge.starterCode);
  const resultRef = useRef<ExecutionResult | null>(null);
  const stdinRef = useRef('');
  const runningRef = useRef(false);
  const waitingRef = useRef<WaitSpec | null>(null);
  const progressRef = useRef({ sceneId: initialSession.current?.sceneId ?? 'welcome', stepIndex: 0 });
  const attemptsRef = useRef(0);
  const hintsRef = useRef(0);
  const snapshotsRef = useRef(new Map<string, string>());
  const mutationQueueRef = useRef<EditorMutationQueue>();
  const selectionRef = useRef<EditorSelection>({ line: 1, column: 1, from: 0, to: 0, selectedText: '' });
  const previousCodeRef = useRef(codeRef.current);
  const currentSceneRef = useRef<Scene>(firstWordChallenge.scenes[0]);
  const targetRef = useRef<{ output: string; label: string } | null>(null);
  const expectedOutputRef = useRef<string | undefined>();
  const errorStreakRef = useRef(0);
  const lastErrorRef = useRef<StructuredError | null>(null);
  const lastActivityRef = useRef(Date.now());
  const typingTimerRef = useRef<number>();
  const helpCountRef = useRef(0);
  const idleOfferAtRef = useRef(0);
  const ghostRef = useRef<{ range: CodeRange; text: string; errorId?: string } | null>(null);
  const activeBugRef = useRef<BugHuntState | null>(null);
  const bugOriginalCodeRef = useRef('');
  const bugStartedRef = useRef(0);
  const bonusDoneRef = useRef(false);
  const difficultyRef = useRef<Difficulty | 'bonus'>('normal');
  const predictionsSeenRef = useRef(new Set<string>());
  const recentSayingsRef = useRef<string[]>([]);
  const memoryRef = useRef<string[]>([]);
  const observerRef = useRef<StudentObserver | null>(null);
  const schedulerRef = useRef(new InteractionScheduler());
  const personalizationEnabledRef = useRef(true);
  const interestAskedRef = useRef(false);
  const askDirectorRef = useRef<(trigger: 'help' | 'question' | 'idle' | 'unknown_error' | 'exhausted_help', question?: string, explanation?: boolean) => Promise<void>>(async () => {});

  observerRef.current ??= new StudentObserver(useProgressStore.getState().studentCard);
  const [code, setCode] = useState(codeRef.current);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);
  const [stdin, setStdin] = useState('');
  const [message, setMessage] = useState('');
  const [emotion, setEmotion] = useState<Emotion>('welcome');
  const [spotlight, setSpotlight] = useState<SpotlightTarget | null>(null);
  const [waiting, setWaiting] = useState<WaitSpec | null>(null);
  const [choices, setChoices] = useState<Array<{ id: string; label: string; next?: string }>>([]);
  const [stage, setStage] = useState(1);
  const [sceneTitle, setSceneTitle] = useState('الترحيب');
  const [editorEditable, setEditorEditable] = useState(false);
  const [canSkip, setCanSkip] = useState(true);
  const [sceneVersion, setSceneVersion] = useState(0);
  const [outputBlurred, setOutputBlurred] = useState(false);
  const [outputHighlighted, setOutputHighlighted] = useState(false);
  const [celebration, setCelebration] = useState({ key: 0, level: 'small' as 'small' | 'medium' | 'high' });
  const [completionStars, setCompletionStars] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [studentTyping, setStudentTyping] = useState(false);
  const [target, setTarget] = useState<{ output: string; label: string } | null>(null);
  const [expectedOutput, setExpectedOutput] = useState<string | undefined>();
  const [predictionSession, setPredictionSession] = useState<PredictionSession | null>(null);
  const [predictionBusy, setPredictionBusy] = useState(false);
  const [quickCheck, setQuickCheck] = useState<QuickCheckQuestion | null>(null);
  const [interestOpen, setInterestOpen] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() => useProgressStore.getState().studentCard.interests ?? []);
  const [activeBug, setActiveBug] = useState<BugHuntState | null>(null);
  const [tapLineQuestion, setTapLineQuestion] = useState<string | null>(null);
  const [idleOffer, setIdleOffer] = useState(false);
  const [bonusOffer, setBonusOffer] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [earlyRunBlocked, setEarlyRunBlocked] = useState(false);
  const teacherVisible = useProgressStore((state) => state.teacherVisible);
  const setTeacherVisible = useProgressStore((state) => state.setTeacherVisible);
  const streak = useProgressStore((state) => state.streak);
  const saveSession = useProgressStore((state) => state.saveSession);
  const keyboardOpen = useVisualViewport((visibleBottom) => {
    if (window.innerWidth <= 640) editorRef.current?.scrollSelectionIntoView(visibleBottom);
  });

  const updateWaiting = useCallback((wait: WaitSpec | null) => {
    waitingRef.current = wait;
    setWaiting(wait);
  }, []);

  function currentTriangleVariant(): TriangleVariant {
    return difficultyRef.current === 'bonus' ? triangleVariants.bonus : triangleVariants[difficultyRef.current];
  }

  function triangleStarterCode(): string {
    const variant = currentTriangleVariant();
    const starter = firstWordChallenge.starterCode;
    return starter.replace(/([ \t]*)cout[^\n]*\n/, `$1${variant.starterBody}\n`);
  }

  function prepareScene(scene: Scene): void {
    const card = observerRef.current!.getState().card;
    observerRef.current!.beginTask(card);
    currentSceneRef.current = scene;
    if (scene.id === 'finale') {
      if (difficultyRef.current !== 'bonus') difficultyRef.current = variantForLevel(observerRef.current!.getState().level).id as Difficulty;
      const variant = currentTriangleVariant();
      setTargetView(variant.output, `الهدف • ${variant.id}`);
    }
    if (scene.id === 'victory' && !interestAskedRef.current && !card.interests.length) {
      interestAskedRef.current = true;
      setInterestOpen(true);
    }
    if (scene.id === 'welcome') setInterestOpen(false);
  }

  function setTargetView(output: string | undefined, label: string): void {
    const next = output ? { output, label } : null;
    targetRef.current = next;
    expectedOutputRef.current = output;
    setTarget(next);
    setExpectedOutput(output);
  }

  function syncObserver(): void {
    const state = observerRef.current?.getState();
    if (state) useProgressStore.getState().updateStudentCard(state.card);
  }

  function buildSnapshot(): LiveSnapshot {
    return createLiveSnapshot({
      challengeId: firstWordChallenge.id,
      sceneId: currentSceneRef.current.id,
      goal: currentSceneRef.current.goal ?? currentSceneRef.current.title ?? '',
      code: codeRef.current,
      previousCode: previousCodeRef.current,
      cursor: selectionRef.current,
      result: resultRef.current,
      expectedOutput: expectedOutputRef.current,
      idleSec: (Date.now() - lastActivityRef.current) / 1000,
      attempts: observerRef.current?.getState().signals.attempts ?? attemptsRef.current,
    });
  }

  function offerGhost(range: CodeRange, text: string, errorId?: string): void {
    if (!text) return;
    const fixRange = errorId === 'missing_semicolon' ? { ...range, from: range.to, to: range.to } : range;
    ghostRef.current = { range: fixRange, text, errorId };
    editorRef.current?.showGhost(fixRange, text);
    setMessage('أستطيع كتابة الإصلاح المقترح باهتاً أمامك. القرار قرارك: طبّقه أو اكتبه بنفسك.');
    setEmotion('encouraging');
  }

  function clearGhost(): void {
    ghostRef.current = null;
    editorRef.current?.clearGhost();
  }

  function applyGhostDecision(accepted: boolean): void {
    const ghost = ghostRef.current;
    if (!ghost) return;
    if (accepted) {
      void mutationQueueRef.current?.run(() => editorRef.current?.editRange(ghost.range, ghost.text));
      setNotice('طُبّق الإصلاح. يمكنك التراجع بفعل «إلغاء» في المحرر.');
      useProgressStore.getState().recordLearningEvent('ghost_accepted', { error: ghost.errorId ?? 'teacher' });
    } else {
      useProgressStore.getState().recordLearningEvent('ghost_dismissed');
    }
    clearGhost();
  }

  function completeBugHunt(): void {
    const current = activeBugRef.current;
    if (!current) return;
    const next: BugHuntState = { ...current, phase: 'fix', hint: '', hintLevel: 0, foundCount: current.foundCount + 1 };
    activeBugRef.current = next;
    setActiveBug(next);
    editorRef.current?.setLineSelectEnabled(false);
    editorRef.current?.setEditable(true);
    setEditorEditable(true);
    editorRef.current?.highlightRange(currentLineRange(current));
    setMessage('أصبت موضع الخلل! والآن أصلحه في المحرر ثم شغّل البرنامج. أنت المحقق الآن.');
    setEmotion('proud');
    useProgressStore.getState().recordLearningEvent('bug_found', { bug: current.id, seconds: Math.round((Date.now() - bugStartedRef.current) / 1000) });
  }

  function currentLineRange(bug: BugHuntState): CodeRange {
    const entry = bugBank.find((item) => item.id === bug.id);
    return entry?.bugRange ?? { line: 1, from: 1, to: 1 };
  }

  function finishBugHunt(execution: ExecutionResult): boolean {
    const bug = activeBugRef.current;
    if (!bug || bug.phase !== 'fix') return false;
    if (execution.ok && execution.stdout.replace(/[ \t]+$/gm, '').trimEnd() === bug.expectedOutput.trimEnd()) {
      activeBugRef.current = null;
      setActiveBug(null);
      setTargetView(undefined, '');
      editorRef.current?.setLineSelectEnabled(false);
      setMessage('قبضنا على الخطأ وأصلحناه، وظهر الهدف تماماً. هذه هي طريقة المحترفين: يقرأون ثم يجربون.');
      setEmotion('proud');
      useProgressStore.getState().recordLearningEvent('bug_fixed', { bug: bug.id });
      engineRef.current?.notifyBugHunt();
      return true;
    }
    setMessage('البرنامج يعمل الآن، لكن الناتج ما زال مختلفاً عن الهدف. قارن السطور المضاءة في لوحة النتيجة.');
    setEmotion('encouraging');
    return true;
  }

  function completeExecution(execution: ExecutionResult, input: string): void {
    resultRef.current = execution;
    setResult(execution);
    runningRef.current = false;
    setRunning(false);
    lastActivityRef.current = Date.now();
    const errors = parseCompilerErrors(execution, codeRef.current);
    lastErrorRef.current = errors[0] ?? null;
    const expected = targetRef.current?.output ?? expectedOutputRef.current;
    const mistake = expected && execution.ok ? detectTriangleMistake(codeRef.current, execution.stdout, expected) : null;
    const wait = waitingRef.current;
    const context = {
      code: codeRef.current, initialCode: firstWordChallenge.starterCode, output: execution.stdout,
      result: execution, inputCount: input.split('\n').filter((line) => line.trim()).length,
      expectedOutput: expected, errorId: errors[0]?.error_id, mistakeId: mistake ?? undefined,
    };
    const checkPassed = wait?.check ? evaluateCheck(wait.check, context) : execution.ok;
    if (wait?.event === 'run' && !checkPassed) attemptsRef.current += 1;
    const observer = observerRef.current!;
    const observed = observer.recordRun({ ranWithoutError: execution.ok, expectedOutputPassed: checkPassed, errorId: errors[0]?.error_id });
    errorStreakRef.current = observed.signals.same_error_streak;
    if (checkPassed && wait?.event === 'run') observer.finishTask(90);
    syncObserver();

    if (finishBugHunt(execution)) return;
    engineRef.current?.notifyRun(execution);

    if (errors.length && !checkPassed) {
      const feedback = coachError(errors[0], Math.max(1, observed.signals.same_error_streak));
      window.setTimeout(() => {
        setMessage(feedback.message);
        setEmotion('empathetic');
        const range = feedback.level >= 2 ? errors[0].highlight : {
          line: errors[0].highlight.line, from: 1,
          to: Math.max(2, (codeRef.current.split('\n')[errors[0].highlight.line - 1]?.length ?? 1) + 1),
          style: 'error' as const,
        };
        editorRef.current?.highlightRange(range);
        if (feedback.offerGhost && errors[0].suggested_fix) offerGhost(errors[0].highlight, errors[0].suggested_fix, errors[0].error_id);
        useProgressStore.getState().recordLearningEvent('error_coached', { error: errors[0].error_id, level: feedback.level });
      }, 0);
      if (errors[0].error_id === 'unclassified_error') void askDirectorRef.current('unknown_error', undefined, true);
    } else if (mistake && expected) {
      window.setTimeout(() => {
        setMessage(triangleMistakeCopy[mistake]);
        setEmotion('encouraging');
        const differingLine = execution.stdout.trimEnd().split('\n').findIndex((line, index) => line !== expected.trimEnd().split('\n')[index]);
        editorRef.current?.highlightText('cout', Math.max(1, differingLine + 1), 'soft');
        useProgressStore.getState().recordLearningEvent('triangle_mistake', { mistake });
      }, 0);
    } else if (execution.ok && checkPassed) {
      useProgressStore.getState().recordLearningEvent('run_success', { scene: currentSceneRef.current.id, firstTry: observed.signals.first_try_success });
    }
    previousCodeRef.current = codeRef.current;
  }

  async function runCode(autoInput?: string, skipPrediction = false): Promise<void> {
    if (runningRef.current) return;
    // Block run during explanation phases where no run is expected yet
    const scene = currentSceneRef.current;
    const waitEvt = waitingRef.current?.event;
    const isExplainOnly = ['welcome'].includes(scene.id) && waitEvt !== 'run';
    if (isExplainOnly) {
      setEarlyRunBlocked(true);
      setMessage('لحظة صبر! سيأتي دورك للتشغيل قريباً. اقرأ ما يقوله رامز أولاً، ثم سيطلب منك بنفسه.');
      setEmotion('encouraging');
      window.setTimeout(() => setEarlyRunBlocked(false), 3500);
      return;
    }
    const input = autoInput ?? stdinRef.current;
    const scene = currentSceneRef.current;
    if (scene.predict && !skipPrediction) {
      const snapshot = buildSnapshot();
      const firstExposure = !predictionsSeenRef.current.has(scene.id);
      if (schedulerRef.current.shouldPredict(scene.id, firstExposure, snapshot.static_findings.length > 0 || snapshot.structured_errors.length > 0)) {
        runningRef.current = true;
        setRunning(true);
        setResult(null);
        resultRef.current = null;
        try {
          const session = await startPrediction(codeRef.current, input, scene.id, []);
          predictionsSeenRef.current.add(scene.id);
          schedulerRef.current.recordPrediction(false);
          setPredictionSession(session);
          setOutputBlurred(true);
          setMessage('شغّلنا الكود فعلاً، والناتج مخفي الآن. ماذا تتوقع أن يظهر؟');
          setEmotion('thinking');
          useProgressStore.getState().recordLearningEvent('prediction_shown', { concept: scene.id });
          runningRef.current = false;
          setRunning(false);
          return;
        } catch {
          runningRef.current = false;
          setRunning(false);
          setOutputBlurred(false);
        }
      }
    }
    if (skipPrediction) schedulerRef.current.recordPrediction(true);
    runningRef.current = true;
    setRunning(true);
    setResult(null);
    resultRef.current = null;
    setOutputHighlighted(false);
    const execution = await executeCpp(codeRef.current, input);
    completeExecution(execution, input);
  }
  runCodeRef.current = runCode;

  async function applyDirectorAction(action: DirectorAction, snapshot: LiveSnapshot, allowed: Set<string>): Promise<void> {
    if (!allowed.has(action.type)) return;
    const record = (value: unknown) => value && typeof value === 'object' ? value as Record<string, unknown> : {};
    if (action.type === 'highlight_range') {
      if (snapshot.code !== codeRef.current) return;
      const range = record(action.range);
      if (typeof range.line === 'number' && typeof range.from === 'number' && typeof range.to === 'number') {
        editorRef.current?.highlightRange({ line: range.line, from: range.from, to: range.to, style: 'glow' });
      }
    } else if (action.type === 'highlight_text') {
      const anchor = typeof action.anchor === 'string' ? action.anchor : '';
      const verification = verifySnapshotAnchor(snapshot, codeRef.current, anchor, typeof action.line === 'number' ? action.line : undefined);
      if (verification.valid && verification.range) editorRef.current?.highlightRange(verification.range);
    } else if (action.type === 'emotion' && typeof action.name === 'string') {
      setEmotion(action.name as Emotion);
    } else if (action.type === 'spotlight' && typeof action.target === 'string') {
      setSpotlight(action.target as SpotlightTarget);
    } else if (action.type === 'show_target') {
      setTargetView(typeof action.output === 'string' ? action.output : expectedOutputRef.current, typeof action.label === 'string' ? action.label : 'الهدف');
    } else if (action.type === 'ghost_code' || action.type === 'suggest_fix') {
      if (snapshot.code !== codeRef.current) return;
      const range = record(action.range);
      if (typeof range.line === 'number' && typeof range.from === 'number' && typeof range.to === 'number' && typeof action.text === 'string') {
        offerGhost({ line: range.line, from: range.from, to: range.to }, action.text);
      }
    } else if (action.type === 'add_bonus' && observerRef.current?.getState().level === 'flying' && !bonusDoneRef.current) {
      setBonusOffer(true);
    }
  }

  async function askDirector(trigger: 'help' | 'question' | 'idle' | 'unknown_error' | 'exhausted_help', question?: string, explanation = false): Promise<void> {
    const snapshot = buildSnapshot();
    const allowed = new Set(currentSceneRef.current.allowed_tools ?? ['say', 'emotion', 'highlight_range', 'highlight_text', 'ghost_code', 'show_target']);
    const card = observerRef.current!.getState().card;
    lastActivityRef.current = Date.now();
    await streamDirector({
      trigger, question, explanation, snapshot,
      student: { ...card, preferredName: useProgressStore.getState().studentName },
      memory: memoryRef.current,
      recentSayings: recentSayingsRef.current,
      allowedTools: [...allowed],
    }, {
      onText: (delta, nextEmotion) => {
        setMessage(delta);
        if (nextEmotion) setEmotion(nextEmotion as Emotion);
      },
      onTool: (action) => { void applyDirectorAction(action, snapshot, allowed); },
      onDone: (mode) => {
        const line = `${trigger}:${currentSceneRef.current.id}:${question ?? ''}`;
        memoryRef.current = [...memoryRef.current, line].slice(-12);
        recentSayingsRef.current = [...recentSayingsRef.current, ...(message ? [message] : [])].slice(-8);
        useProgressStore.getState().recordLearningEvent('director_done', { trigger, mode });
      },
    });
  }
  askDirectorRef.current = askDirector;

  async function choosePrediction(optionId?: string): Promise<void> {
    const session = predictionSession;
    if (!session || predictionBusy) return;
    setPredictionBusy(true);
    if (!optionId) schedulerRef.current.recordPrediction(true);
    try {
      const revealed = await revealPrediction(session.id, optionId);
      if (revealed.hit !== null) observerRef.current?.recordPrediction(session.concept, revealed.hit);
      syncObserver();
      useProgressStore.getState().recordLearningEvent('prediction_result', { concept: session.concept, hit: revealed.hit === true });
      setPredictionSession(null);
      setOutputBlurred(false);
      setMessage(revealed.hit === true
        ? 'قرأت السطر كما يقرؤه الحاسوب! توقعك طابق الناتج الفعلي.'
        : 'ممتع! كنت تتوقع شيئاً آخر؛ لنرَ معاً ما الذي فعله هذا السطر في الناتج.');
      setEmotion(revealed.hit === true ? 'proud' : 'thinking');
      completeExecution(revealed.result, stdinRef.current);
    } finally {
      setPredictionBusy(false);
    }
  }

  function startBugHunt(bugId: string): void {
    const bug = bugBank.find((entry) => entry.id === bugId);
    if (!bug || !mutationQueueRef.current) return;
    bugOriginalCodeRef.current = codeRef.current;
    bugStartedRef.current = Date.now();
    const state: BugHuntState = {
      id: bug.id, title: bug.title, expectedOutput: bug.expectedOutput,
      phase: 'find', hint: '', hintLevel: 0, foundCount: 0,
    };
    activeBugRef.current = state;
    setActiveBug(state);
    setTargetView(bug.expectedOutput, 'هدف جولة الخطأ');
    editorRef.current?.setLineSelectEnabled(true);
    editorRef.current?.setEditable(false);
    setEditorEditable(false);
    void mutationQueueRef.current.run(async () => editorRef.current?.setCode(bug.buggyCode, 'instant'));
    setMessage('هذا البرنامج يجب أن يحقق الهدف، لكن شيئاً ما أفسده. المس رقم السطر المشتبه به في المحرر.');
    setEmotion('playful');
    useProgressStore.getState().recordLearningEvent('bug_started', { bug: bug.id });
  }

  useEffect(() => {
    const mutationQueue = new EditorMutationQueue(800);
    mutationQueueRef.current = mutationQueue;
    const host: SceneEngineHost = {
      getContext: (eventResult?: ExecutionResult) => {
        const latest = eventResult ?? resultRef.current;
        return {
          code: codeRef.current,
          initialCode: firstWordChallenge.starterCode,
          output: latest?.stdout ?? '',
          result: latest ?? undefined,
          inputCount: stdinRef.current.split('\n').filter((line) => line.trim()).length,
          expectedOutput: expectedOutputRef.current,
          errorId: lastErrorRef.current?.error_id,
          mistakeId: expectedOutputRef.current && latest?.ok
            ? detectTriangleMistake(codeRef.current, latest.stdout, expectedOutputRef.current) ?? undefined
            : undefined,
        };
      },
      say: (text: string, nextEmotion?: Emotion) => {
        const output = resultRef.current?.stdout.trim() ?? '';
        const outputName = output.split('\n')[0]?.trim().slice(0, 45) || 'صديقي';
        const outputPreview = output.split('\n').filter(Boolean).slice(0, 2).join(' · ').slice(0, 80) || 'مشهدك الجميل';
        const interpolated = text
          .replaceAll('{{outputName}}', outputName)
          .replaceAll('{{outputPreview}}', outputPreview);
        if (waitingRef.current?.hints?.includes(text)) hintsRef.current += 1;
        recentSayingsRef.current = [...recentSayingsRef.current, interpolated].slice(-8);
        setMessage(interpolated);
        if (nextEmotion) setEmotion(nextEmotion);
      },
      setEmotion,
      spotlight: setSpotlight,
      highlightRange: (range: Parameters<CodeEditorHandle['highlightRange']>[0]) => {
        setOutputHighlighted(false);
        editorRef.current?.highlightRange(range);
      },
      highlightText: (anchor: string, line?: number, style?: 'glow' | 'soft' | 'error') => {
        setOutputHighlighted(false);
        editorRef.current?.highlightText(anchor, line, style);
      },
      highlightOutput: () => {
        editorRef.current?.clearHighlights();
        setOutputHighlighted(true);
      },
      clearHighlights: () => {
        editorRef.current?.clearHighlights();
        setOutputHighlighted(false);
      },
      blur: (target: 'editor' | 'output', range?: Parameters<CodeEditorHandle['blur']>[0]) => {
        if (target === 'editor') editorRef.current?.blur(range);
        else setOutputBlurred(true);
      },
      unblur: (target: 'editor' | 'output') => {
        if (target === 'editor') editorRef.current?.unblur();
        else setOutputBlurred(false);
      },
      annotate: (range: Parameters<CodeEditorHandle['annotate']>[0], label: string) => editorRef.current?.annotate(range, label),
      setCode: async (nextCode: string, mode: 'instant' | 'typewriter') => {
        const resolved = nextCode === '{{triangle_starter}}' ? triangleStarterCode() : nextCode;
        await mutationQueue.run(async () => { await editorRef.current?.setCode(resolved, mode); });
      },
      editRange: (range: Parameters<CodeEditorHandle['editRange']>[0], text: string) => {
        void mutationQueue.run(() => editorRef.current?.editRange(range, text));
      },
      insertAt: (line: number, text: string) => {
        void mutationQueue.run(() => editorRef.current?.insertAt(line, text));
      },
      deleteRange: (range: Parameters<CodeEditorHandle['deleteRange']>[0]) => {
        void mutationQueue.run(() => editorRef.current?.deleteRange(range));
      },
      clearCode: () => {
        void mutationQueue.run(() => editorRef.current?.clear());
      },
      snapshot: (id: string) => snapshotsRef.current.set(id, codeRef.current),
      restoreCode: (id: string) => {
        const snapshot = snapshotsRef.current.get(id);
        if (snapshot !== undefined) void mutationQueue.run(async () => { await editorRef.current?.setCode(snapshot, 'instant'); });
      },
      setEditable: (editable: boolean) => {
        setEditorEditable(editable);
        editorRef.current?.setEditable(editable);
      },
      lockRanges: (ranges: Parameters<CodeEditorHandle['lockRanges']>[0]) => editorRef.current?.lockRanges(ranges),
      unlockRanges: () => editorRef.current?.unlockRanges(),
      run: (autoInput?: string) => runCodeRef.current(autoInput),
      onSceneChange: (scene: Scene) => {
        prepareScene(scene);
        if (scene.id === 'tour' && showWelcomeRef.current) {
          localStorage.setItem('codeplay-welcome-seen', 'true');
          showWelcomeRef.current = false;
        }
        setStage(stageForScene(scene.id));
        setSceneTitle(scene.title ?? '');
        setCanSkip(Boolean(scene.next));
        setSceneVersion((version) => version + 1);
      },
      onWaiting: (wait: WaitSpec | null) => {
        updateWaiting(wait);
        if (!wait) setIdleOffer(false);
      },
      onChoices: setChoices,
      onCelebrate: (level: 'small' | 'medium' | 'high') => setCelebration((current) => ({ key: current.key + 1, level })),
      onConcept: (id: string) => useProgressStore.getState().learnConcept(id),
      onStars: () => {},
      onComplete: () => {
        const stars = useProgressStore.getState().completeChallenge(
          firstWordChallenge.id,
          hintsRef.current,
          attemptsRef.current,
          resultRef.current?.stdout ?? '',
        );
        setCompletionStars(stars);
      },
      onError: (error: string) => {
        setMessage(error);
        setEmotion('empathetic');
      },
      onProgress: (sceneId: string, stepIndex: number) => {
        progressRef.current = { sceneId, stepIndex };
        useProgressStore.getState().saveSession({
          challengeId: firstWordChallenge.id,
          sceneId,
          stepIndex,
          code: codeRef.current,
        });
      },
      stepThrough: async (speed = 350) => {
        const lineCount = codeRef.current.split('\n').length;
        for (let line = 1; line <= lineCount; line += 1) {
          editorRef.current?.highlightRange({ line, from: 1, to: 1, style: 'glow' });
          await new Promise((resolve) => window.setTimeout(resolve, speed));
        }
      },
      showVariables: (vars) => setTargetView(vars.map((item) => `${item.name} = ${item.value}`).join('\n'), 'قيم المتغيرات'),
      showDiagram: (type, data) => setTargetView(typeof data === 'string' ? data : JSON.stringify(data, null, 2), `مخطط ${type}`),
      injectBug: async (_range, bug) => { await mutationQueue.run(async () => editorRef.current?.setCode(bug, 'instant')); },
      splitView: (_layout, otherCode) => setTargetView(otherCode, 'كود للمقارنة'),
      diffOutput: (expectedOutput) => setTargetView(expectedOutput ?? expectedOutputRef.current, 'الفرق عن الهدف'),
      showTarget: (output, label) => setTargetView(output ?? currentTriangleVariant().output, label),
      explainError: (errorId, level) => {
        setMessage(level === 1 ? `قرأنا الخطأ ${errorId}. أين تتوقع أن يكون موضعه؟` : 'أضئت الموضع الدقيق. قارنه بما تعلمناه عن نهاية الأوامر.');
        setEmotion('empathetic');
      },
      ghostCode: (range, text) => offerGhost(range, text),
      suggestFix: (range, text, requiresConsent) => {
        if (requiresConsent) offerGhost(range, text);
        else void mutationQueue.run(() => editorRef.current?.editRange(range, text));
      },
      revealHint: (level) => {
        const hints = waitingRef.current?.hints ?? [];
        const hint = hints[Math.min(level, Math.max(0, hints.length - 1))];
        if (hint) { hintsRef.current += 1; setMessage(hint); setEmotion('encouraging'); }
      },
      getLearningLevel: () => observerRef.current!.getState().level,
      adaptDifficulty: (delta) => {
        if (difficultyRef.current === 'bonus') return;
        const levels: Difficulty[] = ['easy', 'normal', 'hard'];
        const nextIndex = Math.max(0, Math.min(2, levels.indexOf(difficultyRef.current) + delta));
        difficultyRef.current = levels[nextIndex];
        const variant = currentTriangleVariant();
        setTargetView(variant.output, `الهدف • ${variant.id}`);
        void mutationQueue.run(async () => editorRef.current?.setCode(triangleStarterCode(), 'instant'));
      },
      addBonus: () => {
        if (!bonusDoneRef.current && observerRef.current!.getState().level === 'flying') setBonusOffer(true);
      },
      offerHelp: (style) => {
        const alternatives = alternativeExplanations.triangle;
        setMessage(style === 'example' ? 'خذ مثالاً: سطر أول فيه مسافة ونجمة، ثم سطر ثلاث نجوم.' : alternatives[0]);
        setEmotion('encouraging');
      },
      predictOutput: (concept) => {
        setMessage(`قبل التشغيل، ماذا تتوقع أن يظهر؟ سنقارن توقعك بالناتج الفعلي في مفهوم ${concept}.`);
        setEmotion('thinking');
      },
      revealOutput: () => setOutputBlurred(false),
      recordPrediction: (result, concept) => { observerRef.current?.recordPrediction(concept, result === 'hit'); syncObserver(); },
      askInterests: () => setInterestOpen(true),
      quickCheck: (questionId) => {
        if (!schedulerRef.current.shouldQuickCheck()) {
          window.setTimeout(() => engineRef.current?.cancelWait(), 0);
          return [];
        }
        schedulerRef.current.recordQuickCheck();
        const question = questionBank.find((item) => item.id === questionId) ?? questionBank[0];
        setQuickCheck(question);
        setEmotion('thinking');
        useProgressStore.getState().recordLearningEvent('quick_check_shown', { question: question.id });
        return question.options.map((option) => ({ id: option.id, label: option.label }));
      },
      tapLineQuestion: (question) => {
        setTapLineQuestion(question);
        editorRef.current?.setLineSelectEnabled(true);
        setMessage(question);
        setEmotion('thinking');
      },
      startBugHunt: (bugId) => startBugHunt(bugId),
    };

    const engine = new SceneEngine(firstWordChallenge.scenes, host);
    engineRef.current = engine;
    useProgressStore.getState().recordActivity();
    engine.start(initialSession.current?.sceneId ?? 'welcome');
    if (initialSession.current) setNotice(ar.restored);
    return () => {
      engine.destroy();
      mutationQueue.destroy();
      engineRef.current = undefined;
      mutationQueueRef.current = undefined;
    };
  }, [updateWaiting]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (completionStars !== null) return;
      saveSession({
        challengeId: firstWordChallenge.id,
        sceneId: progressRef.current.sceneId,
        stepIndex: progressRef.current.stepIndex,
        code,
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [code, completionStars, saveSession]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const idleSec = (Date.now() - lastActivityRef.current) / 1000;
      observerRef.current?.recordIdle(idleSec);
      if (idleSec >= 45 && Date.now() - idleOfferAtRef.current > 120_000 && !studentTyping && !running
        && !predictionSession && !quickCheck && !activeBug && !tapLineQuestion) {
        idleOfferAtRef.current = Date.now();
        setIdleOffer(true);
        setMessage('هل تريد تلميحاً صغيراً، أم تفضّل أن تفكر قليلاً؟');
        setEmotion('encouraging');
        useProgressStore.getState().recordLearningEvent('idle_help_offer');
      }
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [studentTyping, running, predictionSession, quickCheck, activeBug, tapLineQuestion]);

  useEffect(() => () => {
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
  }, []);

  const handleCodeChange = useCallback((nextCode: string) => {
    previousCodeRef.current = codeRef.current;
    codeRef.current = nextCode;
    setCode(nextCode);
    lastActivityRef.current = Date.now();
  }, []);

  const handleStudentEdit = useCallback((change?: { inserted: number; deleted: number }) => {
    mutationQueueRef.current?.notifyStudentEdit();
    engineRef.current?.notifyEdit();
    observerRef.current?.recordEdit(change ?? { inserted: 1, deleted: 0 });
    lastActivityRef.current = Date.now();
    setStudentTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setStudentTyping(false), 900);
    if (ghostRef.current) clearGhost();
  }, []);

  const handleSelectionChange = useCallback((selection: EditorSelection) => {
    selectionRef.current = selection;
  }, []);

  const handleLineSelect = useCallback((line: number) => {
    lastActivityRef.current = Date.now();
    const bug = activeBugRef.current;
    if (bug) {
      if (bug.phase === 'fix') {
        setMessage('الموضع محدد. أصلحه في المحرر ثم شغّل لنرى الناتج.');
        return;
      }
      if (line === currentLineRange(bug).line) {
        completeBugHunt();
      } else {
        const entry = bugBank.find((item) => item.id === bug.id);
        const nextLevel = Math.min(3, bug.hintLevel + 1);
        const hint = entry?.hints[Math.min(nextLevel, (entry.hints.length ?? 4) - 1)] ?? 'ليس هذا السطر، لكنك قريب.';
        const next = { ...bug, hint, hintLevel: nextLevel };
        activeBugRef.current = next;
        setActiveBug(next);
        setMessage('ليس هذا السطر، لكنك قريب. التلميح يضيّق المنطقة دون أن يعاقبك.');
        setEmotion('encouraging');
      }
      return;
    }
    if (tapLineQuestion) {
      engineRef.current?.notifyLine(line);
      setTapLineQuestion(null);
      editorRef.current?.setLineSelectEnabled(false);
    }
  }, [tapLineQuestion]);

  const handleRunShortcut = useCallback(() => { void runCode(); }, [runCode]);

  const handleStdin = (value: string) => {
    stdinRef.current = value;
    setStdin(value);
  };

  const resetCode = async () => {
    await editorRef.current?.setCode(firstWordChallenge.starterCode, 'instant');
    editorRef.current?.unlockRanges();
    editorRef.current?.unblur();
    setResult(null);
    resultRef.current = null;
    setNotice(ar.codeRestored);
  };

  const requestSimplerHelp = () => {
    hintsRef.current += 1;
    helpCountRef.current += 1;
    observerRef.current?.recordHelp();
    syncObserver();
    useProgressStore.getState().recordLearningEvent('help_requested', { count: helpCountRef.current, stage });
    if (helpCountRef.current >= 3) {
      setMessage('استنفدنا الشرحين المخزنين. سأصوغ لك زاوية جديدة من كودك الحالي.');
      void askDirectorRef.current('exhausted_help', undefined, true);
      return;
    }
    const category = currentSceneRef.current.id === 'finale' ? 'triangle' : 'default';
    const alternatives = alternativeExplanations[category] ?? alternativeExplanations.default;
    const text = helpCountRef.current === 1
      ? simpleHelp[stage] ?? alternatives[0]
      : alternatives[helpCountRef.current % alternatives.length];
    setMessage(text);
    setEmotion('encouraging');
  };

  const answerQuickCheck = (option: QuickCheckOption) => {
    const question = quickCheck;
    if (!question) return;
    const correct = option.correct === true;
    observerRef.current?.recordMastery(question.concept, correct, option.misconception_id);
    syncObserver();
    useProgressStore.getState().recordLearningEvent('quick_check_answer', { question: question.id, correct, misconception: option.misconception_id ?? '' });
    setQuickCheck(null);
    setMessage(correct
      ? 'بالضبط. فهمك لهذه النقطة واضح، ونكمل من حيث توقفنا.'
      : option.explanation ?? 'هذا التصور شائع. دعنا ننظر إلى الجزء المضاء ونصححه بهدوء.');
    setEmotion(correct ? 'proud' : 'empathetic');
    if (!correct && question.type === 'tap_line') {
      editorRef.current?.highlightRange({ line: question.correctLine ?? 1, from: 1, to: 1, style: 'glow' });
    }
    engineRef.current?.choose(option.id);
  };

  const toggleInterest = (id: string) => {
    setSelectedInterests((current) => {
      if (id === 'none') return current.includes('none') ? [] : ['none'];
      const withoutNone = current.filter((item) => item !== 'none');
      if (withoutNone.includes(id)) return withoutNone.filter((item) => item !== id);
      return [...withoutNone, id].slice(-2);
    });
  };

  const saveInterests = () => {
    setInterestOpen(false);
    useProgressStore.getState().setInterests(selectedInterests);
    personalizationEnabledRef.current = !selectedInterests.includes('none');
    useProgressStore.getState().recordLearningEvent('interests_saved', { count: selectedInterests.length, neutral: selectedInterests.includes('none') });
    setMessage(selectedInterests.includes('none') ? 'تمام، سنكمل بأمثلة محايدة.' : 'اخترت أمثلة تقترب منك. ستظهر أحياناً فقط، والشرح يبقى واضحاً للجميع.');
    setEmotion('happy');
  };

  const skipInterests = () => {
    setInterestOpen(false);
    setSelectedInterests(['none']);
    personalizationEnabledRef.current = false;
    useProgressStore.getState().setInterests(['none']);
    useProgressStore.getState().recordLearningEvent('interests_skipped');
  };

  const sendQuestion = async (question: string) => {
    if (/(?:غيّر الأمثلة|غير الأمثلة|كفاية|أوقف التخصيص|اوقف التخصيص)/.test(question)) {
      personalizationEnabledRef.current = false;
      setSelectedInterests(['none']);
      useProgressStore.getState().setInterests(['none']);
      useProgressStore.getState().recordLearningEvent('interests_disabled');
      setMessage('أوقفت الأمثلة الشخصية. سنكمل بأمثلة محايدة، ويمكنك تغييرها من الملف لاحقاً.');
      setEmotion('happy');
      return;
    }
    setChatBusy(true);
    try { await askDirectorRef.current('question', question, false); }
    finally { setChatBusy(false); }
  };

  const requestBugHint = () => {
    const bug = activeBugRef.current;
    if (!bug) return;
    const entry = bugBank.find((item) => item.id === bug.id);
    if (!entry) return;
    const hintIndex = Math.min(bug.hintLevel, Math.max(0, entry.hints.length - 1));
    const next = { ...bug, hint: entry.hints[hintIndex], hintLevel: Math.min(4, bug.hintLevel + 1) };
    activeBugRef.current = next;
    setActiveBug(next);
    setMessage(entry.hints[hintIndex]);
    setEmotion('encouraging');
    useProgressStore.getState().recordLearningEvent('bug_hint', { bug: bug.id, level: next.hintLevel });
  };

  const restoreBugCode = () => {
    const original = bugOriginalCodeRef.current;
    if (!original) return;
    void mutationQueueRef.current?.run(async () => editorRef.current?.setCode(original, 'instant'));
    activeBugRef.current = null;
    setActiveBug(null);
    setTargetView(undefined, '');
    editorRef.current?.setLineSelectEnabled(false);
    editorRef.current?.setEditable(true);
    setEditorEditable(true);
    engineRef.current?.notifyBugHunt();
    useProgressStore.getState().recordLearningEvent('bug_skipped');
  };

  const acceptBonus = () => {
    setBonusOffer(false);
    bonusDoneRef.current = true;
    difficultyRef.current = 'bonus';
    const variant = triangleVariants.bonus;
    setTargetView(variant.output, 'تحدٍّ إضافي ★★★');
    void mutationQueueRef.current?.run(async () => editorRef.current?.setCode(triangleStarterCode(), 'instant'));
    useProgressStore.getState().recordLearningEvent('bonus_accepted');
    engineRef.current?.start('finale');
  };

  const interaction = useMemo(() => {
    if (predictionSession) return <PredictionCard session={predictionSession} busy={predictionBusy} onChoice={(id) => void choosePrediction(id)} onDirect={() => void choosePrediction()} onSkip={() => void choosePrediction()} />;
    if (quickCheck) return <QuickCheckCard question={quickCheck} busy={false} onAnswer={answerQuickCheck} onSkip={() => { setQuickCheck(null); engineRef.current?.cancelWait(); }} />;
    if (interestOpen) return <InterestCard selected={selectedInterests} onToggle={toggleInterest} onSave={saveInterests} onSkip={skipInterests} />;
    if (activeBug) return <BugHuntCard bug={activeBug} onHint={requestBugHint} onSkip={restoreBugCode} onRestore={restoreBugCode} />;
    if (tapLineQuestion) return <TapLineCard question={tapLineQuestion} onSkip={() => { setTapLineQuestion(null); editorRef.current?.setLineSelectEnabled(false); engineRef.current?.cancelWait(); }} />;
    if (bonusOffer) return (
      <section className="learning-card bonus-card" data-learning-card="bonus">
        <div className="learning-card-heading"><Star size={18} /><strong>تحدٍّ إضافي اختياري ★★★</strong></div>
        <p>يبدو أن المثلث العادي لم يستنفد فضولك. هل تجرّب معيّناً من النجوم؟ يمكنك تجاوزه دون أي أثر على تقدمك.</p>
        <div className="learning-card-actions"><button className="learning-primary" onClick={acceptBonus}>أقبل التحدي</button><button onClick={() => { setBonusOffer(false); bonusDoneRef.current = true; }}>أكمل الرحلة</button></div>
      </section>
    );
    if (idleOffer) return (
      <section className="learning-card idle-card" data-learning-card="idle">
        <div className="learning-card-heading"><HelpCircle size={18} /><strong>هل تريد تلميحاً؟</strong></div>
        <div className="learning-card-actions"><button className="learning-primary" onClick={() => { setIdleOffer(false); requestSimplerHelp(); }}>نعم، تلميح صغير</button><button onClick={() => setIdleOffer(false)}>أفكر قليلاً</button></div>
      </section>
    );
    return undefined;
  }, [predictionSession, predictionBusy, quickCheck, interestOpen, selectedInterests, activeBug, tapLineQuestion, bonusOffer, idleOffer]);

  const chat = useMemo(() => <DirectorChat busy={chatBusy} onSend={sendQuestion} />, [chatBusy]);

  const showInput = /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/.test(code);
  const actionMode = waiting?.event === 'run' || waiting?.event === 'edit' || waiting?.event === 'program_input_finished';
  const taskLabels: Record<number, string> = {
    2: 'شغّل الكود وشاهد أول نتيجة.',
    5: 'غيّر «مرحبا» إلى اسمك ثم شغّل.',
    6: 'غيّر الجزء المضيء ثم قارن النتيجة.',
    7: 'أضف سطراً ثانياً يطبع جملة جديدة.',
    8: 'ارسم مثلث النجوم بالمسافات الصحيحة.',
  };
  const taskLabel = taskLabels[stage] ?? 'تابع المهمة الحالية بيدك.';

  return (
    <div className={`lesson-screen ${keyboardOpen ? 'is-keyboard-open' : ''}`} data-world="cpp">
      <header className="lesson-topbar">
        <div className="lesson-topbar-side">
          <button className="lesson-back" onClick={onExit} aria-label={ar.back}><ArrowRight size={19} /><span>{ar.back}</span></button>
          <span className="topbar-divider" />
          <Logo inverse compact />
        </div>
        <div className="lesson-heading" data-spotlight="challenge_title">
          <span>{ar.challenge} {firstWordChallenge.number} <i /> {sceneTitle}</span>
          <h1>{firstWordChallenge.title}</h1>
        </div>
        <div className="lesson-topbar-side lesson-topbar-left">
          <div className="lesson-streak" title={ar.dayStreak}><Flame size={17} fill="currentColor" /><b>{streak}</b></div>
          <span className="lesson-stage">{stage} / 9</span>
        </div>
      </header>

      <div className="lesson-progress" data-spotlight="progress_bar" aria-label={`${ar.lessonProgress}: ${stage} من 9`}>
        <motion.span animate={{ width: `${(stage / 9) * 100}%` }} transition={{ duration: 0.35 }} />
      </div>

      <main className="lesson-workspace">
        <section className="editor-panel" data-spotlight="editor" aria-label="مساحة البرمجة">
          <header className="editor-header">
            <div className="file-tab" dir="ltr"><span className="cpp-file-icon">C++</span><span>main.cpp</span><i /></div>
            <div className="editor-actions">
              <button className="reset-code-button" onClick={() => void resetCode()} disabled={running} title={ar.reset}><RotateCcw size={16} /><span>{ar.reset}</span></button>
              <button className="reveal-code-button" onClick={() => { editorRef.current?.unblur(); setOutputBlurred(false); }} title={ar.showCode} aria-label={ar.showCode}><Eye size={17} /></button>
              <button className="run-button" data-spotlight="run_button" onClick={() => void runCode()} disabled={running}>
                {running ? <LoaderCircle className="spin" size={18} /> : <Play size={17} fill="currentColor" />}
                <span>{running ? ar.running : ar.run}</span>
                <kbd dir="ltr">⌘ ↵</kbd>
              </button>
            </div>
          </header>
          <SymbolsBar onSymbol={(symbol) => editorRef.current?.insertSymbol(symbol)} />
          {!editorEditable && (
            <div className="read-only-bar"><span>للقراءة فقط أثناء الشرح</span><button onClick={() => { setEditorEditable(true); editorRef.current?.setEditable(true); }}>دعني أجرّب</button></div>
          )}
          <div className="editor-canvas">
            <CodeEditor
              ref={editorRef}
              initialCode={codeRef.current}
              onChange={handleCodeChange}
              onStudentEdit={handleStudentEdit}
              onSelectionChange={handleSelectionChange}
              onLineSelect={handleLineSelect}
              onGhostDecision={applyGhostDecision}
              onRun={handleRunShortcut}
              readOnly
            />
          </div>
          <footer className="editor-footer" dir="ltr"><span>C++17</span><span>UTF-8</span><span className="editor-footer-message"><Check size={12} /> Auto-save</span></footer>
        </section>

        <OutputPanel
          result={result}
          running={running}
          stdin={stdin}
          showInput={showInput}
          blurred={outputBlurred}
          highlighted={outputHighlighted}
          target={target}
          expectedOutput={expectedOutput ?? target?.output}
          onStdin={handleStdin}
          onRun={() => void runCode()}
          onClear={() => { setResult(null); resultRef.current = null; setOutputHighlighted(false); }}
          onUnblur={() => setOutputBlurred(false)}
        />
        <TeacherLayer
          message={message}
          emotion={emotion}
          waitingForNext={waiting?.event === 'next'}
          choices={choices}
          canSkip={canSkip}
          canGoBack={engineRef.current?.canGoBack ?? false}
          visible={teacherVisible}
          compact={keyboardOpen}
          forceExpanded={Boolean(spotlight) || (!keyboardOpen && waiting?.event === 'run')}
          forceCompact={keyboardOpen}
          taskLabel={taskLabel}
          sceneKey={sceneVersion}
          studentTyping={studentTyping}
          interaction={interaction}
          chat={chat}
          onNext={() => engineRef.current?.next()}
          onPrevious={() => engineRef.current?.previous()}
          onReplay={() => engineRef.current?.replay()}
          onSkip={() => engineRef.current?.skip()}
          onChoice={(id) => engineRef.current?.choose(id)}
          onHide={() => setTeacherVisible(false)}
          onShow={() => setTeacherVisible(true)}
          onDontUnderstand={requestSimplerHelp}
        />
      </main>

      <SpotlightOverlay target={spotlight} mode={actionMode ? 'act' : 'explain'} />
      <Celebration celebrationKey={celebration.key} level={celebration.level} />

      {notice && <motion.div className="lesson-toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Check size={16} />{notice}</motion.div>}

      {completionStars !== null && (
        <motion.div className="completion-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <motion.section className="completion-card" role="dialog" aria-modal="true" aria-labelledby="completion-title" initial={{ opacity: 0, y: 25, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 22 }}>
            <button className="completion-close" onClick={() => setCompletionStars(null)} aria-label="إغلاق"><X size={19} /></button>
            <div className="completion-badge"><Trophy size={34} /></div>
            <span className="completion-eyebrow">{ar.completionEyebrow}</span>
            <h2 id="completion-title">{ar.completionTitle}</h2>
            <div className="completion-stars" aria-label={`${completionStars} ${ar.stars}`}>
              {[1, 2, 3].map((star) => <Star key={star} className={star <= completionStars ? 'earned' : ''} fill="currentColor" />)}
            </div>
            <p>{ar.completionBody}</p>
            <div className="completion-output" dir="ltr"><span>$ ./my-first-program</span><pre>{result?.stdout}</pre></div>
            <button className="primary-button completion-primary" onClick={onExit}>{ar.backToMap}<ChevronLeft size={18} /></button>
            <div className="next-challenge-teaser"><span>{ar.nextChallenge}</span><strong>{ar.nextSoon}</strong></div>
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
