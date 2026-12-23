import { describe, expect, it } from 'vitest';
import {
  FIRST_WORD_PREDICTION,
  FIRST_WORD_PUZZLES,
  FIRST_WORD_STUDIO_RELEASE,
  FIRST_WORD_STUDIO_VERSION,
  driveFirstWordStudio,
  type FirstWordStudioState,
} from '../../server/firstWordStudio';
import { FIRST_WORD_FRAME_EXPLANATION } from '../../server/firstWordStatic';
import type { ModelRequester, ModelResponse } from '../../server/modelProfiles';

const STARTER = FIRST_WORD_PUZZLES.defaultGreeting;
const GREETING = STARTER.replace('Hello', 'hi');

type ExaminerMock = (input: Record<string, unknown>) => Record<string, unknown>;
type TeacherMock = (input: Record<string, unknown>, system: string) => { message: string; emotion?: string; actions?: unknown[] };

function model(options: { examiner?: ExaminerMock; teacher?: TeacherMock } = {}) {
  const calls: Array<{ role: 'examiner' | 'teacher'; system: string; input: Record<string, unknown> }> = [];
  const requester: ModelRequester = async (system, user) => {
    const match = user.match(/^<(attempt_json|turn_input)>([\s\S]*)<\/\1>$/);
    const input = JSON.parse(match?.[2] ?? '{}') as Record<string, unknown>;
    const role = match?.[1] === 'attempt_json' ? 'examiner' : 'teacher';
    calls.push({ role, system, input });
    let body: Record<string, unknown>;
    if (role === 'examiner') {
      const execution = (input.execution ?? {}) as Record<string, unknown>;
      const stdout = typeof execution.stdout === 'string' ? execution.stdout : '';
      const verdict = options.examiner?.(input) ?? {
        observed_stdout: stdout, evidence: 'دليل للاختبار', reason: 'لم يتحقق الهدف بعد.', prediction_matched: null, run_kind: 'attempt', verdict: 'not_yet',
      };
      body = {
        ...verdict,
        message: typeof verdict.message === 'string' ? verdict.message : 'راجع الخطوة التالية ثم شغّل البرنامج.',
        emotion: typeof verdict.emotion === 'string' ? verdict.emotion : 'encouraging',
        actions: Array.isArray(verdict.actions) ? verdict.actions : [],
      };
      if (typeof body.run_kind !== 'string') body.run_kind = 'attempt';
    } else {
      body = options.teacher?.(input, system) ?? { message: 'رسالة معلم قصيرة.', emotion: 'calm', actions: [] };
    }
    const response: ModelResponse = { text: JSON.stringify(body), inputTokens: 11, outputTokens: 7, durationMs: 3 };
    return response;
  };
  return { requester, calls };
}

const execution = (stdout: string, ok = true, compileOutput = '') => ({ ok, stdout, stderr: '', compileOutput, exitCode: ok ? 0 : 1, timedOut: false });
const studioState = (overrides: Partial<FirstWordStudioState> = {}): FirstWordStudioState => ({
  version: FIRST_WORD_STUDIO_VERSION, release: FIRST_WORD_STUDIO_RELEASE, revision: 0, moment: 2, status: 'active', beat: 'lesson',
  momentAttempts: 0, helpRequests: 0, observationDone: false, passedMoments: [1], ...overrides,
});
const firstBeat = (beat: FirstWordStudioState['beat'], overrides: Partial<FirstWordStudioState> = {}) => studioState({ moment: 1, passedMoments: [], beat, ...overrides });

describe('action-first, model-governed first lesson', () => {
  it('opens with a warm motivating promise and lights only line 5 while keeping the full code visible, without a model call', async () => {
    const mock = model();
    const turn = await driveFirstWordStudio({ trigger: 'start', state: { code: STARTER, execution: null }, history: [] }, mock.requester);
    expect(mock.calls).toHaveLength(0);
    expect(turn.message).toContain('ستكتب أمرًا بعد قليل، وسترى الحاسوب ينفّذه');
    expect(turn.message.startsWith('ستكتب أمرًا بعد قليل')).toBe(true);
    expect(turn.message).not.toContain('اكتب أمرًا');
    expect(turn.message).toContain('أنا عمرو، وسأرافقك خطوة خطوة');
    expect(turn.message).toContain('ثم نمرّن يدك على كتابة الكود');
    expect(turn.message.length).toBeLessThan(190);
    expect(turn.message).not.toContain('ظهور رسالة خطأ');
    expect(turn.nextReady).toBe(true);
    expect(turn.nextLabel).toBe('أرني');
    expect(turn.actions).toContainEqual({ type: 'set_code_view', mode: 'focus', focusLines: [5] });
    expect(turn.studio).toMatchObject({ version: 5, release: 'guided-opening-2026-12-22', moment: 1, status: 'active', beat: 'welcome', momentAttempts: 0 });
  });

  it('guides the interface in short static turns: editor → Run → result, with an explicit label and no wasted call', async () => {
    const editor = await driveFirstWordStudio({ trigger: 'next', state: { code: STARTER, execution: null, studio: firstBeat('welcome') }, history: [] }, model().requester);
    expect(editor.message).toContain('هنا تكتب أوامرك');
    expect(editor.message).toContain('لا تقلق من الأسطر الخافتة؛ ستتعلمها لاحقًا إن شاء الله');
    expect(editor.message).toContain('ما بين `{` و`}` هو موضع أوامرك');
    expect(editor.message).not.toContain('مطوية');
    expect(editor.message.length).toBeLessThan(260);
    expect(editor.nextReady).toBe(true);
    expect(editor.studio?.beat).toBe('editor');
    expect(editor.actions).toContainEqual({ type: 'spotlight', target: 'editor' });
    expect(editor.actions).toContainEqual({ type: 'set_code_view', mode: 'focus', focusLines: [5] });

    const run = await driveFirstWordStudio({ trigger: 'next', state: { code: STARTER, execution: null, studio: editor.studio }, history: [] }, model().requester);
    expect(run.message).toBe('اضغط «تشغيل»، وسنرى معًا ما سيفعله أمرك في شاشة النتيجة.');
    expect(run.nextReady).toBe(false);
    expect(run.nextLabel).toBeUndefined();
    expect(run.studio?.beat).toBe('run');
    expect(run.actions).toContainEqual({ type: 'spotlight', target: 'run_button' });
  });

  it('actually judges a Run fired during the opening instead of repeating the introduction, then gives a short result line', async () => {
    const mock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'Hello', evidence: 'الكود الجاهز عمل', reason: 'نجح التشغيل وظهر الناتج.', prediction_matched: null, verdict: 'pass', message: 'نص ديناميكي طويل لا ينبغي أن يحل محل نص النتيجة المختصر.', emotion: 'proud', actions: [{ type: 'highlight_output' }] }) });
    const turn = await driveFirstWordStudio({ trigger: 'run', state: { code: STARTER, execution: execution('Hello'), studio: firstBeat('welcome') }, history: [] }, mock.requester);
    expect(mock.calls.map((call) => call.role)).toEqual(['examiner']);
    expect(mock.calls[0].input.observation_allowed).toBe(false);
    expect(mock.calls[0].input.help_level).toBe(1);
    expect(mock.calls[0].input.introduced_concepts).toEqual([]);
    expect(mock.calls[0].input.examples).toBeTruthy();
    expect(turn.message).toBe('أحسنت. ظهرت `Hello`؛ هذا ما طلبه سطرك من الحاسوب، وقد نفّذه.');
    expect(turn.nextReady).toBe(true);
    expect(turn.nextLabel).toBe('كيف حدث ذلك؟');
    expect(turn.actions).toContainEqual({ type: 'highlight_output' });
    expect(turn.studio).toMatchObject({ beat: 'result', status: 'passed', passedMoments: [1], momentAttempts: 1, observationDone: true });
  });

  it('explains only the meaningful parts of the visible line, then reveals the frame as a map after the student has acted', async () => {
    const anatomy = await driveFirstWordStudio({ trigger: 'next', state: { code: STARTER, execution: execution('Hello'), studio: firstBeat('result', { status: 'passed', passedMoments: [1], momentAttempts: 1, observationDone: true }) }, history: [] }, model().requester);
    expect(anatomy.message).toContain('`cout`');
    expect(anatomy.message).toContain('`<<`');
    expect(anatomy.message).toContain('`;`');
    expect(anatomy.message).toContain('`;` تُنهي الأمر');
    expect(anatomy.message).not.toContain('#include');
    expect(anatomy.actions).toContainEqual({ type: 'highlight_range', range: { line: 5, from: 5, to: 20 }, primary: true });
    expect(anatomy.studio?.beat).toBe('anatomy');
    expect(anatomy.nextReady).toBe(true);

    const map = await driveFirstWordStudio({ trigger: 'next', state: { code: STARTER, execution: execution('Hello'), studio: anatomy.studio }, history: [] }, model().requester);
    expect(map.message).toContain('هذا برنامجك كله');
    expect(map.message).toContain('لا تقلق إن لم تفهم الأسطر الخافتة الآن؛ سنفهمها لاحقًا');
    expect(map.actions).toContainEqual({ type: 'set_code_view', mode: 'full', focusLines: [5] });
    expect(map.nextReady).toBe(true);
    expect(map.nextLabel).toBe('دوري الآن');
    expect(map.studio?.beat).toBe('map');

    const question = await driveFirstWordStudio({ trigger: 'question', question: 'ما هذه الأسطر؟', state: { code: STARTER, execution: null, studio: anatomy.studio }, history: [] }, model().requester);
    expect(question.message).toBe(FIRST_WORD_FRAME_EXPLANATION);
    expect(question.message).toContain('#include');
    expect(question.studio?.beat).toBe('map');
  });

  it('hands control to the student only after the map, with a clean full view and a new explicit task', async () => {
    const mock = model();
    const map = firstBeat('map', { status: 'passed', passedMoments: [1], momentAttempts: 1, observationDone: true });
    const turn = await driveFirstWordStudio({ trigger: 'next', state: { code: STARTER, execution: execution('Hello'), studio: map }, history: [] }, mock.requester);
    expect(mock.calls).toHaveLength(0);
    expect(turn.message).toBe('الآن نمرّن يدك على كتابة الكود. في السطر 5 غيّر الكلمة `Hello` بين علامتي التنصيص إلى تحية قصيرة من اختيارك، مثل `hi` أو `Welcome`. أبقِ علامتي التنصيص `"` والفاصلة المنقوطة `;` كما هما، ثم اضغط «تشغيل».');
    expect(turn.nextReady).toBe(false);
    expect(turn.actions).toContainEqual({ type: 'set_code_view', mode: 'full' });
    expect(turn.actions).toContainEqual({ type: 'write_code', text: FIRST_WORD_PUZZLES.defaultGreeting, mode: 'instant' });
    expect(turn.studio).toMatchObject({ moment: 2, status: 'active', beat: 'lesson', passedMoments: [1], observationDone: false });
  });

  it('re-entering with saved state uses fixed guidance for the current beat instead of calling the model', async () => {
    const mock = model();
    const turn = await driveFirstWordStudio({ trigger: 'start', state: { code: STARTER, execution: null, studio: firstBeat('editor') }, history: [] }, mock.requester);
    expect(mock.calls).toHaveLength(0);
    expect(turn.message).toContain('هنا تكتب أوامرك');
    expect(turn.studio?.beat).toBe('editor');
    expect(turn.nextReady).toBe(true);
  });

  it('stage 2: untouched Hello is one observation; repetition counts once; any changed non-empty text passes and the criteria demand flexibility', async () => {
    const observation = model({ examiner: () => ({ run_kind: 'observation', observed_stdout: 'Hello', evidence: 'الكود الأصلي', reason: 'يعرض النص الافتراضي.', prediction_matched: null, verdict: 'not_yet', message: 'ظهرت `Hello`، وهي الكلمة التي بين علامتي التنصيص. اختر تحية قصيرة تناسبك وغيّر بها `Hello` في السطر 5 ثم شغّل.' }) });
    const before = studioState({ moment: 2, beat: 'lesson' });
    const first = await driveFirstWordStudio({ trigger: 'run', state: { code: STARTER, execution: execution('Hello'), studio: before }, history: [] }, observation.requester);
    expect(observation.calls[0].input.help_level).toBe(1);
    expect(observation.calls[0].input.introduced_concepts).toEqual(['cout', '<<', 'النص', ';']);
    expect(first.studio).toMatchObject({ momentAttempts: 0, observationDone: true, status: 'active' });
    expect(first.nextReady).toBe(false);
    const sentCriteria = (observation.calls[0].input.moment as { criteria: string[] }).criteria.join(' ');
    expect(sentCriteria).toContain('مقبولة بأي لغة');
    expect(sentCriteria).toContain('`hi` و`Welcome`');
    expect(sentCriteria).not.toContain('لا تقبل إلا');

    const again = model({ examiner: () => ({ run_kind: 'observation', observed_stdout: 'Hello', evidence: 'إعادة دون تعديل', reason: 'لم يغيّر الطالب النص.', verdict: 'not_yet', message: 'ما زالت الشاشة تعرض `Hello`. في السطر 5 استبدل `Hello` بـ `Hi` ثم شغّل.' }) });
    const retry = await driveFirstWordStudio({ trigger: 'run', state: { code: STARTER, execution: execution('Hello'), studio: first.studio }, history: [] }, again.requester);
    expect(again.calls[0].input.help_level).toBe(1);
    expect(retry.studio).toMatchObject({ momentAttempts: 1, observationDone: true, status: 'active', lastExaminer: { runKind: 'attempt' } });

    const greeting = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'hi', evidence: 'ظهر النص الجديد hi', reason: 'غيّر الطالب Hello إلى hi داخل العلامتين.', prediction_matched: null, verdict: 'pass', message: 'أحسنت. ظهرت `hi` كما كتبتها بين علامتي التنصيص؛ `cout` يعرض النص كما هو.' }) });
    const passed = await driveFirstWordStudio({ trigger: 'run', state: { code: GREETING, execution: execution('hi'), studio: retry.studio }, history: [] }, greeting.requester);
    expect(passed.nextReady).toBe(true);
    expect(passed.studio).toMatchObject({ moment: 2, status: 'passed', momentAttempts: 2, passedMoments: [1, 2] });
  });

  it('stage 3: gives the two visible print statements and an ungraded four-option prediction card, with no endl hint yet', async () => {
    const mock = model();
    const before = studioState({ moment: 2, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2] });
    const turn = await driveFirstWordStudio({ trigger: 'next', state: { code: GREETING, execution: execution('hi'), studio: before }, history: [] }, mock.requester);
    expect(mock.calls).toHaveLength(0);
    expect(turn.message).toBe('لنلاحظ معًا: هنا أمران للطباعة، كل منهما في سطر من الكود. هل تظهر الكلمتان في سطر واحد أم سطرين؟ اختر توقعك ثم شغّل.');
    expect(turn.message).not.toContain('endl');
    expect(turn.actions).toContainEqual({ type: 'write_code', text: FIRST_WORD_PUZZLES.twoGreetings, mode: 'instant' });
    const card = turn.actions.find((action) => action.type === 'ask_question') as unknown as { question: { code: string; options: Array<Record<string, unknown>> } };
    expect(card.question.code).toBe(FIRST_WORD_PUZZLES.twoGreetings);
    expect(card.question.options).toHaveLength(4);
    expect(card.question.options.every((option) => !('correct' in option))).toBe(true);
    expect(card.question.options).toContainEqual({ id: 'unsure', label: 'لست متأكدًا' });
    expect(turn.studio).toMatchObject({ moment: 3, status: 'active', beat: 'lesson', observationDone: false, passedMoments: [1, 2] });
  });

  it('stage 3: records prediction before running, compares it to original stdout after refinement, and teaches endl only in the observation reply', async () => {
    const before = studioState({ moment: 3, passedMoments: [1, 2] });
    const record = await driveFirstWordStudio({ trigger: 'answer', answerOptionId: 'joined', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: null, studio: before }, history: [] }, model().requester);
    expect(record.studio?.prediction).toEqual({ selectedId: 'joined', selectedLabel: '`GoodMorning` في سطر واحد' });
    expect(record.message).toBe('سُجّل توقعك. شغّل لنرى ما يحدث.');
    const late = await driveFirstWordStudio({ trigger: 'answer', answerOptionId: 'split', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: null, studio: { ...before, observationDone: true } }, history: [] }, model().requester);
    expect(late.studio?.prediction).toBeUndefined();

    // Deliberately return null: for a recorded explicit choice the server derives the comparison from the original stdout.
    const first = model({ examiner: () => ({ run_kind: 'observation', observed_stdout: 'GoodMorning', evidence: 'الكلمتان ملتصقتان', reason: 'الكود الأصلي يطبع GoodMorning.', prediction_matched: null, verdict: 'not_yet', message: 'ظهرت `GoodMorning` في سطر واحد. لبدء سطر جديد نرسل `endl`، مثل: `cout << "Hi" << endl;` طبّق الفكرة على سطر `Good`.', emotion: 'thinking', actions: [{ type: 'highlight_output' }] }) });
    const observedState = { ...before, prediction: { selectedId: 'joined', selectedLabel: '`GoodMorning` في سطر واحد' } };
    const observed = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.twoGreetings, execution: execution('GoodMorning'), studio: observedState }, history: [] }, first.requester);
    expect(first.calls[0].input.examples).toEqual(expect.arrayContaining([expect.stringContaining('endl')]));
    expect(first.calls[0].input.introduced_concepts).toEqual(['cout', '<<', 'النص', ';']);
    expect(observed.studio).toMatchObject({ status: 'active', momentAttempts: 0, observationDone: true, prediction: { matched: true } });
    const sent = first.calls[0].input.prediction as Record<string, unknown>;
    expect(sent.source_stdout).toBe('GoodMorning');

    const fixedCode = FIRST_WORD_PUZZLES.twoGreetings.replace('cout << "Good";', 'cout << "Good" << endl;');
    const passedMock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'Good\nMorning\n', evidence: 'سطران بالترتيب', reason: 'حقّق الطالب الهدف.', prediction_matched: null, verdict: 'pass', message: 'ظهرت `Good` ثم `Morning` في سطرين مستقلين. `endl` تنهي السطر الحالي فتبدأ `Morning` في سطر جديد.', actions: [{ type: 'highlight_output' }] }) });
    const passed = await driveFirstWordStudio({ trigger: 'run', state: { code: fixedCode, execution: execution('Good\nMorning\n'), studio: observed.studio }, history: [] }, passedMock.requester);
    expect(passed.nextReady).toBe(true);
    expect(passedMock.calls[0].input.introduced_concepts).toEqual(['cout', '<<', 'النص', ';', 'endl']);
    expect(passedMock.calls[0].input.help_level).toBe(2);
    expect(passed.studio).toMatchObject({ status: 'passed', momentAttempts: 1, passedMoments: [1, 2, 3], prediction: { matched: true } });
  });

  it('keeps Next sticky after a pass even if the student experiments with broken code', async () => {
    const before = studioState({ moment: 3, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3] });
    const mock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: '', evidence: 'خطأ', reason: 'الكود التجريبي لا يترجم.', prediction_matched: null, verdict: 'not_yet', message: 'الكود الجديد لا يعمل. يمكنك إصلاحه أو الضغط على «التالي» للمتابعة.', actions: [] }) });
    const turn = await driveFirstWordStudio({ trigger: 'run', state: { code: 'broken', execution: execution('', false, 'error'), studio: before }, history: [] }, mock.requester);
    expect(turn.nextReady).toBe(true);
    expect(turn.studio).toMatchObject({ status: 'passed', passedMoments: [1, 2, 3], momentAttempts: 2 });
  });

  it('stage 4 now withholds the answer until the error is seen; observation is calm, evidence accurate, and annotation guaranteed', async () => {
    const before = studioState({ moment: 3, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3] });
    const next = await driveFirstWordStudio({ trigger: 'next', state: { code: GREETING, execution: null, studio: before }, history: [] }, model().requester);
    expect(next.message).toContain('حذفنا رمزًا واحدًا عمدًا');
    expect(next.message).toContain('لا تصلح شيئًا بعد: اضغط «تشغيل»');
    expect(next.message).not.toContain('فاصلة منقوطة');
    expect(next.message).not.toContain('`;`');
    expect(next.actions).toContainEqual({ type: 'write_code', text: FIRST_WORD_PUZZLES.missingSemicolon, mode: 'instant' });
    expect(next.studio).toMatchObject({ moment: 4, beat: 'lesson', observationDone: false });

    const compile = "main.cpp: In function 'int main()':\nmain.cpp:6:5: error: expected ';' before 'return'\n    6 |     return 0;\n      |     ^~~~~~\n";
    const mock = model({ examiner: () => ({ run_kind: 'observation', observed_stdout: '', evidence: 'ينقص ; في آخر السطر 5.', reason: 'الكود لا يترجم لنقص ; في السطر 5.', prediction_matched: null, verdict: 'not_yet', message: 'توقف البرنامج قبل أن يعمل، وهذا متوقع. ينقص آخر السطر 5 رمز `;` (الفاصلة المنقوطة)، ولاحظ الحاسوب ذلك عند السطر 6. أضفه ثم شغّل.', emotion: 'empathetic', actions: [{ type: 'highlight_text', anchor: 'Welcome', line: 5 }] }) });
    const turn = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: execution('', false, compile), studio: next.studio }, history: [] }, mock.requester);
    const sent = mock.calls[0].input.execution as Record<string, unknown>;
    expect(sent.compile_error).toContain("expected ';'");
    expect(sent.compile_error).not.toContain('missing terminating');
    expect(mock.calls[0].input.examples).toEqual(expect.arrayContaining([expect.stringContaining('السطر 6')]));
    expect(turn.message).not.toContain('علامة تنصيص');
    expect(turn.actions).toContainEqual({ type: 'annotate_output', message: 'ينقص ; في آخر السطر 5.', line: 6 });
    expect(turn.studio).toMatchObject({ moment: 4, momentAttempts: 0, observationDone: true, status: 'active' });
  });

  it('stage 4 passes only after Welcome is produced; Next remains gated while active', async () => {
    const before = studioState({ moment: 4, passedMoments: [1, 2, 3], observationDone: true });
    const mock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'Welcome', evidence: 'الكود يعمل', reason: 'أضاف الفاصلة المنقوطة.', prediction_matched: null, verdict: 'pass', message: 'ظهرت `Welcome`، فقد أصلحت الخطأ. الفاصلة المنقوطة `;` في نهاية السطر 5 أنهت أمر الطباعة.' }) });
    const turn = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon.replace('Welcome"', 'Welcome";'), execution: execution('Welcome'), studio: before }, history: [] }, mock.requester);
    expect(turn.nextReady).toBe(true);
    expect(turn.studio).toMatchObject({ moment: 4, status: 'passed', momentAttempts: 1, passedMoments: [1, 2, 3, 4] });
    const blocked = await driveFirstWordStudio({ trigger: 'next', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: studioState({ moment: 4, momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3] }) }, history: [] }, model().requester);
    expect(blocked.nextReady).toBe(false);
    expect(blocked.actions).toEqual([]);
    expect(blocked.message).toContain('شغّل أولًا');
  });

  it('stage 5 asks clearly for three non-empty result lines with free content and style, completes only on pass, and uses the fixed honest summary', async () => {
    const before = studioState({ moment: 4, status: 'passed', momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3, 4] });
    const next = await driveFirstWordStudio({ trigger: 'next', state: { code: 'cout << "Welcome";', execution: null, studio: before }, history: [] }, model().requester);
    expect(next.message).toBe('الآن تكتب أنت. في السطر 5 اكتب أوامر طباعة تُظهر ثلاثة أسطر نصية غير فارغة من اختيارك في شاشة النتيجة، على أن تكون كل جملة في سطر مستقل. استخدم `cout` و`endl` ثم اضغط «تشغيل».');
    expect(next.actions).toContainEqual({ type: 'write_code', text: FIRST_WORD_PUZZLES.openStage, mode: 'instant' });
    expect(next.studio).toMatchObject({ moment: 5, status: 'active', observationDone: false, passedMoments: [1, 2, 3, 4] });

    const output = 'red apples\nblue skies\ncoding is fun';
    const code = FIRST_WORD_PUZZLES.openStage.replace('    return 0;', '    cout << "red apples" << endl;\n    cout << "blue skies" << endl;\n    cout << "coding is fun";\n    return 0;');
    const mock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: output, evidence: 'ثلاثة أسطر غير فارغة', reason: 'حققت النتيجة المطلوبة.', prediction_matched: null, verdict: 'pass', message: 'نص مؤقت من الفاحص.', emotion: 'proud', actions: [{ type: 'highlight_output' }] }) });
    const turn = await driveFirstWordStudio({ trigger: 'run', state: { code, execution: execution(output), studio: next.studio }, history: [] }, mock.requester);
    const sentCriteria = (mock.calls[0].input.moment as { criteria: string[] }).criteria.join(' ');
    expect(sentCriteria).toContain('المحتوى والأسلوب حران');
    expect(sentCriteria).toContain('أي كلمات أو لغة');
    expect(sentCriteria).not.toContain('CodePlay');
    expect(turn.message).toBe('أحسنت. أنهيت الخطوات الخمس: طبعت نصًا، وفصلت الأسطر، وأصلحت خطأً، وكتبت أوامرك بنفسك داخل برنامج C++.\n\nأنا فخور بما صنعت. يمكنك الآن العودة إلى رحلة التعلم.');
    expect(turn.message).not.toContain('نص مؤقت');
    expect(turn.message).not.toContain('برنامجًا كاملًا');
    expect(turn.actions).toContainEqual({ type: 'complete_lesson' });
    expect(turn.nextReady).toBe(false);
    expect(turn.studio).toMatchObject({ moment: 5, status: 'completed', passedMoments: [1, 2, 3, 4, 5] });
    const again = await driveFirstWordStudio({ trigger: 'run', state: { code, execution: execution(output), studio: turn.studio }, history: [] }, model().requester);
    expect(again.message).toContain('أنهيت الخطوات الخمس');
    expect(again.actions.some((action) => action.type === 'complete_lesson')).toBe(false);
  });

  it('not_yet and unsure never complete; unsure is not counted as an attempt', async () => {
    const before = studioState({ moment: 5, momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3, 4] });
    const notYet = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'Hello\nC++', evidence: 'سطران فقط', reason: 'لم يظهر سطر ثالث.', prediction_matched: null, verdict: 'not_yet', message: 'ظهر سطران فقط. المطلوب ثلاثة أسطر نصية غير فارغة في النتيجة: أضف أمر طباعة ثالثًا قبل `return 0` ثم شغّل.' }) });
    const fail = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.openStage, execution: execution('Hello\nC++'), studio: before }, history: [] }, notYet.requester);
    expect(fail.nextReady).toBe(false);
    expect(fail.actions.some((action) => action.type === 'complete_lesson')).toBe(false);
    expect(fail.studio).toMatchObject({ status: 'active', momentAttempts: 2 });
    const unsureMock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: 'Hello\nC++', evidence: 'غير واضح', reason: 'الأدلة غير كافية.', prediction_matched: null, verdict: 'unsure', message: 'لا يمكنني قراءة النتيجة.' }) });
    const unsure = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.openStage, execution: execution('Hello\nC++'), studio: before }, history: [] }, unsureMock.requester);
    expect(unsure.message).toBe('لم أستطع قراءة هذه النتيجة بوضوح. اضغط «تشغيل» مرة أخرى.');
    expect(unsure.studio).toMatchObject({ status: 'active', momentAttempts: 1 });
    expect(unsure.nextReady).toBe(false);
  });

  it('never accepts a pass that contradicts a failed execution', async () => {
    const mock = model({ examiner: () => ({ run_kind: 'attempt', observed_stdout: '', evidence: 'فشل التنفيذ', reason: 'تعارض', prediction_matched: null, verdict: 'pass', message: 'نجح.' }) });
    const failed = await driveFirstWordStudio({ trigger: 'run', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: execution('', false, 'expected ;'), studio: studioState({ moment: 4, passedMoments: [1, 2, 3], observationDone: true }) }, history: [] }, mock.requester);
    expect(mock.calls).toHaveLength(2);
    expect(failed.fallback).toBe(true);
    expect(failed.nextReady).toBe(false);
    expect(failed.studio).toBeUndefined();
  });

  it('uses one adaptive teacher call for a hint, passes introduced concepts/help level/examples, and never exposes a full corrected line first', async () => {
    const mock = model({ teacher: () => ({ message: 'التوقف سببه رمز واحد في نهاية السطر 5. ما وظيفة الفاصلة المنقوطة في إنهاء أمر الطباعة؟', emotion: 'calm' }) });
    const before = studioState({ moment: 4, momentAttempts: 1, observationDone: true, passedMoments: [1, 2, 3] });
    const hint = await driveFirstWordStudio({ trigger: 'hint', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: before }, history: [{ role: 'teacher', text: 'بطاقة الخطوة' }] }, mock.requester);
    expect(mock.calls.map((call) => call.role)).toEqual(['teacher']);
    expect(mock.calls[0].input.examples).toEqual(expect.arrayContaining([expect.stringContaining('السطر 6')]));
    expect(mock.calls[0].input.examples).not.toContainEqual(expect.stringContaining('cout << "Welcome";'));
    expect(mock.calls[0].input.help_level).toBe(1);
    expect(mock.calls[0].input.introduced_concepts).toEqual(['cout', '<<', 'النص', ';', 'endl']);
    expect(hint.studio).toMatchObject({ moment: 4, momentAttempts: 1, helpRequests: 1 });
    expect(hint.nextReady).toBe(false);
    const blocked = await driveFirstWordStudio({ trigger: 'next', state: { code: FIRST_WORD_PUZZLES.missingSemicolon, execution: null, studio: before }, history: [] }, model().requester);
    expect(blocked.nextReady).toBe(false);
    expect(blocked.actions).toEqual([]);
  });
});
