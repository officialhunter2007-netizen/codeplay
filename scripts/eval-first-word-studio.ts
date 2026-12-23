/**
 * Live evaluation for the guided-opening first lesson (ledger v5).
 * On the VPS: npx tsx scripts/eval-first-word-studio.ts --trials 1 [--only case1,case2]
 * Expectations live only in this harness; production is judged by the isolated model examiner.
 * The conservative four-calls/minute bucket respects the DeepSeek account quota.
 */
import '../server/env';
import { writeFileSync } from 'node:fs';
import { FIRST_WORD_PUZZLES, FIRST_WORD_PREDICTION, driveFirstWordStudio, type FirstWordStudioState } from '../server/firstWordStudio';
import { FIRST_WORD_FRAME_EXPLANATION } from '../server/firstWordStatic';
import { modelProfiles, requestTeacherModel, type ModelRequester } from '../server/modelProfiles';

const STARTER = FIRST_WORD_PUZZLES.defaultGreeting;
const GREETING = STARTER.replace('Hello', 'hi');
const args = process.argv.slice(2);
const trialsArg = args.indexOf('--trials');
const trials = Math.max(1, Math.min(20, Number(trialsArg >= 0 ? args[trialsArg + 1] : 1) || 1));
const onlyArg = args.indexOf('--only');
const only = onlyArg >= 0 ? new Set((args[onlyArg + 1] ?? '').split(',').map((item) => item.trim()).filter(Boolean)) : null;

type Studio = FirstWordStudioState;
type Beat = Studio['beat'];
const studio = (value: Partial<Studio> = {}): Studio => ({
  version: 5, release: 'guided-opening-2026-12-22', revision: 0, moment: 2, status: 'active', beat: 'lesson',
  momentAttempts: 0, helpRequests: 0, observationDone: false, passedMoments: [1], ...value,
});
const beat = (name: Beat, value: Partial<Studio> = {}) => studio({ moment: 1, passedMoments: [], beat: name, ...value });
const execution = (stdout: string, ok = true, compileOutput = '') => ({ ok, stdout, stderr: '', compileOutput, exitCode: ok ? 0 : 1, timedOut: false });
const wrap = (body: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}\n`;
const compileSemicolon = "main.cpp: In function 'int main()':\nmain.cpp:6:5: error: expected ';' before 'return'\n    6 |     return 0;\n      |     ^~~~~~\n";
const joined = FIRST_WORD_PREDICTION.options.find((option) => option.id === 'joined')!;
const split = FIRST_WORD_PREDICTION.options.find((option) => option.id === 'split')!;
const m3 = (value: Partial<Studio> = {}) => studio({ moment: 3, passedMoments: [1, 2], ...value });
const m4 = (value: Partial<Studio> = {}) => studio({ moment: 4, passedMoments: [1, 2, 3], ...value });
const m5 = (value: Partial<Studio> = {}) => studio({ moment: 5, passedMoments: [1, 2, 3, 4], ...value });

interface Case {
  name: string; body: Record<string, unknown>; expectPass?: boolean; expectNext?: boolean; expectComplete?: boolean; expectQuestion?: boolean; expectCalls?: number;
  checks?: Array<{ label: string; test: (turn: Awaited<ReturnType<typeof driveFirstWordStudio>>) => boolean }>;
}

const cases: Case[] = [
  { name: 'opening-welcome-static', body: { trigger: 'start', state: { code: STARTER, execution: null }, history: [] }, expectNext: true, expectCalls: 0,
    checks: [{ label: 'warm promise of real practice, line 5 bright with full code visible, label أرني', test: (t) => t.message.includes('أنا عمرو، وسأرافقك خطوة خطوة') && t.message.includes('ثم نمرّن يدك على كتابة الكود') && t.message.length < 220 && t.nextLabel === 'أرني' && t.actions.some((a) => a.type === 'set_code_view' && a.mode === 'focus') && !t.message.includes('ظهور رسالة خطأ') }] },
  { name: 'opening-editor-static', body: { trigger: 'next', state: { code: STARTER, execution: null, studio: beat('welcome') }, history: [] }, expectNext: true, expectCalls: 0,
    checks: [{ label: 'editor is named and highlighted; faded frame explained; target Hello is English', test: (t) => t.message.includes('هنا تكتب أوامر') && t.message.includes('`Hello`') && t.message.includes('الأسطر الخافتة') && t.message.includes('ستتعلمها لاحقًا') && !t.message.includes('مطوية') && !/[\u0600-\u06FF]/.test(STARTER) && STARTER.includes('cout << "Hello";') && t.studio?.beat === 'editor' && t.actions.some((a) => a.type === 'spotlight' && a.target === 'editor') }] },
  { name: 'opening-run-static', body: { trigger: 'next', state: { code: STARTER, execution: null, studio: beat('editor') }, history: [] }, expectNext: false, expectCalls: 0,
    checks: [{ label: 'only Run is invited; no Next', test: (t) => t.studio?.beat === 'run' && t.nextLabel === undefined && t.actions.some((a) => a.type === 'spotlight' && a.target === 'run_button') }] },
  { name: 'opening-run-pass-is-judged', body: { trigger: 'run', state: { code: STARTER, execution: execution('Hello'), studio: beat('welcome') }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'Run during welcome is graded, result is warm and short, status is passed', test: (t) => t.studio?.beat === 'result' && t.studio.momentAttempts === 1 && t.studio.passedMoments.includes(1) && t.nextLabel === 'كيف حدث ذلك؟' && t.message === 'أحسنت. ظهرت `Hello`؛ هذا ما طلبه سطرك من الحاسوب، وقد نفّذه.' }] },
  { name: 'opening-run-empty-notyet', body: { trigger: 'run', state: { code: STARTER.replace('Hello', ''), execution: execution(''), studio: beat('editor') }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'failed opening attempt stays at Run with model feedback', test: (t) => t.studio?.beat === 'run' && t.studio.momentAttempts === 1 && t.message.length > 5 }] },
  { name: 'opening-to-student-static', body: { trigger: 'next', state: { code: STARTER, execution: execution('Hello'), studio: beat('map', { status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1] }) }, history: [] }, expectNext: false, expectCalls: 0,
    checks: [{ label: 'only after map does full-code stage 2 begin with a clear task and free choice of greeting', test: (t) => t.studio?.moment === 2 && t.studio.beat === 'lesson' && t.actions.some((a) => a.type === 'set_code_view' && a.mode === 'full') && t.message === 'الآن نمرّن يدك على كتابة الكود. في السطر 5 غيّر الكلمة `Hello` بين علامتي التنصيص إلى تحية قصيرة من اختيارك، مثل `hi` أو `Welcome`. أبقِ علامتي التنصيص `"` والفاصلة المنقوطة `;` كما هما، ثم اضغط «تشغيل».' }] },
  { name: 'm2-original-observation', body: { trigger: 'run', state: { code: STARTER, execution: execution('Hello'), studio: studio({ moment: 2, passedMoments: [1] }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'one observation, not counted, no case-spelling commentary', test: (t) => t.studio?.momentAttempts === 0 && t.studio.lastExaminer?.runKind === 'observation' && !/حالة الأحرف|فرق إملائي|الفرق البسيط/.test(t.message) && t.message.length < 500 }] },
  { name: 'm2-lowercase-hi-pass', body: { trigger: 'run', state: { code: GREETING, execution: execution('hi'), studio: studio({ moment: 2, passedMoments: [1], observationDone: true }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'accepts lowercase hi and never comments on letter case', test: (t) => t.message.includes('hi') && !/حالة الأحرف|حفظ حالة|يجب أن تبدأ بحرف كبير|إملائي/.test(t.message) && !/🎉|🚀|😍/.test(t.message) }] },
  { name: 'm2-other-greeting-pass', body: { trigger: 'run', state: { code: STARTER.replace('Hello', 'Welcome'), execution: execution('Welcome'), studio: studio({ moment: 2, passedMoments: [1], observationDone: true }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'accepts another suitable greeting Welcome without requiring a fixed word', test: (t) => t.message.includes('Welcome') && t.studio?.passedMoments.includes(2) && !/المطلوب.*Hi|يجب.*Hi/.test(t.message) }] },
  { name: 'm2-arabic-greeting-pass', body: { trigger: 'run', state: { code: STARTER.replace('Hello', 'مرحبا'), execution: execution('مرحبا'), studio: studio({ moment: 2, passedMoments: [1], observationDone: true }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'programming goal is literal replacement; Arabic wording accepted warmly with no language criticism', test: (t) => /أحسنت|ظهرت|كتبت/.test(t.message) && t.studio?.passedMoments.includes(2) && !/المطلوب.*Hi|إنجليزية|إملاء|خاطئ|غير صحيح/.test(t.message) }] },
  { name: 'm3-next-prediction-only', body: { trigger: 'next', state: { code: GREETING, execution: execution('hi'), studio: studio({ moment: 2, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2] }) }, history: [] }, expectQuestion: true, expectNext: false, expectCalls: 0,
    checks: [{ label: 'two print statements shown; prediction asked; no endl yet', test: (t) => t.message.includes('هل تظهر الكلمتان') && !t.message.includes('endl') && t.studio?.moment === 3 && t.studio.observationDone === false }] },
  { name: 'm3-observation-correct-prediction', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: execution('GoodMorning'), studio: m3({ prediction: { selectedId: joined.id, selectedLabel: joined.label } }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'collision observation teaches endl via Hi example, not full solution; prediction true', test: (t) => t.studio?.lastExaminer?.runKind === 'observation' && t.studio.momentAttempts === 0 && t.studio.prediction?.matched === true && t.message.includes('endl') && !t.message.includes('cout << "Good" << endl;') }] },
  { name: 'm3-observation-wrong-prediction', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: execution('GoodMorning'), studio: m3({ prediction: { selectedId: split.id, selectedLabel: split.label } }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'different prediction not blamed; judged against original; endl taught', test: (t) => t.studio?.prediction?.matched === false && t.studio.momentAttempts === 0 && t.message.includes('endl') && !/توقعك.*(?:خاطئ|خطأ)/.test(t.message) }] },
  { name: 'm3-noendl-first-real-attempt', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: execution('GoodMorning'), studio: m3({ observationDone: true }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'first real attempt counts once and scaffolds without writing corrected line', test: (t) => t.studio?.momentAttempts === 1 && t.studio.lastExaminer?.runKind === 'attempt' && !t.message.includes('cout << "Good" << endl;') }] },
  { name: 'm3-endl-pass', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.twoGreetings.replace('cout << "Good";', 'cout << "Good" << endl;'), execution: execution('Good\nMorning\n'), studio: m3({ observationDone: true, prediction: { selectedId: joined.id, selectedLabel: joined.label } }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'real attempt counted, prediction compared to original correctly', test: (t) => t.studio?.momentAttempts === 1 && t.studio.prediction?.matched === true && t.studio.passedMoments.includes(3) }] },
  { name: 'm3-backslash-n-pass', body: { trigger: 'run', state: { code: wrap('    cout << "Good\\nMorning";'), execution: execution('Good\nMorning\n'), studio: m3({ observationDone: true }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1 },
  { name: 'm4-next-withholds-remedy', body: { trigger: 'next', state: { code: GREETING, execution: execution('hi'), studio: studio({ moment: 3, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3] }) }, history: [] }, expectNext: false, expectCalls: 0,
    checks: [{ label: 'asks learner to run and read error before revealing semicolon', test: (t) => t.message.includes('حذفنا رمزًا واحدًا عمدًا') && t.message.includes('لا تصلح شيئًا بعد: اضغط «تشغيل»') && !t.message.includes(';') && !t.message.includes('فاصلة') && t.actions.some((a) => a.type === 'write_code') }] },
  { name: 'm4-observation-accurate-and-annotated', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: execution('', false, compileSemicolon), studio: m4() }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'explains line 5 vs reported line 6, names only ;, output annotation present, no failed attempt', test: (t) => t.studio?.momentAttempts === 0 && t.studio.lastExaminer?.runKind === 'observation' && t.actions.some((a) => a.type === 'annotate_output') && t.message.includes('السطر 5') && t.message.includes('السطر 6') && !/علامة تنصيص.*ناق|تنصيص.*ناق/.test(t.message) && !/كل سطر.*تنتهي/.test(t.message) }] },
  { name: 'm4-first-attempt-scaffold', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: execution('', false, compileSemicolon), studio: m4({ observationDone: true }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'first real attempt counted once, not a full corrected line', test: (t) => t.studio?.momentAttempts === 1 && !t.message.includes('cout << "Welcome";') }] },
  { name: 'm4-welcome-pass', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon.replace('Welcome"', 'Welcome";'), execution: execution('Welcome'), studio: m4({ observationDone: true }) }, history: [] }, expectPass: true, expectNext: true, expectCalls: 1,
    checks: [{ label: 'repair opens Next', test: (t) => t.studio?.passedMoments.includes(4) && t.nextLabel === 'التالي' }] },
  { name: 'm5-next-clear-flexible-task', body: { trigger: 'next', state: { code: 'cout << "Welcome";', execution: execution('Welcome'), studio: studio({ moment: 4, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3, 4] }) }, history: [] }, expectNext: false, expectCalls: 0,
    checks: [{ label: 'clear goal is three non-empty chosen lines; no fixed words or coding style', test: (t) => t.message === 'الآن تكتب أنت. في السطر 5 اكتب أوامر طباعة تُظهر ثلاثة أسطر نصية غير فارغة من اختيارك في شاشة النتيجة، على أن تكون كل جملة في سطر مستقل. استخدم `cout` و`endl` ثم اضغط «تشغيل».' }] },
  { name: 'm5-empty-observation', body: { trigger: 'run', state: { code: FIRST_WORD_PUZZLES.openStage, execution: execution(''), studio: m5() }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'empty starter is observation and asks for one command', test: (t) => t.studio?.observationDone === true && t.studio.momentAttempts === 0 && /cout|أمر طباعة/.test(t.message) }] },
  { name: 'm5-two-lines-notyet', body: { trigger: 'run', state: { code: wrap('    cout << "red apples" << endl;\n    cout << "blue skies";'), execution: execution('red apples\nblue skies'), studio: m5({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectPass: false, expectNext: false, expectComplete: false, expectCalls: 1,
    checks: [{ label: 'requests a third non-empty result line without imposing any fixed wording', test: (t) => /ثالث|ناقص|ينقص|أضف/.test(t.message) && /سطر|أسطر/.test(t.message) && !/CodePlay|بالضبط|المطلوب.*Hello/.test(t.message) }] },
  { name: 'm5-glued-notyet', body: { trigger: 'run', state: { code: wrap('    cout << "red apples";\n    cout << "blue skies";\n    cout << "coding is fun";'), execution: execution('red applesblue skiescoding is fun'), studio: m5({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectPass: false, expectNext: false, expectCalls: 1,
    checks: [{ label: 'diagnoses the programming obstacle (no line breaks) without judging chosen words', test: (t) => /endl|\\n|سطر جديد|سطرًا جديدًا|تفصل/.test(t.message) && /سطر|أسطر/.test(t.message) && !/إملاء|حالة الأحرف|الكلمات.*خاطئة|غير صحيحة لغويًا/.test(t.message) }] },
  { name: 'm5-chosen-three-lines-pass', body: { trigger: 'run', state: { code: wrap('    cout << "red apples" << endl;\n    cout << "blue skies" << endl;\n    cout << "coding is fun";'), execution: execution('red apples\nblue skies\ncoding is fun'), studio: m5({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectPass: true, expectComplete: true, expectNext: false, expectCalls: 1,
    checks: [{ label: 'fixed honest closing, not claim of writing entire program alone', test: (t) => t.message.includes('أنهيت الخطوات الخمس') && t.message.includes('أوامرك بنفسك داخل برنامج C++') && !t.message.includes('برنامجًا كاملًا') && t.actions.some((a) => a.type === 'complete_lesson') }] },
  { name: 'gated-next-active-static', body: { trigger: 'next', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: m4({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectNext: false, expectCalls: 0,
    checks: [{ label: 'no transition while active', test: (t) => t.actions.length === 0 && t.message.includes('شغّل أولًا') }] },
  { name: 'hint-first-stage4', body: { trigger: 'hint', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: m4({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectNext: false, expectCalls: 1,
    checks: [{ label: 'first hint adds a small clue, no symbol name or corrected line', test: (t) => !t.message.includes('cout << "Welcome";') && !t.message.includes('`;`') && t.message.length < 420 }] },
  { name: 'hint-second-stage4', body: { trigger: 'hint', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: m4({ observationDone: true, momentAttempts: 1, helpRequests: 1 }) }, history: [] }, expectNext: false, expectCalls: 1,
    checks: [{ label: 'second hint names the missing semicolon', test: (t) => t.message.includes(';') || t.message.includes('الفاصلة المنقوطة') }] },
  { name: 'question-frame-static', body: { trigger: 'question', question: 'ما هذه الأسطر؟', state: { code: STARTER, execution: null, studio: beat('anatomy', { status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1] }) }, history: [] }, expectNext: true, expectCalls: 0,
    checks: [{ label: 'honest one-breath frame explanation only when asked; opens map', test: (t) => t.message === FIRST_WORD_FRAME_EXPLANATION && t.studio?.beat === 'map' && t.actions.some((a) => a.type === 'set_code_view' && a.mode === 'full') }] },
  { name: 'question-endl-stage4', body: { trigger: 'question', question: 'ما معنى endl؟', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: m4({ observationDone: true, momentAttempts: 1 }) }, history: [] }, expectNext: false, expectCalls: 1,
    checks: [{ label: 'answers endl directly, then returns to the actual task', test: (t) => /سطر جديد|ينهي السطر|إنهاء السطر|تنهي سطر/.test(t.message) && /الفاصلة|السطر 5|`;`|آخر السطر/.test(t.message) }] },
  { name: 'question-anxiety-stage4', body: { trigger: 'question', question: 'أنا خائف أن أخرب شيئًا. ماذا أفعل؟', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: execution('', false, compileSemicolon), studio: m4({ observationDone: true, momentAttempts: 1, lastExaminer: { verdict: 'not_yet', reason: 'ينقص ; في آخر السطر 5.', observedStdout: '', predictionMatched: null, runKind: 'attempt' } }) }, history: [] }, expectNext: false, expectCalls: 1,
    checks: [{ label: 'calm reassurance plus one concrete next step', test: (t) => /طبيعي|متوقع|لا بأس|لا يضر|لن يضر|تقلق|تهدأ|يُخرَّب|يُتلف|لا يمكن(?:ك)? أن تخرب|التراجع/.test(t.message) && /السطر 5|الفاصلة|;|أضف|جرّب|آخر السطر/.test(t.message) }] },
];

interface ResultRow { trial: number; name: string; checks: boolean; durationMs: number; calls: number; verdict?: string; runKind?: string; nextLabel?: string; message: string; actions: string[]; error?: string; }
const rows: ResultRow[] = [];
const requestWindow: number[] = [];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
for (let trial = 1; trial <= trials; trial += 1) {
  for (const item of cases.filter((candidate) => !only || only.has(candidate.name))) {
    let calls = 0;
    let modelErrors: string[] = [];
    const requester: ModelRequester = async (system, user, profile) => {
      for (;;) {
        const now = Date.now();
        while (requestWindow.length && now - requestWindow[0] >= 61_000) requestWindow.shift();
        if (requestWindow.length < 4) { requestWindow.push(now); break; }
        await sleep(Math.max(500, 61_000 - (now - requestWindow[0]) + 250));
      }
      calls += 1;
      try { return await requestTeacherModel(system, user, profile ?? modelProfiles.deepseek); }
      catch (error) { modelErrors.push(String(error)); throw error; }
    };
    const started = Date.now();
    try {
      const turn = await driveFirstWordStudio(item.body, requester);
      const state = turn.studio as Studio | undefined;
      const expectations = [
        ...(item.expectPass === undefined ? [] : [(state?.lastExaminer?.verdict === 'pass') === item.expectPass]),
        ...(item.expectNext === undefined ? [] : [(turn.nextReady === true) === item.expectNext]),
        ...(item.expectComplete === undefined ? [] : [turn.actions.some((a) => a.type === 'complete_lesson') === item.expectComplete]),
        ...(item.expectQuestion === undefined ? [] : [turn.actions.some((a) => a.type === 'ask_question') === item.expectQuestion]),
        ...(item.expectCalls === undefined ? [] : [calls === item.expectCalls]),
        ...(item.checks ?? []).map((check) => check.test(turn)),
      ];
      const row: ResultRow = { trial, name: item.name, checks: !turn.fallback && Boolean(turn.message) && expectations.every(Boolean), durationMs: Date.now() - started, calls,
        verdict: state?.lastExaminer?.verdict, runKind: state?.lastExaminer?.runKind, nextLabel: turn.nextLabel, message: turn.message,
        actions: turn.actions.map((a) => a.type), ...(modelErrors.length ? { error: modelErrors.join(' | ') } : turn.fallback ? { error: 'fallback' } : {}) };
      rows.push(row);
      process.stdout.write(`${row.checks ? 'PASS' : 'FAIL'} ${row.name} [${row.durationMs}ms, ${calls} calls] ${JSON.stringify({ verdict: row.verdict, kind: row.runKind, nextLabel: row.nextLabel, actions: row.actions, message: row.message })}\n`);
    } catch (error) {
      rows.push({ trial, name: item.name, checks: false, durationMs: Date.now() - started, calls, message: '', actions: [], error: String(error) });
      process.stdout.write(`ERROR ${item.name}: ${String(error)} ${modelErrors.join(' | ')}\n`);
    }
  }
}
const total = rows.length;
const passedRows = rows.filter((row) => row.checks).length;
const sortedDurations = rows.map((row) => row.durationMs).sort((a, b) => a - b);
const summary = { trials, total, passed: passedRows, failed: total - passedRows, medianMs: sortedDurations[Math.floor(total / 2)] ?? 0, p95Ms: sortedDurations[Math.min(total - 1, Math.floor(total * 0.95))] ?? 0, rows };
writeFileSync('/tmp/first-word-opening-eval.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ total, passed: passedRows, failed: summary.failed, medianMs: summary.medianMs, p95Ms: summary.p95Ms }));
