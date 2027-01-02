import { archiveEvent } from '../recording/studentArchive';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import CodeEditor, { type CodeEditorHandle, type EditorScopeEdit } from '../components/CodeEditor';
import OutputPanel from '../components/OutputPanel';
import ReferenceOutputPanel from '../components/ReferenceOutputPanel';
import ShowcasePanel from '../components/ShowcasePanel';
import TeacherLayer from '../components/TeacherLayer';
import { TeacherInterventionOverlay } from '../components/TeacherInterventionCard';
import SpotlightOverlay from '../components/SpotlightOverlay';
import Celebration from '../components/Celebration';
import Logo from '../components/Logo';
import { SceneEngine, type SceneEngineHost } from '../engine/SceneEngine';
import { EditorMutationQueue } from '../engine/EditorMutationQueue';
import {
  ExecutionCoordinator,
  executeCpp,
  testSupportFor,
  type ExecuteCppOptions,
  type ExecutionTestSupport,
} from '../engine/execute';
import { InteractiveClient, type InteractiveOutcome } from '../engine/interactiveClient';
import { requestNarration, type NarrationBeat, type NarrationContext } from '../engine/narration';
import { appendTeacherNote, formatTeacherNotes, loadTeacherNotes, type TeacherNote } from '../engine/teacherMemory';
import { logEvent } from '../engine/telemetry';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { applyCodeReplacements, behavioralConditionKey, mutateStudent, outputMeetsTest, evaluateCheck } from '../engine/checks';
import { sameOutput } from '../engine/leniency';
import { stepHelp } from '../teacher/stepHelp';
import { createLiveSnapshot, verifySnapshotAnchor, type EditorSelection, type LiveSnapshot } from '../engine/LiveSnapshot';
import { codeRangeToOffsets } from '../engine/ranges';
import { answerCodeQuestion, coachError, confirmedFixInstruction, detectTriangleMistake, inspectCode, parseCompilerErrors, recoverBrokenCoutProgram, reviewWholeCode, type StructuredError } from '../engine/ErrorCoach';
import { buildChallengeContext } from '../teacher/ChallengeContext';
import type { Diagnostic, TeacherSource, TeachingIssue, TeachingPlan } from '../teacher/types';
import { collectTeacherDiagnostics, safeDecideTeacher } from '../teacher/TeacherDecision';
import { diagnoseLogicFailure } from '../teacher/LogicDiagnosis';
import { diagnoseInputMistake } from '../teacher/InputFeedback';
import { diagnoseMathMistake } from '../teacher/MathFeedback';
import { diagnoseConditionMistake } from '../teacher/ConditionFeedback';
import { diagnoseMemoryMistake } from '../teacher/MemoryFeedback';
import { diagnoseVectorMistake } from '../teacher/VectorFeedback';
import { diagnoseTextMistake } from '../teacher/TextFeedback';
import { diagnoseRecordMistake } from '../teacher/RecordFeedback';
import { diagnoseSavingMistake } from '../teacher/SavingFeedback';
import { diagnoseClassMistake } from '../teacher/ClassFeedback';
import { diagnoseObjectListMistake } from '../teacher/ObjectListFeedback';
import { diagnoseConstructorMistake } from '../teacher/ConstructorFeedback';
import { diagnoseInitListMistake } from '../teacher/InitListFeedback';
import { diagnoseEnumMistake } from '../teacher/EnumFeedback';
import { diagnoseStaticMistake } from '../teacher/StaticFeedback';
import { fillStudentInputs } from '../teacher/studentInputs';
import { SILENT_FALLBACK } from '../teacher/silentCoach';
import { diagnoseLoopMistake } from '../teacher/LoopFeedback';
import { diagnoseFunctionMistake } from '../teacher/FunctionFeedback';
import { diagnoseArrayMistake } from '../teacher/ArrayFeedback';
import { isScriptedChallenge, usableSession } from '../lesson/scriptedChallenge';
import { lessonHelp } from '../packs/python/help';
import { billHint } from '../packs/python/billHint';
import { diagnoseLesson } from '../packs/python/mistakes';
import { formatDiagnosticsMessage, formatFullDiagnosisMessage, planHighlightRanges } from '../teacher/HiddenPlanMessage';
import { teacherFlag, loadTeacherFlags } from '../teacher/clientFlags';
import { StudentObserver } from '../engine/StudentObserver';
import { alternativeExplanations, InteractionScheduler, triangleVariants, variantForLevel, type Difficulty, type TriangleVariant } from '../engine/AdaptiveLearning';
import { startPrediction, revealPrediction, type PredictionSession } from '../engine/prediction';
import { streamDirector, type DirectorAction } from '../engine/director';
import { driveModelTeacher, buildModelChallengeBrief, type ModelTeacherAction, type ModelTeacherHistoryEntry } from '../engine/modelTeacher';
import FinishReminder from '../components/coach/FinishReminder';
import { PredictionCard, BugHuntCard, DirectorChat, type BugHuntState, type QuickCheckQuestion, type QuickCheckOption } from '../components/LearningCards';
import { QuickCheckOverlay } from '../components/QuickCheckOverlay';
import { TeacherThreads } from '../components/TeacherThreads';
import { FIRST_WORD_STAGE_COUNT, lessonPointers as pointersFor, lessonRunAllowed, type LessonPointer, type LessonProgress } from '../lesson/firstWordLesson';
import { VARIABLES_STAGE_COUNT, variablesRunAllowed, type VariablesProgress } from '../lesson/variablesLesson';
import { stageForScene } from '../packs/cpp/scenes/firstWord';
import { getWorldPack, type WorldId } from '../packs';
import { bugBanks, questionBanks } from '../packs/cpp/curriculum/checks';
import { useProgressStore } from '../store/useProgressStore';
import { activeReviewerId, recordReviewerQuestion, scopedStorageKey } from '../reviewers/storageScope';
import SceneJump from '../reviewers/SceneJump';
import { firstWordJumpTargets } from '../lesson/firstWordLesson';
import { variablesJumpTargets } from '../lesson/variablesLesson';
import { ar } from '../i18n/ar';
import type {
  CheckCondition,
  CodeRange,
  Emotion,
  ExecutionResult,
  ReferenceOutputRequest,
  Scene,
  SpotlightTarget,
  WaitSpec,
} from '../types/scene';

interface LessonScreenProps {
  worldId: WorldId;
  onExit: () => void;
}

interface BugEntry {
  id: string; concept: string; level: 'easy' | 'normal' | 'hard';   failure: 'compile' | 'wrong_output' | 'runtime'; title: string;
  buggyCode: string; fixedCode: string; expectedOutput: string; bugRange: CodeRange; hints: string[]; explanation: string;
  stdin?: string;
}

interface TeacherFixOffer {
  executedCode: string;
  generation: number;
  autoKey: string;
  fixRange: CodeRange;
  fix: string;
  fixedCode: string;
  fixLabel: string;
  explanation: string;
  required: string;
  /** Scoped edits applied in one transaction when present; fix/fixRange is the legacy whole-range path. */
  edits?: EditorScopeEdit[];
}

export interface RunSnapshot {
  code: string;
  generation: number;
  stdin: string;
  sceneId: string;
  condition: string;
  wait: WaitSpec | null;
  testSupport?: ExecutionTestSupport;
}

export interface BehavioralConditionEvidence {
  customTestResults: boolean[];
  referenceOutputs: string[];
  primaryRunPassed: boolean;
}

export interface RunCheckResults extends RunSnapshot {
  customTestResults: boolean[];
  referenceOutputs: string[];
  complete: true;
  primaryRunPassed: boolean;
  byCondition: Record<string, BehavioralConditionEvidence>;
}

const SAFE_AUTO_FIX_ERRORS = new Set([
  'missing_semicolon', 'stray_string_literal', 'unterminated_string',
  'cout_not_declared', 'endl_not_declared', 'cin_not_declared',
  'single_stream_operator', 'stray_stream_operator', 'missing_stream_operator',
  'stray_quote_inside_string', 'misspelled_std_name', 'wrong_stream_direction',
  'arabic_semicolon', 'arabic_comma', 'smart_quote', 'arabic_digit', 'invisible_char',
]);

export type BehavioralCheck = Extract<CheckCondition, { type: 'custom_tests' | 'behaves_like' | 'mutate_and_run' }>;

export type CppExecutor = (
  code: string,
  stdin: string,
  signal?: AbortSignal,
  options?: ExecuteCppOptions,
) => Promise<ExecutionResult>;

interface BehavioralRunOptions {
  snapshot: RunSnapshot;
  primaryResult: ExecutionResult;
  isCurrent: () => boolean;
  execute?: CppExecutor;
  executionOptions?: ExecuteCppOptions;
  signal?: AbortSignal;
}

const executeWithOptions = executeCpp as unknown as CppExecutor;

export function findBehavioralChecks(condition: CheckCondition | undefined): BehavioralCheck[] {
  if (!condition) return [];
  if (condition.type === 'custom_tests' || condition.type === 'behaves_like' || condition.type === 'mutate_and_run') return [condition];
  if (condition.type === 'all' || condition.type === 'any') return condition.conditions.flatMap(findBehavioralChecks);
  if (condition.type === 'not') return findBehavioralChecks(condition.condition);
  return [];
}

export function findBehavioralCheck(condition: CheckCondition | undefined): BehavioralCheck | undefined {
  return findBehavioralChecks(condition)[0];
}

function pythonCompilerErrors(result: ExecutionResult, code: string): StructuredError[] {
  if (result.ok) return [];
  const raw = `${result.compileOutput}\n${result.stderr}`.trim();
  if (!raw) return [];
  const locations = [...raw.matchAll(/File\s+"[^"]*main\.py",\s+line\s+(\d+)/g)];
  const syntaxLine = raw.match(/main\.py",\s+line\s+(\d+)/)?.[1];
  const line = Number(syntaxLine ?? locations.at(-1)?.[1] ?? 1);
  const source = code.split('\n')[line - 1] ?? '';
  const unterminated = /unterminated string|EOL while scanning string literal/i.test(raw);
  const closingParen = source.lastIndexOf(')');
  const column = unterminated && closingParen >= 0 ? closingParen + 1 : Math.max(1, source.length + 1);
  const errorId = unterminated ? 'unterminated_string' : 'unclassified_error';
  return [{
    error_id: errorId,
    signature: `python:${errorId}:${line}`,
    line,
    column,
    raw_message: raw.slice(0, 600),
    title: unterminated ? 'النص يحتاج علامة إغلاق' : 'رسالة من Python تحتاج مراجعة',
    explanation: unterminated
      ? 'علامتا التنصيص حول النص غير مكتملتين؛ أغلق النص قبل قوس الطباعة.'
      : 'اقرأ آخر سطر في رسالة Python، ثم راجع الموضع المضاء بهدوء.',
    highlight: { line, from: column, to: column, style: 'error' },
    suggested_fix: unterminated ? '"' : '',
  }];
}

type BehavioralTest = BehavioralCheck['tests'][number];

function supportForTest(test: BehavioralTest): ExecutionTestSupport | undefined {
  // لا تُرسل الملفات المتوقعة إلى المنفّذ: اختلاف محتوى ملف ليس «خطأ تشغيل».
  return testSupportFor({ ...(test as ExecutionTestSupport), expectedFiles: undefined });
}

function optionsForTest(
  base: ExecuteCppOptions | undefined,
  support: ExecutionTestSupport | undefined,
): ExecuteCppOptions | undefined {
  return support ? { ...base, testSupport: support } : base;
}

function expectedFilesForTest(test: BehavioralTest): Record<string, string> | undefined {
  const candidate = test as ExecutionTestSupport;
  if (candidate.expectedFiles) return candidate.expectedFiles;
  for (let index = (candidate.runs?.length ?? 0) - 1; index >= 0; index -= 1) {
    const expected = candidate.runs?.[index]?.expectedFiles;
    if (expected) return expected;
  }
  return undefined;
}

function filesMatchExpected(
  actual: Record<string, string> | undefined,
  expected: Record<string, string> | undefined,
  code: string,
): boolean {
  if (!expected) return true;
  if (!actual) return false;
  const trim = (text: string) => text.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd();
  return Object.entries(expected).every(([path, content]) => actual[path] !== undefined && (trim(actual[path]!) === trim(content) || sameOutput(actual[path]!, content, code)));
}

function primarySupport(wait: WaitSpec | null, stdin: string): ExecutionTestSupport | undefined {
  const tests = findBehavioralChecks(wait?.check).flatMap((condition) => condition.tests);
  const supported = tests.filter((test) => supportForTest(test) !== undefined);
  const matching = supported.filter((test) => test.input === stdin);
  const selected = matching.find((test) => !test.hidden)
    ?? matching[0]
    ?? supported.find((test) => !test.hidden)
    ?? supported[0];
  return selected ? supportForTest(selected) : undefined;
}

function visibleInputMeetsContract(condition: BehavioralCheck, stdin: string): boolean {
  const tokens = stdin.trim() ? stdin.trim().split(/\s+/) : [];
  const fixtureMinimum = Math.min(...condition.tests.map((test) => test.input.trim() ? test.input.trim().split(/\s+/).length : 0));
  const minimumTokens = condition.inputRules?.minTokens ?? fixtureMinimum;
  if (tokens.length < minimumTokens) return false;

  // Positivity is an explicit pedagogical rule, never inferred from examples:
  // zero, negatives, and whitespace-separated values remain valid elsewhere.
  for (const index of condition.inputRules?.positiveTokens ?? []) {
    if (!Number.isFinite(Number(tokens[index])) || Number(tokens[index]) <= 0) return false;
  }
  return true;
}

function snapshotCondition(wait: WaitSpec | null): string {
  return JSON.stringify(wait?.check ?? null);
}

export function currentRunCheckResults(
  results: RunCheckResults | null,
  snapshot: RunSnapshot,
): RunCheckResults | null {
  if (!results || !results.complete) return null;
  return results.code === snapshot.code
    && results.generation === snapshot.generation
    && results.stdin === snapshot.stdin
    && results.sceneId === snapshot.sceneId
    && results.condition === snapshot.condition
    && results.wait === snapshot.wait
    ? results
    : null;
}

/**
 * ينفّذ مجموعة التحقق كاملة على لقطة واحدة. لا يعيد نتيجة جزئية عند تغيّر
 * الكود أو الإدخال أو الجيل، ولا يعرض مخرجات الحالات المخفية في الواجهة.
 */
export async function runBehavioralCheck(
  code: string,
  condition: BehavioralCheck,
  options: BehavioralRunOptions,
): Promise<RunCheckResults | null> {
  const { snapshot, primaryResult, isCurrent, signal, executionOptions } = options;
  const execute = options.execute ?? executeWithOptions;
  const customTestResults: boolean[] = [];
  const referenceOutputs: string[] = [];
  const unmodifiedReferenceCode = condition.type === 'custom_tests' ? '' : condition.referenceCode;

  for (const test of condition.tests) {
    if (!isCurrent()) return null;
    let studentCode = code;
    let referenceCode = condition.type === 'custom_tests' ? '' : condition.referenceCode;
    if (condition.type === 'mutate_and_run') {
      const replacements = 'replacements' in test ? test.replacements ?? [] : [];
      const studentMutation = mutateStudent(code, condition.referenceCode, replacements);
      const referenceMutation = applyCodeReplacements(condition.referenceCode, replacements);
      if (studentMutation === null || referenceMutation === null) {
        // نقص أي from يفشل هذه الحالة فقط، مع متابعة بقية الاختبارات بأمان.
        customTestResults.push(false);
        referenceOutputs.push('');
        continue;
      }
      studentCode = studentMutation;
      referenceCode = referenceMutation;
    }

    let student: ExecutionResult | null = null;
    try {
      const studentOptions = optionsForTest(executionOptions, supportForTest(test));
      student = await execute(studentCode, test.input, signal, studentOptions);
    } catch {
      student = null;
    }
    if (!isCurrent()) return null;

    if (condition.type === 'custom_tests') {
      const expected = 'expected' in test ? test.expected : '';
      const values = 'values' in test ? test.values : undefined;
      customTestResults.push(Boolean(
        student?.ok
        && (outputMeetsTest(student.fullStdout ?? student.stdout, expected, values)
          || sameOutput(student.fullStdout ?? student.stdout, expected, code))
        && filesMatchExpected(student.files, expectedFilesForTest(test), code),
      ));
      referenceOutputs.push(expected);
      continue;
    }

    let reference: ExecutionResult | null = null;
    try {
      // Rebuild support so student and reference never share mutable sandbox state.
      const referenceOptions = optionsForTest(executionOptions, supportForTest(test));
      reference = await execute(referenceCode, test.input, signal, referenceOptions);
    } catch {
      reference = null;
    }
    if (!isCurrent()) return null;
    const expectedFiles = expectedFilesForTest(test);
    customTestResults.push(Boolean(
      student?.ok && reference?.ok
      && sameOutput(student.fullStdout ?? student.stdout, reference.fullStdout ?? reference.stdout, studentCode)
      && filesMatchExpected(student.files, expectedFiles, code)
      && filesMatchExpected(reference.files, expectedFiles, referenceCode),
    ));
    referenceOutputs.push(reference?.fullStdout ?? reference?.stdout ?? '');
  }

  // التشغيل المعروض ليس اختباراً ناجحاً بذاته، لكن يجب ألا يتناقض مع المرجع
  // أو مع expected عندما يطابق stdin إحدى الحالات. هذا يغلق نجاح «اسم فارغ/عمر 0».
  let primaryRunPassed = primaryResult.ok && visibleInputMeetsContract(condition, snapshot.stdin);
  if (primaryRunPassed && condition.type === 'custom_tests') {
    const matchingTests = condition.tests.filter((test) => test.input === snapshot.stdin);
    if (matchingTests.length) {
      primaryRunPassed = matchingTests.every(
        (test) => (outputMeetsTest(primaryResult.stdout, test.expected, test.values)
          || sameOutput(primaryResult.stdout, test.expected, code))
          && filesMatchExpected(primaryResult.files, expectedFilesForTest(test), code),
      );
    }
  } else if (primaryRunPassed) {
    try {
      const primaryReferenceOptions = optionsForTest(executionOptions, snapshot.testSupport);
      const primaryReference = await execute(unmodifiedReferenceCode, snapshot.stdin, signal, primaryReferenceOptions);
      primaryRunPassed = primaryReference.ok
        && sameOutput(primaryResult.stdout, primaryReference.stdout, code);
      if (!primaryRunPassed && (snapshot.testSupport?.runs?.length ?? 0) > 1) {
        const singleRunSupport = { ...snapshot.testSupport, runs: undefined };
        const singleRunReference = await execute(
          unmodifiedReferenceCode,
          snapshot.stdin,
          signal,
          optionsForTest(executionOptions, singleRunSupport),
        );
        primaryRunPassed = singleRunReference.ok
          && sameOutput(primaryResult.stdout, singleRunReference.stdout, code);
      }
    } catch {
      primaryRunPassed = false;
    }
  }
  if (!isCurrent()) return null;

  return {
    ...snapshot,
    customTestResults,
    referenceOutputs,
    complete: true,
    primaryRunPassed,
    byCondition: {
      [behavioralConditionKey(condition)]: { customTestResults, referenceOutputs, primaryRunPassed },
    },
  };
}

interface AdaptiveEvent {
  type: string;
  data: Record<string, string | number | boolean>;
}

export interface AdaptiveQuestionSelection {
  question: QuickCheckQuestion;
  misconception: string;
}

export function selectAdaptiveQuestion(
  bank: QuickCheckQuestion[],
  studentCard: { misconceptions: string[] },
  learningEvents: AdaptiveEvent[],
  currentChallengeId: string,
): AdaptiveQuestionSelection | null {
  const recentChallenges = [currentChallengeId];
  for (let index = learningEvents.length - 1; index >= 0 && recentChallenges.length < 2; index -= 1) {
    const challenge = learningEvents[index].data.challenge;
    if (typeof challenge === 'string' && challenge && !recentChallenges.includes(challenge)) {
      recentChallenges.push(challenge);
    }
  }
  const untaggedAnswers = learningEvents.filter((event) => (
    event.type === 'quick_check_answer' && typeof event.data.challenge !== 'string'
  ));
  const recentUntaggedAnswers = new Set(untaggedAnswers.slice(-2));
  const scores = new Map<string, number>();
  const addWeakness = (id: string, score: number) => {
    if (id) scores.set(id, (scores.get(id) ?? 0) + score);
  };

  studentCard.misconceptions.forEach((id, index) => {
    addWeakness(id, 1 + (index + 1) / Math.max(1, studentCard.misconceptions.length));
  });
  learningEvents.forEach((event, index) => {
    if (event.type !== 'quick_check_answer' || event.data.correct !== false) return;
    const misconception = typeof event.data.misconception === 'string' ? event.data.misconception : '';
    const challenge = event.data.challenge;
    const belongsToRecentChallenge = typeof challenge === 'string'
      ? recentChallenges.includes(challenge)
      : recentUntaggedAnswers.has(event);
    if (belongsToRecentChallenge) addWeakness(misconception, 4 + index / Math.max(1, learningEvents.length));
  });
  if (!scores.size) return null;

  let best: AdaptiveQuestionSelection | null = null;
  let bestScore = 0;
  for (const question of bank) {
    for (const option of question.options) {
      if (option.correct === true || !option.misconception_id) continue;
      const score = scores.get(option.misconception_id) ?? 0;
      if (score > bestScore) {
        best = { question, misconception: option.misconception_id };
        bestScore = score;
      }
    }
  }
  return best;
}

const simpleHelp: Record<number, string> = {
  1: 'لا تحتاج أن تعرف أي شيء مسبقاً. اضغط «التالي» وسنمشي خطوة واحدة في كل مرة.',
  2: 'الأمر بسيط: المحرر للكتابة، وزر التشغيل للتنفيذ، ولوحة النتيجة للمشاهدة. لا تبحث عن معانٍ أخرى الآن.',
  4: 'انظر فقط إلى الجزء المضيء واقرأ جملته. اعتبر بقية الكود تجهيزاً سنعتاده لاحقاً.',
  5: 'ضع المؤشر بين علامتي التنصيص، امسح «مرحبا» واكتب اسمك مكانها. بقية السطر يبقى كما هو.',
  6: 'نحن نتعلم بتجربة «ماذا لو؟». غيّر الشيء المضيء فقط، ثم اضغط تشغيل وشاهد الرسالة دون قلق.',
  7: 'انسخ سطر cout كاملاً والصقه تحته. غيّر الكلام بين علامتي التنصيص فقط، ثم شغّل.',
  8: 'انظر لوحة الهدف. في كل سطر تزيد نجمتان، والمسافات قبل النجوم جزء من الشكل.',
};

// اسم المشهد وحده لا يكفي لقفل المحرر: قد يحمل مشهد «welcome» مهمة يكتب فيها الطالب.
function isExplanationScene(scene: Scene): boolean {
  return scene.id === 'welcome' && !scene.steps.some((step) => 'set_editable' in step && step.set_editable);
}

function isReadOnlyScene(scenes: Scene[], sceneId: string): boolean {
  const scene = scenes.find((item) => item.id === sceneId);
  if (scene?.steps.some((step) => 'set_editable' in step && step.set_editable)) return false;
  return ['welcome', 'explain', 'tour'].includes(sceneId);
}

function hasReachedFirstRun(scenes: Scene[], sceneId: string, stepIndex: number): boolean {
  if (sceneId === 'welcome' || sceneId === 'explain') return false;
  const runSceneIndex = scenes.findIndex((scene) => scene.steps.some((step) => 'wait_for' in step && step.wait_for.event === 'run'));
  const sceneIndex = scenes.findIndex((scene) => scene.id === sceneId);
  if (runSceneIndex < 0 || sceneIndex < 0 || sceneIndex < runSceneIndex) return false;
  if (sceneIndex > runSceneIndex) return true;
  const runStepIndex = scenes[runSceneIndex].steps.findIndex((step) => 'wait_for' in step && step.wait_for.event === 'run');
  return stepIndex >= runStepIndex;
}

export default function LessonScreen({ worldId, onExit }: LessonScreenProps) {
  const world = getWorldPack(worldId);
  const activeChallenge = world.getChallenge(world.getActiveChallengeId());
  const nextChallenge = world.challenges.find((challenge) => challenge.number > activeChallenge.number) ?? null;
  const questionBank = (questionBanks[activeChallenge.id] as QuickCheckQuestion[] | undefined) ?? [];
  const bugBank = (bugBanks[activeChallenge.id] as BugEntry[] | undefined) ?? [];
  const executionOptions: ExecuteCppOptions = {
    language: worldId,
    ...(activeChallenge.number >= 6 ? { timeoutMs: 2_000 } : {}),
    outputLineLimit: 200,
  };
  const isCppFirstWord = activeChallenge.id === 'first-word';
  const isCppVariables = activeChallenge.id === 'variables' && worldId !== 'python';
  const isManagedLesson = isCppFirstWord || isCppVariables;
  const isFirstWordChallenge = isCppFirstWord || activeChallenge.id === 'python-first-word';
  const isRunGated = isManagedLesson || isFirstWordChallenge;
  const isScripted = isScriptedChallenge(worldId, activeChallenge.id);
  const lessonRef = useRef<LessonProgress | VariablesProgress | null>(null);
  const managedRunAllowed = (progress: LessonProgress | VariablesProgress) => 'lesson' in progress ? variablesRunAllowed(progress) : lessonRunAllowed(progress);
  // المعلم لا يراقب الكتابة ولا السكون: يرد فقط على ما يطلبه الطالب، ومنه محاولة تشغيل مقفلة.
  const runBlockedRef = useRef<() => void>(() => undefined);
  const blockedCallsRef = useRef({ step: '', calls: 0 });
  const modelBusyRef = useRef(false);
  /** رسالة التدخل لا تقفل المحرر أثناء ظهورها، حتى لا تضيع ضغطات الطالب. */
  const watchMessageRef = useRef('');
  const [lessonTaskLabel, setLessonTaskLabel] = useState('');
  const [lessonPointers, setLessonPointers] = useState<LessonPointer[]>([]);
  // أثناء كتابة المعلم: التشغيل وإعادة الضبط يتوقفان، والحفظ يأخذ الكود النهائي.
  const [teacherTyping, setTeacherTyping] = useState(false);
  const teacherTypingRef = useRef(false);
  const typingTargetRef = useRef<string | null>(null);
  const handleTeacherTyping = useCallback((active: boolean, finalCode?: string) => {
    teacherTypingRef.current = active;
    typingTargetRef.current = active ? finalCode ?? null : null;
    setTeacherTyping(active);
  }, []);
  const savedSession = useProgressStore((state) => state.session);
  const savedSessions = useProgressStore((state) => state.sessions);
  const [hydrated, setHydrated] = useState(() => useProgressStore.persist.hasHydrated());
  const [flagsLoaded, setFlagsLoaded] = useState(false);
  const modelOnlyRef = useRef(false);
  const stageCount = isCppFirstWord ? (modelOnlyRef.current ? FIRST_WORD_STAGE_COUNT : 9) : isCppVariables && modelOnlyRef.current ? VARIABLES_STAGE_COUNT : Math.max(1, activeChallenge.scenes.length);
  const modelTurnGenerationRef = useRef(0);
  const modelTurnCountRef = useRef(0);
  const modelTourStepRef = useRef(0);
  const modelHistoryRef = useRef<ModelTeacherHistoryEntry[]>([]);
  const lastModelActionsRef = useRef<string[]>([]);
  useEffect(() => {
    if (hydrated) return;
    const unsubscribe = useProgressStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useProgressStore.persist.hasHydrated());
    return unsubscribe;
  }, [hydrated]);
  useEffect(() => {
    let cancelled = false;
    void loadTeacherFlags().then(() => {
      if (cancelled) return;
      modelOnlyRef.current = teacherFlag('MODEL_ONLY') && !isScripted;
      setFlagsLoaded(true);
    });
    return () => { cancelled = true; };
  }, []);
  const resumeSession = usableSession(savedSessions?.[activeChallenge.id]
    ?? (savedSession?.challengeId === activeChallenge.id ? savedSession : undefined), isScripted);
  const resumable = !isScripted || activeChallenge.scenes.some((item) => item.id === resumeSession?.sceneId)
    ? resumeSession : undefined;
  const shouldShowWelcome = localStorage.getItem(scopedStorageKey('codeplay-welcome-seen')) !== 'true';
  const initialSession = useRef(!shouldShowWelcome && resumable ? resumable : undefined);
  const showWelcomeRef = useRef(shouldShowWelcome);
  const editorRef = useRef<CodeEditorHandle>(null);
  const engineRef = useRef<SceneEngine>();
  const executionCoordinatorRef = useRef<ExecutionCoordinator>();
  executionCoordinatorRef.current ??= new ExecutionCoordinator();
  const interactiveClientRef = useRef<InteractiveClient>();
  interactiveClientRef.current ??= new InteractiveClient();
  const interactiveInputRef = useRef('');
  const pendingInteractiveInputsRef = useRef<Set<Promise<boolean>>>(new Set());
  const awaitingInputRef = useRef(false);
  const automaticInputQueueRef = useRef<string[]>([]);
  const automaticInputSendingRef = useRef(false);
  const interactiveConsumedInputRef = useRef('');
  const interactiveStdoutRef = useRef('');
  const interactiveStderrRef = useRef('');
  const interactiveRunRef = useRef(false);
  const runCodeRef = useRef<(autoInput?: string, skipPrediction?: boolean, automatic?: boolean) => Promise<void>>(async () => {});
  const codeRef = useRef(initialSession.current?.code ?? activeChallenge.starterCode);
  const initialSceneId = initialSession.current?.sceneId ?? activeChallenge.scenes[0].id;
  const initialStepIndex = initialSession.current?.stepIndex ?? 0;
  const initialEditable = !isReadOnlyScene(activeChallenge.scenes, initialSceneId);
  const initialRunUnlocked = !isFirstWordChallenge || hasReachedFirstRun(activeChallenge.scenes, initialSceneId, initialStepIndex);
  const resultRef = useRef<ExecutionResult | null>(null);
  const codeAtLastRunRef = useRef<string | null>(null);
  const stdinAtLastRunRef = useRef<string | null>(null);
  const runGenerationRef = useRef(0);
  const runCheckResultsRef = useRef<RunCheckResults | null>(null);
  const behavioralRunControllerRef = useRef<AbortController | null>(null);
  const predictionRunRef = useRef<{ code: string; generation: number; snapshot: RunSnapshot } | null>(null);
  const helpActiveRef = useRef(false);
  const stdinRef = useRef('');
  /** مدخلات التشغيلات الناجحة، ليذكرها المعلم كما كُتبت. */
  const studentInputsRef = useRef<string[]>([]);
  const runningRef = useRef(false);
  /** حوار الطالب مع المعلم داخل التحدي الصامت. */
  const silentBusyRef = useRef(false);
  const silentTalkRef = useRef<{ sceneId: string; lines: string[] }>({ sceneId: '', lines: [] });
  const waitingRef = useRef<WaitSpec | null>(null);
  const progressRef = useRef({ sceneId: initialSession.current?.sceneId ?? activeChallenge.scenes[0].id, stepIndex: initialSession.current?.stepIndex ?? 0 });
  const attemptsRef = useRef(0);
  const mathAttemptsRef = useRef<{ wait: WaitSpec | null; count: number }>({ wait: null, count: 0 });
  const hintsRef = useRef(0);
  const missedHintRef = useRef<{ wait: WaitSpec | null; count: number }>({ wait: null, count: 0 });
  const snapshotsRef = useRef(new Map<string, string>());
  const mutationQueueRef = useRef<EditorMutationQueue>();
  const selectionRef = useRef<EditorSelection>({ line: 1, column: 1, from: 0, to: 0, selectedText: '' });
  const previousCodeRef = useRef(codeRef.current);
  const currentSceneRef = useRef<Scene>(activeChallenge.scenes[0]);
  const targetRef = useRef<{ output: string; label: string } | null>(null);
  const expectedOutputRef = useRef<string | undefined>();
  const errorStreakRef = useRef(0);
  const lastErrorRef = useRef<StructuredError | null>(null);
  const lastActivityRef = useRef(Date.now());
  const typingTimerRef = useRef<number>();
  const sessionSaveTimerRef = useRef<number>();
  const earlyRunTimerRef = useRef<number>();
  const pendingRunRef = useRef<{ automatic: boolean } | null>(null);
  const helpCountRef = useRef(0);
  const idleOfferAtRef = useRef(0);
  const idleOfferSceneRef = useRef<string | null>(null);
  const ghostRef = useRef<{ range: CodeRange; text: string; errorId?: string } | null>(null);
  const demoBackupRef = useRef<string | null>(null);
  const keepOutputOnTeacherEditRef = useRef(false);
  const directorActionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const teacherDemoRunningRef = useRef(false);
  const directorQuestionRef = useRef<{ key: string; startedAt: number; promise: Promise<void> } | null>(null);
  const directorGenerationRef = useRef(0);
  const activeBugRef = useRef<BugHuntState | null>(null);
  const bugOriginalCodeRef = useRef('');
  const bugStartedRef = useRef(0);
  const bonusDoneRef = useRef(false);
  const difficultyRef = useRef<Difficulty | 'bonus'>('normal');
  const predictionsSeenRef = useRef(new Set<string>());
  const recentSayingsRef = useRef<string[]>([]);
  const memoryRef = useRef<TeacherNote[]>([]);
  const memoryChallengeRef = useRef('');
  if (memoryChallengeRef.current !== activeChallenge.id) {
    memoryChallengeRef.current = activeChallenge.id;
    memoryRef.current = loadTeacherNotes(activeChallenge.id);
  }
  const nextGuidanceRef = useRef<{ wait: WaitSpec | null; index: number }>({ wait: null, index: 0 });
  const observerRef = useRef<StudentObserver | null>(null);
  const schedulerRef = useRef(new InteractionScheduler());
  const personalizationEnabledRef = useRef(true);
  const interestAskedRef = useRef(false);
  const askDirectorRef = useRef<(trigger: 'help' | 'question' | 'idle' | 'unknown_error' | 'exhausted_help', question?: string, explanation?: boolean) => Promise<void>>(async () => {});

  observerRef.current ??= new StudentObserver(useProgressStore.getState().studentCard);
  const [code, setCode] = useState(codeRef.current);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [outputDiagnostic, setOutputDiagnostic] = useState<{ message: string; line?: number | null } | null>(null);
  const hiddenPlanRef = useRef<{ issues: TeachingIssue[] } | null>(null);
  const [referenceOutput, setReferenceOutput] = useState<ReferenceOutputRequest | null>(null);
  const [running, setRunning] = useState(false);
  const [runUnlocked, setRunUnlocked] = useState(initialRunUnlocked);
  const runUnlockedRef = useRef(initialRunUnlocked);
  const [stdin, setStdin] = useState('');
  const [interactiveInput, setInteractiveInput] = useState('');
  const [awaitingInput, setAwaitingInput] = useState(false);
  const messageRef = useRef(initialSession.current?.message ?? '');
  const emotionRef = useRef<Emotion>(initialSession.current?.emotion ?? 'welcome');
  const [message, setRawMessage] = useState(messageRef.current);
  const [emotion, setEmotion] = useState<Emotion>(emotionRef.current);
  const [spotlight, setSpotlight] = useState<SpotlightTarget | null>(null);
  const [waiting, setWaiting] = useState<WaitSpec | null>(null);
  const [choices, setChoices] = useState<Array<{ id: string; label: string; next?: string }>>([]);
  const [stage, setStage] = useState(1);
  const stageRef = useRef(1);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  const [sceneTitle, setSceneTitle] = useState('الترحيب');
  const [editorEditable, setEditorEditable] = useState(initialEditable);
  const [sceneVersion, setSceneVersion] = useState(0);
  const [outputBlurred, setOutputBlurred] = useState(false);
  const [outputHighlighted, setOutputHighlighted] = useState(false);
  const [celebration, setCelebration] = useState({ key: 0, level: 'small' as 'small' | 'medium' | 'high' });
  const [completionStars, setCompletionStars] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [studentTyping, setStudentTyping] = useState(false);
  const [expectedOutput, setExpectedOutput] = useState<string | undefined>();
  const [predictionSession, setPredictionSession] = useState<PredictionSession | null>(null);
  const [predictionBusy, setPredictionBusy] = useState(false);
  const [quickCheck, setQuickCheck] = useState<QuickCheckQuestion | null>(null);
  const [pendingModelCard, setPendingModelCard] = useState<{ kind: 'question'; question: QuickCheckQuestion } | { kind: 'intervention' } | null>(null);
  const [modelIntervention, setModelIntervention] = useState(false);
  const [modelNextReady, setModelNextReady] = useState(false);
  const modelNextReadyRef = useRef(false);
  const [modelSheetSignal, setModelSheetSignal] = useState(0);
  const adaptiveCheckRef = useRef<AdaptiveQuestionSelection | null>(null);
  const [interestOpen, setInterestOpen] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() => useProgressStore.getState().studentCard.interests ?? []);
  const [activeBug, setActiveBug] = useState<BugHuntState | null>(null);
  const [bonusOffer, setBonusOffer] = useState(false);
  const [helpOffer, setHelpOffer] = useState<TeacherFixOffer | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const explainRef = useRef({ busy: false, key: '', current: '', answer: '', times: 0, history: [] as string[] });
  // التحدي الصامت: بعد تشغيل لم ينجح، نذكّر الطالب بأن يخبر المعلم حين ينتهي.
  const [finishReminder, setFinishReminder] = useState(false);
  const [reminderSheetSignal, setReminderSheetSignal] = useState(0);
  const [earlyRunBlocked, setEarlyRunBlocked] = useState(false);
  const [teacherReading, setTeacherReading] = useState(false);
  const teacherReadingRef = useRef(false);
  const voiceSeqRef = useRef(0);
  const studentEditSeqRef = useRef(0);
  const sceneNarrationRef = useRef<{ key: string; promise: Promise<Map<string, string>> } | null>(null);
  const dynamicNarrationRef = useRef(new Map<string, string>());
  const autoFixedErrorsRef = useRef(new Set<string>());
  const teacherInterventionRef = useRef(0);
  const teacherVisible = useProgressStore((state) => state.teacherVisible);
  const setTeacherVisible = useProgressStore((state) => state.setTeacherVisible);
  const streak = useProgressStore((state) => state.streak);
  const keyboardOpen = useVisualViewport((visibleBottom) => {
    if (window.innerWidth <= 640) editorRef.current?.scrollSelectionIntoView(visibleBottom);
  });
  helpActiveRef.current = chatBusy || teacherReading
    || Boolean(predictionSession) || Boolean(quickCheck) || interestOpen
    || Boolean(activeBugRef.current) || bonusOffer || Boolean(helpOffer);

  const updateWaiting = useCallback((wait: WaitSpec | null) => {
    logEvent('scene.waiting', { scene: currentSceneRef.current.id, event: wait?.event ?? null, hints: wait?.hints?.length ?? 0 });
    waitingRef.current = wait;
    setWaiting(wait);
    if (isFirstWordChallenge && wait?.event === 'run' && !runUnlockedRef.current) {
      runUnlockedRef.current = true;
      setRunUnlocked(true);
    }
    setEarlyRunBlocked(false);
    if (wait?.event === 'edit' && !modelOnlyRef.current) {
      window.setTimeout(() => engineRef.current?.notifyEdit(), 0);
    }
    if (wait?.event === 'run' && pendingRunRef.current) {
      const queued = pendingRunRef.current;
      pendingRunRef.current = null;
      window.setTimeout(() => { void runCode(undefined, false, queued.automatic); }, 0);
    }
    if (earlyRunTimerRef.current !== undefined) {
      window.clearTimeout(earlyRunTimerRef.current);
      earlyRunTimerRef.current = undefined;
    }
  }, []);

  const handleReadingChange = useCallback((reading: boolean) => {
    teacherReadingRef.current = reading;
    setTeacherReading(reading);
    if (!reading && !modelOnlyRef.current && waitingRef.current?.event === 'edit') {
      window.setTimeout(() => engineRef.current?.notifyEdit(), 0);
    }
    if (!reading && pendingRunRef.current) {
      const queued = pendingRunRef.current;
      pendingRunRef.current = null;
      window.setTimeout(() => { void runCode(undefined, false, queued.automatic); }, 0);
    }
  }, []);

  function handleNext(): void {
    if (modelOnlyRef.current) {
      if (teacherReadingRef.current) return;
      void runModelTurn('next').catch(() => undefined);
      return;
    }
    const wait = waitingRef.current;
    const scene = currentSceneRef.current.id;
    const event = wait?.event ?? 'none';
    logEvent('teacher.next_clicked', { scene, event });
    // Refresh the normal lesson narration with the current code. It must not
    // replace the scene's own message with an unsolicited code-review report.
    refreshTeacherNarration(currentSceneRef.current);

    // TeacherLayer reveals the current message first; a second click may advance.
    if (teacherReadingRef.current) return;
    if (wait?.event === 'next') {
      engineRef.current?.next();
      return;
    }
    if (hasCurrentCodeProblem()) {
      requestSimplerHelp();
      return;
    }

    const hints = wait?.hints?.filter((hint) => hint.trim()) ?? [];
    const previous = nextGuidanceRef.current;
    const startIndex = previous.wait === wait && hints.length ? previous.index % hints.length : 0;
    const orderedHints = hints.map((_, offset) => hints[(startIndex + offset) % hints.length]);
    const hint = orderedHints.find((candidate) => !recentSayingsRef.current.includes(candidate)) ?? orderedHints[0];
    if (hint) {
      nextGuidanceRef.current = { wait, index: (hints.indexOf(hint) + 1) % hints.length };
      hintsRef.current += 1;
      observerRef.current?.recordHint();
      syncObserver();
    }
    const fallback: Partial<Record<WaitSpec['event'] | 'none', string>> = {
      run: 'عدّل الكود بنفسك ثم اضغط «تشغيل»؛ زر «التالي» لا ينجز المهمة عنك.',
      edit: 'أجرِ التعديل المطلوب في المحرر؛ سيتابع الشرح بعد إنجازه.',
      choice: 'اختر أحد الأجوبة الظاهرة لنكمل من اختيارك، لا من زر «التالي».',
      line: 'اكتب رقم السطر المطلوب في حقل سؤال عمرو ثم أرسله.',
      bug_hunt: 'حدّد سطر الخلل أولاً، ثم أصلحه وشغّل الكود للتحقق.',
      prediction: 'اختر توقعك للناتج من بطاقة التوقع، ثم قارنه بالنتيجة الفعلية.',
      interests: 'اختر ما يهمك واحفظه لتخصيص الأمثلة، أو اختر الأمثلة المحايدة.',
      program_input_finished: 'أدخل قيم البرنامج ثم أنهِ الإدخال لترى النتيجة.',
      time: 'اقرأ الرسالة الحالية؛ سنكمل فور اكتمال هذه الخطوة.',
    };
    const guidance = hint ?? fallback[event] ?? 'أنجز الخطوة الظاهرة أولاً؛ لا يوجد انتقال تلقائي الآن.';
    logEvent('teacher.next_guidance', { scene, event, source: hint ? 'hint' : 'fallback', guidance });
    void setMessage(interpolateTeacherText(guidance), 'encouraging', 'next_guidance');
  }

  function runPermitted(automatic = false): boolean {
    if (automatic || modelOnlyRef.current) return true;
    // في التحدي الصامت لا ينتظر الطالب انتهاء كلام المعلم كي يجرّب.
    if (currentSceneRef.current.silent_coach && waitingRef.current?.event === 'run') return true;
    const bugFix = activeBugRef.current?.phase === 'fix';
    // انتظار التعديل لا يمنع الطالب من تجربة كوده.
    const tryingEdit = waitingRef.current?.event === 'edit';
    return (waitingRef.current?.event === 'run' || tryingEdit || bugFix || currentSceneRef.current.predict === true) && !teacherReadingRef.current;
  }

  function lessonActionsLockedNow(): boolean {
    return isExplanationScene(currentSceneRef.current) || waitingRef.current?.event === 'next'
      || (teacherReadingRef.current && messageRef.current !== watchMessageRef.current);
  }

  function currentTriangleVariant(): TriangleVariant {
    return difficultyRef.current === 'bonus' ? triangleVariants.bonus : triangleVariants[difficultyRef.current];
  }

  function triangleStarterCode(): string {
    const variant = currentTriangleVariant();
    const starter = activeChallenge.starterCode;
    return starter.replace(/([ \t]*)cout[^\n]*\n/, `$1${variant.starterBody}\n`);
  }

  function triangleSolutionCode(): string {
    const variant = currentTriangleVariant();
    return activeChallenge.starterCode.replace(/([ \t]*)cout[^\n]*\n/, (_line, indent: string) => (
      `${variant.output.split('\n').map((line) => `${indent}cout << ${JSON.stringify(line)} << endl;`).join('\n')}\n`
    ));
  }

  function prepareScene(scene: Scene): void {
    invalidateExecution();
    setReferenceOutput(null);
    setFinishReminder(false);
    pendingRunRef.current = null;
    logEvent('scene.enter', {
      challenge: activeChallenge.id,
      scene: scene.id,
      index: activeChallenge.scenes.findIndex((item) => item.id === scene.id) + 1,
      total: activeChallenge.scenes.length,
      title: scene.title,
      goal: scene.goal,
    });
    const card = observerRef.current!.getState().card;
    observerRef.current!.beginTask(card);
    runCheckResultsRef.current = null;
    if (!isFirstWordChallenge) setTargetView(undefined, '');
    currentSceneRef.current = scene;
    setSpotlight(null);
    editorRef.current?.clearHighlights();
    setOutputHighlighted(false);
    setOutputBlurred(false);
    predictionRunRef.current = null;
    setPredictionSession(null);
    setHelpOffer(null);
    voiceSeqRef.current += 1;
    directorGenerationRef.current += 1;
    sceneNarrationRef.current = null;
    dynamicNarrationRef.current.clear();
    void sceneNarration(scene);
    if (scene.id === 'finale') {
      if (difficultyRef.current !== 'bonus') difficultyRef.current = variantForLevel(observerRef.current!.getState().level).id as Difficulty;
      const variant = currentTriangleVariant();
      setTargetView(variant.output, `الهدف • ${variant.id}`);
    }
    if (scene.id === 'welcome') setInterestOpen(false);
  }

  function invalidateExecution(): void {
    runGenerationRef.current += 1;
    interactiveClientRef.current?.cancel();
    awaitingInputRef.current = false;
    setAwaitingInput(false);
    automaticInputQueueRef.current = [];
    automaticInputSendingRef.current = false;
    executionCoordinatorRef.current?.cancel();
    behavioralRunControllerRef.current?.abort();
    behavioralRunControllerRef.current = null;
    runCheckResultsRef.current = null;
    runningRef.current = false;
    setRunning(false);
  }

  function setTargetView(output: string | undefined, label: string, useAsCheck = true): void {
    const next = output ? { output, label } : null;
    const changed = targetRef.current?.output !== next?.output;
    if (changed) {
      invalidateExecution();
      predictionRunRef.current = null;
      resultRef.current = null;
      codeAtLastRunRef.current = null;
      stdinAtLastRunRef.current = null;
      lastErrorRef.current = null;
    setPredictionSession(null);
      setOutputBlurred(false);
      setOutputHighlighted(false);
    }
    targetRef.current = next;
    if (useAsCheck) {
      expectedOutputRef.current = output;
      setExpectedOutput(output);
    }
  }

  function syncObserver(): void {
    const state = observerRef.current?.getState();
    if (state) useProgressStore.getState().updateStudentCard(state.card);
  }

  function buildSnapshot(): LiveSnapshot {
    const observed = observerRef.current?.getState();
    const snapshot = createLiveSnapshot({
      challengeId: activeChallenge.id,
      language: worldId,
      sceneId: currentSceneRef.current.id,
      goal: currentSceneRef.current.goal ?? currentSceneRef.current.title ?? '',
      code: codeRef.current,
      previousCode: previousCodeRef.current,
      cursor: selectionRef.current,
      result: resultRef.current,
      expectedOutput: expectedOutputRef.current,
      idleSec: (Date.now() - lastActivityRef.current) / 1000,
      attempts: observed?.signals.attempts ?? attemptsRef.current,
    });
    return {
      ...snapshot,
      level: observed?.level,
      fix_allowed: !teacherFlag('LEVEL_GATE') || Boolean(observed && (observed.signals.same_error_streak >= 3 || observed.signals.help_requests >= 2)),
    };
  }

  function teachingPlanFor(scene: Scene): string {
    const currentIndex = activeChallenge.scenes.findIndex((item) => item.id === scene.id);
    const journey = activeChallenge.scenes
      .map((item, index) => `${index + 1}. ${item.title ?? item.id}${item.goal ? ` — ${item.goal}` : ''}`)
      .join('\n');
    const upcoming = activeChallenge.scenes
      .slice(currentIndex + 1, currentIndex + 3)
      .map((item) => `${item.title ?? item.id}${item.goal ? ` — ${item.goal}` : ''}`)
      .join('\n') || 'لا مشهد تالٍ';
    const currentSteps = scene.steps.map((step, index) => {
      if ('say' in step) return `${index + 1}. شرح: ${step.say}`;
      if ('give_task' in step) return `${index + 1}. مهمة الطالب: ${step.give_task.text}`;
      if ('ask_choice' in step) return `${index + 1}. سؤال: ${step.ask_choice.question}`;
      if ('quick_check' in step) return `${index + 1}. فحص فهم: ${step.quick_check.question_id}`;
      if ('start_bug_hunt' in step) return `${index + 1}. جولة خطأ: ${step.start_bug_hunt.bug_id}`;
      if ('wait_for' in step) return `${index + 1}. انتظار حدث: ${step.wait_for.event}`;
      if ('set_code' in step) return `${index + 1}. ضبط كود المشهد`;
      if ('predict' in step) return `${index + 1}. توقع قبل التشغيل`;
      return `${index + 1}. خطوة واجهة`;
    }).join('\n');
    return [
      `الدرس ${activeChallenge.number}: ${activeChallenge.title}`,
      activeChallenge.description ? `الهدف: ${activeChallenge.description}` : '',
      activeChallenge.learn ? `المفاهيم: ${activeChallenge.learn}` : '',
      `خريطة المشاهد:\n${journey}`,
      `المشهد الحالي (${currentIndex + 1}/${activeChallenge.scenes.length}): ${scene.title ?? scene.id}`,
      scene.goal ? `مطلوب الآن: ${scene.goal}` : '',
      `تفاصيل خطوات المشهد:\n${currentSteps}`,
      `المشهد التالي:\n${upcoming}`,
    ].filter(Boolean).join('\n');
  }

  function interpolateTeacherText(text: string): string {
    // Teacher wording may quote source literals, never execution output. These
    // interpolated messages are also reused in narration and director history.
    const sourceTexts = Array.from(
      codeRef.current.matchAll(/\bcout\s*<<\s*"([^"\r\n]*)"/g),
      (match) => match[1]?.trim() ?? '',
    ).filter(Boolean);
    const sourceName = sourceTexts[0]?.slice(0, 45) || 'صديقي';
    const sourcePreview = sourceTexts.slice(0, 2).join(' · ').slice(0, 80) || 'مشهدك الجميل';
    return fillStudentInputs(text, studentInputsRef.current)
      .replaceAll('{{outputName}}', sourceName)
      .replaceAll('{{outputPreview}}', sourcePreview)
      .replaceAll('{{printText}}', sourceName)
      // محتوى ملف كما تركه آخر تشغيل في صندوق التنفيذ.
      .replace(/\{\{file:([\w.-]+)\}\}/g, (_match, name: string) => (
        resultRef.current?.files?.[name]?.replace(/`/g, '').trimEnd() || '(شغّل البرنامج لترى محتوى الملف)'));
  }

  function lastTeacherText(scene: Scene, stepIndex: number): { text: string; emotion?: Emotion } | null {
    const end = Math.min(stepIndex, scene.steps.length - 1);
    for (let index = end; index >= 0; index -= 1) {
      const step = scene.steps[index];
      if (!step) continue;
      if ('say' in step) return { text: interpolateTeacherText(step.say), emotion: step.emotion };
      if ('give_task' in step) return { text: interpolateTeacherText(step.give_task.text) };
      if ('ask_choice' in step) return { text: interpolateTeacherText(step.ask_choice.question) };
    }
    return null;
  }

  function collectNarrationBeats(scene: Scene): NarrationBeat[] {
    const beats: NarrationBeat[] = [];
    scene.steps.forEach((step, stepIndex) => {
      if ('say' in step) {
        beats.push({ id: `s${stepIndex}`, text: interpolateTeacherText(step.say), kind: 'scene', emotion: step.emotion });
      } else if ('give_task' in step) {
        beats.push({ id: `g${stepIndex}`, text: interpolateTeacherText(step.give_task.text), kind: 'task' });
      } else if ('ask_choice' in step) {
        beats.push({ id: `a${stepIndex}`, text: interpolateTeacherText(step.ask_choice.question), kind: 'choice' });
      }
      if ('wait_for' in step && step.wait_for.hints?.length) {
        step.wait_for.hints.forEach((hint, hintIndex) => {
          beats.push({ id: `h${stepIndex}-${hintIndex}`, text: interpolateTeacherText(hint), kind: 'hint' });
        });
      }
    });
    return beats;
  }

  function interactionCapabilities(): string {
    const locked = lessonActionsLockedNow();
    const canEdit = Boolean(editorEditable) && !locked;
    const event = waitingRef.current?.event ?? 'none';
    const canRun = !locked && (event === 'run' || activeBugRef.current?.phase === 'fix');
    const outputHidden = outputBlurred || Boolean(predictionSession);
    return [
      `حالة الواجهة الآن: يمكن التعديل=${canEdit ? 'نعم' : 'لا'}، يمكن التشغيل=${canRun ? 'نعم' : 'لا'}، الحدث المنتظر=${event}، المقيد=${locked ? 'نعم' : 'لا'}، الناتج مخفي=${outputHidden ? 'نعم' : 'لا'}.`,
      canEdit ? '' : 'لا تطلب كتابة أو حذفاً أو تعديلاً في الكود الآن.',
      canRun ? '' : 'لا تطلب تشغيل الكود الآن.',
      outputHidden ? 'إذا طلب الطالب رؤية الناتج استخدم reveal_output.' : '',
      'التقدم يُحفظ تلقائياً بعد كل خطوة.',
    ].filter(Boolean).join(' ');
  }

  function narrationContext(
    scene: Scene,
    extra?: Partial<NarrationContext> & { teacherNotes?: string[] },
  ): NarrationContext {
    const snapshot = buildSnapshot();
    const lines = codeRef.current.split('\n');
    // The teacher receives source-derived findings only. Execution results stay
    // in the student terminal and the task checker, never in narration context.
    const sourceFindings = snapshot.static_findings.map((finding) => ({
      error_id: finding.id,
      line: finding.line,
      column: finding.column,
      explanation: finding.message,
      guidance: finding.message,
      suggested_fix: '',
      line_text: lines[finding.line - 1] ?? '',
    }));
    return {
      teachingPlan: teachingPlanFor(scene),
      challengeTitle: activeChallenge.title,
      sceneTitle: scene.title ?? scene.id,
      phase: waitingRef.current?.event ?? 'explain',
      studentName: useProgressStore.getState().studentName,
      code: codeRef.current,
      source_findings: sourceFindings,
      recentSayings: recentSayingsRef.current,
      teacherNotes: formatTeacherNotes(memoryRef.current),
      ...extra,
    };
  }

  function sceneNarration(scene: Scene): Promise<Map<string, string>> {
    const context = narrationContext(scene);
    const key = `${activeChallenge.id}:${scene.id}:${context.code}`;
    if (sceneNarrationRef.current?.key === key) return sceneNarrationRef.current.promise;
    const beats = collectNarrationBeats(scene);
    if (!beats.length) {
      const empty = Promise.resolve(new Map<string, string>());
      sceneNarrationRef.current = { key, promise: empty };
      return empty;
    }
    const promise = requestNarration(beats, context).then((result) => {
      const byText = new Map<string, string>();
      for (const beat of beats) {
        const spoken = result.lines.get(beat.id);
        if (spoken) byText.set(beat.text, spoken);
      }
      return byText;
    });
    sceneNarrationRef.current = { key, promise };
    return promise;
  }

  async function dynamicNarration(text: string, kind: string, emotion?: Emotion): Promise<string> {
    const scene = currentSceneRef.current;
    const context = narrationContext(scene, { phase: kind, capabilities: interactionCapabilities() });
    const cacheKey = `${kind}:${text}:${context.code}`;
    const cached = dynamicNarrationRef.current.get(cacheKey);
    if (cached) return cached;
    const result = await requestNarration(
      [{ id: 'dynamic', text, kind, emotion }],
      context,
    );
    const spoken = result.lines.get('dynamic') ?? text;
    dynamicNarrationRef.current.set(cacheKey, spoken);
    return spoken;
  }

  function refreshTeacherNarration(scene: Scene): void {
    sceneNarrationRef.current = null;
    void sceneNarration(scene).catch(() => undefined);
  }

  async function prepareTeacherNarration(text: string): Promise<void> {
    try {
      const sceneMap = await sceneNarration(currentSceneRef.current);
      if (!sceneMap.has(text)) await dynamicNarration(text, 'feedback');
    } catch {
      // setMessage uses the original text when narration is unavailable.
    }
  }

  function setMessage(text: string, nextEmotion?: Emotion, kind = 'feedback', source?: TeacherSource): Promise<void> {
    if (teacherInterventionRef.current && kind !== 'intervention') return Promise.resolve();
    const resolvedSource: TeacherSource = source ?? (kind === 'intervention' ? 'intervention' : kind === 'diagnostic' ? 'run_review' : 'scene_script');
    if (!text) {
      messageRef.current = '';
      setRawMessage(text);
      return Promise.resolve();
    }
    const sequence = ++voiceSeqRef.current;
    const immediate = kind === 'diagnostic' || kind === 'intervention';
    if (immediate) directorGenerationRef.current += 1;
    const scene = currentSceneRef.current;
    const commit = (spoken: string) => {
      if (sequence !== voiceSeqRef.current) return;
      messageRef.current = spoken;
      if (nextEmotion) emotionRef.current = nextEmotion;
      setRawMessage(spoken);
      logEvent('teacher.message', {
        scene: scene.id,
        kind,
        emotion: nextEmotion ?? emotion,
        source: resolvedSource,
        original: text,
        spoken,
      });
      if (nextEmotion) setEmotion(nextEmotion);
      recentSayingsRef.current = [...recentSayingsRef.current, spoken].slice(-8);
    };
    // Compiler facts and exact fixes must never be rewritten as scene guidance.
    // درس الإدخال يعرض نص الدرس حرفياً كما كُتب، دون إعادة صياغة.
    if (immediate || isScripted) {
      commit(text);
      return Promise.resolve();
    }
    return (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const codeAtStart = codeRef.current;
        let spoken = text;
        try {
          const sceneMap = await sceneNarration(scene);
          spoken = sceneMap.get(text) ?? await dynamicNarration(text, kind);
        } catch {
          spoken = text;
        }
        if (codeRef.current === codeAtStart) {
          commit(spoken);
          return;
        }
        if (sequence !== voiceSeqRef.current) return;
      }
      // Continuous editing must not release narration written for stale code.
      commit('تغيّر الكود أثناء تجهيز الشرح؛ لن أعتمد على نسخة قديمة من المحرر في توجيهك.');
    })();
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
    if (lessonActionsLockedNow()) return;
    const ghost = ghostRef.current;
    if (!ghost) return;
    if (accepted) {
      void mutationQueueRef.current?.run(() => editorRef.current?.editRange(ghost.range, ghost.text, 'typewriter'));
      setNotice('طُبّق الإصلاح. يمكنك التراجع بفعل «إلغاء» في المحرر.');
      useProgressStore.getState().recordLearningEvent('ghost_accepted', { error: ghost.errorId ?? 'teacher' });
    } else {
      useProgressStore.getState().recordLearningEvent('ghost_dismissed');
    }
    clearGhost();
  }

  function completeBugHunt(selectedLine: number): void {
    const current = activeBugRef.current;
    if (!current) return;
    const entry = bugBank.find((item) => item.id === current.id);
    const next: BugHuntState = { ...current, phase: 'fix', selectedLine, hint: '', hintLevel: 0, foundCount: current.foundCount + 1 };
    activeBugRef.current = next;
    setActiveBug(next);
    editorRef.current?.setEditable(true);
    setEditorEditable(true);
    editorRef.current?.highlightRange({ ...currentLineRange(current), style: 'glow' });
    setMessage(`وجدت السطر ${selectedLine}: ${entry?.explanation ?? 'هذا هو موضع الخلل.'} الخطوة التالية: أصلح السطر المضاء في المحرر ثم شغّل البرنامج.`);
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
      setTargetView(undefined, '', false);
      setMessage('اكتمل إصلاح السطر المضاء. هذه هي طريقة المحترفين: يقرأون الكود ثم يجربون.');
      setEmotion('proud');
      useProgressStore.getState().recordLearningEvent('bug_fixed', { bug: bug.id });
      const engine = engineRef.current;
      if (engine) window.setTimeout(() => engine.notifyBugHunt(), 0);
      return true;
    }
    setMessage('البرنامج يعمل الآن، لكن الناتج ما زال مختلفاً عن الهدف. قارن السطور المضاءة في لوحة النتيجة.');
    setEmotion('encouraging');
    return true;
  }

  function captureRunSnapshot(code: string, generation: number, stdin: string): RunSnapshot {
    const wait = waitingRef.current;
    return {
      code,
      generation,
      stdin,
      sceneId: currentSceneRef.current.id,
      condition: snapshotCondition(wait),
      wait,
      testSupport: primarySupport(wait, stdin),
    };
  }

  function isRunSnapshotCurrent(snapshot: RunSnapshot): boolean {
    // stdin may legitimately grow while the program is waiting for cin. The
    // run identity is code + generation + scene + wait. A scene `run` step
    // may legitimately install its program_input_finished wait after starting.
    const automaticInputWaitStarted = snapshot.wait?.event !== 'run'
      && waitingRef.current?.event === 'program_input_finished';
    return snapshot.generation === runGenerationRef.current
      && snapshot.code === codeRef.current
      && snapshot.sceneId === currentSceneRef.current.id
      && (automaticInputWaitStarted || (snapshot.wait === waitingRef.current
        && snapshot.condition === snapshotCondition(waitingRef.current)));
  }

  async function prepareBehavioralResults(snapshot: RunSnapshot, primaryResult: ExecutionResult): Promise<boolean> {
    const behavioralChecks = findBehavioralChecks(snapshot.wait?.check);
    runCheckResultsRef.current = null;
    if (!behavioralChecks.length) return true;

    behavioralRunControllerRef.current?.abort();
    const controller = new AbortController();
    behavioralRunControllerRef.current = controller;
    const byCondition: Record<string, BehavioralConditionEvidence> = {};
    let first: RunCheckResults | null = null;
    for (const behavioralCheck of behavioralChecks) {
      const results = await runBehavioralCheck(snapshot.code, behavioralCheck, {
        snapshot,
        primaryResult,
        isCurrent: () => isRunSnapshotCurrent(snapshot),
        executionOptions,
        signal: controller.signal,
      });
      if (!results || !isRunSnapshotCurrent(snapshot)) return false;
      first ??= results;
      byCondition[behavioralConditionKey(behavioralCheck)] = {
        customTestResults: results.customTestResults,
        referenceOutputs: results.referenceOutputs,
        primaryRunPassed: results.primaryRunPassed,
      };
    }
    if (behavioralRunControllerRef.current === controller) behavioralRunControllerRef.current = null;
    if (!first) return false;
    const currentResults = currentRunCheckResults({ ...first, byCondition }, snapshot);
    if (!currentResults) return false;
    runCheckResultsRef.current = currentResults;
    return true;
  }

  function offerTeacherFix(offer: TeacherFixOffer): void {
    autoFixedErrorsRef.current.add(offer.autoKey);
    setHelpOffer(offer);
    logEvent('teacher.fix_offer', { error: offer.autoKey, line: offer.fixRange.line });
  }

  function acceptTeacherFix(): void {
    const offer = helpOffer;
    if (!offer) return;
    setHelpOffer(null);
    if (codeRef.current !== offer.executedCode || runGenerationRef.current !== offer.generation) {
      void setMessage('تغيّر الكود قبل بدء التدخل، لذلك لن أطبق الإصلاح القديم. جرّب التعديل الحالي ثم شغّل من جديد.', 'thinking', 'diagnostic');
      return;
    }
    logEvent('teacher.fix_accepted', { error: offer.autoKey, line: offer.fixRange.line });
    scheduleVisibleAutoFix(
      offer.executedCode,
      offer.generation,
      offer.autoKey,
      offer.fixRange,
      offer.fix,
      offer.fixedCode,
      offer.fixLabel,
      offer.edits,
    );
  }

  function declineTeacherFix(): void {
    const offer = helpOffer;
    if (!offer) return;
    setHelpOffer(null);
    logEvent('teacher.fix_declined', { error: offer.autoKey, line: offer.fixRange.line });
    void setMessage(`خذ وقتك؛ القرار لك. ${offer.required} ثم شغّل البرنامج عندما تكون جاهزاً.`, 'encouraging', 'diagnostic');
  }

  function scheduleVisibleAutoFix(
    executedCode: string,
    generation: number,
    autoKey: string,
    fixRange: CodeRange,
    fix: string,
    fixedCode: string,
    fixLabel: string,
    edits?: EditorScopeEdit[],
  ): void {
    autoFixedErrorsRef.current.add(autoKey);
    const interventionId = ++teacherInterventionRef.current;
    const fixScene = currentSceneRef.current.id;
    const isCurrent = () => teacherInterventionRef.current === interventionId;
    const canStart = () => isCurrent()
      && codeRef.current === executedCode
      && currentSceneRef.current.id === fixScene
      && runGenerationRef.current === generation;
    const cancel = () => {
      autoFixedErrorsRef.current.delete(autoKey);
      if (!isCurrent()) return;
      teacherInterventionRef.current = 0;
      editorRef.current?.cancelPreparation();
    };
    void setMessage('سأتدخل أنا الآن لأصلح الكود أمامك. راقب المحرر: سأحدد موضع الخلل ثم أطبق التصحيح خطوة بخطوة.', 'encouraging', 'intervention').then(() => {
      // Let the intervention announcement paint before the editor effects begin.
      window.requestAnimationFrame(() => {
        if (!canStart()) {
          cancel();
          return;
        }
        editorRef.current?.prepareEdit(fixRange);
        window.setTimeout(() => {
          void (async () => {
            if (!canStart()) {
              cancel();
              return;
            }
            try {
              await mutationQueueRef.current?.run(async () => {
                if (!canStart()) {
                  cancel();
                  return;
                }
                if (edits?.length) {
                  await editorRef.current?.applyEdits(edits, 'typewriter');
                } else {
                  await editorRef.current?.editRange(fixRange, fix, 'typewriter');
                }
              });
            } catch {
              cancel();
              return;
            }
            if (!isCurrent() || codeRef.current !== fixedCode || currentSceneRef.current.id !== fixScene) {
              cancel();
              return;
            }
            teacherInterventionRef.current = 0;
            clearFailedRun();
            void setMessage(`اكتمل الإصلاح: ${fixLabel}. اضغط «شغّل» الآن لنتأكد أن الخطأ اختفى.`, 'encouraging', 'intervention');
          })();
        }, 4_000); // Four full seconds of preparation, followed by the visible edit itself.
      });
    });
  }

  /** أصلح المعلم الكود، فرسالة الخطأ التي تخص النص القديم لم تعد صحيحة. */
  function clearFailedRun(): void {
    if (runningRef.current || !resultRef.current || resultRef.current.ok) return;
    resultRef.current = null;
    setResult(null);
    setOutputDiagnostic(null);
    setOutputHighlighted(false);
  }

  /** جواب المعلم يظهر فوق نص المهمة، فلا يختفي المطلوب. */
  async function askSilentCoach(question: string): Promise<void> {
    if (silentBusyRef.current) return;
    silentBusyRef.current = true;
    const scene = currentSceneRef.current;
    if (silentTalkRef.current.sceneId !== scene.id) silentTalkRef.current = { sceneId: scene.id, lines: [] };
    const talk = silentTalkRef.current;
    const step = scene.steps.find((item) => 'say' in item);
    const task = step && 'say' in step ? interpolateTeacherText(step.say) : '';
    setChatBusy(true);
    // إن تعذر الخادم يصل طالبَ Python التلميحُ نفسه.
    const offline = worldId === 'python' ? billHint({ code: codeRef.current, stderr: freshExecutionResult()?.stderr }) : null;
    let answer = offline ? `💡 ${offline}` : SILENT_FALLBACK;
    let passed = false;
    const askedCode = codeRef.current;
    try {
      const response = await fetch('/api/challenge-coach', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          language: worldId,
          task,
          question,
          code: askedCode,
          stderr: freshExecutionResult()?.stderr ?? '',
          runOk: freshExecutionResult()?.ok === true,
          output: freshExecutionResult()?.stdout ?? '',
          compileOutput: freshExecutionResult()?.compileOutput ?? '',
          previous: talk.lines,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { answer?: string; passed?: boolean };
        answer = data.answer || answer;
        passed = data.passed === true;
      }
    } catch {
      // يبقى الرد الاحتياطي.
    } finally {
      silentBusyRef.current = false;
      setChatBusy(false);
    }
    if (currentSceneRef.current.id !== scene.id) return;
    talk.lines = [...talk.lines, `الطالب: ${question}`, `عمرو: ${answer}`].slice(-6);
    // اعتمد عمرو الحل: نكمل المشهد فيظهر التهنئة وزر «التالي».
    if (passed && codeRef.current === askedCode && waitingRef.current?.event === 'run') {
      logEvent('teacher.challenge.passed', { scene: scene.id });
      engineRef.current?.cancelWait();
      return;
    }
    // لا يُقفل المحرر أثناء ظهور الجواب.
    watchMessageRef.current = `${answer}\n\n${task}`;
    void setMessage(watchMessageRef.current, 'encouraging', 'diagnostic');
  }

  async function completeExecution(
    execution: ExecutionResult,
    input: string,
    executedCode: string,
    generation: number,
    snapshot: RunSnapshot,
    automatic = false,
  ): Promise<void> {
    if (!isRunSnapshotCurrent(snapshot)) return;
    if (execution.ok && input.trim()) studentInputsRef.current = [...studentInputsRef.current.slice(-1), input];
    codeAtLastRunRef.current = executedCode;
    stdinAtLastRunRef.current = input;
    resultRef.current = execution;
    setResult(execution);
    setOutputDiagnostic(null);
    runningRef.current = false;
    setRunning(false);
    lastActivityRef.current = Date.now();
    if (modelOnlyRef.current && !teacherDemoRunningRef.current) {
      previousCodeRef.current = executedCode;
      attemptsRef.current += 1;
      logEvent('run.result', {
        scene: 'model',
        ok: execution.ok,
        stdout: execution.stdout,
        stderr: execution.stderr,
        compileOutput: execution.compileOutput,
        exitCode: execution.exitCode,
        timedOut: execution.timedOut,
        durationMs: execution.durationMs,
      });
      setSpotlight(null);
      editorRef.current?.clearHighlights();
      setOutputHighlighted(false);
      setOutputBlurred(false);
      void runModelTurn('run', { execution });
      return;
    }
    const errors = worldId === 'python' ? pythonCompilerErrors(execution, executedCode) : parseCompilerErrors(execution, executedCode);
    lastErrorRef.current = errors[0] ?? null;
    const expected = expectedOutputRef.current;
    const mistake = expected && execution.ok ? detectTriangleMistake(executedCode, execution.stdout, expected) : null;
    const wait = snapshot.wait;
    const behavioralCheck = findBehavioralCheck(wait?.check);
    const behavioralChecks = findBehavioralChecks(wait?.check);
    const behavioralResults = currentRunCheckResults(runCheckResultsRef.current, snapshot);
    logEvent('run.result', {
      scene: snapshot.sceneId,
      ok: execution.ok,
      stdout: execution.stdout,
      stderr: execution.stderr,
      compileOutput: execution.compileOutput,
      exitCode: execution.exitCode,
      timedOut: execution.timedOut,
      durationMs: execution.durationMs,
      errors: errors.map((error) => ({ id: error.error_id, line: error.highlight.line, from: error.highlight.from, explanation: error.explanation })),
      mistake,
      waiting: wait?.event,
      behavioral: behavioralCheck ? {
        complete: behavioralResults?.complete === true,
        primaryRunPassed: behavioralResults?.primaryRunPassed === true,
        passed: behavioralResults?.customTestResults.filter(Boolean).length ?? 0,
        total: behavioralResults?.customTestResults.length ?? behavioralCheck.tests.length,
      } : undefined,
    });
    if (teacherDemoRunningRef.current) {
      previousCodeRef.current = executedCode;
      return;
    }
    const context = {
      code: executedCode, initialCode: activeChallenge.starterCode, output: execution.stdout,
      result: execution, input, inputCount: input.split('\n').filter((line) => line.trim()).length,
      expectedOutput: expected, errorId: errors[0]?.error_id, mistakeId: mistake ?? undefined,
      customTestResults: behavioralResults?.customTestResults,
      referenceOutputs: behavioralResults?.referenceOutputs,
      behavioralResultsByCondition: behavioralResults?.byCondition,
    };
    const behavioralReady = behavioralChecks.length === 0 || behavioralChecks.every((condition) =>
      behavioralResults?.byCondition[behavioralConditionKey(condition)]?.primaryRunPassed === true);
    const checkPassed = behavioralReady && (wait?.check ? evaluateCheck(wait.check, context) : execution.ok);
    const logicDiagnosis = execution.ok && !checkPassed && wait?.event === 'run' && wait.check && !behavioralCheck
      ? diagnoseLogicFailure({
        code: executedCode,
        initialCode: activeChallenge.starterCode,
        output: execution.stdout,
        check: wait.check,
        context,
        expectedOutput: expected,
        hint: wait.hints?.[0],
      })
      : null;
    // The run result and current code refresh the normal narration context;
    // diagnostics and scene feedback below remain the only visible messages.
    refreshTeacherNarration(currentSceneRef.current);
    if (wait?.event === 'run' && !checkPassed) attemptsRef.current += 1;
    const observer = observerRef.current!;
    const observed = observer.recordRun({ ranWithoutError: execution.ok, expectedOutputPassed: checkPassed, errorId: errors[0]?.error_id });
    errorStreakRef.current = observed.signals.same_error_streak;
    if (checkPassed && wait?.event === 'run') observer.finishTask(90);
    syncObserver();

    if (finishBugHunt(execution)) return;

    // التحدي الصامت: لا يظهر أي كلام ولا إضاءة عند التشغيل.
    if (currentSceneRef.current.silent_coach && wait?.event === 'run' && !checkPassed) {
      editorRef.current?.clearHighlights();
      setOutputHighlighted(false);
      setFinishReminder(true);
      previousCodeRef.current = executedCode;
      engineRef.current?.notifyRun(execution);
      return;
    }

    if (errors.length && !checkPassed) {
      const error = errors[0];
      const feedback = coachError(error, Math.max(1, observed.signals.same_error_streak));
      const sourceFindings = worldId === 'cpp' ? inspectCode(executedCode) : [];
      const sourceConfirmed = sourceFindings.some((finding) => finding.id === error.error_id);
      const decisionInput = {
        code: executedCode,
        result: execution,
        attempt: observed.signals.attempts,
        conceptStreak: observed.signals.same_error_streak,
        positionStreak: observed.signals.same_error_streak,
        helpClicks: observed.signals.help_requests,
        useLexerV2: teacherFlag('LEXER_V2'),
        useArabicGuard: teacherFlag('ARABIC_GUARD'),
        useRuntimeClassifier: teacherFlag('RUNTIME_CLASSIFY'),
        useProgressMessage: teacherFlag('PROGRESS_MSG'),
        studentLevel: observed.level,
        checkPassed,
        ...(typeof expected === 'string' ? { expectedOutput: expected } : {}),
      };
      const teacherDecision = worldId === 'cpp' && teacherFlag('TEACHER_V2')
        ? safeDecideTeacher(decisionInput)
        : null;
      const localDiagnostics: Diagnostic[] = worldId === 'cpp' && teacherFlag('TEACHER_V2')
        ? collectTeacherDiagnostics(decisionInput)
        : [];
      if (teacherDecision && teacherDecision.message) {
        setOutputDiagnostic({ message: teacherDecision.message, line: teacherDecision.root?.line ?? null });
      }
      let hiddenPlan: TeachingPlan | null = null;
      let hiddenPlanMessage: string | null = null;
      let hiddenCorrectedCode: string | null = null;
      let hiddenEdits: EditorScopeEdit[] | null = null;
      let hiddenHighlightRanges: CodeRange[] | null = null;
      let hiddenShouldOfferIntervention = false;
      let hiddenSource: string | null = null;
      const previousHiddenIssues = hiddenPlanRef.current?.issues ?? null;
      const shouldTryHiddenPlan = Boolean(
        worldId === 'cpp'
        && !isScripted
        && teacherDecision
        && teacherFlag('TEACHER_V2')
        && (teacherFlag('HIDDEN_FIX') || teacherFlag('MODEL_FIRST')),
      );
      if (shouldTryHiddenPlan) {
        try {
          const hiddenResponse = await fetch('/api/teacher/hidden-fix', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(30_000),
            body: JSON.stringify({
              code: executedCode,
              result: {
                ok: execution.ok,
                stdout: execution.stdout.slice(0, 12_000),
                stderr: execution.stderr.slice(0, 12_000),
                compileOutput: execution.compileOutput.slice(0, 12_000),
                exitCode: execution.exitCode,
                timedOut: execution.timedOut,
                durationMs: execution.durationMs,
              },
              goal: currentSceneRef.current.goal ?? currentSceneRef.current.title ?? activeChallenge.title,
              studentLevel: observed.level,
              checkPassed,
              ...(typeof expected === 'string' ? { expectedOutput: expected } : {}),
              challengeContext: buildChallengeContext({
                challenge: activeChallenge,
                scene: currentSceneRef.current,
                expectedOutput: expected,
                studentName: useProgressStore.getState().studentName,
              }),
            }),
          });
          if (hiddenResponse.ok) {
            const payload = await hiddenResponse.json() as {
              accepted?: boolean;
              source?: string;
              plan?: TeachingPlan;
              correctedCode?: string;
              corrections?: string[];
              edits?: Array<{ line: number; from: number; to: number; replacement: string; endLine?: number }>;
              remainingDiagnostics?: Array<{ id: string; line: number | null; title: string; description: string; fixable: boolean }>;
            };
            if (typeof payload.source === 'string') hiddenSource = payload.source;
            const parsedEdits = Array.isArray(payload.edits)
              ? payload.edits.flatMap((edit) => (
                Number.isInteger(edit?.line) && Number.isInteger(edit.from)
                && Number.isInteger(edit.to) && typeof edit.replacement === 'string'
                  ? [{
                    line: edit.line,
                    from: edit.from,
                    to: edit.to,
                    replacement: edit.replacement,
                    ...(Number.isInteger(edit.endLine) ? { endLine: edit.endLine } : {}),
                  }]
                  : []
              ))
              : null;
            if (payload.accepted && payload.plan && payload.correctedCode && payload.plan.issues.length > 0
              && parsedEdits && parsedEdits.length > 0) {
              hiddenPlan = payload.plan;
              hiddenCorrectedCode = payload.correctedCode;
              hiddenEdits = parsedEdits;
              hiddenPlanMessage = formatFullDiagnosisMessage(payload.plan, payload.correctedCode, payload.corrections ?? []);
              hiddenShouldOfferIntervention = Boolean(previousHiddenIssues?.length);
              hiddenPlanRef.current = { issues: payload.plan.issues };
              hiddenHighlightRanges = planHighlightRanges(payload.plan);
            }
          }
        } catch {
          // Fail closed to the complete multi-diagnostic fallback below.
        }
      }
      // Use the structured compiler facts for this local diagnostic only. The
      // execution object is never added to narrationContext or director requests.
      const fallbackDiagnosticMessage = localDiagnostics.length
        ? formatDiagnosticsMessage(localDiagnostics, executedCode)
        : null;
      const clearMessage = hiddenPlanMessage ?? fallbackDiagnosticMessage ?? teacherDecision?.message ?? (worldId === 'cpp' ? reviewWholeCode(executedCode, execution) : null);
      const autoKey = `${error.error_id}:${error.highlight.line}:${error.highlight.from}`;
      const fix = error.suggested_fix ?? '';
      const fixRange = error.highlight;
      const fixInstruction = confirmedFixInstruction(executedCode, error);
      const fixOffsets = codeRangeToOffsets(executedCode, fixRange);
      const fixedCode = fixOffsets
        ? `${executedCode.slice(0, fixOffsets.from)}${fix}${executedCode.slice(fixOffsets.to)}`
        : null;
      const fixVerified = fixedCode !== null && fixedCode !== executedCode && inspectCode(fixedCode).length === 0;
      const isDeletion = fix === '' && fixOffsets !== null && fixOffsets.to > fixOffsets.from;
      const wholeProgramRepair = worldId === 'cpp' && observed.signals.attempts >= 3
        ? recoverBrokenCoutProgram(executedCode)
        : null;
      const recoveryAutoKey = wholeProgramRepair ? `whole_cout:${wholeProgramRepair.fixRange.line}` : '';
      const shouldOfferRecovery = wholeProgramRepair !== null
        && lessonActionsLockedNow() === false
        && editorEditable
        && !autoFixedErrorsRef.current.has(recoveryAutoKey);
      const shouldOfferFix = sourceConfirmed
        && (teacherFlag('LEVEL_GATE') ? (teacherDecision?.level ?? feedback.level) === 3 : feedback.level >= 2)
        && SAFE_AUTO_FIX_ERRORS.has(error.error_id)
        && fixInstruction !== null
        && (Boolean(fix) || isDeletion)
        && fixedCode !== null
        && fixVerified
        && error.error_id !== 'unclassified_error'
        && lessonActionsLockedNow() === false
        && editorEditable
        && !autoFixedErrorsRef.current.has(autoKey);
      const hiddenInterventionKey = `hidden_intervention:${currentSceneRef.current.id}`;
      const shouldOfferHiddenIntervention = Boolean(
        hiddenShouldOfferIntervention
        && hiddenPlan
        && hiddenCorrectedCode
        && hiddenEdits
        && hiddenEdits.length > 0
        && !autoFixedErrorsRef.current.has(hiddenInterventionKey)
        && lessonActionsLockedNow() === false
        && editorEditable,
      );
      if (shouldOfferHiddenIntervention && hiddenPlan && hiddenCorrectedCode && hiddenEdits?.length) {
        const firstEdit = hiddenEdits[0];
        offerTeacherFix({
          executedCode,
          generation,
          autoKey: hiddenInterventionKey,
          fixRange: {
            line: firstEdit.line,
            from: firstEdit.from,
            to: firstEdit.to,
            ...(firstEdit.endLine !== undefined ? { endLine: firstEdit.endLine } : {}),
          },
          fix: '',
          fixedCode: hiddenCorrectedCode,
          edits: hiddenEdits,
          fixLabel: `أصلحت الأخطاء (${hiddenPlan.totalCount})`,
          explanation: 'فشلت المحاولة الثانية، لذلك أعرض التدخل بموافقتك لإصلاح المواضع المحددة فقط.',
          required: 'راجع المواضع المصححة ثم شغّل',
        });
      } else if (shouldOfferRecovery) {
        offerTeacherFix({
          executedCode,
          generation,
          autoKey: recoveryAutoKey,
          fixRange: wholeProgramRepair.fixRange,
          fix: wholeProgramRepair.fix,
          fixedCode: wholeProgramRepair.fixedCode,
          fixLabel: wholeProgramRepair.fixLabel,
          explanation: wholeProgramRepair.explanation,
          required: wholeProgramRepair.required,
        });
        void setMessage(wholeProgramRepair.required, 'empathetic', 'diagnostic');
      } else if (shouldOfferFix) {
        const fixLabel = error.fix_label ?? (error.error_id === 'unterminated_string'
          ? 'صحّحت علامات التنصيص حول النص'
          : error.error_id === 'stray_stream_operator'
            ? 'أزلت السهم الزائد قبل الفاصلة'
            : fix === ';' ? 'أضفت الفاصلة المنقوطة'
              : `كتبت \`${fix}\` في الموضع المضاء`);
        offerTeacherFix({
          executedCode, generation, autoKey, fixRange, fix, fixedCode: fixedCode!, fixLabel,
          explanation: error.guidance ?? error.explanation,
          required: fixInstruction!,
        });
        if (clearMessage) void setMessage(clearMessage, 'empathetic', 'diagnostic');
      } else {
        if (sourceConfirmed && feedback.offerGhost && (!teacherFlag('LEVEL_GATE') || (teacherDecision?.level ?? feedback.level) === 3) && fixVerified && fixInstruction && error.suggested_fix) offerGhost(error.highlight, error.suggested_fix, error.error_id);
        if (clearMessage) void setMessage(clearMessage, 'empathetic', 'diagnostic');
      }
      setEmotion(shouldOfferFix || shouldOfferRecovery ? 'encouraging' : 'empathetic');
      setOutputDiagnostic(teacherDecision && clearMessage
        ? { message: clearMessage, line: teacherDecision.root?.line ?? null }
        : null);
      if (hiddenHighlightRanges) {
        editorRef.current?.highlightRanges(hiddenHighlightRanges);
      } else if (shouldOfferRecovery && wholeProgramRepair) {
        editorRef.current?.highlightRange({ ...wholeProgramRepair.fixRange, style: 'error' });
      } else {
        const diagnosticRanges: CodeRange[] = teacherDecision?.highlights?.length
          ? teacherDecision.highlights
          : localDiagnostics.flatMap((diagnostic) => diagnostic.range ? [diagnostic.range] : []);
        if (diagnosticRanges.length) {
          editorRef.current?.highlightRanges(diagnosticRanges, 'error');
        } else if (!localDiagnostics.length && errors[0]?.highlight) {
          editorRef.current?.highlightRanges([errors[0].highlight], 'error');
        } else {
          editorRef.current?.clearHighlights();
        }
      }
      useProgressStore.getState().recordLearningEvent('error_coached', {
        error: teacherDecision?.root?.id ?? errors[0].error_id,
        level: teacherDecision?.level ?? feedback.level,
        ...(hiddenPlan ? { hidden_count: hiddenPlan.totalCount, remaining_hint: hiddenPlan.totalCount > 1 } : {}),
        ...(hiddenSource ? { source: hiddenSource } : {}),
      });
    } else if (execution.ok && behavioralCheck && !checkPassed && wait?.event === 'run') {
      useProgressStore.getState().recordLearningEvent('behavioral_tests_failed', {
        scene: snapshot.sceneId,
        passed: behavioralResults?.customTestResults.filter(Boolean).length ?? 0,
        total: behavioralResults?.customTestResults.length ?? behavioralCheck.tests.length,
        primaryRunPassed: behavioralResults?.primaryRunPassed === true,
      });
      void setMessage('راجع الكود الحالي مع كل حالات المهمة؛ بعض شروطها لم تتحقق بعد. استخدم التلميح، وعدّل موضعاً واحداً ثم أعد التشغيل.', 'encouraging', 'feedback');
      setEmotion('encouraging');
    } else if (execution.ok && !checkPassed && wait?.event === 'run' && snapshot.sceneId === 'task-name') {
      const lines = executedCode.split('\n');
      const lineIndex = lines.findIndex((line) => line.includes('"مرحبا"'));
      const nameOffset = lineIndex >= 0 ? lines[lineIndex].indexOf('مرحبا') : -1;
      const nameRange: CodeRange | null = lineIndex >= 0 && nameOffset >= 0
        ? { line: lineIndex + 1, from: nameOffset + 1, to: nameOffset + 1 + 'مرحبا'.length, style: 'error' }
        : null;
      const requestedName = useProgressStore.getState().studentName.replace(/["\\\r\n]/g, '').trim().slice(0, 40);
      const name = requestedName && requestedName !== 'مرحبا' ? requestedName : 'صديقي';
      const nameOffsets = nameRange ? codeRangeToOffsets(executedCode, nameRange) : null;
      const fixedCode = nameOffsets
        ? `${executedCode.slice(0, nameOffsets.from)}${name}${executedCode.slice(nameOffsets.to)}`
        : null;
      const autoKey = `unchanged_name:${nameRange?.line ?? 0}:${nameRange?.from ?? 0}`;
      const shouldOfferFix = observed.signals.wrong_output_streak >= 2
        && nameRange !== null
        && fixedCode !== null
        && lessonActionsLockedNow() === false
        && editorEditable
        && !autoFixedErrorsRef.current.has(autoKey);
      if (shouldOfferFix) {
        offerTeacherFix({
          executedCode, generation, autoKey, fixRange: nameRange!, fix: name, fixedCode: fixedCode!,
          fixLabel: `استبدلت «مرحبا» باسمك «${name}»`,
          explanation: 'كلمة «مرحبا» ما زالت داخل علامتي التنصيص بدلاً من اسمك.',
          required: `استبدال كلمة «مرحبا» باسمك «${name}» داخل علامتي التنصيص فقط، مع إبقاء بقية السطر كما هو.`,
        });
      } else {
        void setMessage('كلمة «مرحبا» ما زالت داخل علامتي التنصيص. احذف الكلمة المضيئة فقط واكتب اسمك مكانها، مع إبقاء بقية السطر كما هو، ثم شغّل.', 'thinking', 'diagnostic');
      }
      setEmotion(shouldOfferFix ? 'encouraging' : 'thinking');
      if (nameRange) editorRef.current?.highlightRange(nameRange);
      useProgressStore.getState().recordLearningEvent('run_success_wrong_output', { scene: snapshot.sceneId });
    } else if (execution.ok && !checkPassed && wait?.event === 'run') {
      useProgressStore.getState().recordLearningEvent('run_success_wrong_output', { scene: snapshot.sceneId });
      if (logicDiagnosis) {
        void setMessage(logicDiagnosis.message, 'thinking', 'diagnostic');
        if (logicDiagnosis.highlights.length) editorRef.current?.highlightRanges(logicDiagnosis.highlights, 'error');
        else editorRef.current?.clearHighlights();
        if (logicDiagnosis.highlightOutput) setOutputHighlighted(true);
      } else {
        void setMessage('البرنامج عمل فعلًا، لكن المطلوب لم يكتمل بعد. راجع شرط المهمة الحالي وحقق أول شرط ناقص ثم شغّل.', 'thinking', 'diagnostic');
      }
    } else if (execution.ok && checkPassed) {
      useProgressStore.getState().recordLearningEvent('run_success', { scene: snapshot.sceneId, firstTry: observed.signals.first_try_success });
    }
    const diagnoseMistake = activeChallenge.id === 'input' ? diagnoseInputMistake
      : activeChallenge.id === 'vectors' ? diagnoseVectorMistake
      : activeChallenge.id === 'records' ? diagnoseRecordMistake
      : activeChallenge.id === 'text' ? diagnoseTextMistake
      : activeChallenge.id === 'saving' ? diagnoseSavingMistake
      : activeChallenge.id === 'classes' ? diagnoseClassMistake
      : activeChallenge.id === 'object-lists' ? diagnoseObjectListMistake
      : activeChallenge.id === 'constructors' ? diagnoseConstructorMistake
      : activeChallenge.id === 'init-lists' ? diagnoseInitListMistake : null;
    if (worldId === 'cpp' && diagnoseMistake && wait?.event === 'run' && !checkPassed) {
      const inputMessage = diagnoseMistake(snapshot.sceneId, executedCode, input, execution.ok);
      if (inputMessage) void setMessage(inputMessage, 'thinking', 'diagnostic');
    }
    if (worldId === 'cpp' && activeChallenge.id === 'enum-states' && wait?.event === 'run' && !checkPassed) {
      const enumMessage = diagnoseEnumMistake(executedCode, wait.hints ?? [], attemptsRef.current, execution.ok);
      if (enumMessage) void setMessage(enumMessage, 'thinking', 'diagnostic');
    }
    if (worldId === 'cpp' && activeChallenge.id === 'dynamic-memory' && wait?.event === 'run' && !checkPassed) {
      const memoryMessage = diagnoseMemoryMistake(snapshot.sceneId, executedCode);
      if (memoryMessage) void setMessage(memoryMessage, 'thinking', 'diagnostic');
    }
    if (worldId === 'cpp' && activeChallenge.id === 'conditions' && wait?.event === 'run' && !checkPassed) {
      const conditionMessage = diagnoseConditionMistake(executedCode, wait.hints ?? [], attemptsRef.current, execution.ok);
      if (conditionMessage) void setMessage(conditionMessage, 'thinking', 'diagnostic');
    }
    if (worldId === 'cpp' && wait?.event === 'run' && !checkPassed) {
      // كل دالة تشخيص تتجاهل مشاهد غير درسها اعتماداً على بادئة المشهد.
      const lessonMessage = diagnoseLoopMistake(snapshot.sceneId, executedCode, execution.ok)
        ?? diagnoseFunctionMistake(snapshot.sceneId, executedCode, execution.ok)
        ?? diagnoseArrayMistake(snapshot.sceneId, executedCode, execution.ok);
      if (lessonMessage) void setMessage(lessonMessage, 'thinking', 'diagnostic');
    }
    if (worldId === 'cpp' && activeChallenge.id === 'math' && (wait?.event === 'run' || wait?.event === 'edit') && !checkPassed) {
      const previous = mathAttemptsRef.current;
      const attempt = previous.wait === wait ? previous.count + 1 : 1;
      mathAttemptsRef.current = { wait, count: attempt };
      const mathMessage = diagnoseMathMistake({
        sceneId: snapshot.sceneId, source: executedCode, output: execution.stdout,
        compiled: execution.ok, attempt, hints: wait.hints ?? [],
      });
      if (mathMessage) void setMessage(mathMessage, 'thinking', 'diagnostic');
    }
    // درس النسخة والمرجع: كل محاولة لا تحقق المطلوب تكشف التلميحة التالية.
    if (isScripted && ['pass-by-ref', 'ptr-basics', 'pointer-arrays'].includes(activeChallenge.id) && wait?.event === 'run' && !checkPassed && wait.hints?.length) {
      const seen = missedHintRef.current.wait === wait ? missedHintRef.current.count : 0;
      missedHintRef.current = { wait, count: seen + 1 };
      hintsRef.current += 1;
      void setMessage(wait.hints[Math.min(seen, wait.hints.length - 1)]!, 'thinking', 'diagnostic');
    }
    if (activeChallenge.id === 'python-invoice' && wait?.event === 'run' && !checkPassed && wait.hints?.length) {
      const seen = missedHintRef.current.wait === wait ? missedHintRef.current.count : 0;
      missedHintRef.current = { wait, count: seen + 1 };
      hintsRef.current += 1;
      const diagnosis = diagnoseStudent(executedCode, execution, wait, seen + 1);
      if (diagnosis.certain) {
        void setMessage(diagnosis.message, 'encouraging', 'diagnostic');
        editorRef.current?.highlightTexts(diagnosis.highlights);
      } else {
        // السبب غير مؤكد: يقرأ المعلم الذكي السياق كله، والتشخيص المحلي احتياط.
        void askLessonCoach('mistake', '', diagnosis.message, seen + 1);
      }
    }
    if (worldId === 'cpp' && activeChallenge.id === 'static-members' && wait?.event === 'run' && !checkPassed) {
      const staticMessage = diagnoseStaticMistake(snapshot.sceneId, executedCode, wait.hints ?? [], attemptsRef.current, execution.ok);
      if (staticMessage) void setMessage(staticMessage, 'thinking', 'diagnostic');
    }
    previousCodeRef.current = executedCode;
    if (execution.ok && wait?.event === 'edit') {
      setNotice(`البرنامج عمل، لكن خطوة التعديل لم تكتمل بعد. ${wait.hints?.[0] ?? ''}`.trim());
    }
    engineRef.current?.notifyRun(execution);
    if (automatic) {
      window.setTimeout(() => {
        if (generation === runGenerationRef.current
          && executedCode === codeRef.current
          && snapshot.sceneId === currentSceneRef.current.id) {
          engineRef.current?.notifyInputFinished();
        }
      }, 0);
    }
  }

  async function submitInteractiveValue(value: string): Promise<boolean> {
    archiveEvent('program.input', { value: value });
    // كما في الطرفية: يصل السطر كما كُتب، ولو كان فارغاً.
    const clean = value;
    // المشهد 3: Enter دون قيمة ليس خطأ، فالبرنامج ما زال ينتظر الاسم.
    if (!clean && worldId === 'cpp' && currentSceneRef.current.id === 'in-first-run') {
      void setMessage('البرنامج لم يتوقف بسبب خطأ. إنه ينتظر منك إدخال الاسم. اكتب `Sara` واضغط Enter.', 'thinking', 'diagnostic');
    }
    const task = (async () => {
      const accepted = await interactiveClientRef.current!.sendInput(clean);
      if (accepted) {
        interactiveInputRef.current = '';
        setInteractiveInput('');
        const updatedInput = `${stdinRef.current}${clean}\n`;
        stdinRef.current = updatedInput;
        setStdin(updatedInput);
      }
      return accepted;
    })();
    pendingInteractiveInputsRef.current.add(task);
    try {
      return await task;
    } finally {
      pendingInteractiveInputsRef.current.delete(task);
    }
  }

  async function flushAutomaticInput(): Promise<void> {
    if (automaticInputSendingRef.current || !awaitingInputRef.current || !automaticInputQueueRef.current.length) return;
    automaticInputSendingRef.current = true;
    try {
      while (awaitingInputRef.current && automaticInputQueueRef.current.length) {
        const next = automaticInputQueueRef.current.shift()!;
        const accepted = await submitInteractiveValue(next);
        if (!accepted) {
          automaticInputQueueRef.current.unshift(next);
          break;
        }
      }
    } finally {
      automaticInputSendingRef.current = false;
    }
  }

  async function runCode(autoInput?: string, skipPrediction = false, automatic = false): Promise<void> {
    if (teacherTypingRef.current) return;
    if (runningRef.current) {
      if (!automatic) return;
      const deadline = Date.now() + 30_000;
      while (runningRef.current && Date.now() < deadline) {
        await new Promise((resolve) => window.setTimeout(resolve, 25));
      }
      if (runningRef.current) return;
    }
    if (!automatic && isRunGated && !runUnlockedRef.current) return;
    if (predictionSession && !automatic && !skipPrediction) {
      logEvent('prediction.run_while_hidden', { scene: currentSceneRef.current.id });
      const predictionRun = predictionRunRef.current;
      if (predictionRun && predictionRun.code === codeRef.current) {
        await choosePrediction();
        return;
      }
      setPredictionSession(null);
      setOutputBlurred(false);
      predictionRunRef.current = null;
    }
    if (earlyRunTimerRef.current !== undefined) {
      window.clearTimeout(earlyRunTimerRef.current);
      earlyRunTimerRef.current = undefined;
    }
    if (runPermitted(automatic) && currentSceneRef.current.id.includes('bug')) {
      // Hide the broken sample without discarding the target needed by the
      // scene's final run check after the bug-hunt phase has finished.
      setTargetView(undefined, '', false);
    }
    if (!runPermitted(automatic)) {
      if (isScripted || currentSceneRef.current.id !== 'welcome') {
        // داخل المهمة لا نبدّل رسالة عمرو؛ ننتظر انتهاء الشرح أو وصول
        // wait_for(run) ثم ننفذ الطلب الذي ضغطه الطالب.
        pendingRunRef.current = { automatic };
        setEarlyRunBlocked(false);
        const waitingFor = waitingRef.current?.event;
        if (!automatic) {
          setNotice(waitingFor === 'next' ? 'اضغط «التالي» أولاً، ثم شغّل.'
            : waitingFor === 'choice' ? 'أجب عن السؤال أولاً، ثم شغّل.'
              : 'وصلني طلب التشغيل، وسأنفذه عندما ينتهي الشرح.');
        }
        return;
      }
      setEarlyRunBlocked(true);
      void askDirector('early_run');
      earlyRunTimerRef.current = window.setTimeout(() => {
        setEarlyRunBlocked(false);
        earlyRunTimerRef.current = undefined;
      }, 5600);
      return;
    }
    setEarlyRunBlocked(false);
    // لا خانة مدخلات مسبقة: البرنامج يسأل في الطرفية مع كل تشغيل.
    const asksForInput = (worldId === 'python' ? /\binput\s*\(/ : /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/).test(codeRef.current);
    if (autoInput === undefined && asksForInput) {
      stdinRef.current = '';
      setStdin('');
    }
    const input = autoInput ?? stdinRef.current;
    if (autoInput !== undefined) {
      stdinRef.current = autoInput;
      setStdin(autoInput);
    }
    const executedCode = codeRef.current;
    const generation = ++runGenerationRef.current;
    const runSnapshot = captureRunSnapshot(executedCode, generation, input);
    predictionRunRef.current = null;
    const scene = currentSceneRef.current;
    if (!modelOnlyRef.current && scene.predict && !skipPrediction) {
      const liveSnapshot = buildSnapshot();
      const firstExposure = !predictionsSeenRef.current.has(scene.id);
      if (schedulerRef.current.shouldPredict(scene.id, firstExposure, liveSnapshot.static_findings.length > 0 || liveSnapshot.structured_errors.length > 0)) {
        runningRef.current = true;
        setRunning(true);
        setOutputDiagnostic(null);
        setResult(null);
        resultRef.current = null;
          codeAtLastRunRef.current = null;
          stdinAtLastRunRef.current = null;
          try {
            const session = await startPrediction(executedCode, input, scene.id, []);
            if (!isRunSnapshotCurrent(runSnapshot)) return;
            predictionRunRef.current = { code: executedCode, generation, snapshot: runSnapshot };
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
          if (generation !== runGenerationRef.current) return;
          runningRef.current = false;
          setRunning(false);
          setOutputBlurred(false);
        }
      }
    }
    if (!isRunSnapshotCurrent(runSnapshot)) return;
    if (!runPermitted(automatic)) {
      runningRef.current = false;
      setRunning(false);
      return;
    }
    if (skipPrediction) schedulerRef.current.recordPrediction(true);
    runningRef.current = true;
    setRunning(true);
    setOutputDiagnostic(null);
    setResult(null);
    resultRef.current = null;
    codeAtLastRunRef.current = null;
    stdinAtLastRunRef.current = null;
    setOutputHighlighted(false);
    runCheckResultsRef.current = null;
    logEvent('run.request', { scene: runSnapshot.sceneId, code: executedCode, stdin: input, automatic, waiting: runSnapshot.wait?.event });
    interactiveStdoutRef.current = '';
    interactiveStderrRef.current = '';
    automaticInputQueueRef.current = autoInput === undefined ? [] : input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    interactiveInputRef.current = '';
    setInteractiveInput('');
    awaitingInputRef.current = false;
    setAwaitingInput(false);
    if (!asksForInput) {
      const execution = await executionCoordinatorRef.current!.execute(executedCode, input, {
        ...executionOptions,
        testSupport: runSnapshot.testSupport,
        isCurrent: () => isRunSnapshotCurrent(runSnapshot),
      });
      if (execution && isRunSnapshotCurrent(runSnapshot)) {
        const ready = await prepareBehavioralResults(runSnapshot, execution);
        if (!ready || !isRunSnapshotCurrent(runSnapshot)) {
          if (generation === runGenerationRef.current) {
            runningRef.current = false;
            setRunning(false);
          }
          return;
        }
        completeExecution(execution, input, executedCode, generation, runSnapshot, automatic);
      }
      if (generation === runGenerationRef.current) {
        runningRef.current = false;
        setRunning(false);
      }
      return;
    }

    const interactiveOutcome = await interactiveClientRef.current!.execute({
      code: executedCode,
      language: worldId,
      stdin: input,
      timeoutMs: Math.max(executionOptions?.timeoutMs ?? 0, 30_000),
      outputLineLimit: executionOptions?.outputLineLimit,
      testSupport: runSnapshot.testSupport,
      workspaceKey: activeChallenge.id === 'files' ? `${activeChallenge.id}:${runSnapshot.sceneId}` : undefined,
      onEvent: (event) => {
        if (!isRunSnapshotCurrent(runSnapshot)) return;
        if (event.type === 'stdout') {
          interactiveStdoutRef.current = event.stdout;
          const partial: ExecutionResult = {
            ok: false,
            stdout: event.stdout,
            stderr: interactiveStderrRef.current,
            compileOutput: '',
            exitCode: null,
            timedOut: false,
            durationMs: 0,
          };
          resultRef.current = partial;
          setResult(partial);
        } else if (event.type === 'stderr') {
          interactiveStderrRef.current = event.stderr;
        } else if (event.type === 'awaiting_input') {
          awaitingInputRef.current = true;
          setAwaitingInput(true);
          void flushAutomaticInput();
        }
      },
    });

    if (interactiveOutcome.status === 'cancelled') {
      if (generation === runGenerationRef.current) {
        runningRef.current = false;
        setRunning(false);
      }
      return;
    }
    if (interactiveOutcome.status === 'unavailable') {
      runSnapshot.stdin = stdinRef.current;
      awaitingInputRef.current = false;
      setAwaitingInput(false);
      const controller = new AbortController();
      const execution = await executeWithOptions(executedCode, input, controller.signal, {
        ...executionOptions,
        testSupport: runSnapshot.testSupport,
      });
      if (execution && isRunSnapshotCurrent(runSnapshot)) {
        const ready = await prepareBehavioralResults(runSnapshot, execution);
        if (!ready || !isRunSnapshotCurrent(runSnapshot)) {
          if (generation === runGenerationRef.current) {
            runningRef.current = false;
            setRunning(false);
          }
          return;
        }
        completeExecution(execution, input, executedCode, generation, runSnapshot, automatic);
        if (generation === runGenerationRef.current) {
          runningRef.current = false;
          setRunning(false);
        }
      } else if (generation === runGenerationRef.current) {
        runningRef.current = false;
        setRunning(false);
      }
      return;
    }
    awaitingInputRef.current = false;
    setAwaitingInput(false);
    if (pendingInteractiveInputsRef.current.size) {
      await Promise.allSettled([...pendingInteractiveInputsRef.current]);
    }
    const execution = interactiveOutcome.result;
    runSnapshot.stdin = stdinRef.current;
    if (isRunSnapshotCurrent(runSnapshot)) {
      const ready = await prepareBehavioralResults(runSnapshot, execution);
      if (!ready || !isRunSnapshotCurrent(runSnapshot)) {
        if (generation === runGenerationRef.current) {
          runningRef.current = false;
          setRunning(false);
        }
        return;
      }
      completeExecution(execution, runSnapshot.stdin, executedCode, generation, runSnapshot, automatic);
      if (generation === runGenerationRef.current) {
        runningRef.current = false;
        setRunning(false);
      }
    } else if (generation === runGenerationRef.current) {
      runningRef.current = false;
      setRunning(false);
    }
  }
  runCodeRef.current = runCode;

  async function runDemoCode(): Promise<void> {
    if (runningRef.current) return;
    const executedCode = codeRef.current;
    if (!executedCode.trim()) return;
    const generation = ++runGenerationRef.current;
    runningRef.current = true;
    setRunning(true);
    setOutputDiagnostic(null);
    setResult(null);
    resultRef.current = null;
    codeAtLastRunRef.current = null;
    setOutputHighlighted(false);
    setOutputBlurred(false);
    logEvent('teacher.demo_run.request', { scene: currentSceneRef.current.id, code: executedCode });
    try {
      const execution = await executionCoordinatorRef.current!.execute(executedCode, stdinRef.current, executionOptions);
      if (!execution || generation !== runGenerationRef.current || executedCode !== codeRef.current) return;
      resultRef.current = execution;
      setResult(execution);
      setOutputBlurred(false);
      logEvent('teacher.demo_run.result', {
        ok: execution.ok,
        stdout: execution.stdout,
        compileOutput: execution.compileOutput,
        exitCode: execution.exitCode,
        timedOut: execution.timedOut,
      });
    } finally {
      if (generation === runGenerationRef.current) {
        runningRef.current = false;
        setRunning(false);
      }
    }
  }

  async function applyDirectorAction(action: DirectorAction, snapshot: LiveSnapshot, allowed: Set<string>): Promise<void> {
    if (!allowed.has(action.type)) return;
    logEvent('teacher.action', { scene: currentSceneRef.current.id, action });
    const record = (value: unknown) => value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const validCodeRange = (value: unknown): CodeRange | null => {
      const range = record(value);
      if (!Number.isInteger(range.line) || !Number.isInteger(range.from) || !Number.isInteger(range.to)) return null;
      const line = Number(range.line);
      const from = Number(range.from);
      const to = Number(range.to);
      const endLine = range.endLine === undefined ? line : Number(range.endLine);
      if (line < 1 || from < 1 || to < 1 || !Number.isInteger(endLine) || endLine < line || (endLine === line && to < from)) return null;
      const candidate: CodeRange = { line, from, to, ...(endLine === line ? {} : { endLine }) };
      return codeRangeToOffsets(snapshot.code, candidate) ? candidate : null;
    };
    const sameRange = (a: CodeRange, b: CodeRange) => a.line === b.line && a.from === b.from && a.to === b.to
      && (a.endLine ?? a.line) === (b.endLine ?? b.line);
    if (action.type === 'highlight_range') {
      if (snapshot.code !== codeRef.current) return;
      const range = validCodeRange(action.range);
      if (range) editorRef.current?.highlightRange({ ...range, style: 'glow' });
    } else if (action.type === 'highlight_text') {
      const anchor = typeof action.anchor === 'string' ? action.anchor : '';
      const verification = verifySnapshotAnchor(snapshot, codeRef.current, anchor, typeof action.line === 'number' ? action.line : undefined);
      if (verification.valid && verification.range) editorRef.current?.highlightRange(verification.range);
    } else if (action.type === 'emotion' && typeof action.name === 'string') {
      setEmotion(action.name as Emotion);
    } else if (action.type === 'spotlight' && typeof action.target === 'string') {
      setSpotlight(action.target as SpotlightTarget);
      if (modelOnlyRef.current && action.target === 'input_field' && typeof window !== 'undefined' && window.innerWidth < 1024) {
        setModelSheetSignal((value) => value + 1);
      }
    } else if (action.type === 'reveal_output') {
      setOutputBlurred(false);
      if (predictionSession) void choosePrediction();
    } else if (action.type === 'edit_code') {
      if (snapshot.code !== codeRef.current) return;
      const rawEdits = Array.isArray(action.edits) ? action.edits : [];
      const edits = rawEdits.map((item) => {
        const edit = item && typeof item === 'object' ? item as Record<string, unknown> : {};
        const line = Number(edit.line);
        const from = Number(edit.from);
        const to = Number(edit.to);
        const replacement = typeof edit.replacement === 'string' ? edit.replacement : '';
        if (!Number.isInteger(line) || !Number.isInteger(from) || !Number.isInteger(to) || line < 1 || from < 1 || to < from) return null;
        if (/[\r\n]/.test(replacement)) return null;
        return { line, from, to, replacement };
      }).filter((item): item is { line: number; from: number; to: number; replacement: string } => Boolean(item));
      if (!edits.length) return;
      setSpotlight(null);
      setOutputHighlighted(false);
      await mutationQueueRef.current?.run(async () => {
        await editorRef.current?.applyEdits(edits, 'typewriter');
      });
      clearFailedRun();
      logEvent('teacher.edit_code', { edits: edits.length, lines: edits.map((edit) => edit.line) });
    } else if (action.type === 'write_code') {
      const content = typeof action.text === 'string' && action.text.trim() ? action.text : typeof action.code === 'string' ? action.code : '';
      if (!content) return;
      if (snapshot.code !== codeRef.current) return;
      if (demoBackupRef.current === null) demoBackupRef.current = codeRef.current;
      const mode = 'typewriter';
      setNotice('عمرو يعرض مثالاً؛ كودك السابق محفوظ.');
      await mutationQueueRef.current?.run(async () => editorRef.current?.setCode(content, mode));
      logEvent('teacher.demo', { action: 'write_code', length: content.length, mode });
    } else if (action.type === 'clear_code') {
      if (snapshot.code !== codeRef.current) return;
      if (demoBackupRef.current === null) demoBackupRef.current = codeRef.current;
      setNotice('أفرغ عمرو المحرر للمثال؛ كودك السابق محفوظ.');
      await mutationQueueRef.current?.run(async () => editorRef.current?.setCode('', 'typewriter'));
      logEvent('teacher.demo', { action: 'clear_code' });
    } else if (action.type === 'restore_code') {
      const backup = demoBackupRef.current;
      if (backup === null) return;
      keepOutputOnTeacherEditRef.current = true;
      try {
        await mutationQueueRef.current?.run(async () => editorRef.current?.setCode(backup, 'typewriter'));
      } finally {
        keepOutputOnTeacherEditRef.current = false;
      }
      demoBackupRef.current = null;
      setNotice('عاد كودك السابق. اكتب الآن نسختك بنفسك.');
      logEvent('teacher.demo', { action: 'restore_code', length: backup.length });
    } else if (action.type === 'run_code') {
      await runDemoCode();
      logEvent('teacher.demo', { action: 'run_code' });
    } else if (action.type === 'blur' && typeof action.target === 'string') {
      if (action.target === 'output') setOutputBlurred(true);
      else editorRef.current?.blur();
    } else if (action.type === 'unblur' && typeof action.target === 'string') {
      if (action.target === 'output') setOutputBlurred(false);
      else editorRef.current?.unblur();
    } else if (action.type === 'show_target') {
      setTargetView(typeof action.output === 'string' ? action.output : expectedOutputRef.current, typeof action.label === 'string' ? action.label : 'الهدف');
    } else if (action.type === 'ghost_code' || action.type === 'suggest_fix') {
      if (teacherFlag('LEVEL_GATE') && snapshot.fix_allowed !== true) {
        logEvent('teacher.ghost_dropped_level', { scene: snapshot.scene_id, errorId: action.errorId });
        return;
      }
      if (snapshot.code !== codeRef.current || typeof action.text !== 'string') return;
      const range = validCodeRange(action.range);
      if (!range) return;
      const certified = snapshot.structured_errors.find((error) => sameRange(error.highlight, range)
        && error.suggested_fix === action.text
        && confirmedFixInstruction(snapshot.code, error) !== null);
      if (!certified) return;
      const offsets = codeRangeToOffsets(snapshot.code, range);
      const fixedCode = offsets
        ? `${snapshot.code.slice(0, offsets.from)}${action.text}${snapshot.code.slice(offsets.to)}`
        : snapshot.code;
      if (fixedCode === snapshot.code || inspectCode(fixedCode).length) return;
      offerGhost(range, action.text, certified.error_id);
    } else if (action.type === 'add_bonus' && observerRef.current?.getState().level === 'flying' && !bonusDoneRef.current) {
      setBonusOffer(true);
    } else if (action.type === 'highlight_output') {
      editorRef.current?.clearHighlights();
      setOutputHighlighted(true);
    } else if (action.type === 'set_editable') {
      const editable = action.value !== false;
      setEditorEditable(editable);
      editorRef.current?.setEditable(editable);
    } else if (action.type === 'set_stage') {
      const value = Math.max(1, Math.min(stageCount, Number(action.value) || 1));
      setStage(value);
      if (typeof action.label === 'string' && action.label.trim()) setSceneTitle(action.label.trim());
    } else if (action.type === 'annotate_output') {
      const message = typeof action.message === 'string' ? action.message.trim() : '';
      if (message) setOutputDiagnostic({ message, line: typeof action.line === 'number' ? action.line : null });
    } else if (action.type === 'ask_question') {
      if (quickCheck || pendingModelCard) return;
      const rawQuestion = action.question && typeof action.question === 'object' ? action.question as Record<string, unknown> : null;
      const prompt = rawQuestion && typeof rawQuestion.prompt === 'string' ? rawQuestion.prompt.trim() : '';
      const rawOptions = rawQuestion && Array.isArray(rawQuestion.options) ? rawQuestion.options : [];
      const options: QuickCheckOption[] = rawOptions.slice(0, 4).map((item, index) => {
        const option = item && typeof item === 'object' ? item as Record<string, unknown> : {};
        const label = typeof option.label === 'string' ? option.label.trim() : '';
        if (!label) return null;
        return {
          id: typeof option.id === 'string' && option.id.trim() ? option.id.trim() : String.fromCharCode(97 + index),
          label,
          ...(typeof option.correct === 'boolean' ? { correct: option.correct } : {}),
          ...(typeof option.explanation === 'string' ? { explanation: option.explanation } : {}),
        } as QuickCheckOption;
      }).filter((option): option is QuickCheckOption => Boolean(option));
      if (!prompt || options.length < 2) return;
      const code = rawQuestion && typeof rawQuestion.code === 'string' ? rawQuestion.code : undefined;
      setPendingModelCard({
        kind: 'question',
        question: {
          id: `model-question-${Date.now()}`,
          concept: 'model',
          type: 'model',
          prompt,
          options,
          ...(code ? { code } : {}),
        },
      });
    } else if (action.type === 'offer_intervention') {
      if (quickCheck || modelIntervention || pendingModelCard) return;
      setPendingModelCard({ kind: 'intervention' });
    } else if (action.type === 'complete_lesson') {
      const stars = useProgressStore.getState().completeChallenge(
        activeChallenge.id,
        hintsRef.current,
        attemptsRef.current,
        resultRef.current?.stdout ?? '',
      );
      logEvent('challenge.complete', { challenge: activeChallenge.id, stars, hints: hintsRef.current, attempts: attemptsRef.current, modelOnly: true });
      setCompletionStars(stars);
    }
  }

  useEffect(() => {
    if (!pendingModelCard || teacherReading) return;
    const timer = window.setTimeout(() => {
      if (pendingModelCard.kind === 'question') setQuickCheck(pendingModelCard.question);
      else setModelIntervention(true);
      setPendingModelCard(null);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [pendingModelCard, teacherReading]);

  const modelActions = new Set([
    'highlight_range', 'highlight_text', 'clear_highlights', 'highlight_output', 'spotlight',
    'show_target', 'blur', 'unblur', 'write_code', 'clear_code', 'restore_code', 'run_code',
    'set_editable', 'complete_lesson', 'set_stage', 'annotate_output',
    'ask_question', 'offer_intervention', 'edit_code',
  ]);

  function buildModelState(tourStep: number, execution?: ExecutionResult) {
    const result = execution ?? resultRef.current;
    return {
      code: codeRef.current,
      numberedCode: codeRef.current.split('\n').map((line, index) => `${index + 1} | ${line}`).join('\n'),
      execution: result ? {
        ok: result.ok,
        stdout: result.stdout,
        stderr: result.stderr,
        compileOutput: result.compileOutput,
        exitCode: result.exitCode,
        timedOut: result.timedOut,
        // يربط النتيجة بنسخة الكود التي شُغّلت فعلاً.
        ...(codeAtLastRunRef.current !== null ? { code: codeAtLastRunRef.current } : {}),
      } : null,
      attempts: attemptsRef.current,
      level: observerRef.current?.getState().level,
      studentName: useProgressStore.getState().studentName,
      editable: true,
      stage: stageRef.current,
      tourStep,
      ui: { nextAvailable: true, questionInput: true, viewport: typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop' },
      lastActions: lastModelActionsRef.current,
    };
  }

  async function answerBlockedRun(): Promise<void> {
    const lesson = lessonRef.current;
    if (!isManagedLesson || !modelOnlyRef.current || !lesson || document.hidden) return;
    if (modelBusyRef.current || runningRef.current || teacherTypingRef.current || quickCheck || pendingModelCard) return;
    const seen = blockedCallsRef.current;
    const lessonKey = 'step' in lesson ? lesson.step : `variables:${lesson.scene}:${lesson.phase}`;
    if (seen.step !== lessonKey) Object.assign(seen, { step: lessonKey, calls: 0 });
    // حد أعلى لكل مشهد يضبط كلفة النموذج.
    if (seen.calls >= 3) return;
    seen.calls += 1;
    const sentCode = codeRef.current;
    const turnId = modelTurnGenerationRef.current;
    const response = await driveModelTeacher({
      trigger: 'watch',
      watch: 'run_blocked',
      previousCode: lesson.baseCode,
      challengeBrief: buildModelChallengeBrief(activeChallenge, activeChallenge.starterCode, worldId),
      state: buildModelState(modelTourStepRef.current),
      history: modelHistoryRef.current.slice(-14),
      lesson,
    });
    // رد قديم: غيّر الطالب الكود أو بدأ دوراً آخر أثناء الانتظار.
    if (response.silent || response.fallback || turnId !== modelTurnGenerationRef.current
      || codeRef.current !== sentCode || runningRef.current) return;
    const emotion = (['encouraging', 'thinking', 'empathetic', 'proud', 'playful', 'welcome', 'calm'].includes(response.emotion) ? response.emotion : 'encouraging') as Emotion;
    modelHistoryRef.current = [...modelHistoryRef.current, { role: 'teacher' as const, text: response.message }].slice(-14);
    watchMessageRef.current = response.message;
    messageRef.current = response.message;
    emotionRef.current = emotion;
    setMessage(response.message, emotion, 'diagnostic');
    editorRef.current?.clearHighlights();
    const actionSnapshot = buildSnapshot();
    for (const action of response.actions) {
      if (turnId !== modelTurnGenerationRef.current) break;
      await applyDirectorAction(action as unknown as DirectorAction, actionSnapshot, modelActions).catch(() => undefined);
    }
  }
  runBlockedRef.current = () => { void answerBlockedRun().catch(() => undefined); };

  async function runModelTurn(trigger: 'start' | 'run' | 'question' | 'hint' | 'help' | 'next' | 'answer' | 'consent' | 'decline', options?: { question?: string; execution?: ExecutionResult; answer?: { questionId: string; optionId: string } }): Promise<void> {
    if (!modelOnlyRef.current) return;
    const wasNextReady = modelNextReadyRef.current;
    const turnId = ++modelTurnGenerationRef.current;
    const question = options?.question?.trim();
    if (question) {
      modelHistoryRef.current = [...modelHistoryRef.current, { role: 'student' as const, text: question }].slice(-14);
      recordReviewerQuestion(question, 'model');
    }
    setChatBusy(true);
    modelBusyRef.current = true;
    watchMessageRef.current = '';
    modelNextReadyRef.current = false;
    setModelNextReady(false);
    let tourStep = modelTourStepRef.current;
    if (trigger === 'next' && attemptsRef.current === 0 && modelTourStepRef.current < 5) {
      modelTourStepRef.current += 1;
      tourStep = modelTourStepRef.current;
    }
    if (trigger === 'run' && modelTourStepRef.current < 5) {
      modelTourStepRef.current = 5;
      tourStep = 5;
    }
    const state = buildModelState(tourStep, options?.execution);
    const response = await driveModelTeacher({
      trigger,
      ...(question ? { question } : {}),
      challengeBrief: buildModelChallengeBrief(activeChallenge, activeChallenge.starterCode, worldId),
      state,
      history: modelHistoryRef.current.slice(-14),
      ...(isManagedLesson ? { lesson: lessonRef.current, ...(options?.answer ? { answer: options.answer } : {}) } : {}),
    });
    if (turnId !== modelTurnGenerationRef.current) return;
    const lesson = response.lesson;
    if (lesson) {
      lessonRef.current = lesson.progress;
      runUnlockedRef.current = lesson.runAllowed;
      setRunUnlocked(lesson.runAllowed);
      setLessonTaskLabel(lesson.taskLabel);
      stageRef.current = lesson.stage;
      setStage(lesson.stage);
      setSceneTitle(lesson.stageTitle);
      setSpotlight(null);
      editorRef.current?.clearHighlights();
      setOutputHighlighted(false);
      setTargetView(undefined, '', false);
      if ('skills' in lesson.progress) lesson.progress.skills.forEach((skill) => useProgressStore.getState().learnConcept(skill));
      if (lesson.setCode !== undefined) {
        const nextCode = lesson.setCode;
        // ناتج المرحلة السابقة لا يخص الكود الجديد.
        setResult(null);
        resultRef.current = null;
        // يكتب عمرو التغيير أمام الطالب حرفاً حرفاً، ثم تظهر رسالته. أول تحميل يكون فورياً.
        // التقدم انتقل فعلاً، فيُطبَّق الكود حتى لو بدأ دور أحدث أثناء الانتظار.
        await mutationQueueRef.current?.run(async () => editorRef.current?.setCode(nextCode, trigger === 'start' ? 'instant' : 'typewriter'));
        if (turnId !== modelTurnGenerationRef.current) return;
      }
    }
    setChatBusy(false);
    modelBusyRef.current = false;
    const emotion = (['encouraging', 'thinking', 'empathetic', 'proud', 'playful', 'welcome', 'calm'].includes(response.emotion) ? response.emotion : 'encouraging') as Emotion;
    modelHistoryRef.current = [...modelHistoryRef.current, { role: 'teacher' as const, text: response.message }].slice(-14);
    modelTurnCountRef.current += 1;
    messageRef.current = response.message;
    emotionRef.current = emotion;
    setMessage(response.message, emotion, 'diagnostic');
    if (lesson) setLessonPointers(lesson.pointers ?? []);
    // انقطاع الاتصال لا يُسقط زر «التالي» المتاح في درس المراحل.
    const nextReady = response.nextReady === true || (response.fallback === true && isManagedLesson && wasNextReady);
    modelNextReadyRef.current = nextReady;
    setModelNextReady(nextReady);
    progressRef.current = { sceneId: 'model', stepIndex: modelTurnCountRef.current };
    recentSayingsRef.current = [...recentSayingsRef.current, response.message].slice(-8);
    useProgressStore.getState().saveSession({
      challengeId: activeChallenge.id,
      sceneId: 'model',
      stepIndex: modelTurnCountRef.current,
      code: codeRef.current,
      message: response.message,
      emotion,
      model: {
        tourStep: modelTourStepRef.current,
        attempts: attemptsRef.current,
        stage: stageRef.current,
        nextReady,
        ...(lessonRef.current ? { lesson: lessonRef.current as LessonProgress } : {}),
        history: modelHistoryRef.current.map((entry) => ({ role: entry.role, text: entry.text })),
        lastActions: lastModelActionsRef.current,
      },
    });
    const actionSnapshot = buildSnapshot();
    const applied: string[] = [];
    for (const action of response.actions) {
      if (turnId !== modelTurnGenerationRef.current) break;
      await applyDirectorAction(action as unknown as DirectorAction, actionSnapshot, modelActions).catch(() => undefined);
      applied.push(action.type);
    }
    lastModelActionsRef.current = applied;
    if (!lesson || turnId !== modelTurnGenerationRef.current) return;
    if (lesson.question) {
      setPendingModelCard({ kind: 'question', question: { ...lesson.question, concept: 'model', type: 'model' } });
    }
    if (lesson.complete) {
      const stars = useProgressStore.getState().completeChallenge(
        activeChallenge.id,
        hintsRef.current,
        // أخطاء التعلم المتوقعة لا تُحسب كعدد تشغيلات.
        lesson.progress.mistakes,
        resultRef.current?.stdout ?? '',
      );
      logEvent('challenge.complete', { challenge: activeChallenge.id, stars, hints: hintsRef.current, attempts: lesson.progress.mistakes, modelOnly: true });
      setCompletionStars(stars);
    }
  }

  async function performDirector(trigger: 'help' | 'question' | 'idle' | 'unknown_error' | 'exhausted_help' | 'early_run', question?: string, explanation = false): Promise<void> {
    const directorGeneration = ++directorGenerationRef.current;
    voiceSeqRef.current += 1;
    const snapshot = buildSnapshot();
    const studentEditAtStart = studentEditSeqRef.current;
    setSpotlight(null);
    editorRef.current?.clearHighlights();
    setOutputHighlighted(false);
    const allowed = new Set(currentSceneRef.current.allowed_tools ?? ['say', 'emotion', 'highlight_range', 'highlight_text', 'ghost_code', 'show_target']);
    if (['question', 'help', 'unknown_error', 'exhausted_help', 'early_run'].includes(trigger)) {
      ['say', 'emotion', 'spotlight', 'highlight_range', 'highlight_text', 'show_target', 'reveal_output'].forEach((tool) => allowed.add(tool));
    }
    const demoRequested = /(?:غبش|غبيش|تغبيش|أخف|اخف|إخفاء|اخفاء|اكتب الكود|اكتب لي|اكتب مثال|مثال كامل|الحل الكامل|الكود النهائي|الكود الكامل)/i.test(question ?? '');
    const demoActive = demoBackupRef.current !== null;
    if (demoRequested || demoActive) {
      ['write_code', 'clear_code', 'restore_code', 'run_code', 'blur', 'unblur', 'reveal_output'].forEach((tool) => allowed.add(tool));
    }
    if (teacherFlag('LEVEL_GATE') && snapshot.fix_allowed !== true) {
      allowed.delete('ghost_code');
      allowed.delete('suggest_fix');
    }
    let directorTextReceived = false;
    let releaseDirectorText!: () => void;
    const directorTextReady = new Promise<void>((resolve) => { releaseDirectorText = resolve; });
    const card = observerRef.current!.getState().card;
    lastActivityRef.current = Date.now();
    await streamDirector({
      trigger, question, explanation, snapshot,
      teachingPlan: `${teachingPlanFor(currentSceneRef.current)}\n${interactionCapabilities()}`,
      student: { ...card, preferredName: useProgressStore.getState().studentName },
      memory: formatTeacherNotes(memoryRef.current),
      recentSayings: recentSayingsRef.current,
      allowedTools: [...allowed],
    }, {
      onText: (delta, nextEmotion) => {
        if (directorGeneration !== directorGenerationRef.current) return;
        if (studentEditAtStart !== studentEditSeqRef.current) {
          directorGenerationRef.current += 1;
          releaseDirectorText();
          void setMessage('تغيّر الكود أثناء وصول الإجابة؛ أوقفت الإرشاد القديم بدلاً من تطبيقه على محرر مختلف.', 'thinking', 'diagnostic');
          return;
        }
        if (!directorTextReceived) {
          directorTextReceived = true;
          // Actions wait for the first visible text frame, never for the whole model response.
          window.requestAnimationFrame(() => window.requestAnimationFrame(releaseDirectorText));
        }
        voiceSeqRef.current += 1;
        messageRef.current = delta;
        if (nextEmotion) emotionRef.current = nextEmotion as Emotion;
        setRawMessage(delta);
        if (nextEmotion) setEmotion(nextEmotion as Emotion);
      },
      onTool: (action) => {
        if (directorGeneration !== directorGenerationRef.current) return;
        directorActionQueueRef.current = directorActionQueueRef.current
          .then(async () => {
            await directorTextReady;
            if (directorGeneration !== directorGenerationRef.current || !directorTextReceived) return;
            await applyDirectorAction(action, snapshot, allowed);
          })
          .catch(() => undefined);
      },
      onDone: (mode) => {
        if (!directorTextReceived) releaseDirectorText();
        if (directorGeneration === directorGenerationRef.current) {
          const spoken = messageRef.current;
          recentSayingsRef.current = [...recentSayingsRef.current, ...(spoken ? [spoken] : [])].slice(-8);
        }
        useProgressStore.getState().recordLearningEvent('director_done', { trigger, mode });
      },
    });
  }

  async function askDirector(trigger: 'help' | 'question' | 'idle' | 'unknown_error' | 'exhausted_help' | 'early_run', question?: string, explanation = false): Promise<void> {
    // الدرس المكتوب لا يقاطعه النموذج من تلقاء نفسه؛ يجيب فقط حين يطلب الطالب.
    if (isScripted && (trigger === 'early_run' || trigger === 'idle' || trigger === 'unknown_error')) return;
    if (trigger === 'question') {
      const key = `${currentSceneRef.current.id}\u0000${question ?? ''}`;
      const active = directorQuestionRef.current;
      if (active?.key === key && Date.now() - active.startedAt < 3_000) return active.promise;
      const promise = performDirector(trigger, question, explanation);
      const entry = { key, startedAt: Date.now(), promise };
      directorQuestionRef.current = entry;
      try {
        await promise;
      } finally {
        if (directorQuestionRef.current === entry) directorQuestionRef.current = null;
      }
      return;
    }
    await performDirector(trigger, question, explanation);
  }
  askDirectorRef.current = askDirector;

  async function choosePrediction(optionId?: string): Promise<void> {
    const session = predictionSession;
    const predictionRun = predictionRunRef.current;
    if (!session || predictionBusy) return;
    logEvent('prediction.choose', { scene: currentSceneRef.current.id, concept: session.concept, option: optionId ?? 'direct' });
    setPredictionBusy(true);
    if (!optionId) schedulerRef.current.recordPrediction(true);
    try {
      const revealed = await revealPrediction(session.id, optionId);
      if (!predictionRun || !isRunSnapshotCurrent(predictionRun.snapshot)) {
        predictionRunRef.current = null;
        setPredictionSession(null);
        setOutputBlurred(false);
        return;
      }
      if (revealed.hit !== null) observerRef.current?.recordPrediction(session.concept, revealed.hit);
      syncObserver();
      useProgressStore.getState().recordLearningEvent('prediction_result', { concept: session.concept, hit: revealed.hit === true });
      setPredictionSession(null);
      setOutputBlurred(false);
      setMessage(revealed.hit === true
        ? 'قرأت السطر كما يقرؤه الحاسوب! توقعك طابق الناتج الفعلي.'
        : 'ممتع! كنت تتوقع شيئاً آخر؛ لنرَ معاً ما الذي فعله هذا السطر في الناتج.');
      setEmotion(revealed.hit === true ? 'proud' : 'thinking');
      runningRef.current = true;
      setRunning(true);
      const ready = await prepareBehavioralResults(predictionRun.snapshot, revealed.result);
      if (!ready || !isRunSnapshotCurrent(predictionRun.snapshot)) {
        if (predictionRun.generation === runGenerationRef.current) {
          runningRef.current = false;
          setRunning(false);
        }
        predictionRunRef.current = null;
        return;
      }
      completeExecution(revealed.result, predictionRun.snapshot.stdin, predictionRun.code, predictionRun.generation, predictionRun.snapshot);
      predictionRunRef.current = null;
    } finally {
      setPredictionBusy(false);
    }
  }

  function startBugHunt(bugId: string): void {
    const bug = bugBank.find((entry) => entry.id === bugId);
    if (!bug || !mutationQueueRef.current) {
      setMessage('تعذّر تحميل جولة الخطأ الخاصة بهذا الدرس. سنتجاوزها بأمان دون استخدام خطأ من تحدٍّ آخر.', 'empathetic', 'diagnostic');
      useProgressStore.getState().recordLearningEvent('bug_bank_unavailable', { challenge: activeChallenge.id, bug: bugId });
      window.setTimeout(() => engineRef.current?.notifyBugHunt(), 0);
      return;
    }
    logEvent('bug_hunt.start', { scene: currentSceneRef.current.id, bug: bugId, level: bug.level });
    bugOriginalCodeRef.current = codeRef.current;
    bugStartedRef.current = Date.now();
    if (bug.stdin !== undefined) {
      stdinRef.current = bug.stdin;
      setStdin(bug.stdin);
    }
    const state: BugHuntState = {
      id: bug.id, title: bug.title, expectedOutput: bug.expectedOutput,
      phase: 'find', hint: '', hintLevel: 0, foundCount: 0,
    };
    activeBugRef.current = state;
    setActiveBug(state);
    setTargetView(bug.expectedOutput, 'هدف جولة الخطأ');
    editorRef.current?.setEditable(false);
    setEditorEditable(false);
    void mutationQueueRef.current.run(async () => editorRef.current?.setCode(bug.buggyCode, 'instant'));
    setMessage('سأعرض نسخة تدريبية من الكود فيها خطأ صغير. كودك السابق محفوظ ويمكنك استعادته بعد الجولة. اكتب رقم السطر الذي يحتاج إصلاحاً في حقل سؤال المعلم بالأسفل.');
    setEmotion('playful');
    useProgressStore.getState().recordLearningEvent('bug_started', { bug: bug.id });
  }

  useEffect(() => {
    if (!hydrated || !flagsLoaded) return;
    modelOnlyRef.current = teacherFlag('MODEL_ONLY') && !isScripted;
    const persistedState = useProgressStore.getState();
    const persistedResume = usableSession(persistedState.sessions?.[activeChallenge.id]
      ?? (persistedState.session?.challengeId === activeChallenge.id ? persistedState.session : undefined), isScripted);
    if (persistedResume) {
      initialSession.current = persistedResume;
      if (persistedResume.code !== codeRef.current) {
        codeRef.current = persistedResume.code;
        previousCodeRef.current = persistedResume.code;
        setCode(persistedResume.code);
        void editorRef.current?.setCode(persistedResume.code, 'instant');
      }
      progressRef.current = { sceneId: persistedResume.sceneId, stepIndex: persistedResume.stepIndex };
      setEditorEditable(!isReadOnlyScene(activeChallenge.scenes, persistedResume.sceneId));
      if (isFirstWordChallenge) {
        const unlocked = hasReachedFirstRun(activeChallenge.scenes, persistedResume.sceneId, persistedResume.stepIndex);
        runUnlockedRef.current = unlocked;
        setRunUnlocked(unlocked);
      }
    }
    const mutationQueue = new EditorMutationQueue(800);
    mutationQueueRef.current = mutationQueue;
    const host: SceneEngineHost = {
      getContext: (eventResult?: ExecutionResult) => {
        const latest = eventResult ?? resultRef.current;
        const behavioralResults = currentRunCheckResults(
          runCheckResultsRef.current,
          captureRunSnapshot(codeRef.current, runGenerationRef.current, stdinRef.current),
        );
        const behavioralChecks = findBehavioralChecks(waitingRef.current?.check);
        const primaryAccepted = behavioralChecks.length === 0 || behavioralChecks.every((condition) =>
          behavioralResults?.byCondition[behavioralConditionKey(condition)]?.primaryRunPassed === true);
        const acceptedResult = latest && !primaryAccepted ? { ...latest, ok: false } : latest;
        return {
          code: codeRef.current,
          initialCode: activeChallenge.starterCode,
          output: latest?.stdout ?? '',
          result: acceptedResult ?? undefined,
          input: stdinRef.current,
          inputCount: stdinRef.current.split('\n').filter((line) => line.trim()).length,
          expectedOutput: expectedOutputRef.current,
          errorId: lastErrorRef.current?.error_id,
          customTestResults: behavioralResults?.customTestResults,
          referenceOutputs: behavioralResults?.referenceOutputs,
          behavioralResultsByCondition: behavioralResults?.byCondition,
          mistakeId: expectedOutputRef.current && latest?.ok
            ? detectTriangleMistake(codeRef.current, latest.stdout, expectedOutputRef.current) ?? undefined
            : undefined,
        };
      },
      prepareSay: (text: string) => prepareTeacherNarration(interpolateTeacherText(text)),
      say: (text: string, nextEmotion?: Emotion) => {
        const interpolated = interpolateTeacherText(text);
        if (waitingRef.current?.hints?.includes(text)) hintsRef.current += 1;
        return setMessage(interpolated, nextEmotion);
      },
      setEmotion,
      spotlight: (target) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'spotlight', target });
        setSpotlight(target);
      },
      highlightRange: (range: Parameters<CodeEditorHandle['highlightRange']>[0]) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'highlight_range', range });
        setOutputHighlighted(false);
        editorRef.current?.highlightRange(range);
      },
      highlightRanges: (ranges, style) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'highlight_ranges', ranges, style });
        setOutputHighlighted(false);
        editorRef.current?.highlightRanges(ranges, style);
      },
      highlightTexts: (anchors) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'highlight_texts', anchors });
        setOutputHighlighted(false);
        editorRef.current?.highlightTexts(anchors);
      },
      highlightText: (anchor: string, line?: number, style?: 'glow' | 'soft' | 'error') => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'highlight_text', anchor, line, style });
        setOutputHighlighted(false);
        editorRef.current?.highlightText(anchor, line, style);
      },
      highlightOutput: () => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'highlight_output' });
        editorRef.current?.clearHighlights();
        setOutputHighlighted(true);
      },
      clearHighlights: () => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'clear_highlights' });
        editorRef.current?.clearHighlights();
        setOutputHighlighted(false);
      },
      blur: (target: 'editor' | 'output', range?: Parameters<CodeEditorHandle['blur']>[0]) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'blur', target, range });
        if (target === 'editor') editorRef.current?.blur(range);
        else setOutputBlurred(true);
      },
      unblur: (target: 'editor' | 'output') => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'unblur', target });
        if (target === 'editor') editorRef.current?.unblur();
        else setOutputBlurred(false);
      },
      annotate: (range: Parameters<CodeEditorHandle['annotate']>[0], label: string) => {
        logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'annotate', range, label });
        editorRef.current?.annotate(range, label);
      },
      setCode: async (nextCode: string, mode: 'instant' | 'typewriter', options?: { keepOutput?: boolean }) => {
        const resolved = nextCode === '{{triangle_starter}}' ? triangleStarterCode() : nextCode;
        const previousKeep = keepOutputOnTeacherEditRef.current;
        if (options?.keepOutput) keepOutputOnTeacherEditRef.current = true;
        logEvent('teacher.set_code', { scene: currentSceneRef.current.id, mode, code: resolved });
        try {
          await mutationQueue.run(async () => { await editorRef.current?.setCode(resolved, mode); });
        } finally {
          keepOutputOnTeacherEditRef.current = previousKeep;
        }
      },
      editRange: (range: Parameters<CodeEditorHandle['editRange']>[0], text: string) => {
        return mutationQueue.run(async () => editorRef.current?.editRange(range, text, 'typewriter'));
      },
      insertAt: (line: number, text: string) => {
        return mutationQueue.run(async () => editorRef.current?.insertAt(line, text, 'typewriter'));
      },
      insertBefore: (anchor: string, text: string) => {
        return mutationQueue.run(async () => {
          const line = codeRef.current.split('\n').findIndex((item) => item.includes(anchor)) + 1;
          if (line) await editorRef.current?.insertAt(line, text, 'typewriter');
        });
      },
      deleteRange: (range: Parameters<CodeEditorHandle['deleteRange']>[0]) => {
        return mutationQueue.run(async () => editorRef.current?.deleteRange(range, 'typewriter'));
      },
      clearCode: () => {
        return mutationQueue.run(async () => editorRef.current?.setCode('', 'typewriter'));
      },
      snapshot: (id: string) => snapshotsRef.current.set(id, codeRef.current),
      restoreCode: (id: string) => {
        const snapshot = snapshotsRef.current.get(id);
        if (snapshot !== undefined) void mutationQueue.run(async () => { await editorRef.current?.setCode(snapshot, 'typewriter'); });
      },
      setEditable: (editable: boolean) => {
        setEditorEditable(editable);
        editorRef.current?.setEditable(editable && !lessonActionsLockedNow());
      },
      lockRanges: (ranges: Parameters<CodeEditorHandle['lockRanges']>[0]) => editorRef.current?.lockRanges(ranges),
      unlockRanges: () => editorRef.current?.unlockRanges(),
      run: (autoInput?: string) => runCodeRef.current(autoInput, false, true),
      teacherDemo: async (demoCode: string) => {
        if (runningRef.current) return;
        const resolved = demoCode === '{{triangle_solution}}' ? triangleSolutionCode() : demoCode;
        if (demoBackupRef.current === null) demoBackupRef.current = codeRef.current;
        setEditorEditable(false);
        editorRef.current?.blur();
        logEvent('teacher.demo', { action: 'teacher_demo', scene: currentSceneRef.current.id, length: resolved.length });
        await mutationQueue.run(async () => { await editorRef.current?.setCode(resolved, 'instant'); });
        if ((worldId === 'python' ? /\binput\s*\(/ : /\bcin\b|\bscanf\s*\(|\bgetline\s*\(/).test(resolved)) {
          teacherDemoRunningRef.current = true;
          stdinRef.current = '';
          setStdin('');
          try {
            await runCodeRef.current(undefined, true, true);
          } finally {
            teacherDemoRunningRef.current = false;
          }
        } else {
          await runDemoCode();
        }
        demoBackupRef.current = null;
      },
      showReferenceOutput: (request) => {
        const code = request.code === '{{triangle_solution}}' ? triangleSolutionCode() : request.code;
        if (request.expectedOutput !== undefined) {
          expectedOutputRef.current = request.expectedOutput;
          setExpectedOutput(request.expectedOutput);
        }
        setReferenceOutput({ ...request, code });
        logEvent('teacher.reference_output', { scene: currentSceneRef.current.id, label: request.label, length: code.length });
      },
      onSceneChange: (scene: Scene, index: number) => {
        prepareScene(scene);
        editorRef.current?.unblur();
        setOutputBlurred(false);
        if (scene.id === 'tour' && showWelcomeRef.current) {
          localStorage.setItem(scopedStorageKey('codeplay-welcome-seen'), 'true');
          showWelcomeRef.current = false;
        }
        setStage(isCppFirstWord ? stageForScene(scene.id) : index + 1);
        setSceneTitle(scene.title ?? '');
        setSceneVersion((version) => version + 1);
      },
      onWaiting: updateWaiting,
      onChoices: setChoices,
      onCelebrate: (level: 'small' | 'medium' | 'high') => setCelebration((current) => ({ key: current.key + 1, level })),
      onConcept: (id: string) => { logEvent('concept.learned', { concept: id, scene: currentSceneRef.current.id }); useProgressStore.getState().learnConcept(id); },
      onStars: () => {},
      onComplete: () => {
        const stars = useProgressStore.getState().completeChallenge(
          activeChallenge.id,
          hintsRef.current,
          attemptsRef.current,
          resultRef.current?.stdout ?? '',
        );
        logEvent('challenge.complete', { challenge: activeChallenge.id, stars, hints: hintsRef.current, attempts: attemptsRef.current });
        setCompletionStars(stars);
      },
      onError: (error: string) => {
        logEvent('scene.error', { scene: currentSceneRef.current.id, error });
        setMessage(error, 'empathetic', 'diagnostic');
        setEmotion('empathetic');
      },
      onProgress: (sceneId: string, stepIndex: number) => {
        progressRef.current = { sceneId, stepIndex };
        logEvent('scene.progress', { challenge: activeChallenge.id, scene: sceneId, step: stepIndex });
        useProgressStore.getState().saveSession({
          challengeId: activeChallenge.id,
          sceneId,
          stepIndex,
          code: codeRef.current,
          message: messageRef.current,
          emotion: emotionRef.current,
        });
      },
      isTeacherReading: () => teacherReadingRef.current,
      stepThrough: async (speed = 350) => {
        const lineCount = codeRef.current.split('\n').length;
        for (let line = 1; line <= lineCount; line += 1) {
          editorRef.current?.highlightRange({ line, from: 1, to: 1, style: 'glow' });
          await new Promise((resolve) => window.setTimeout(resolve, speed));
        }
      },
      showVariables: (vars) => setTargetView(vars.map((item) => `${item.name} = ${item.value}`).join('\n'), 'قيم المتغيرات', false),
      showDiagram: (type) => logEvent('teacher.visual', { scene: currentSceneRef.current.id, action: 'diagram', type }),
      injectBug: async (_range, bug) => { await mutationQueue.run(async () => editorRef.current?.setCode(bug, 'instant')); },
      splitView: (_layout, otherCode) => setTargetView(otherCode, 'كود للمقارنة', false),
      diffOutput: (expectedOutput) => setTargetView(expectedOutput ?? expectedOutputRef.current, 'الفرق عن الهدف'),
      showTarget: (output, label) => setTargetView(output ?? currentTriangleVariant().output, label),
      explainError: (errorId, level) => {
        setMessage(level === 1 ? `قرأنا الخطأ ${errorId}. أين تتوقع أن يكون موضعه؟` : 'أضئت الموضع الدقيق. قارنه بما تعلمناه عن نهاية الأوامر.');
        setEmotion('empathetic');
      },
      ghostCode: (range, text) => offerGhost(range, text),
      suggestFix: (range, text, requiresConsent) => {
        if (requiresConsent) offerGhost(range, text);
        else void mutationQueue.run(() => editorRef.current?.editRange(range, text, 'typewriter'));
      },
      revealHint: (level) => {
        if (hasCurrentCodeProblem()) {
          // Director/scene hints are stale when the editor already has a known
          // problem. Answer from that source instead; never request another director run here.
          tryLocalCodeAnswer('اشرح الخطأ الحالي في الكود وحدد موضعه وخطوتي التالية.');
          return;
        }
        const hints = waitingRef.current?.hints ?? [];
        const hint = hints[Math.min(level, Math.max(0, hints.length - 1))];
        if (hint) { hintsRef.current += 1; setMessage(hint, 'encouraging', 'diagnostic'); }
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
      askInterests: () => {},
      quickCheck: (questionId) => {
        let question: QuickCheckQuestion | undefined;
        if (questionId === 'adaptive') {
          const selected = selectAdaptiveQuestion(
            questionBank,
            observerRef.current!.getState().card,
            useProgressStore.getState().learningEvents as unknown as AdaptiveEvent[],
            activeChallenge.id,
          );
          question = selected?.question;
        } else {
          question = questionBank.find((item) => item.id === questionId);
        }
        // A missing reference must skip the optional warmup, never substitute an
        // unrelated first question that hides the broken link.
        if (!question) return [];
        // في المشاهد المكتوبة يظهر برنامج المحرر كاملاً داخل السؤال؛ و`code: ''` في البنك يعني سؤالاً لا يحتاج كوداً.
        setQuickCheck(isScripted ? { ...question, code: question.code ?? codeRef.current.trimEnd() } : question);
        setEmotion('thinking');
        useProgressStore.getState().recordLearningEvent('quick_check_shown', { question: question.id });
        return question.options.map((option) => ({ id: option.id, label: option.label }));
      },
      startBugHunt: (bugId) => startBugHunt(bugId),
    };

    if (modelOnlyRef.current) {
      const modelScene: Scene = {
        id: 'model',
        title: activeChallenge.title,
        goal: activeChallenge.description ?? activeChallenge.learn ?? activeChallenge.title,
        steps: [],
        allowed_tools: [],
      };
      currentSceneRef.current = modelScene;
      engineRef.current = undefined;
      waitingRef.current = null;
      setWaiting(null);
      setChoices([]);
      setSpotlight(null);
      editorRef.current?.clearHighlights();
      setOutputHighlighted(false);
      setOutputBlurred(false);
      setReferenceOutput(null);
      setActiveBug(null);
      setHelpOffer(null);
      setPredictionSession(null);
      setCompletionStars(null);
      setExpectedOutput(undefined);
      expectedOutputRef.current = undefined;
      runCheckResultsRef.current = null;
      setSceneTitle(activeChallenge.title);
      setSceneVersion((version) => version + 1);
      if (stageRef.current <= 1) setStage(1);
      if (isFirstWordChallenge) {
        runUnlockedRef.current = true;
        setRunUnlocked(true);
      }
      setEditorEditable(true);
      editorRef.current?.setEditable(true);
      const resume = persistedResume ?? initialSession.current;
      // جلسة قديمة للدرس الأول بلا سجل مراحل تبدأ من جديد.
      const savedLesson = resume?.model?.lesson as unknown as { v?: number; lesson?: string } | undefined;
      const validSavedLesson = isCppFirstWord ? savedLesson?.v === 3 : isCppVariables ? savedLesson?.v === 1 && savedLesson.lesson === 'variables' : true;
      const resumeModel = resume?.sceneId === 'model' && (!isManagedLesson || validSavedLesson) ? resume : undefined;
      lessonRef.current = (resumeModel?.model?.lesson as LessonProgress | VariablesProgress | undefined) ?? null;
      if (isManagedLesson && lessonRef.current) {
        runUnlockedRef.current = managedRunAllowed(lessonRef.current);
        setRunUnlocked(runUnlockedRef.current);
        setLessonPointers(isCppFirstWord ? pointersFor(lessonRef.current as LessonProgress) : []);
      }
      if (resumeModel) {
        const saved = resumeModel.model;
        modelTurnCountRef.current = Math.max(0, resumeModel.stepIndex ?? 0);
        modelTourStepRef.current = typeof saved?.tourStep === 'number'
          ? Math.max(0, Math.min(5, saved.tourStep))
          : Math.max(0, Math.min(5, (resumeModel.stepIndex ?? 1) - 1));
        attemptsRef.current = Math.max(0, saved?.attempts ?? 0);
        modelHistoryRef.current = Array.isArray(saved?.history)
          ? saved.history.filter((entry): entry is { role: 'teacher' | 'student'; text: string } => (
            Boolean(entry) && (entry.role === 'teacher' || entry.role === 'student') && typeof entry.text === 'string'
          )).slice(-14)
          : [];
        lastModelActionsRef.current = Array.isArray(saved?.lastActions) ? saved.lastActions.slice(-8) : [];
        progressRef.current = { sceneId: 'model', stepIndex: modelTurnCountRef.current };
        if (typeof saved?.stage === 'number' && saved.stage >= 1) {
          stageRef.current = saved.stage;
          setStage(saved.stage);
        }
        modelNextReadyRef.current = saved?.nextReady === true;
        setModelNextReady(saved?.nextReady === true);
        emotionRef.current = resumeModel.emotion ?? 'encouraging';
        messageRef.current = resumeModel.message ?? '';
        if (resumeModel.message) {
          setRawMessage(resumeModel.message);
          setEmotion(emotionRef.current);
        }
        logEvent('challenge.start', { challenge: activeChallenge.id, title: activeChallenge.title, scene: 'model', restored: true, modelOnly: true, resumedTurn: modelTurnCountRef.current, tourStep: modelTourStepRef.current });
        useProgressStore.getState().recordActivity();
      } else {
        modelHistoryRef.current = [];
        modelTurnCountRef.current = 0;
        modelTourStepRef.current = 0;
        attemptsRef.current = 0;
        lastModelActionsRef.current = [];
        modelNextReadyRef.current = false;
        setModelNextReady(false);
        logEvent('challenge.start', { challenge: activeChallenge.id, title: activeChallenge.title, scene: 'model', restored: false, modelOnly: true });
        useProgressStore.getState().recordActivity();
        void runModelTurn('start').catch(() => undefined);
      }
      return () => {
        executionCoordinatorRef.current?.cancel();
        mutationQueue.destroy();
        engineRef.current = undefined;
        mutationQueueRef.current = undefined;
      };
    }

    const engine = new SceneEngine(activeChallenge.scenes, host);
    engineRef.current = engine;
    const savedSceneId = persistedResume?.sceneId ?? initialSession.current?.sceneId ?? activeChallenge.scenes[0].id;
    const sceneExists = activeChallenge.scenes.some((scene) => scene.id === savedSceneId);
    const startSceneId = sceneExists ? savedSceneId : activeChallenge.scenes[0].id;
    const startStep = sceneExists ? persistedResume?.stepIndex ?? initialSession.current?.stepIndex ?? 0 : 0;
    logEvent('challenge.start', {
      challenge: activeChallenge.id,
      title: activeChallenge.title,
      scene: startSceneId,
      restored: Boolean(persistedResume || initialSession.current),
    });
    useProgressStore.getState().recordActivity();
    const resume = persistedResume ?? initialSession.current;
    if (resume && !messageRef.current) {
      const restoredScene = activeChallenge.scenes.find((scene) => scene.id === startSceneId);
      const restored = (resume.message?.trim()
        ? { text: resume.message, emotion: resume.emotion }
        : null) ?? (restoredScene ? lastTeacherText(restoredScene, startStep) : null);
      if (restored) {
        messageRef.current = restored.text;
        emotionRef.current = restored.emotion ?? 'encouraging';
        setRawMessage(restored.text);
        setEmotion(emotionRef.current);
      }
    }
    engine.start(startSceneId, false, startStep);
    if (persistedResume || initialSession.current) setNotice(ar.restored);
    return () => {
      executionCoordinatorRef.current?.cancel();
      engine.destroy();
      mutationQueue.destroy();
      engineRef.current = undefined;
      mutationQueueRef.current = undefined;
    };
  }, [updateWaiting, hydrated, flagsLoaded]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const idleSec = (Date.now() - lastActivityRef.current) / 1000;
      observerRef.current?.recordIdle(idleSec);

    }, 5_000);
    return () => window.clearInterval(timer);
  }, [running, studentTyping]);

  useEffect(() => () => {
    if (typingTimerRef.current !== undefined) window.clearTimeout(typingTimerRef.current);
    if (sessionSaveTimerRef.current !== undefined) window.clearTimeout(sessionSaveTimerRef.current);
    if (earlyRunTimerRef.current !== undefined) window.clearTimeout(earlyRunTimerRef.current);
  }, []);

  const jumpingRef = useRef(false);

  const persistSessionNow = useCallback((nextCode = codeRef.current) => {
    // أثناء تخطي المدقق لا نكتب الحالة القديمة فوق المشهد المختار.
    if (jumpingRef.current) return;
    if (useProgressStore.getState().completions[activeChallenge.id]) return;
    const scene = currentSceneRef.current;
    const progress = modelOnlyRef.current
      ? modelTurnCountRef.current
      : progressRef.current.sceneId === scene.id ? progressRef.current.stepIndex : 0;
    useProgressStore.getState().saveSession({
      challengeId: activeChallenge.id,
      sceneId: modelOnlyRef.current ? 'model' : scene.id,
      stepIndex: progress,
      code: typingTargetRef.current ?? nextCode,
      message: messageRef.current,
      emotion: emotionRef.current,
      ...(modelOnlyRef.current ? {
        model: {
          tourStep: modelTourStepRef.current,
          attempts: attemptsRef.current,
          stage: stageRef.current,
          nextReady: modelNextReadyRef.current,
        ...(lessonRef.current ? { lesson: lessonRef.current as LessonProgress } : {}),
          history: modelHistoryRef.current.map((entry) => ({ role: entry.role, text: entry.text })),
          lastActions: lastModelActionsRef.current,
        },
      } : {}),
    });
  }, [activeChallenge.id]);

  const exitLesson = useCallback(() => {
    if (sessionSaveTimerRef.current !== undefined) {
      window.clearTimeout(sessionSaveTimerRef.current);
      sessionSaveTimerRef.current = undefined;
    }
    persistSessionNow();
    onExit();
  }, [onExit, persistSessionNow]);

  const scheduleSessionSave = useCallback((nextCode: string) => {
    if (sessionSaveTimerRef.current !== undefined) window.clearTimeout(sessionSaveTimerRef.current);
    sessionSaveTimerRef.current = window.setTimeout(() => {
      sessionSaveTimerRef.current = undefined;
      persistSessionNow(nextCode);
    }, 300);
  }, [persistSessionNow]);

  useEffect(() => {
    messageRef.current = message;
    emotionRef.current = emotion;
  }, [message, emotion]);

  useEffect(() => {
    if (!hydrated || !message) return;
    const timer = window.setTimeout(() => persistSessionNow(), 300);
    return () => window.clearTimeout(timer);
  }, [emotion, hydrated, message, persistSessionNow]);

  useEffect(() => {
    const handlePageHide = () => {
      if (sessionSaveTimerRef.current !== undefined) {
        window.clearTimeout(sessionSaveTimerRef.current);
        sessionSaveTimerRef.current = undefined;
      }
      persistSessionNow();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [persistSessionNow]);

  const handleCodeChange = useCallback((nextCode: string, source: 'student' | 'teacher' = 'student') => {
    const changed = nextCode !== codeRef.current;
    const keepOutput = source === 'teacher' && keepOutputOnTeacherEditRef.current;
    if (changed) archiveEvent('code.snapshot', { source, code: nextCode });
    previousCodeRef.current = codeRef.current;
    codeRef.current = nextCode;
    setCode(nextCode);
    if (changed) {
      scheduleSessionSave(nextCode);
      if (source === 'student') setHelpOffer(null);
    }
    if (changed && !keepOutput) {
      invalidateExecution();
      resultRef.current = null;
      codeAtLastRunRef.current = null;
      setOutputBlurred(false);
      setPredictionSession(null);
      predictionRunRef.current = null;
      if (activeBugRef.current || currentSceneRef.current.id.includes('bug')) setTargetView(undefined, '', false);
    }
    if (changed && !keepOutput && runningRef.current) {
      invalidateExecution();
      resultRef.current = null;
      codeAtLastRunRef.current = null;
      setOutputBlurred(false);
    } else if (changed && keepOutput && runningRef.current) {
      invalidateExecution();
    } else if (changed) {
      runGenerationRef.current += 1;
    }
    lastActivityRef.current = Date.now();
  }, []);

  const handleStudentEdit = useCallback((change?: { inserted: number; deleted: number }) => {
    studentEditSeqRef.current += 1;
    logEvent('editor.student_edit', { ...(change ?? { inserted: 0, deleted: 0 }), scene: currentSceneRef.current.id });
    setOutputHighlighted(false);
    if (ghostRef.current) clearGhost();
    lastErrorRef.current = null;
    if (lessonActionsLockedNow()) return;
    mutationQueueRef.current?.notifyStudentEdit();
    engineRef.current?.notifyEdit();
    observerRef.current?.recordEdit(change ?? { inserted: 1, deleted: 0 });
    lastActivityRef.current = Date.now();
    setStudentTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setStudentTyping(false), 900);
  }, []);

  const handleSelectionChange = useCallback((selection: EditorSelection) => {
    selectionRef.current = selection;
  }, []);

  const handleLineSelect = useCallback((line: number) => {
    lastActivityRef.current = Date.now();
    logEvent('line.selected', { scene: currentSceneRef.current.id, line });
    const bug = activeBugRef.current;
    if (bug) {
      if (bug.phase === 'fix') {
        setMessage('الموضع محدد. أصلحه في المحرر ثم شغّل لنرى الناتج.');
        return;
      }
      if (line === currentLineRange(bug).line) {
        completeBugHunt(line);
      } else {
        const entry = bugBank.find((item) => item.id === bug.id);
        const hintIndex = Math.min(bug.hintLevel, Math.max(0, (entry?.hints.length ?? 1) - 1));
        const hint = entry?.hints[hintIndex] ?? 'قارن هذا السطر بالهدف وابحث عن أمر لا يكتمل كما تعلمت.';
        const next = { ...bug, selectedLine: line, hint, hintLevel: Math.min(4, bug.hintLevel + 1) };
        activeBugRef.current = next;
        setActiveBug(next);
        setMessage(`اخترت السطر ${line}؛ ليس هذا السطر موضع الخطأ. ${hint}`);
        setEmotion('encouraging');
      }
      return;
    }
  }, []);

  // تخطي المشاهد للمدققين المسجلين فقط، لا للزوار.
  const modelTargets = !modelOnlyRef.current ? null
    : isCppFirstWord ? firstWordJumpTargets() : isCppVariables ? variablesJumpTargets() : null;
  const jumpLabels = !flagsLoaded || !activeReviewerId() ? []
    : modelTargets ? modelTargets.map((target) => target.label)
      : modelOnlyRef.current ? []
        : activeChallenge.scenes.map((scene, index) => `${index + 1}. ${scene.title}`);

  const jumpToScene = (index: number) => {
    jumpingRef.current = true;
    if (sessionSaveTimerRef.current !== undefined) window.clearTimeout(sessionSaveTimerRef.current);
    modelTurnGenerationRef.current += 1;
    engineRef.current?.destroy();
    logEvent('reviewer.scene_jump', { challenge: activeChallenge.id, index });
    const save = useProgressStore.getState().saveSession;
    if (modelTargets) {
      const target = modelTargets[index];
      save({
        challengeId: activeChallenge.id,
        sceneId: 'model',
        stepIndex: 1,
        code: target.code,
        message: target.message,
        emotion: 'encouraging',
        model: {
          tourStep: 5, attempts: 0, stage: target.stage, nextReady: target.nextReady,
          lesson: target.progress as LessonProgress, history: [], lastActions: [],
        },
      });
    } else {
      // الكود كما يكون عند بلوغ المشهد: آخر كود كتبه المعلم قبله.
      let code = activeChallenge.starterCode;
      activeChallenge.scenes.slice(0, index).forEach((scene) => scene.steps.forEach((step) => {
        if ('set_code' in step) code = step.set_code.code;
      }));
      save({ challengeId: activeChallenge.id, sceneId: activeChallenge.scenes[index].id, stepIndex: 0, code, message: '', emotion: 'welcome' });
    }
    window.location.reload();
  };

  const handleRunShortcut = useCallback(() => {
    if (isRunGated && !runUnlockedRef.current) {
      runBlockedRef.current();
      return;
    }
    void runCode();
  }, [isFirstWordChallenge, runCode]);

  const handleStdin = (value: string) => {
    if (lessonActionsLockedNow()) return;
    if (awaitingInputRef.current) {
      interactiveInputRef.current = value;
      setInteractiveInput(value);
    } else {
      stdinRef.current = value;
      setStdin(value);
    }
  };

  const handleInteractiveSubmit = () => submitInteractiveValue(interactiveInputRef.current);

  const resetCode = async () => {
    if (runningRef.current || teacherTypingRef.current || lessonActionsLockedNow()) return;
    await editorRef.current?.setCode(lessonRef.current?.baseCode ?? activeChallenge.starterCode, 'instant');
    editorRef.current?.unlockRanges();
    editorRef.current?.unblur();
    editorRef.current?.clearHighlights();
    resultRef.current = null;
    codeAtLastRunRef.current = null;
    lastErrorRef.current = null;
    setNotice(ar.codeRestored);
  };

  function freshExecutionResult(): ExecutionResult | undefined {
    return codeAtLastRunRef.current === codeRef.current ? resultRef.current ?? undefined : undefined;
  }

  function tryLocalCodeAnswer(question: string): boolean {
    if (worldId === 'python') return false;
    const answer = answerCodeQuestion(question, codeRef.current);
    editorRef.current?.clearHighlights();
    setOutputHighlighted(false);
    if (!answer) return false;
    setMessage(answer.message, answer.emotion ?? 'encouraging', 'diagnostic');
    setEmotion(answer.emotion ?? 'encouraging');
    if (answer.highlight) editorRef.current?.highlightRange(answer.highlight);
    return true;
  }

  function hasCurrentCodeProblem(): boolean {
    return freshExecutionResult()?.ok === false || (worldId !== 'python' && inspectCode(codeRef.current).length > 0);
  }

  function tryLessonHelp(question: string): boolean {
    if (activeChallenge.id !== 'python-invoice') return false;
    const sceneId = currentSceneRef.current.id;
    // خطأ تشغيل غير متوقع يشرحه مسار الأخطاء، لا الشرح العام للمشهد.
    if (sceneId !== 'py-error' && freshExecutionResult()?.ok === false) return false;
    const text = lessonHelp(sceneId, codeRef.current, question, waitingRef.current);
    if (!text) return false;
    setMessage(text);
    setEmotion('encouraging');
    return true;
  }

  const READING = 'لحظة، أقرأ ما كتبته.';

  function diagnoseStudent(code: string, run: ExecutionResult, wait: WaitSpec, attempt: number) {
    const done = currentSceneRef.current.steps.slice(0, engineRef.current?.currentStepIndex ?? 0);
    const starter = done.reduce((last, step) => ('set_code' in step ? step.set_code.code : last), '');
    return diagnoseLesson({ code, starter, stdout: run.stdout, stderr: run.stderr, ran: run.ok, check: wait.check, hints: wait.hints ?? [], attempt });
  }

  /** درس الفاتورة: رد من المعلم الذكي يرى المشهد والكود والناتج وما شُخّص بيقين. */
  async function askLessonCoach(mode: 'mistake' | 'question', question: string, fallback: string, attempt = 0): Promise<void> {
    if (mode === 'mistake') void setMessage(READING, 'thinking', 'diagnostic');
    await explainStep(question || 'أخطأتُ، ساعدني.', mode, fallback, attempt);
  }

  /** زر «لم أفهم»: يرسل للنموذج سياق الدرس والمشهد والخطوة كاملاً، ولا يغيّر موضع الطالب في الدرس. */
  async function explainStep(question = 'لم أفهم', mode: 'confused' | 'mistake' | 'question' = 'confused', fallback = '', attempt = 0): Promise<void> {
    if (explainRef.current.busy) {
      if (fallback) void setMessage(fallback, 'encouraging', 'diagnostic');
      return;
    }
    const scene = currentSceneRef.current;
    const key = `${activeChallenge.id}:${scene.id}`;
    // إن كانت الرسالة الظاهرة شرحاً سابقاً، نبقى على رسالة الدرس الأصلية.
    const repeat = explainRef.current.key === key && explainRef.current.answer === messageRef.current;
    const current = repeat ? explainRef.current.current : messageRef.current;
    const history = explainRef.current.key === key ? explainRef.current.history : [];
    const times = repeat ? explainRef.current.times + 1 : 1;
    const wait = waitingRef.current;
    const code = codeRef.current;
    const run = freshExecutionResult();
    const misses = missedHintRef.current.wait === wait ? missedHintRef.current.count : 0;
    const diagnosis = activeChallenge.id === 'python-invoice' && run && wait?.event === 'run'
      ? diagnoseStudent(code, run, wait, Math.max(1, misses)) : undefined;
    const facts = diagnosis ? [diagnosis.expected === undefined ? '' : `الناتج المطلوب:\n${diagnosis.expected}`, diagnosis.certain ? diagnosis.message : '', run?.ok ? 'ما كتبه الطالب بين علامتي التنصيص مقبول كما هو: لا تذكره ولا تطلب تعديل حرف أو ترقيم فيه.' : ''].filter(Boolean).join('\n') : '';
    // الحل الكامل للمهمة الأخيرة لا يُكشف قبل المحاولة الثالثة.
    const protect = scene.id === 'py-invoice' && misses < 3 ? ['price * count', 'paid - total'] : [];
    explainRef.current = { ...explainRef.current, busy: true };
    setChatBusy(true);
    let answer = '';
    try {
      const response = await fetch('/api/teacher/clarify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          language: worldId,
          lesson: `${activeChallenge.title}: ${activeChallenge.learn}`,
          scenes: activeChallenge.scenes.map((item, index) => `${index + 1}. ${item.title}`).join('\n'),
          scene: `${scene.title}: ${scene.goal}`,
          script: scene.steps.map((step) => ('say' in step ? step.say : '')).filter(Boolean).join('\n---\n'),
          current,
          required: wait ? JSON.stringify(wait) : '',
          question,
          times,
          mode,
          attempt: attempt || misses,
          facts,
          history,
          protect,
          code,
          output: run ? `${run.stdout}\n${run.stderr}` : '',
        }),
      });
      if (response.ok) answer = String(((await response.json()) as { answer?: string }).answer ?? '').trim();
    } catch {
      answer = '';
    }
    setChatBusy(false);
    // انتقل الطالب أو عدّل الكود أثناء الانتظار: لا نعرض شرحاً قديماً.
    const moved = currentSceneRef.current !== scene || waitingRef.current !== wait || codeRef.current !== code;
    // إن تعذر المعلم الذكي يبقى الطالب أمام شرح واضح لخطوته هو، في أي درس.
    const local = fallback || (diagnosis?.certain ? diagnosis.message : '') || stepHelp(scene, wait, lessonHelp(scene.id, code, question, wait) ?? lessonHelp(scene.id, code, 'لم أفهم', wait));
    const text = answer || local;
    explainRef.current = { busy: false, key, current, answer: text, times, history: [...history, `الطالب: ${question}\nعمرو: ${text}`].slice(-4) };
    if (moved) {
      // لا نترك «لحظة» معلقة على الشاشة إن تغيّر الكود أثناء الانتظار.
      if (mode === 'mistake' && messageRef.current === READING && local) void setMessage(local, 'encouraging', 'diagnostic');
      return;
    }
    if (!text) {
      requestSimplerHelp();
      return;
    }
    setMessage(text, 'encouraging', 'diagnostic');
    if (mode !== 'question' && diagnosis?.highlights.length) editorRef.current?.highlightTexts(diagnosis.highlights);
  }

  const requestSimplerHelp = () => {
    if (currentSceneRef.current.silent_coach) {
      void askSilentCoach(currentSceneRef.current.help_label ? 'ساعدني: ما خطوتي التالية؟' : 'لم أفهم، ساعدني دون أن تعطيني الحل.');
      return;
    }
    if (tryLessonHelp('لم أفهم')) return;
    if (modelOnlyRef.current && !teacherReadingRef.current) {
      hintsRef.current += 1;
      helpCountRef.current += 1;
      observerRef.current?.recordHelp();
      syncObserver();
      useProgressStore.getState().recordLearningEvent('help_requested', { count: helpCountRef.current, stage, modelOnly: true });
      void runModelTurn('help').catch(() => undefined);
      return;
    }
    const problem = hasCurrentCodeProblem();
    const helpQuestion = problem
      ? 'اشرح الخطأ الحالي في الكود بطريقة أبسط وحدد موضعه وخطوتي التالية.'
      : 'اشرح الكود الحالي والخطوة المطلوبة بطريقة أبسط.';
    hintsRef.current += 1;
    helpCountRef.current += 1;
    observerRef.current?.recordHelp();
    syncObserver();
    useProgressStore.getState().recordLearningEvent('help_requested', { count: helpCountRef.current, stage });
    if (tryLocalCodeAnswer(helpQuestion)) return;
    if (helpCountRef.current >= 3) {
      void askDirectorRef.current('exhausted_help', helpQuestion, true);
      return;
    }
    if (problem) {
      void askDirectorRef.current('help', helpQuestion, true);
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
    if (modelOnlyRef.current && lessonRef.current) {
      // الصحة يقررها الخادم؛ البطاقة لا تحمل مفتاح الإجابة.
      logEvent('quick_check.answer', { question: question.id, option: option.id });
      setQuickCheck(null);
      void runModelTurn('answer', { answer: { questionId: question.id, optionId: option.id } }).catch(() => undefined);
      return;
    }
    logEvent('quick_check.answer', { question: question.id, option: option.id, correct: option.correct === true, misconception: option.misconception_id });
    const correct = option.correct === true;
    observerRef.current?.recordMastery(question.concept, correct, option.misconception_id);
    syncObserver();
    useProgressStore.getState().recordLearningEvent('quick_check_answer', { question: question.id, correct, misconception: option.misconception_id ?? '' });
    setQuickCheck(null);
    if (modelOnlyRef.current) {
      void runModelTurn('answer', {
        question: `سؤالك: ${question.prompt}\nإجابتي: ${option.label}${correct ? ' (صحيحة)' : ' (غير صحيحة)'}`,
      }).catch(() => undefined);
      return;
    }
    setMessage(correct
      ? 'بالضبط. فهمك لهذه النقطة واضح، ونكمل من حيث توقفنا.'
      : option.explanation ?? 'هذا التصور شائع. دعنا ننظر إلى الجزء المضاء ونصححه بهدوء.');
    setEmotion(correct ? 'proud' : 'empathetic');
    if (!correct && question.type === 'tap_line') {
      editorRef.current?.highlightRange({ line: question.correctLine ?? 1, from: 1, to: 1, style: 'glow' });
    }
    // الدرس الرابع المكتوب: الإجابة الخاطئة تُشرح ثم يعيد الطالب المحاولة.
    if (!correct && activeChallenge.id === 'math') {
      const basePrompt = question.prompt.split('\n\n').at(-1)!;
      setQuickCheck({
        ...question,
        prompt: basePrompt,
        options: question.options.filter((item) => item.id !== option.id),
      });
      return;
    }
    if (!correct && (activeChallenge.id === 'conditions' || activeChallenge.id === 'python-invoice')) {
      // الطالب قرأ الشرح وضغط «حاول مرة أخرى»، فيعود السؤال فوراً.
      setQuickCheck({ ...question });
      return;
    }
    // أسئلة هذا الدرس تعود بعد الشرح إذا كانت الإجابة خاطئة
    if (!correct && activeChallenge.id === 'static-members') {
      const scene = currentSceneRef.current.id;
      window.setTimeout(() => { if (currentSceneRef.current.id === scene) setQuickCheck(question); }, 4_000);
      return;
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
    memoryRef.current = appendTeacherNote(activeChallenge.id, {
      sceneId: currentSceneRef.current.id,
      text: question,
      at: new Date().toISOString(),
    });
    const lineWaiting = activeBugRef.current?.phase === 'find';
    if (lineWaiting) {
      const line = Number(question.trim());
      const max = codeRef.current.split('\n').length;
      if (Number.isInteger(line) && line >= 1 && line <= max) {
        logEvent('line.input', { value: question, line, max, via: 'submit' });
        handleLineSelect(line);
        return;
      }
    }
    logEvent('student.question', { scene: currentSceneRef.current.id, question });
    recordReviewerQuestion(question, currentSceneRef.current.id);
    if (/(?:غيّر الأمثلة|غير الأمثلة|كفاية|أوقف التخصيص|اوقف التخصيص)/.test(question)) {
      personalizationEnabledRef.current = false;
      setSelectedInterests(['none']);
      useProgressStore.getState().setInterests(['none']);
      useProgressStore.getState().recordLearningEvent('interests_disabled');
      setMessage('أوقفت الأمثلة الشخصية. سنكمل بأمثلة محايدة، ويمكنك تغييرها من الملف لاحقاً.');
      setEmotion('happy');
      return;
    }
    if (/(لم\s*[أا]فهم|ما\s*فهمت|مش\s*فاهم|لا\s*[أا]فهم)/.test(question) && !currentSceneRef.current.silent_coach) {
      await explainStep(question);
      return;
    }
    // في درس الفاتورة يجيب المعلم الذكي بالسياق كله؛ الردود المحفوظة احتياط فقط.
    if (activeChallenge.id === 'python-invoice' && !currentSceneRef.current.silent_coach) {
      await askLessonCoach('question', question, '');
      return;
    }
    if (currentSceneRef.current.silent_coach) {
      await askSilentCoach(question);
      return;
    }
    if (modelOnlyRef.current) {
      await runModelTurn('question', { question }).catch(() => undefined);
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
    setTargetView(undefined, '', false);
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

  const focusEditor = useCallback(() => editorRef.current?.focus(), []);
  const interaction = useMemo(() => {
    if (predictionSession) return <PredictionCard session={predictionSession} busy={predictionBusy} onChoice={(id) => void choosePrediction(id)} onDirect={() => void choosePrediction()} onSkip={() => void choosePrediction()} />;
    if (quickCheck) return undefined;
    if (activeBug) return <BugHuntCard bug={activeBug} onHint={requestBugHint} onSkip={restoreBugCode} onRestore={restoreBugCode} />;
    if (bonusOffer) return (
      <section className="learning-card bonus-card" data-learning-card="bonus">
        <div className="learning-card-heading"><Star size={18} /><strong>تحدٍّ إضافي اختياري ★★★</strong></div>
        <p>يبدو أن المثلث العادي لم يستنفد فضولك. هل تجرّب معيّناً من النجوم؟ يمكنك تجاوزه دون أي أثر على تقدمك.</p>
        <div className="learning-card-actions"><button className="learning-primary" onClick={acceptBonus}>أقبل التحدي</button><button onClick={() => { setBonusOffer(false); bonusDoneRef.current = true; }}>أكمل الرحلة</button></div>
      </section>
    );
    return undefined;
  }, [predictionSession, predictionBusy, quickCheck, interestOpen, selectedInterests, activeBug, bonusOffer]);

  const lineAnswerMax = activeBug?.phase === 'find' ? code.split('\n').length : null;
  const showFinishReminder = finishReminder && waiting?.event === 'run' && Boolean(currentSceneRef.current.silent_coach) && !currentSceneRef.current.help_label;
  const chat = useMemo(() => (
    <>
      {showFinishReminder && <FinishReminder onOpen={() => setReminderSheetSignal((signal) => signal + 1)} />}
      <DirectorChat busy={chatBusy} onSend={sendQuestion} onEscape={focusEditor} lineMax={lineAnswerMax} onLine={handleLineSelect} />
    </>
  ), [showFinishReminder, chatBusy, focusEditor, lineAnswerMax, handleLineSelect]);

  const sceneExplanationLocked = isExplanationScene(currentSceneRef.current) || waiting?.event === 'next';
  const lessonActionsLocked = sceneExplanationLocked || (teacherReading && message !== watchMessageRef.current);
  const actionMode = waiting?.event === 'run' || waiting?.event === 'edit' || waiting?.event === 'program_input_finished';

  useEffect(() => {
    editorRef.current?.setEditable(editorEditable && !lessonActionsLocked);
  }, [editorEditable, lessonActionsLocked, sceneVersion]);

  // كل ما يظهر للطالب بنصه الكامل: البطاقات وخياراتها والرسائل والناتج.
  const shownRef = useRef<Record<string, string>>({});
  useEffect(() => {
    const view = { message, waiting, choices, quickCheck, pendingModelCard, predictionSession, activeBug, helpOffer, bonusOffer,
      interestOpen, selectedInterests, result, awaitingInput, referenceOutput, expectedOutput, spotlight, lessonPointers,
      lessonTaskLabel, editorEditable, teacherReading, outputBlurred, notice, completionStars };
    for (const [part, value] of Object.entries(view)) {
      const next = JSON.stringify(value ?? null);
      if (shownRef.current[part] === next) continue;
      shownRef.current[part] = next;
      archiveEvent(`screen.${part.toLowerCase()}`, { value });
    }
  });

  useEffect(() => {
    const scene = currentSceneRef.current;
    (window as unknown as { __CODEPLAY_CONTEXT__?: unknown }).__CODEPLAY_CONTEXT__ = {
      challenge: activeChallenge.id,
      challengeTitle: activeChallenge.title,
      scene: scene.id,
      sceneTitle: scene.title,
      sceneIndex: activeChallenge.scenes.findIndex((item) => item.id === scene.id) + 1,
      sceneTotal: activeChallenge.scenes.length,
      waiting: waiting?.event ?? null,
      teacherReading,
      editorEditable,
      lessonActionsLocked,
      canRun: !lessonActionsLocked && waiting?.event === 'run',
      predictionOpen: Boolean(predictionSession),
      quickCheck: quickCheck?.id ?? null,
      bugHunt: activeBug?.phase ?? null,
      message,
      expectedOutput: expectedOutputRef.current,
      code,
      spotlight,
    };
  }, [activeBug, activeChallenge, code, editorEditable, lessonActionsLocked, message, predictionSession, quickCheck, sceneVersion, spotlight, teacherReading, waiting]);
  const taskLabels: Record<number, string> = {
    2: 'شغّل الكود وشاهد أول نتيجة.',
    5: 'غيّر «مرحبا» إلى اسمك ثم شغّل.',
    6: 'غيّر الجزء المضيء ثم قارن النتيجة.',
    7: 'أضف سطراً ثانياً يطبع جملة جديدة.',
    8: 'ارسم مثلث النجوم بالمسافات الصحيحة.',
  };
  const taskLabel = lessonTaskLabel || (taskLabels[stage] ?? 'تابع المهمة الحالية بيدك.');
  const teacherExpanded = Boolean(spotlight) || (!keyboardOpen && waiting?.event === 'run');
  const coachLayout = keyboardOpen ? 'keyboard-compact' : interaction ? 'interaction' : teacherExpanded ? 'expanded' : 'docked';

  return (
    <div className={`lesson-screen${keyboardOpen ? ' is-keyboard-open' : ''}${studentTyping ? ' is-student-typing' : ''}`} data-world={worldId}>
      <header className="lesson-topbar">
        <div className="lesson-topbar-side">
          <button className="lesson-back" onClick={exitLesson} aria-label={ar.back}><ArrowRight size={19} /><span>{ar.back}</span></button>
          <span className="topbar-divider" />
          <Logo inverse compact />
        </div>
        <div className="lesson-heading" data-spotlight="challenge_title">
          <span>{ar.challenge} {activeChallenge.number} <i /> {sceneTitle}</span>
          <h1>{activeChallenge.title}</h1>
        </div>
        <div className="lesson-topbar-side lesson-topbar-left">
          <div className="lesson-streak" title={ar.dayStreak}><Flame size={17} fill="currentColor" /><b>{streak}</b></div>
          {jumpLabels.length > 0 && <SceneJump labels={jumpLabels} onJump={jumpToScene} />}
          <span className="lesson-stage">{stage} / {stageCount}</span>
        </div>
      </header>

      <div className="lesson-progress" data-spotlight="progress_bar" role="progressbar" aria-valuemin={1} aria-valuemax={stageCount} aria-valuenow={stage} aria-label={`${ar.lessonProgress}: ${stage} من ${stageCount}`}>
        <motion.span animate={{ width: `${(stage / stageCount) * 100}%` }} transition={{ duration: 0.35 }} />
      </div>

      <main className="lesson-workspace" data-coach-layout={coachLayout}>
        <section className="editor-panel" data-spotlight="editor" aria-label="مساحة البرمجة">
          <header className="editor-header">
            <div className="file-tab" dir="ltr"><span className="cpp-file-icon">{world.languageLabel}</span><span>{world.fileName}</span><i /></div>
            <div className="editor-actions">
              <button className="reset-code-button" onClick={() => void resetCode()} disabled={running || teacherTyping || lessonActionsLocked} title={ar.reset}><RotateCcw size={16} /><span>{ar.reset}</span></button>
              <button className="reveal-code-button" onClick={() => { editorRef.current?.unblur(); setOutputBlurred(false); }} disabled={lessonActionsLocked} title={ar.showCode} aria-label={ar.showCode}><Eye size={17} /></button>
    <button className="run-button" data-spotlight="run_button" onClick={() => void runCode()} disabled={running || teacherTyping || (isRunGated && !runUnlocked)} title={isRunGated && !runUnlocked ? ar.runWaitingForTeacher : ar.run}>
                {running ? <LoaderCircle className="spin" size={18} /> : <Play size={17} fill="currentColor" />}
                <span>{running ? ar.running : ar.run}</span>
                <kbd dir="ltr">⌘ ↵</kbd>
              </button>
            </div>
          </header>
          {earlyRunBlocked && (
            <div className="sr-only" id="early-run-note" role="status" aria-live="polite">التشغيل غير متاح قبل إكمال الشرح.</div>
          )}
          <div className="editor-canvas">
            <CodeEditor
              ref={editorRef}
              initialCode={codeRef.current}
              language={worldId}
              onChange={handleCodeChange}
              onStudentEdit={handleStudentEdit}
              onSelectionChange={handleSelectionChange}
              onGhostDecision={applyGhostDecision}
              onRun={handleRunShortcut}
              onPasteNotice={(count) => setMessage(`لصقت نصاً فيه ${count === 1 ? 'حرفاً غير مرئياً' : 'أحرفاً غير مرئية'}. راجع موضعها قبل التشغيل.`, 'thinking', 'diagnostic', 'local_template')}
              onTeacherTyping={handleTeacherTyping}
              readOnly={!editorEditable || lessonActionsLocked}
            />
          </div>
        </section>

        <div className={`output-stack${referenceOutput ? ' has-reference' : ''}`}>
          <OutputPanel
            result={result}
            running={running}
            diagnostic={result && !result.ok ? outputDiagnostic : null}
            modelOnly={modelOnlyRef.current}
          runLocked={isRunGated && !runUnlocked}
            code={code}
            language={worldId}
            stdin={awaitingInput ? interactiveInput : stdin}
            interactive={running || result || awaitingInput ? {
              awaitingInput,
              onSubmit: handleInteractiveSubmit,
              onCancel: () => {
                invalidateExecution();
                runningRef.current = false;
                setRunning(false);
              },
            } : undefined}
            blurred={outputBlurred}
            highlighted={outputHighlighted}
            actionsLocked={lessonActionsLocked}
            onStdin={handleStdin}
            onRun={() => void runCode()}
            onClear={() => { if (!lessonActionsLockedNow()) { setResult(null); resultRef.current = null; setOutputHighlighted(false); } }}
            onUnblur={() => { if (!lessonActionsLockedNow()) setOutputBlurred(false); }}
          />
          {referenceOutput?.terminal && <ShowcasePanel key={referenceOutput.label} request={referenceOutput} />}
          {referenceOutput && !referenceOutput.terminal && <ReferenceOutputPanel key={`${currentSceneRef.current.id}:${referenceOutput.label}`} request={referenceOutput} language={worldId} />}
        </div>
        <TeacherLayer
          verbatim={isScripted}
          message={message}
          emotion={emotion}
          waitingForNext={waiting?.event === 'next'}
          waiting={waiting}
          chatBusy={chatBusy}
          choices={choices}
          canGoBack={engineRef.current?.canGoBack ?? false}
          visible={teacherVisible}
          compact={keyboardOpen}
          forceExpanded={Boolean(interaction) && teacherExpanded}
          forceCompact={keyboardOpen}
          studentTyping={studentTyping}
          teacherTyping={teacherTyping}
          taskLabel={taskLabel}
          sceneKey={sceneVersion}
          interaction={interaction}
          interactionNeedsEditor={activeBug?.phase === 'fix'}
          chat={chat}
          onReadingChange={handleReadingChange}
          onNext={handleNext}
          onPrevious={() => { logEvent('teacher.previous_clicked', { scene: currentSceneRef.current.id }); engineRef.current?.previous(); }}
          onChoice={(id) => { logEvent('teacher.choice_clicked', { scene: currentSceneRef.current.id, id }); engineRef.current?.choose(id); }}
          onShow={() => setTeacherVisible(true)}
          nextAlwaysAvailable={modelOnlyRef.current && modelNextReady}
          openSheetSignal={modelSheetSignal + reminderSheetSignal}
          onExplain={() => { logEvent('teacher.dont_understand_clicked', { scene: currentSceneRef.current.id }); if (currentSceneRef.current.silent_coach) requestSimplerHelp(); else void explainStep(); }}
          helpLabel={currentSceneRef.current.help_label}
          onDontUnderstand={() => { logEvent('teacher.dont_understand_clicked', { scene: currentSceneRef.current.id }); requestSimplerHelp(); }}
        />
      </main>

      <TeacherThreads pointers={lessonPointers} hidden={!teacherVisible || Boolean(quickCheck) || modelIntervention || studentTyping || teacherReading || teacherTyping || chatBusy} />
      <SpotlightOverlay target={spotlight} mode={actionMode ? 'act' : 'explain'} />
      <AnimatePresence>
        {quickCheck && (
          <QuickCheckOverlay
            key={quickCheck.id}
            question={quickCheck}
            busy={false}
            retryOnWrong={activeChallenge.id === 'math' || activeChallenge.id === 'conditions' || activeChallenge.id === 'python-invoice'}
            onAnswer={answerQuickCheck}
          />
        )}
        {helpOffer && (
          <TeacherInterventionOverlay
            key={helpOffer.autoKey}
            onAccept={acceptTeacherFix}
            onDecline={declineTeacherFix}
          />
        )}
        {modelIntervention && (
          <TeacherInterventionOverlay
            key="model-intervention"
            onAccept={() => {
              setModelIntervention(false);
              void runModelTurn('consent', { question: 'وافقت على أن تتدخل لمساعدتي.' }).catch(() => undefined);
            }}
            onDecline={() => {
              setModelIntervention(false);
              void runModelTurn('decline', { question: 'سأحاول بنفسي.' }).catch(() => undefined);
            }}
          />
        )}
      </AnimatePresence>
      <Celebration celebrationKey={celebration.key} level={celebration.level} />

      {notice && <motion.div className="lesson-toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Check size={16} />{notice}</motion.div>}

      {completionStars !== null && (
        <motion.div className="completion-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <motion.section className="completion-card" role="dialog" aria-modal="true" aria-labelledby="completion-title" initial={{ opacity: 0, y: 25, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 22 }}>
            <button className="completion-close" onClick={() => setCompletionStars(null)} aria-label="إغلاق"><X size={19} /></button>
            <div className="completion-badge"><Trophy size={34} /></div>
            <span className="completion-eyebrow">{activeChallenge.id === 'first-word' ? ar.completionEyebrow : `الدرس ${activeChallenge.number.toLocaleString('ar-EG')} مكتمل`}</span>
            <h2 id="completion-title">{activeChallenge.id === 'first-word' ? ar.completionTitle : `${activeChallenge.title} مكتمل!`}</h2>
            <div className="completion-stars" aria-label={`${completionStars} ${ar.stars}`}>
              {[1, 2, 3].map((star) => <Star key={star} className={star <= completionStars ? 'earned' : ''} fill="currentColor" />)}
            </div>
            <p>{activeChallenge.id === 'first-word' ? ar.completionBody : `أنجزت ${activeChallenge.shortTitle} بكود حقيقي جرّبته على قيم مختلفة. مهاراتك الجديدة محفوظة في ملفك.`}</p>
            <div className="completion-output" dir="ltr"><span>$ ./{activeChallenge.id}</span><pre>{result?.stdout}</pre></div>
            <button className="primary-button completion-primary" onClick={exitLesson}>{ar.backToMap}<ChevronLeft size={18} /></button>
            <div className="next-challenge-teaser"><span>{ar.nextChallenge}</span><strong>{nextChallenge ? `${nextChallenge.shortTitle} — جاهز عندما تكون جاهزاً` : 'راجع ملفك ومهاراتك؛ أنت مبرمج!'}</strong></div>
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
