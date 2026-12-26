import { describe, expect, it } from 'vitest';
import { driveModelTeacher } from '../../server/modelTeacher';
import {
  advanceFirstWord, BROKEN_PROGRAM, HELLO_PROGRAM, PROJECT_SKELETON,
  type LessonEvent, type LessonStepId, type LessonTurn,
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
const program = (...lines: string[]) => HELLO_PROGRAM.replace('    cout << "Hello";', lines.map((line) => `    ${line}`).join('\n'));

function start() {
  turn = undefined as unknown as LessonTurn;
  code = '';
  send('start');
}
function at(target: LessonStepId) {
  start();
  turn.lesson.progress.step = target;
}

describe('مدير مراحل التحدي الأول', () => {
  it('يمشي الرحلة كاملة ولا يكمل إلا بثلاثة ألغاز من أربعة', () => {
    start();
    send('next'); pick('b');
    run('Hello'); send('next'); pick('c');
    run('Sara', program('cout << "Sara";')); send('next');
    pick('a'); run('2+3'); expect(turn.message).toContain('توقعت غير ذلك'); send('next');
    run('5', program('cout << 2+3;')); send('next');
    run('', BROKEN_PROGRAM, false);
    run('Hello', HELLO_PROGRAM); send('next');
    pick('a'); run('HelloWelcome'); expect(turn.message).toContain('توقعك صحيح'); send('next');
    run('Hello\nWelcome', program('cout << "Hello" << endl;', 'cout << "Welcome";')); send('next');
    run('Hello\nWelcome\nTea', program('cout << "Hello" << endl;', 'cout << "Welcome" << endl;', 'cout << "Tea";')); send('next');
    run('I found\nthe bugs', program('cout << "I found" << endl;', 'cout << "the bugs" << endl;')); send('next');
    expect(step()).toBe('project');
    expect(turn.lesson.target).toContain('7+2');
    run('Sara\n7+2\n9', program('cout << "Sara" << endl;', 'cout << "7+2" << endl;', 'cout << 7+2 << endl;')); send('next');
    pick('a'); pick('a'); pick('b'); pick('b'); // خطآن
    expect(turn.lesson.complete).toBeUndefined();
    expect(turn.lesson.question?.id).toBe('calc');
    pick('c'); pick('a');
    expect(turn.lesson.complete).toBe(true);
  });

  it('لا يتقدم بزر «التالي» قبل إنجاز المهمة', () => {
    at('name_task');
    send('next');
    expect(step()).toBe('name_task');
    run('Hello', HELLO_PROGRAM);
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('لا يقبل كتابة الجواب باليد في ألغاز الحساب', () => {
    at('math_task');
    run('5', program('cout << 5;'));
    expect(turn.lesson.progress.passed).toBe(false);
    at('project');
    run('Sara\n7+2\n9', program('cout << "Sara" << endl;', 'cout << "7+2" << endl;', 'cout << 9;'));
    expect(turn.message).toContain('بيدك');
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يرفض نتيجة تشغيل تعود لنسخة قديمة من الكود', () => {
    at('project');
    send('run', { code: PROJECT_SKELETON, execution: { ok: true, stdout: 'x', code: 'old' } });
    expect(turn.lesson.progress.passed).toBe(false);
  });

  it('يبقي لغز الفاصلة حتى يرى الطالب الخطأ', () => {
    at('semi_break');
    run('Hello', HELLO_PROGRAM);
    expect(step()).toBe('semi_break');
    expect(turn.lesson.setCode).toBe(BROKEN_PROGRAM);
  });

  it('يشرح الخطأ الشائع دون أن يكتب الحل', () => {
    at('name_task');
    run('', program('cout << Sara;'), false);
    expect(turn.message).toContain('علامتي اقتباس');
    expect(turn.message).not.toContain('cout << "Sara"');
  });

  it('لا يسمح للنموذج بالكتابة أو الإكمال أو تغيير المرحلة', async () => {
    const reply = JSON.stringify({ message: 'تلميح', complete: true, actions: [{ type: 'write_code', text: 'x' }, { type: 'complete_lesson' }, { type: 'set_stage', value: 10 }] });
    const result = await driveModelTeacher(
      { trigger: 'question', question: 'ساعدني', lesson: { v: 2, step: 'project' }, challengeBrief: { id: 'first-word' }, state: { code: PROJECT_SKELETON, execution: { ok: true } } },
      async () => ({ text: reply, inputTokens: 1, outputTokens: 1, durationMs: 1 }),
    );
    expect(result.message).toBe('تلميح');
    expect(result.actions).toEqual([]);
    expect(result.lesson?.progress.step).toBe('project');
    expect(result.lesson?.complete).toBeUndefined();
  });
});
