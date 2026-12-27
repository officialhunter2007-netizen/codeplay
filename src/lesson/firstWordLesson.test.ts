import { describe, expect, it } from 'vitest';
import { driveModelTeacher } from '../../server/modelTeacher';
import {
  advanceFirstWord, ADD_PROGRAM, BROKEN_PROGRAM, BUGGY_PROGRAM, HELLO_PROGRAM, MATH_PROGRAM, PROJECT_SKELETON,
  type LessonEvent, type LessonProgress, type LessonStepId, type LessonTurn,
} from './firstWordLesson';

let turn: LessonTurn;
let code = '';

function send(trigger: string, extra: Partial<LessonEvent> = {}) {
  turn = advanceFirstWord(turn?.lesson.progress, { trigger, code, execution: null, ...extra });
  if (turn.lesson.setCode !== undefined) code = turn.lesson.setCode;
  return turn;
}
function run(stdout: string, source = code) { code = source; return send('run', { execution: { ok: true, stdout, code } }); }
function fail(source: string, compileOutput = 'main.cpp:5:1: error') { code = source; return send('run', { execution: { ok: false, stdout: '', compileOutput, code } }); }
/** «التالي» يعرض البطاقة، ثم يختار الطالب. */
function pick(optionId: string) {
  if (!turn.lesson.question) send('next');
  return send('answer', { answer: { questionId: turn.lesson.question!.id, optionId } });
}
const step = () => turn.lesson.progress.step;
const program = (...lines: string[]) => HELLO_PROGRAM.replace('    cout << "Hello";', lines.map((line) => `    ${line}`).join('\n'));

function start() {
  turn = undefined as unknown as LessonTurn;
  code = '';
  send('start');
}
function at(target: LessonStepId, source: string) {
  start();
  Object.assign(turn.lesson.progress, { step: target, baseCode: source, name: 'سارة' });
  code = source;
}
const PROJECT = program('cout << "سارة" << endl;', 'cout << "7+2" << endl;', 'cout << 7+2 << endl;');

describe('مشاهد التحدي الأول', () => {
  it('يمشي المشاهد الثمانية عشر كاملة حتى الإكمال', () => {
    start();
    expect(turn.message).toContain('البرنامج');
    send('next'); expect(step()).toBe('tea'); expect(turn.lesson.question).toBeUndefined();
    pick('b'); expect(turn.message).toContain('بترتيب أوامرك'); send('next');
    run('Hello'); expect(turn.message).toContain('أول برنامج'); send('next');
    pick('b'); send('next'); expect(step()).toBe('name_task');
    run('سارة', program('cout << "سارة";')); expect(turn.message).toContain('ظهر اسمك'); send('next');
    expect(code).toBe(MATH_PROGRAM);
    // التوقع يفتح التشغيل مباشرة ويبقى في كلام المعلم قبل التشغيل وبعده.
    pick('a'); expect(step()).toBe('math_run'); expect(turn.lesson.runAllowed).toBe(true);
    expect(turn.message).toContain('**توقّعت:** `5`');
    expect(turn.message).not.toContain('2+3');
    run('2+3');
    expect(turn.message).toContain('**توقّعت:** `5`\n**وظهر فعلاً:** `2+3`\n**مختلفان.**');
    send('next');
    run('5', program('cout << 2+3;')); send('next');
    expect(code).toBe(BROKEN_PROGRAM);
    fail(BROKEN_PROGRAM); expect(step()).toBe('semi_fix');
    expect(turn.actions.map((action) => action.type)).toEqual(['highlight_range', 'annotate_output']);
    run('Hello', HELLO_PROGRAM); send('next');
    pick('a'); expect(step()).toBe('lines_run');
    run('HelloWelcome'); expect(turn.message).toContain('**متطابقان: توقّعك صحيح.**'); send('next');
    expect(turn.lesson.progress.guess).toBeUndefined();
    run('Hello\nWelcome', program('cout << "Hello" << endl;', 'cout << "Welcome";')); send('next');
    expect(code).toBe(ADD_PROGRAM);
    run('Hello\nWelcome\nDone', program('cout << "Hello" << endl;', 'cout << "Welcome" << endl;', 'cout << "Done";')); send('next');
    expect(code).toBe(BUGGY_PROGRAM);
    run('I found\nthe bugs', program('cout << "I found" << endl;', 'cout << "the bugs" << endl;')); send('next');
    expect(code).toBe(PROJECT_SKELETON);
    run('سارة\n7+2\n9', PROJECT); send('next');
    expect(step()).toBe('quiz');
    pick('a'); pick('a'); pick('a'); pick('b'); // خطآن: لا اجتياز
    expect(turn.lesson.complete).toBeUndefined();
    expect(turn.message).toContain('أخطأت فيها فقط');
    pick('c'); pick('b'); pick('a');
    expect(step()).toBe('done');
    expect(turn.lesson.complete).toBeUndefined();
    send('next');
    expect(turn.lesson.complete).toBe(true);
  });

  it('يتساهل في الأرقام والأسماء والكلمات ما دامت الفكرة صحيحة', () => {
    const cases: Array<[LessonStepId, string, string[]]> = [
      ['math_task', '10', ['cout << 2+8;']],
      ['semi_fix', 'Hi', ['cout << "Hi";']],
      ['add_task', 'Hello\nWelcome\nbye', ['cout << "Hello" << endl;', 'cout << "Welcome" << endl;', 'cout << "bye";']],
      ['bugs', 'i found\nThe  bugs', ['cout << "i found" << endl;', 'cout << "The  bugs" << endl;']],
      ['project', 'amr\n2+8\n10', ['cout << "amr"<<endl;', 'cout << "2+8"<<endl;', 'cout << 2+8<<endl;']],
    ];
    for (const [id, stdout, body] of cases) {
      at(id, HELLO_PROGRAM);
      run(stdout, program(...body));
      expect(turn.lesson.progress.passed, id).toBe(true);
    }
  });

  it('لا يتجاوز مشهداً فيه مهمة قبل إنجازها', () => {
    at('name_task', HELLO_PROGRAM);
    send('next');
    expect(step()).toBe('name_task');
    run('Hello');
    expect(turn.message).toContain('لم يتغير الكود بعد');
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يقدّم في اللغز: موضع الخطأ، ثم تلميحاً، ثم الحل، دون انتقال تلقائي', () => {
    start(); send('next');
    pick('a'); expect(turn.message).toContain('بأيهما يبدأ');
    pick('a'); expect(turn.message).toContain('أولاً');
    pick('c'); expect(turn.message).toContain('الإجابة الصحيحة');
    send('next'); expect(step()).toBe('tea');
  });

  it('يعطي تلميحاً واحداً في كل طلب', () => {
    at('math_task', MATH_PROGRAM);
    send('question', { text: 'أريد تلميح' });
    expect(turn.message).toContain('تذكّر ماذا حدث');
    expect(turn.askModel).toBeUndefined();
    send('help');
    expect(turn.message).toContain('أنت تريد الحساب');
  });

  it.each([
    ['bugs', 'Cout << "I found" << endl;', 'بحرف صغير'],
    ['add_task', 'cout << "Done;', 'علامتي اقتباس'],
    ['add_task', 'cout << Done;', 'ضعها بين علامتي اقتباس'],
    ['add_task', 'cout "Done";', 'ينقصك الرمز `<<`'],
    ['add_task', 'cout << "Done"', 'لم ينته بعد'],
    ['add_task', 'cout << "Done;"', 'ضمن النص'],
    ['name_task', 'cout << سارة;', 'أعد العلامتين حول اسمك'],
    ['math_task', 'cout << 2+3";', 'احذف العلامتين معاً'],
    ['semi_fix', 'cout << "Hello;"', 'انقلها إلى خارج'],
  ] as Array<[LessonStepId, string, string]>)('%s: %s', (target, line, expected) => {
    at(target, HELLO_PROGRAM);
    fail(program(line));
    expect(turn.message).toContain(expected);
    expect(turn.actions[0].type).toBe('highlight_range');
  });

  it('يفحص الكود والنتيجة معاً', () => {
    at('math_task', MATH_PROGRAM);
    run('5', program('cout << 5;'));
    expect(turn.message).toContain('بنفسك');
    at('project', PROJECT_SKELETON);
    run('سارة\n7+2\n9', program('cout << "سارة" << endl;', 'cout << "7+2" << endl;', 'cout << 9;'));
    expect(turn.message).toContain('كتبت `9` بنفسك');
    run('سارة\n7+2\n9\nx', program('cout << "x";'));
    expect(turn.message).toContain('ثلاثة أسطر بالضبط');
    run('سارةendl', program('cout << "سارةendl";'));
    expect(turn.message).toContain('ظهرت كلمة `endl`');
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يرفض نتيجة تشغيل تعود لنسخة قديمة من الكود', () => {
    at('project', PROJECT_SKELETON);
    send('run', { code: PROJECT, execution: { ok: true, stdout: 'سارة\n7+2\n9', code: 'old' } });
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يعرّف عمرو بنفسه ويقفل التشغيل خارج مهام التشغيل', () => {
    start();
    expect(turn.message).toContain('أنا المعلم عمرو');
    expect(turn.lesson.runAllowed).toBe(false);
    send('next');
    expect(turn.lesson.runAllowed).toBe(false);
    pick('b'); send('next');
    expect(turn.lesson.runAllowed).toBe(true);
    run('Hello');
    expect(turn.lesson.runAllowed).toBe(false);
  });

  const watchTurn = (step: LessonStepId, studentCode: string, reply: string) => driveModelTeacher(
    { trigger: 'watch', watch: 'edit', lesson: { v: 3, step, baseCode: HELLO_PROGRAM }, challengeBrief: { id: 'first-word' }, state: { code: studentCode } },
    async () => ({ text: reply, inputTokens: 1, outputTokens: 1, durationMs: 1 }),
  );

  it('المراقبة: النموذج يتدخل أو يصمت دون تغيير الدرس', async () => {
    const edited = program('cout << "x";');
    const spoken = await watchTurn('welcome', edited, JSON.stringify({ speak: true, message: 'غيّرت السطر قبل وقته.', actions: [{ type: 'run_code' }] }));
    expect(spoken.message).toBe('غيّرت السطر قبل وقته.');
    expect(spoken.actions).toEqual([]);
    expect(spoken.lesson).toBeUndefined();
    const quiet = await watchTurn('name_task', edited, JSON.stringify({ speak: false }));
    expect(quiet.silent).toBe(true);
    const broken = await watchTurn('name_task', edited, 'not json');
    expect(broken.silent).toBe(true);
    const unchanged = await watchTurn('name_task', HELLO_PROGRAM, JSON.stringify({ speak: true, message: 'لا' }));
    expect(unchanged.silent).toBe(true);
  });

  it('كل خيط يبدأ من عبارة موجودة فعلاً في رسالة المشهد', () => {
    for (const id of ['welcome', 'first_run', 'name_task', 'math_run', 'semi_break', 'semi_fix', 'lines_run', 'endl_task'] as LessonStepId[]) {
      at(id, HELLO_PROGRAM);
      send('start');
      const text = turn.message.replace(/[`*]/g, '');
      expect(turn.lesson.pointers!.length > 0, id).toBe(true);
      for (const pointer of turn.lesson.pointers!) expect(text, id).toContain(pointer.phrase);
    }
  });

  it('سؤال اللغز نص عربي بلا أقواس تظهر كرموز برمجية', () => {
    start(); send('next'); send('next');
    expect(/[(){}\[\]<>=#]/.test(turn.lesson.question!.prompt)).toBe(false);
  });

  it('يعلن تغيير الكود فقط حين يتغيّر فعلاً', () => {
    at('name_task', HELLO_PROGRAM);
    run('سارة', program('cout << "سارة";'));
    send('next');
    expect(turn.message).toContain('انظر إلى المحرر');
    start(); send('next');
    expect(turn.message.includes('انظر إلى المحرر')).toBe(false);
  });

  it('لا يسمح للنموذج بالكتابة أو الإكمال أو تغيير المرحلة', async () => {
    const reply = JSON.stringify({ message: 'شرح', complete: true, actions: [{ type: 'write_code', text: 'x' }, { type: 'complete_lesson' }, { type: 'set_stage', value: 10 }] });
    const result = await driveModelTeacher(
      { trigger: 'question', question: 'ما معنى cout؟', lesson: { v: 3, step: 'project' }, challengeBrief: { id: 'first-word' }, state: { code: PROJECT_SKELETON, execution: { ok: true } } },
      async () => ({ text: reply, inputTokens: 1, outputTokens: 1, durationMs: 1 }),
    );
    expect(result.message).toBe('شرح');
    expect(result.actions).toEqual([]);
    expect((result.lesson?.progress as LessonProgress | undefined)?.step).toBe('project');
    expect(result.lesson?.complete).toBeUndefined();
  });
});
