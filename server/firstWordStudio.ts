/**
 * Model-governed first lesson ("First Word Studio").
 *
 * The language model is the teacher and the judge. This module owns only the
 * lesson ledger (which short moment is open, which attempts were made), the
 * delivery of teaching actions, and the integrity of evidence handed to the
 * model. It deliberately does not grade code or answers with pattern rules:
 * an independent, blind examiner model returns the pedagogical verdict after
 * every run. Piston/g++ output is passed as evidence, never as a verdict.
 */
import {
  modelProfiles,
  requestTeacherModel,
  type ModelRequester,
  type ModelProfile,
  type ModelResponse,
} from './modelProfiles';
import type { ModelTeacherAction, ModelTeacherTurn } from './modelTeacher';
import { RUN_ADJUDICATOR_SYSTEM, TEACHER_SYSTEM } from './firstWordPrompts';
import { FIRST_WORD_ANSWER_REPLY, FIRST_WORD_BEAT_COPY, FIRST_WORD_CARDS, FIRST_WORD_CLOSING, FIRST_WORD_FALLBACK, FIRST_WORD_FRAME_EXPLANATION, FIRST_WORD_REMINDERS, FIRST_WORD_UNSURE, FIRST_WORD_WAITING, type FirstWordBeat } from './firstWordStatic';

export const FIRST_WORD_ENGINE = 'first-word-v2';
export const FIRST_WORD_STUDIO_VERSION = 5;
export const FIRST_WORD_STUDIO_RELEASE = 'guided-opening-2026-12-22';

export type StudioMomentNumber = 1 | 2 | 3 | 4 | 5;
export type StudioStatus = 'active' | 'passed' | 'completed';
export type StudioVerdict = 'pass' | 'not_yet' | 'unsure';
export type StudioRunKind = 'observation' | 'attempt';

export interface StudioMoment {
  number: StudioMomentNumber;
  id: 'run-first-program' | 'choose-greeting' | 'one-word-per-line' | 'fix-an-error' | 'three-lines';
  title: string;
  goal: string;
  criteria: string[];
  references: string[];
  /** Whether the untouched starter is an exploratory action rather than a graded attempt. */
  observationAllowed: boolean;
}

export interface StudioExaminerResult {
  verdict: StudioVerdict;
  reason: string;
  observedStdout: string;
  predictionMatched: boolean | null;
  runKind: StudioRunKind;
}

export interface StudioPrediction {
  selectedId: string;
  selectedLabel: string;
  matched?: boolean | null;
}

export interface FirstWordStudioState {
  version: typeof FIRST_WORD_STUDIO_VERSION;
  release: typeof FIRST_WORD_STUDIO_RELEASE;
  revision: number;
  moment: StudioMomentNumber;
  status: StudioStatus;
  momentAttempts: number;
  helpRequests: number;
  beat: FirstWordBeat;
  observationDone: boolean;
  passedMoments: StudioMomentNumber[];
  prediction?: StudioPrediction;
  lastExaminer?: StudioExaminerResult;
}

export const FIRST_WORD_STUDIO_MOMENTS: Record<StudioMomentNumber, StudioMoment> = {
  1: {
    number: 1,
    id: 'run-first-program',
    title: 'شغّل البرنامج',
    goal: 'أن يشغّل الطالب الكود المبدئي كما هو ويلاحظ أن البرنامج يعرض `Hello` في شاشة النتيجة.',
    criteria: [
      'النجاح: تشغيل سليم للكود المبدئي دون تغيير جوهري، وظهور `Hello` في stdout بعد تجاهل الفراغات الطرفية.',
      'إذا لم يظهر الناتج أو لم يترجم الكود: not_yet. لا تتطلب تعديلًا في هذه الخطوة.',
    ],
    observationAllowed: false,
    references: [
      'نجاح: اذكر أن التشغيل نجح وأن الناتج `Hello` ظهر في شاشة النتيجة. اربطه بالسطر 5: أمر `cout` يعرض النص الموضوع بين علامتي التنصيص. لا تطلب تعديلًا جديدًا؛ الخطوة التالية ستُعرض عند الضغط على «التالي».',
      'إن لم يظهر الناتج: اذكر ما حدث بدقة واطلب الضغط على «تشغيل» مرة أخرى دون تعديل الكود.',
    ],
  },
  2: {
    number: 2,
    id: 'choose-greeting',
    title: 'غيّر النص المطبوع',
    goal: 'أن يستبدل الطالب Hello بأي تحية أو كلمة قصيرة من اختياره داخل علامتي التنصيص في السطر 5، فيظهر الناتج الذي كتبه.',
    criteria: [
      'النجاح: تشغيل سليم، وناتج مرئي غير فارغ يختلف عن الناتج الافتراضي `Hello` بعد تجاهل الفراغات الطرفية.',
      'أي تحية أو كلمة قصيرة من اختيار الطالب مقبولة بأي لغة، وبأي حالة أحرف أو تهجئة أو صياغة طالما تغيّر النص وظهر كما كتبه. `hi` و`Welcome` وأي بديل آخر يحقق الهدف مقبول. لا تعلّق على الإملاء أو حالة الأحرف ولا تطلب إعادة بسببها.',
      'إذا بقي الناتج `Hello`، أو كان فارغًا، أو لم يترجم الكود: not_yet. اذكر فقط المشكلة المؤثرة في الهدف: غيّر الكلمة داخل علامتي التنصيص في السطر 5 ثم شغّل.',
    ],
    observationAllowed: true,
    references: [
      'ظهرت `Hello`، وهي الكلمة التي بين علامتي التنصيص. اختر تحية قصيرة تناسبك وغيّر بها `Hello` في السطر 5 ثم شغّل.',
      'أحسنت. ظهر النص الذي اخترته بين علامتي التنصيص؛ `cout` يعرض ما بينهما كما كتبته.',
      'ما زالت الشاشة تعرض `Hello`. في السطر 5 غيّر الكلمة بين علامتي التنصيص إلى تحية قصيرة تناسبك ثم شغّل.',
    ],
  },
  3: {
    number: 3,
    id: 'one-word-per-line',
    title: 'كل كلمة في سطر',
    goal: 'بعد ملاحظة أن الكلمتين تلتصقان، أن يستخدم الطالب endl داخل أمر الطباعة لتظهر Good ثم Morning في سطرين مستقلين.',
    criteria: [
      'النجاح النهائي: تشغيل سليم يطبع Good ثم Morning، كل كلمة في سطر مستقل بهذا الترتيب، مع تجاهل الفراغات الطرفية وسطر جديد أخير.',
      'قبل التعديل: تشغيل الكود الأصلي وإظهار GoodMorning هو observation مقصود، وليس فشلًا ولا محاولة. اشرح السبب وعلّم endl ثم اطلب التعديل.',
      'بعد observation: لا تشترط وجود endl بعد آخر أمر طباعة، ولا موضعًا واحدًا لها؛ اقبل endl بين الأمرين أو داخل النص أو أي أسلوب صحيح آخر يحقق الناتج. GoodMorning في سطر واحد، أو ترتيب مختلف، أو كلمة ناقصة/زائدة، أو خطأ ترجمة: not_yet.',
      'إن وُجد prediction في السياق فقارن معنى الاختيار بناتج prediction.source_stdout الأصلي، لا بالناتج الحالي بعد تعديل الطالب. إن اختار unsure أو لم يوجد توقع فالقيمة null.',
    ],
    observationAllowed: true,
    references: [
      'ظهرت `GoodMorning` في سطر واحد. لبدء سطر جديد نرسل `endl`، مثل: `cout << "Hi" << endl;` طبّق الفكرة على سطر `Good`.',
      'ظهر `GoodMorning` في سطر واحد، وتوقعت سطرين. الكتابة في سطرين داخل الكود لا تجعل الناتج سطرين. لبدء سطر جديد نستخدم `endl` داخل أمر الطباعة.',
      'ما زالت الكلمتان في سطر واحد. ضع `endl` داخل أمر الطباعة في السطر 5 بعد `"Good"` قبل `;` ثم شغّل.',
      'ظهرت `Good` ثم `Morning` في سطرين مستقلين. `endl` تنهي السطر الحالي فتبدأ `Morning` في سطر جديد، وليست مطلوبة بعد آخر نص.',
    ],
  },
  4: {
    number: 4,
    id: 'fix-an-error',
    title: 'أصلِح خطأً صغيرًا',
    goal: 'أن يضيف الطالب الفاصلة المنقوطة الناقصة في نهاية السطر 5، فيعمل البرنامج ويطبع Welcome.',
    criteria: [
      'النجاح: تشغيل سليم يطبع Welcome (يُقبل اختلاف بسيط في حالة الأحرف إذا كان القصد واضحًا).',
      'طباعة الفاصلة المنقوطة ضمن النص مثل Welcome; أو بقاء خطأ الترجمة: not_yet.',
      'في التشغيل الاستكشافي الأول للكود الناقص: observation مقصود؛ اشرح الخطأ بهدوء وعلّم الفاصلة المنقوطة ثم اطلب إصلاح السطر 5. لا تصف الخطأ بأنه فشل الطالب.',
      'prediction_matched يساوي null في هذه اللحظة.',
    ],
    observationAllowed: true,
    references: [
      'توقف البرنامج قبل أن يعمل، وهذا متوقع. ينقص آخر السطر 5 رمز `;` (الفاصلة المنقوطة)، ولاحظ الحاسوب ذلك عند السطر 6. أضفه ثم شغّل.',
      'ظهرت `Welcome`، فقد أصلحت الخطأ. الفاصلة المنقوطة `;` في نهاية السطر 5 أنهت أمر الطباعة.',
      'ظهرت `Welcome;` لأن الفاصلة المنقوطة داخل النص. انقل `;` إلى ما بعد علامة التنصيص المغلقة في السطر 5.',
    ],
  },
  5: {
    number: 5,
    id: 'three-lines',
    title: 'اكتب ثلاثة أسطر',
    goal: 'أن يكتب الطالب بنفسه أوامر طباعة تُظهر ثلاثة أسطر نصية غير فارغة في شاشة النتيجة، ويختار محتواها وأسلوبه بحرية.',
    criteria: [
      'النجاح: تشغيل ناجح، وstdout يحتوي ثلاثة أسطر نصية غير فارغة على الأقل. السطر الذي لا يحوي سوى فراغات لا يُحتسب.',
      'المحتوى والأسلوب حران: أي كلمات أو لغة أو حالة أحرف أو أرقام أو رموز مقبولة، ولا يُشترط نص محدد ولا طريقة واحدة لإنشاء الأسطر. اقبل `endl` أو `\\n` أو أي أسلوب C++ صحيح آخر يحقق ثلاثة أسطر في النتيجة.',
      'الناتج الفارغ أو سطر واحد/سطران فقط أو خطأ الترجمة: not_yet. اذكر فقط ما يمنع ظهور ثلاثة أسطر، ولا تعلّق على الإملاء أو اللغة أو اختيار الكلمات.',
      'prediction_matched يساوي null في هذه اللحظة.',
    ],
    observationAllowed: true,
    references: [
      'لم يظهر شيء لأن السطر 5 فارغ. اكتب فيه أوامر طباعة تُظهر ثلاثة أسطر من اختيارك، كل سطر مستقل، ثم شغّل.',
      'أحسنت. ظهرت ثلاثة أسطر مستقلة، وقد كتبت أوامر الطباعة بنفسك داخل `main`.',
      'ظهر أقل من ثلاثة أسطر مستقلة. أكمل في السطر 5 حتى تظهر ثلاثة أسطر نصية غير فارغة، ثم شغّل.',
      'ظهور النصوص ملتصقة في سطر واحد سببه عدم إنهاء الأسطر. استخدم `endl` أو `\\n` أو أي أسلوب صحيح آخر لتفصل ثلاثة أسطر، ثم شغّل.',
    ],
  },
};

const FRAME_BEFORE = '#include <iostream>\nusing namespace std;\n\nint main() {\n';
const FRAME_AFTER = '    return 0;\n}\n';

export const FIRST_WORD_PUZZLES = {
  defaultGreeting: `${FRAME_BEFORE}    cout << "Hello";\n${FRAME_AFTER}`,
  twoGreetings: `${FRAME_BEFORE}    cout << "Good";\n    cout << "Morning";\n${FRAME_AFTER}`,
  missingSemicolon: `${FRAME_BEFORE}    cout << "Welcome"\n${FRAME_AFTER}`,
  openStage: `${FRAME_BEFORE}\n${FRAME_AFTER}`,
} as const;

export const FIRST_WORD_PREDICTION = {
  id: 'first-word-prediction-good-morning',
  prompt: 'ماذا سيظهر في شاشة النتيجة إذا شغّلت هذا الكود كما هو الآن؟',
  code: FIRST_WORD_PUZZLES.twoGreetings,
  sourceStdout: 'GoodMorning',
  options: [
    { id: 'joined', label: '`GoodMorning` في سطر واحد' },
    { id: 'split', label: '`Good` ثم `Morning` في سطرين منفصلين' },
    { id: 'compile_error', label: 'رسالة خطأ، ولن تظهر أي كلمة' },
    { id: 'unsure', label: 'لست متأكدًا' },
  ],
} as const;

const ALLOWED_EMOTIONS = new Set(['encouraging', 'thinking', 'empathetic', 'proud', 'calm']);
const EXAMINER_PROFILE: ModelProfile = { ...modelProfiles.deepseek, maxTokens: 900, temperature: 0 };
const TEACHER_PROFILE: ModelProfile = { ...modelProfiles.deepseek, maxTokens: 900, temperature: 0 };

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonRecord : {};
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function integer(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : undefined;
}

function parseJsonObject(raw: string): JsonRecord | null {
  const clean = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const candidates = [clean];
  const first = clean.indexOf('{');
  const last = clean.lastIndexOf('}');
  if (first >= 0 && last > first) candidates.push(clean.slice(first, last + 1));
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as JsonRecord;
    } catch {
      // Try the next candidate.
    }
  }
  return null;
}

function usageOf(response: ModelResponse): { durationMs: number; inputTokens: number; outputTokens: number } {
  return { durationMs: response.durationMs, inputTokens: response.inputTokens, outputTokens: response.outputTokens };
}

function addUsage(total: { durationMs: number; inputTokens: number; outputTokens: number }, response: ModelResponse): void {
  total.durationMs += response.durationMs;
  total.inputTokens += response.inputTokens;
  total.outputTokens += response.outputTokens;
}

function freshStudio(moment: StudioMomentNumber = 1, previous?: FirstWordStudioState): FirstWordStudioState {
  return {
    version: FIRST_WORD_STUDIO_VERSION,
    release: FIRST_WORD_STUDIO_RELEASE,
    revision: (previous?.revision ?? -1) + 1,
    moment,
    status: 'active',
    momentAttempts: 0,
    helpRequests: 0,
    beat: moment === 1 ? (previous?.beat ?? 'welcome') : 'lesson',
    observationDone: false,
    passedMoments: previous?.passedMoments ? [...previous.passedMoments] : [],
  };
}

function parseStudio(value: unknown): FirstWordStudioState | null {
  const raw = record(value);
  if (raw.version !== FIRST_WORD_STUDIO_VERSION || raw.release !== FIRST_WORD_STUDIO_RELEASE) return null;
  const moment = integer(raw.moment, 1, 5) as StudioMomentNumber | undefined;
  if (!moment) return null;
  const status: StudioStatus = raw.status === 'passed' || raw.status === 'completed' ? raw.status : 'active';
  const passedMoments = Array.isArray(raw.passedMoments)
    ? raw.passedMoments.map((item) => integer(item, 1, 5)).filter((item): item is StudioMomentNumber => item !== undefined)
    : [];
  const studio: FirstWordStudioState = {
    version: FIRST_WORD_STUDIO_VERSION,
    release: FIRST_WORD_STUDIO_RELEASE,
    revision: Math.max(0, integer(raw.revision, 0, 100_000) ?? 0),
    moment,
    status,
    momentAttempts: Math.max(0, integer(raw.momentAttempts, 0, 1000) ?? 0),
    helpRequests: Math.max(0, integer(raw.helpRequests, 0, 1000) ?? 0),
    beat: moment === 1 && typeof raw.beat === 'string' && ['welcome', 'editor', 'run', 'result', 'anatomy', 'map'].includes(raw.beat)
      ? raw.beat as FirstWordBeat
      : moment === 1 ? 'welcome' : 'lesson',
    observationDone: raw.observationDone === true,
    passedMoments: [...new Set(passedMoments)],
  };
  const prediction = record(raw.prediction);
  if (typeof prediction.selectedId === 'string' && typeof prediction.selectedLabel === 'string') {
    studio.prediction = {
      selectedId: prediction.selectedId.slice(0, 80),
      selectedLabel: prediction.selectedLabel.slice(0, 240),
      ...(typeof prediction.matched === 'boolean' || prediction.matched === null ? { matched: prediction.matched as boolean | null } : {}),
    };
  }
  const last = record(raw.lastExaminer);
  if (last.verdict === 'pass' || last.verdict === 'not_yet' || last.verdict === 'unsure') {
    studio.lastExaminer = {
      verdict: last.verdict,
      reason: text(last.reason, 600),
      observedStdout: text(last.observedStdout, 600),
      predictionMatched: typeof last.predictionMatched === 'boolean' ? last.predictionMatched : null,
      runKind: last.runKind === 'observation' ? 'observation' : 'attempt',
    };
  }
  return studio;
}

function comparableStdout(value: string): string {
  return value.replace(/\r\n/g, '\n').replace(/\n+$/g, '');
}

function compileEvidence(execution: JsonRecord): string | null {
  if (execution.ok === true) return null;
  // Present the first actionable compiler error as evidence. Piston can echo
  // the same diagnostic in compileOutput and stderr, and an unclosed quote
  // often produces a cascade. Passing that noise verbatim made the model
  // describe a second symptom as if it were another missing symbol. The model
  // still makes the pedagogical diagnosis; we only remove the noise.
  const raw = text(execution.compileOutput, 5000).trim() || text(execution.stderr, 2000).trim();
  if (!raw) return null;
  const lines = raw.replace(/\r/g, '').split('\n').map((line) => line.trimEnd());
  const firstErrorIndex = lines.findIndex((line) => /:\d+:\d+:\s*(?:fatal\s+)?error:/i.test(line));
  if (firstErrorIndex >= 0) {
    const primary = [lines[firstErrorIndex]];
    for (let index = firstErrorIndex + 1; index < lines.length && primary.length < 5; index += 1) {
      const line = lines[index];
      if (/:\d+:\d+:\s*(?:fatal\s+)?(?:error|warning|note):/i.test(line) || /^chmod:\s/.test(line.trim())) break;
      primary.push(line);
    }
    return primary.join('\n').trim().slice(0, 800);
  }
  const cleaned = lines.filter((line) => !/^chmod:\s/.test(line.trim())).join('\n').trim();
  return cleaned ? cleaned.slice(0, 800) : null;
}

function compileErrorLine(evidence: string | null): number | null {
  const match = evidence?.match(/main(?:\.cpp)+:(\d+):\d+:\s*(?:fatal\s+)?error:/i);
  const line = match ? Number(match[1]) : NaN;
  return Number.isFinite(line) ? line : null;
}

function emotionOf(value: unknown): string {
  return typeof value === 'string' && ALLOWED_EMOTIONS.has(value) ? value : 'calm';
}

function dialogueOf(history: unknown[], limit: number): { role: string; text: string }[] {
  return history.slice(-limit).map((entry) => {
    const item = record(entry);
    return { role: item.role === 'student' ? 'student' : 'teacher', text: text(item.text, 500) };
  });
}

function sanitizeTeacherActions(value: unknown, code: string): ModelTeacherAction[] {
  if (!Array.isArray(value)) return [];
  const result: ModelTeacherAction[] = [];
  for (const item of value.slice(0, 4)) {
    const raw = record(item);
    const type = text(raw.type, 40);
    if (type === 'highlight_range') {
      const range = record(raw.range ?? raw);
      const line = integer(range.line, 1, 500);
      const from = integer(range.from, 1, 5000);
      const to = integer(range.to, 1, 5000);
      if (line !== undefined && from !== undefined && to !== undefined && to >= from) {
        result.push({ type, range: { line, from, to } });
      }
    } else if (type === 'highlight_text') {
      const anchor = text(raw.anchor, 120).trim();
      const line = raw.line === undefined ? undefined : integer(raw.line, 1, 500);
      if (anchor && code.includes(anchor)) result.push({ type, anchor, ...(line !== undefined ? { line } : {}) });
    } else if (type === 'highlight_output' || type === 'clear_highlights') {
      result.push({ type });
    } else if (type === 'annotate_output') {
      const message = text(raw.message, 320).trim();
      const line = raw.line === undefined ? undefined : integer(raw.line, 1, 500);
      if (message) result.push({ type, message, ...(line !== undefined ? { line } : {}) });
    } else if (type === 'spotlight') {
      const target = text(raw.target, 40);
      if (['editor', 'run_button', 'output'].includes(target)) result.push({ type, target });
    }
  }
  return result;
}

interface ExaminerVerdict extends StudioExaminerResult {
  usage: { durationMs: number; inputTokens: number; outputTokens: number };
  message: string;
  emotion: string;
  actions: ModelTeacherAction[];
}

const SHOWN_STDOUT_LIMIT = 600;

function runHelpLevel(studio: FirstWordStudioState): number {
  // The observation of step 3 explicitly teaches endl with the Hi example.
  // On the first real attempt after it, allow naming that new idea again (but
  // still not writing the learner's corrected line). Live DeepSeek replies
  // showed this is the useful boundary; all other first attempts stay level 1.
  if (studio.moment === 3 && studio.observationDone && studio.momentAttempts === 0 && studio.helpRequests === 0) return 2;
  return Math.min(3, Math.max(1, studio.momentAttempts + 1, studio.helpRequests));
}

function teacherHelpLevel(studio: FirstWordStudioState): number {
  return Math.min(3, Math.max(1, studio.helpRequests, studio.momentAttempts));
}

function introducedConceptsFor(studio: FirstWordStudioState): string[] {
  const basics = studio.moment >= 2 || studio.beat === 'anatomy' || studio.beat === 'map';
  if (!basics) return [];
  return ['cout', '<<', 'النص', ';', ...(studio.moment > 3 || (studio.moment === 3 && studio.observationDone) ? ['endl'] : [])];
}

async function adjudicateRun(
  requester: ModelRequester,
  moment: StudioMoment,
  code: string,
  execution: JsonRecord,
  prediction: StudioPrediction | undefined,
  observationDone: boolean,
  attemptsSoFar: number,
  history: unknown[],
  helpLevel: number,
  introducedConcepts: string[],
): Promise<ExaminerVerdict | null> {
  const stdout = typeof execution.stdout === 'string' ? execution.stdout : '';
  // Keep the evidence short enough for the model's JSON budget. The integrity
  // guard compares against exactly the displayed prefix; it never invents text.
  const shownStdout = stdout.slice(0, SHOWN_STDOUT_LIMIT);
  const compileError = compileEvidence(execution);
  const payload: JsonRecord = {
    task: 'احكم على هذا التشغيل ثم اكتب رسالة الطالب.',
    moment: { id: moment.id, title: moment.title, goal: moment.goal, criteria: moment.criteria },
    code: code.slice(0, 50_000),
    starter_code: setupCodeFor(moment.number),
    execution: {
      ok: execution.ok === true,
      stdout: shownStdout,
      stdout_truncated: stdout.length > SHOWN_STDOUT_LIMIT,
      compile_error: compileError,
      compile_first_error_line: compileErrorLine(compileError),
      exit_code: typeof execution.exitCode === 'number' ? execution.exitCode : null,
      timed_out: execution.timedOut === true,
    },
    observation_done: observationDone,
    observation_allowed: moment.observationAllowed,
    help_level: helpLevel,
    introduced_concepts: introducedConcepts,
    response_constraint: helpLevel === 1
      ? 'إن كان run_kind=attempt وverdict=not_yet فهذا المستوى الأول: لا تسمِّ الرمز الناقص (مثل endl أو ;) ولا تعرض السطر المصحح ولا مثالًا يمثل الحل الكامل. اكتفِ بالمكان والملاحظة أو السؤال الموجه. أما observation فيجب أن تعلّم مفهوم الخطوة كما في الأمثلة.'
      : helpLevel === 2
        ? 'في attempt مع not_yet سمِّ الرمز أو الفكرة الناقصة ووظيفتها، لكن لا تكتب السطر المصحح كاملًا.'
        : 'في attempt مع not_yet يمكنك عرض السطر المطلوب وطلب كتابته بيد الطالب.',
    prediction: prediction ? {
      selected_id: prediction.selectedId,
      selected_label: prediction.selectedLabel,
      source_code: FIRST_WORD_PREDICTION.code,
      source_stdout: FIRST_WORD_PREDICTION.sourceStdout,
      judge_only_against_source_stdout: true,
    } : null,
    recent_dialogue: dialogueOf(history, 4),
    examples: moment.references,
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await requester(RUN_ADJUDICATOR_SYSTEM, `<attempt_json>${JSON.stringify(payload)}</attempt_json>`, EXAMINER_PROFILE);
      const parsed = parseJsonObject(response.text);
      if (!parsed) continue;
      const observed = typeof parsed.observed_stdout === 'string' ? parsed.observed_stdout : '';
      const rawVerdict = parsed.verdict;
      if (rawVerdict !== 'pass' && rawVerdict !== 'not_yet' && rawVerdict !== 'unsure') continue;
      if (rawVerdict === 'pass' && (execution.ok !== true || execution.timedOut === true)) {
        payload.evidence_integrity_warning = 'لا يمكن أن تكون verdict=pass بينما execution.ok غير صحيح أو timed_out=true. أعد الحكم وفق الدليل.';
        continue;
      }
      const declaredRunKind = parsed.run_kind;
      if (declaredRunKind !== 'observation' && declaredRunKind !== 'attempt') continue;
      // The model classifies the run. The lesson definition only says whether
      // exploration is possible at this stage (stage 1's starter run is itself
      // the successful task). Outside that case it is recorded as an attempt.
      const runKind: StudioRunKind = moment.observationAllowed && !observationDone ? declaredRunKind : 'attempt';
      const message = text(parsed.message, 1800).trim();
      if (!message) continue;
      const evidenceMatches = comparableStdout(observed) === comparableStdout(shownStdout);
      if (!evidenceMatches) {
        payload.evidence_integrity_warning = 'observed_stdout في محاولتك السابقة لم يطابق stdout المعروض. أعد الفحص وانقل المعروض بأمانة.';
        continue;
      }
      const sanitized = sanitizeTeacherActions(parsed.actions, code);
      const grounded = sanitized;
      const actions = execution.ok === false
        ? grounded.filter((action) => action.type !== 'highlight_output' && action.type !== 'spotlight')
        : grounded.filter((action) => action.type !== 'annotate_output');
      if (execution.ok === false && !actions.some((action) => action.type === 'annotate_output')) {
        const annotation = text(parsed.evidence, 80).trim() || 'راجع السطر الذي أشار إليه المعلم.';
        actions.unshift({ type: 'annotate_output', message: annotation, line: compileErrorLine(compileError) ?? undefined });
      }
      const uniqueActions = actions.filter((action, index) => actions.findIndex((other) => JSON.stringify(other) === JSON.stringify(action)) === index);
      // The four prediction choices have a known meaning relative to the
      // original GoodMorning program. Derive this comparison from the learner's
      // recorded choice instead of trusting models that returned null here.
      const predictionMatched = !prediction || prediction.selectedId === 'unsure'
        ? null
        : prediction.selectedId === 'joined'
          ? true
          : prediction.selectedId === 'split' || prediction.selectedId === 'compile_error' ? false : null;
      return {
        verdict: rawVerdict,
        reason: text(parsed.reason, 600).trim() || (rawVerdict === 'pass' ? 'تحقق هدف اللحظة.' : 'لم يتحقق هدف اللحظة بعد.'),
        observedStdout: observed,
        predictionMatched,
        runKind,
        usage: usageOf(response),
        message,
        emotion: emotionOf(parsed.emotion),
        actions: uniqueActions,
      };
    } catch {
      // One retry for a transient provider/parse issue, then report honestly.
    }
  }
  return null;
}

function directiveFor(trigger: string, studio: FirstWordStudioState, question: string): string {
  if (trigger === 'hint' || trigger === 'help') {
    const level = teacherHelpLevel(studio);
    const first = level === 1
      ? 'المستوى الأول: اذكر المكان واطرح ملاحظة ملموسة أو سؤالًا موجهًا. لا تسمِّ الرمز الناقص (مثل endl أو ;) ولا تعرض السطر المصحح ولا نموذجًا يحويه.'
      : level === 2 ? 'المستوى الثاني: سمِّ الرمز أو الفكرة الناقصة ووظيفتها، دون كتابة السطر كاملًا.' : 'المستوى الثالث: اعرض السطر المطلوب واطلب من الطالب كتابته بنفسه.';
    return `الطالب طلب تلميحًا (help_level=${level}). ${first} التلميح يضيف معلومة دقيقة ولا يكتفي بطلب التعديل.`;
  }
  return `أجب عن سؤال الطالب مباشرة وبصدق وباختصار، بلغة مبتدئ، ثم أعد التوجيه إلى المطلوب الحالي إن كان مناسبًا. سؤال الطالب: ${question}. إذا طلب الحل كاملًا ولم يطلب تلميحًا متدرجًا من قبل فعامله كتلميح أول، لا كحل. إذا عبّر عن القلق فطمئنه بجملة واحدة ثم أعطه أصغر خطوة.`;
}

async function teach(
  requester: ModelRequester,
  input: {
    trigger: string;
    question: string;
    studio: FirstWordStudioState;
    code: string;
    execution: JsonRecord | null;
    history: unknown[];
    usage: { durationMs: number; inputTokens: number; outputTokens: number };
  },
): Promise<{ message: string; emotion: string; actions: ModelTeacherAction[]; response: ModelResponse } | null> {
  const moment = FIRST_WORD_STUDIO_MOMENTS[input.studio.moment];
  const payload: JsonRecord = {
    turn_directive: directiveFor(input.trigger, input.studio, input.question),
    trigger: input.trigger,
    moment: {
      number: moment.number,
      id: moment.id,
      title: moment.title,
      goal: moment.goal,
      criteria: moment.criteria,
    },
    lesson_state: {
      status: input.studio.status,
      attempts_at_moment: input.studio.momentAttempts,
      help_requests: input.studio.helpRequests,
      observation_done: input.studio.observationDone,
      last_examiner: input.studio.lastExaminer ?? null,
      prediction: input.studio.prediction ?? null,
    },
    code: input.code.slice(0, 50_000),
    execution: input.execution ? {
      ok: input.execution.ok === true,
      stdout: typeof input.execution.stdout === 'string' ? input.execution.stdout.slice(0, SHOWN_STDOUT_LIMIT) : '',
      compile_error: compileEvidence(input.execution),
    } : null,
    student_message: input.trigger === 'question' ? input.question : null,
    recent_dialogue: dialogueOf(input.history, 6),
    examples: moment.references,
    help_level: teacherHelpLevel(input.studio),
    introduced_concepts: introducedConceptsFor(input.studio),
    note: 'الأدلة أعلاه محسوبة من التشغيل الفعلي، وحكم الفاحص المستقل نهائي. اتبع الأسلوب وحدود المساعدة.',
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await requester(TEACHER_SYSTEM, `<turn_input>${JSON.stringify(payload)}</turn_input>`, TEACHER_PROFILE);
      const parsed = parseJsonObject(response.text);
      const message = text(parsed?.message, 1800).trim();
      if (!parsed || !message) continue;
      addUsage(input.usage, response);
      const actions = sanitizeTeacherActions(parsed.actions, input.code);
      const grounded = actions;
      const filtered = grounded.filter((action) => action.type !== 'annotate_output' && action.type !== 'spotlight' && action.type !== 'highlight_output');
      const uniqueActions = filtered.filter((action, index) => filtered.findIndex((other) => JSON.stringify(other) === JSON.stringify(action)) === index);
      return { message, emotion: emotionOf(parsed.emotion), actions: uniqueActions, response };
    } catch {
      // One retry for malformed output/transient failure.
    }
  }
  return null;
}

function fallbackTurn(): ModelTeacherTurn {
  return {
    message: FIRST_WORD_FALLBACK,
    emotion: 'empathetic',
    actions: [],
    nextReady: false,
    fallback: true,
  };
}

function stageAction(moment: StudioMomentNumber, label = FIRST_WORD_STUDIO_MOMENTS[moment].title): ModelTeacherAction {
  return { type: 'set_stage', value: moment, label };
}

function predictionAction(): ModelTeacherAction {
  return {
    type: 'ask_question',
    question: {
      prompt: `${FIRST_WORD_PREDICTION.prompt} التوقع ليس اختبارًا، ولا بأس إن جاء مختلفًا.`,
      code: FIRST_WORD_PREDICTION.code,
      options: FIRST_WORD_PREDICTION.options.map((option) => ({ id: option.id, label: option.label })),
    },
  };
}

function setupCodeFor(moment: StudioMomentNumber): string {
  if (moment === 1) return FIRST_WORD_PUZZLES.defaultGreeting;
  if (moment === 2) return FIRST_WORD_PUZZLES.defaultGreeting;
  if (moment === 3) return FIRST_WORD_PUZZLES.twoGreetings;
  if (moment === 4) return FIRST_WORD_PUZZLES.missingSemicolon;
  return FIRST_WORD_PUZZLES.openStage;
}

function codeViewAction(mode: 'focus' | 'full', focusLines: number[] = []): ModelTeacherAction {
  return { type: 'set_code_view', mode, ...(focusLines.length ? { focusLines } : {}) };
}

function beatTurn(studio: FirstWordStudioState, beat: Exclude<FirstWordBeat, 'lesson'>, actions: ModelTeacherAction[] = [], nextReady = true): ModelTeacherTurn {
  const copy = FIRST_WORD_BEAT_COPY[beat];
  return {
    message: copy.message,
    emotion: 'calm',
    actions,
    nextReady,
    ...(nextReady ? { nextLabel: copy.nextLabel } : {}),
    usage: { durationMs: 0, inputTokens: 0, outputTokens: 0 },
    studio: { ...studio, beat },
  };
}

function isOnboardingBeat(beat: FirstWordBeat): beat is Exclude<FirstWordBeat, 'lesson'> {
  return beat !== 'lesson';
}

/**
 * Entry point for /api/teacher/drive in the first lesson.
 * The opening is acted first: the whole program stays visible, one task line
 * is bright, one click on Run, then the explanation. Only runs, hints and
 * questions spend model calls.
 */
export async function driveFirstWordStudio(
  body: Record<string, unknown>,
  requester: ModelRequester = requestTeacherModel,
): Promise<ModelTeacherTurn> {
  const trigger = text(body.trigger, 30) || 'start';
  const question = text(body.question, 1200).trim();
  const state = record(body.state);
  const history = Array.isArray(body.history) ? body.history.slice(-14) : [];
  const frameCode = text(state.code, 50_000);
  let execution: JsonRecord | null = state.execution && typeof state.execution === 'object' ? record(state.execution) : null;
  let studio = parseStudio(state.studio) ?? freshStudio(1);
  let code = frameCode;
  const usage = { durationMs: 0, inputTokens: 0, outputTokens: 0 };
  const emptyUsage = () => usage;

  if (trigger === 'start') {
    if (studio.moment === 1 && studio.beat === 'welcome') {
      return { ...beatTurn(studio, 'welcome', [stageAction(1, 'التمهيد'), codeViewAction('focus', [5])]), usage: emptyUsage() };
    }
    if (studio.moment === 1 && isOnboardingBeat(studio.beat)) {
      return { ...beatTurn(studio, studio.beat, [stageAction(1, studio.beat === 'welcome' ? 'التمهيد' : 'شغّل البرنامج')]), usage: emptyUsage() };
    }
    if (studio.moment === 1) return { ...beatTurn(studio, 'welcome', [stageAction(1, 'التمهيد'), codeViewAction('focus', [5])]), usage: emptyUsage() };
    return {
      message: FIRST_WORD_CARDS[studio.moment],
      emotion: 'calm',
      actions: [stageAction(studio.moment)],
      nextReady: studio.status === 'passed' && studio.moment < 5,
      usage,
      studio: { ...studio },
    };
  }

  // During the guided opening, "next" changes a sub-beat of the same first
  // meeting; the progress counter stays 1/5 until the student owns the task.
  if (trigger === 'next' && studio.moment === 1) {
    const nextBeat: Partial<Record<FirstWordBeat, FirstWordBeat>> = {
      welcome: 'editor', editor: 'run', result: 'anatomy', anatomy: 'map',
    };
    const target = nextBeat[studio.beat];
    if (target) {
      studio = { ...studio, beat: target, revision: studio.revision + 1 };
      if (target === 'editor') return { ...beatTurn(studio, 'editor', [{ type: 'spotlight', target: 'editor' }, codeViewAction('focus', [5])]), usage: emptyUsage() };
      if (target === 'run') return { ...beatTurn(studio, 'run', [{ type: 'spotlight', target: 'run_button' }], false), usage: emptyUsage() };
      if (target === 'anatomy') return { ...beatTurn(studio, 'anatomy', [{ type: 'highlight_range', range: { line: 5, from: 5, to: 20 }, primary: true }]), usage: emptyUsage() };
      return { ...beatTurn(studio, 'map', [{ type: 'clear_highlights' }, { type: 'spotlight', target: 'editor' }, codeViewAction('full', [5])]), usage: emptyUsage() };
    }
    if (studio.beat === 'map') {
      const nextMoment: StudioMomentNumber = 2;
      studio = freshStudio(nextMoment, studio);
      studio = { ...studio, beat: 'lesson' };
      const setup = setupCodeFor(nextMoment);
      code = setup;
      execution = null;
      return {
        message: FIRST_WORD_CARDS[nextMoment],
        emotion: 'calm',
        actions: [stageAction(nextMoment), codeViewAction('full'), { type: 'write_code', text: setup, mode: 'instant' }],
        nextReady: false,
        usage,
        studio: { ...studio },
      };
    }
    if (studio.beat === 'run') {
      return { message: 'اضغط «تشغيل» أولًا.', emotion: 'calm', actions: [{ type: 'spotlight', target: 'run_button' }], nextReady: false, usage, studio: { ...studio } };
    }
    return { ...beatTurn(studio, studio.beat === 'lesson' ? 'welcome' : studio.beat, [], false), usage: emptyUsage() };
  }

  if (trigger === 'answer') {
    const selectedId = text(body.answerOptionId, 80).trim();
    const option = FIRST_WORD_PREDICTION.options.find((candidate) => candidate.id === selectedId);
    if (option && studio.moment === 3 && !studio.observationDone && !studio.prediction) {
      studio = { ...studio, revision: studio.revision + 1, prediction: { selectedId: option.id, selectedLabel: option.label } };
    }
    return {
      message: FIRST_WORD_ANSWER_REPLY, emotion: 'calm', actions: [],
      nextReady: studio.status === 'passed' && studio.moment < 5, usage, studio: { ...studio },
    };
  }

  if (trigger === 'next' && studio.moment > 1) {
    if (studio.status === 'passed' && studio.moment < 5) {
      const nextMoment = (studio.moment + 1) as StudioMomentNumber;
      studio = freshStudio(nextMoment, studio);
      const setup = setupCodeFor(nextMoment);
      code = setup;
      execution = null;
      const actions: ModelTeacherAction[] = [stageAction(nextMoment), { type: 'write_code', text: setup, mode: 'instant' }];
      if (nextMoment === 3) actions.push(predictionAction());
      return { message: FIRST_WORD_CARDS[nextMoment], emotion: 'calm', actions, nextReady: false, usage, studio: { ...studio } };
    }
    if (studio.status === 'completed' || studio.moment === 5 && studio.status === 'passed') {
      return { message: FIRST_WORD_CLOSING, emotion: 'calm', actions: [], nextReady: false, usage, studio: { ...studio } };
    }
    return { message: FIRST_WORD_REMINDERS[studio.moment], emotion: 'calm', actions: [], nextReady: false, usage, studio: { ...studio } };
  }

  if (trigger === 'run') {
    if (studio.status === 'completed') {
      return { message: FIRST_WORD_CLOSING, emotion: 'calm', actions: [], nextReady: false, usage, studio: { ...studio } };
    }
    const moment = FIRST_WORD_STUDIO_MOMENTS[studio.moment];
    const onboarding = studio.moment === 1 && isOnboardingBeat(studio.beat);
    if (onboarding && studio.passedMoments.includes(1)) {
      return { ...beatTurn(studio, studio.beat as Exclude<FirstWordBeat, 'lesson'>, [], true), usage };
    }
    const examined = await adjudicateRun(
      requester, moment, frameCode, execution ?? {}, studio.prediction, studio.observationDone,
      studio.momentAttempts, history, runHelpLevel(studio), introducedConceptsFor(studio),
    );
    if (!examined) return { ...fallbackTurn(), usage };
    usage.durationMs += examined.usage.durationMs;
    usage.inputTokens += examined.usage.inputTokens;
    usage.outputTokens += examined.usage.outputTokens;

    if (examined.verdict === 'unsure') {
      studio = {
        ...studio, revision: studio.revision + 1,
        lastExaminer: { verdict: 'unsure', reason: examined.reason, observedStdout: examined.observedStdout, predictionMatched: examined.predictionMatched, runKind: examined.runKind },
      };
      const nextReady = onboarding ? studio.passedMoments.includes(1) : studio.status === 'passed' && studio.moment < 5;
      return { message: FIRST_WORD_UNSURE, emotion: 'empathetic', actions: [], nextReady, usage, studio: { ...studio } };
    }

    const alreadyPassed = studio.passedMoments.includes(studio.moment);
    const alreadyCompleted = alreadyPassed && studio.moment === 5;
    const observation = examined.runKind === 'observation' && !studio.observationDone;
    const passedNow = alreadyPassed || examined.verdict === 'pass';
    const passed = new Set<StudioMomentNumber>(studio.passedMoments);
    if (examined.verdict === 'pass') passed.add(studio.moment);
    const nextStatus: StudioStatus = passedNow ? (studio.moment === 5 ? 'completed' : 'passed') : 'active';
    const finalPass = !alreadyCompleted && examined.verdict === 'pass' && studio.moment === 5;
    studio = {
      ...studio,
      revision: studio.revision + 1,
      status: nextStatus,
      momentAttempts: studio.momentAttempts + (observation ? 0 : 1),
      observationDone: true,
      passedMoments: [...passed],
      lastExaminer: { verdict: examined.verdict, reason: examined.reason, observedStdout: examined.observedStdout, predictionMatched: examined.predictionMatched, runKind: examined.runKind },
      ...(studio.prediction && examined.predictionMatched !== null ? { prediction: { ...studio.prediction, matched: examined.predictionMatched } } : {}),
    };

    if (onboarding) {
      if (examined.verdict === 'pass') {
        const highlights = examined.actions.filter((action) => ['highlight_output', 'highlight_range', 'highlight_text', 'annotate_output'].includes(action.type));
        if (!highlights.some((action) => action.type === 'highlight_output')) highlights.push({ type: 'highlight_output' });
        const resultTurn = beatTurn(studio, 'result', highlights);
        studio = { ...studio, beat: 'result' };
        return { ...resultTurn, studio: { ...studio }, usage };
      }
      studio = { ...studio, beat: 'run' };
      return { message: examined.message, emotion: examined.emotion, actions: examined.actions, nextReady: false, usage, studio: { ...studio } };
    }

    const actions: ModelTeacherAction[] = [...examined.actions];
    if (finalPass) actions.push({ type: 'complete_lesson' });
    return {
      message: finalPass ? FIRST_WORD_CLOSING : examined.message,
      emotion: finalPass ? 'calm' : examined.emotion,
      actions,
      nextReady: nextStatus === 'passed' && studio.moment < 5,
      ...(nextStatus === 'passed' && studio.moment < 5 ? { nextLabel: 'التالي' } : {}),
      usage,
      studio: { ...studio },
    };
  }

  if (studio.moment === 1 && isOnboardingBeat(studio.beat)) {
    if (trigger === 'question' && /include|namespace|\bmain\b|return|هذه الأسطر|هذا الإطار|الإطار|الباقي|الباهت|بقية البرامج|بقية الكود/i.test(question)) {
      studio = { ...studio, beat: 'map', revision: studio.revision + 1 };
      return { ...beatTurn(studio, 'map', [{ type: 'spotlight', target: 'editor' }, codeViewAction('full', [5])]), message: FIRST_WORD_FRAME_EXPLANATION, usage: emptyUsage() };
    }
    return { ...beatTurn(studio, studio.beat, [], studio.beat !== 'run'), usage: emptyUsage() };
  }

  if (trigger === 'hint' || trigger === 'help') {
    studio = { ...studio, helpRequests: studio.helpRequests + 1, revision: studio.revision + 1 };
  }
  const taught = await teach(requester, { trigger, question, studio, code, execution, history, usage });
  if (!taught) return { ...fallbackTurn(), usage };
  return {
    message: taught.message,
    emotion: taught.emotion,
    actions: taught.actions,
    nextReady: studio.status === 'passed' && studio.moment < 5,
    ...(studio.status === 'passed' && studio.moment < 5 ? { nextLabel: 'التالي' } : {}),
    usage,
    studio: { ...studio },
  };
}
