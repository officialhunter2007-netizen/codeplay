import { describe, expect, it } from 'vitest';
import { driveModelTeacher } from '../../server/modelTeacher';
import type { LessonQuestion } from './firstWordLesson';
import { advanceVariables } from './variablesLesson';

const main = (...body: string[]) => ['#include <iostream>', 'using namespace std;', 'int main() {', ...body, 'return 0;', '}'].join('\n');
const printed = (name: string) => main(...Array<string>(3).fill(`cout << "${name}" << endl;`));
const start = () => advanceVariables(null, { trigger: 'start', code: '', execution: null }).lesson;
const run = (code: string, stdout: string) => advanceVariables(start().progress, { trigger: 'run', code, execution: { ok: true, stdout, code } });

const drive = (code: string, stdout: string, reply: string, seen: string[] = []) => driveModelTeacher({
  trigger: 'run', challengeBrief: { id: 'variables', language: 'cpp' }, lesson: start().progress,
  state: { code, execution: { ok: true, stdout, code } },
}, async (system) => { seen.push(system); return { text: reply, durationMs: 1, inputTokens: 1, outputTokens: 1 }; });

describe('مرونة التحدي الثاني', () => {
  it('يقبل الاسم مهما كانت حالة أحرفه، وأي اسم جديد متطابق', () => {
    expect(run(printed('mona'), 'mona\nmona\nmona\n').lesson.progress.passed).toBe(true);
    expect(run(printed('Sara'), 'Sara\nSara\nSara\n').lesson.progress.passed).toBe(true);
  });

  it('يرفض ما لم يكتمل ويذكر السبب الحقيقي', () => {
    const turn = run(printed('Mona'), 'Mona\nMona\nAli\n');
    expect(turn.lesson.progress.passed).toBe(false);
    expect(turn.message).toContain('Ali');
    expect(turn.askModel?.judge).toBe(true);
  });

  it('يقبل حين يحكم النموذج بتحقق الفكرة، ويبقى الانتقال بيد النظام', async () => {
    const seen: string[] = [];
    const turn = await drive(printed('x'), 'Mona\nmona \nMoona\n', '{"accept":true}', seen);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain('واحكم أنت');
    expect(turn.lesson?.progress.passed).toBe(true);
    expect(turn.nextReady).toBe(true);
  });

  it('يبقى مرفوضاً حين يرفض النموذج، برسالته', async () => {
    const turn = await drive(printed('x'), 'Mona\nMona\nSara\n', '{"accept":false,"message":"السطر الثالث مختلف."}');
    expect(turn.lesson?.progress.passed).toBe(false);
    expect(turn.message).toBe('السطر الثالث مختلف.');
  });

  it('لا يُستشار النموذج للحكم على كود لم يتغير', () => {
    const lesson = start();
    const code = lesson.progress.baseCode;
    const turn = advanceVariables(lesson.progress, { trigger: 'run', code, execution: { ok: true, stdout: 'Ali\nAli\nAli\n', code } });
    expect(turn.askModel?.judge).toBeUndefined();
  });
});

describe('التكرار يُحَسّ قبل أن يُحَلّ', () => {
  const lines = (...names: string[]) => main(...names.map((n) => `cout << "${n}" << endl;`));
  const send = (progress: unknown, trigger: 'next' | 'run' | 'answer', code: string, stdout = '') => advanceVariables(progress, {
    trigger, code, execution: trigger === 'run' ? { ok: true, stdout, code } : null,
  });

  it('ستة تعديلات باليد، ثم تعديل واحد بالمتغير', () => {
    const first = run(printed('Mona'), 'Mona\nMona\nMona\n');
    const big = send(first.lesson.progress, 'next', printed('Mona'));
    expect(big.lesson.setCode!.split('"Mona"')).toHaveLength(7);

    const names = ['Sara', 'Sara', 'Sara', 'Sara', 'Sara', 'Mona'];
    const missed = send(big.lesson.progress, 'run', lines(...names), names.join('\n'));
    expect(missed.message).toContain('فاتك سطر واحد');

    const all = Array<string>(6).fill('Sara');
    const done = send(missed.lesson.progress, 'run', lines(...all), all.join('\n'));
    expect(done.message).toContain('مزعج');

    const smart = send(done.lesson.progress, 'next', lines(...all));
    expect(smart.lesson.progress.scene).toBe(1);
    const asked = send(smart.lesson.progress, 'next', smart.lesson.setCode!);
    const guessed = advanceVariables(asked.lesson.progress, {
      trigger: 'answer', code: smart.lesson.setCode!, execution: null, answer: { questionId: asked.lesson.question!.id, optionId: 'b' },
    });
    const code = smart.lesson.setCode!.replace('"Sara"', '"Omar"');
    const solved = send(guessed.lesson.progress, 'run', code, Array<string>(6).fill('Omar').join('\n'));
    expect(solved.lesson.progress.passed).toBe(true);
    expect(solved.message).toContain('توقّعك صحيح');
  });
});

describe('كل سؤال مكتمل بسطوره', () => {
  const cards: LessonQuestion[] = [];
  for (let scene = 0; scene < 20; scene += 1) {
    for (let phase = 0; phase < 6; phase += 1) {
      const progress = { v: 1, lesson: 'variables', scene, phase, passed: false, fails: 0, nudges: 0, mistakes: 0, baseCode: '' };
      const turn = advanceVariables(progress, { trigger: 'next', code: '', execution: null });
      if (turn.lesson.question && turn.lesson.progress.scene === scene) cards.push(turn.lesson.question);
    }
  }

  it('يعرض البرنامج كاملاً في بطاقة كل سؤال', () => {
    expect(cards.length).toBe(14);
    for (const q of cards) {
      expect(Boolean(q.code)).toBe(true);
      expect(q.code!.includes('#include <iostream>')).toBe(true);
      expect(q.code!.includes('return 0;')).toBe(true);
    }
  });

  it('لا يكشف سؤال النوع جوابه', () => {
    for (const q of cards.filter((c) => /النوع المناسب|أي نوع/.test(c.prompt))) expect(q.code!).toContain('_____');
  });
});
