import { describe, expect, it } from 'vitest';
import { driveModelTeacher } from '../../server/modelTeacher';
import {
  advanceFirstWord, BROKEN_PROGRAM, HELLO_PROGRAM, PROJECT_LINES, PROJECT_SKELETON,
  type LessonEvent, type LessonTurn,
} from './firstWordLesson';

let turn: LessonTurn;
let code = '';

function send(trigger: string, extra: Partial<LessonEvent> = {}) {
  turn = advanceFirstWord(turn?.lesson.progress, { trigger, code, execution: null, ...extra });
  if (turn.lesson.setCode !== undefined) code = turn.lesson.setCode;
  return turn;
}
const run = (stdout: string, source = code, ok = true) => { code = source; return send('run', { execution: { ok, stdout, code } }); };
const pick = (optionId: string) => send('answer', { answer: { questionId: turn.lesson.question!.id, optionId } });
const step = () => turn.lesson.progress.step;
const line = (value: string) => HELLO_PROGRAM.replace('"Hello"', value);
const statements = (lines: string[]) => HELLO_PROGRAM.replace('    cout << "Hello";', lines.map((text) => `    cout << "${text}" << endl;`).join('\n'));

function start() {
  turn = undefined as unknown as LessonTurn;
  code = '';
  send('start');
}

function reachProject() {
  start();
  for (let i = 0; i < 5; i += 1) send('next');
  pick('b');
  run('Hello'); send('next'); send('next'); send('next');
  run('Welcome', line('"Welcome"')); send('next'); send('next');
  run('My First Program', line('"My First Program"')); send('next'); send('next');
  run('', BROKEN_PROGRAM, false);
  run('Hello', HELLO_PROGRAM); send('next'); send('next');
  run('HelloWelcomeI am learning C++', statements(['Hello', 'Welcome', 'I am learning C++']).replaceAll(' << endl', ''));
  send('next'); send('next');
  run('Hello\nWelcome\nI am learning C++\n', statements(['Hello', 'Welcome', 'I am learning C++']));
  send('next');
}

describe('مدير مراحل التحدي الأول', () => {
  it('يبدأ بترحيب دون كود مطلوب ولا أسئلة', () => {
    start();
    expect(turn.lesson.stage).toBe(1);
    expect(turn.lesson.question).toBeUndefined();
    expect(turn.nextReady).toBe(true);
  });

  it('لا يتقدم بزر «التالي» قبل إنجاز المهمة، ولا بتشغيل ناجح لا يحقق الهدف', () => {
    start();
    for (let i = 0; i < 5; i += 1) send('next');
    expect(turn.lesson.question?.id).toBe('meaning');
    send('next');
    expect(step()).toBe('meaning_question');
    pick('b'); run('Hello'); send('next'); send('next'); send('next');
    expect(step()).toBe('cout_task');
    send('next');
    expect(step()).toBe('cout_task');
    run('Hello');
    expect(turn.lesson.progress.passed).toBe(false);
    expect(turn.nextReady).toBe(false);
  });

  it('يرفض نتيجة تشغيل تعود لنسخة قديمة من الكود', () => {
    reachProject();
    send('run', { code: PROJECT_SKELETON, execution: { ok: true, stdout: PROJECT_LINES.join('\n'), code: 'old' } });
    expect(step()).toBe('project');
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يعلّم الخطأ قبل الانتقال من مرحلة الفاصلة المنقوطة', () => {
    start();
    turn.lesson.progress.step = 'semi_break';
    run('Hello', HELLO_PROGRAM);
    expect(step()).toBe('semi_break');
    expect(turn.lesson.setCode).toBe(BROKEN_PROGRAM);
  });

  it('يشرح الخطأ الشائع دون أن يكتب الحل', () => {
    start();
    turn.lesson.progress.step = 'cout_task';
    run('', line('Welcome'), false);
    expect(turn.message).toContain('علامتي اقتباس');
    expect(turn.message).not.toContain('cout << "Welcome"');
  });

  it('لا يكمل إلا بعد البرنامج المستقل وثلاث إجابات من أربع', () => {
    reachProject();
    expect(step()).toBe('project');
    run('My First C++ Program\n', statements(PROJECT_LINES.slice(0, 1)));
    expect(turn.message).toContain('1 من 4');
    run(PROJECT_LINES.join('\n'), statements(PROJECT_LINES));
    send('next');
    pick('a'); pick('b'); pick('c'); pick('b'); // خطآن
    expect(turn.lesson.complete).toBeUndefined();
    expect(turn.lesson.question?.id).toBe('cout');
    pick('b');
    expect(turn.lesson.question?.id).toBe('quotes');
    pick('a');
    expect(turn.lesson.complete).toBe(true);
    expect(turn.lesson.progress.skills).toContain('independent-program');
  });

  it('لا يسمح للنموذج بالكتابة أو الإكمال أو تغيير المرحلة', async () => {
    const reply = JSON.stringify({ message: 'تلميح', complete: true, actions: [{ type: 'write_code', text: 'x' }, { type: 'complete_lesson' }, { type: 'set_stage', value: 10 }] });
    const result = await driveModelTeacher(
      { trigger: 'question', question: 'ساعدني', lesson: { v: 1, step: 'project' }, challengeBrief: { id: 'first-word' }, state: { code: PROJECT_SKELETON, execution: { ok: true } } },
      async () => ({ text: reply, inputTokens: 1, outputTokens: 1, durationMs: 1 }),
    );
    expect(result.message).toBe('تلميح');
    expect(result.actions.map((action) => action.type)).not.toEqual(expect.arrayContaining(['write_code']));
    expect(result.actions).toEqual([]);
    expect(result.lesson?.progress.step).toBe('project');
    expect(result.lesson?.complete).toBeUndefined();
  });
});
