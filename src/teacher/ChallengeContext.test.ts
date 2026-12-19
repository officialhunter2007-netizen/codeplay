import { describe, expect, it } from 'vitest';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';
import { buildChallengeContext } from './ChallengeContext';

describe('buildChallengeContext', () => {
  it('captures the current task intent, hints and forbidden output for the name task', () => {
    const scene = firstWordChallenge.scenes.find((item) => item.id === 'task-name')!;
    const context = buildChallengeContext({ challenge: firstWordChallenge, scene });
    expect(context.challengeId).toBe('first-word');
    expect(context.challengeTitle).toBe('أول كلمة تقولها للكمبيوتر');
    expect(context.sceneId).toBe('task-name');
    expect(context.sceneTitle).toBe('اجعل الكمبيوتر يناديك');
    expect(context.taskText).toContain('استبدل كلمة «مرحبا» المضيئة باسمك');
    expect(context.taskText).toContain('إبقاء علامتي التنصيص');
    expect(context.hints.some((hint) => hint.includes('cout << "اسمك";'))).toBe(true);
    expect(context.forbiddenOutputs).toEqual(['مرحبا']);
    expect(context.successCriteria).toContain('يجب أن يعمل البرنامج دون أخطاء');
    expect(context.successCriteria).toContain('يجب أن يغيّر الطالب الكود قبل التشغيل');
    expect(context.expectedOutput).toBeUndefined();
  });

  it('prefixes explicit expected output and removes it from forbidden literals', () => {
    const scene = firstWordChallenge.scenes.find((item) => item.id === 'task-name')!;
    const context = buildChallengeContext({ challenge: firstWordChallenge, scene, expectedOutput: 'عمرو\n' });
    expect(context.expectedOutput).toBe('عمرو');
    expect(context.targetLiterals).toContain('عمرو');
    expect(context.targetLiterals).not.toContain('مرحبا');
  });

  it('carries the stored student name for the name task', () => {
    const scene = firstWordChallenge.scenes.find((item) => item.id === 'task-name')!;
    const context = buildChallengeContext({ challenge: firstWordChallenge, scene, studentName: 'عمرو' });
    expect(context.studentName).toBe('عمرو');
    expect(context.targetLiterals).toContain('عمرو');
    const defaulted = buildChallengeContext({ challenge: firstWordChallenge, scene, studentName: 'صديقي' });
    expect(defaulted.studentName).toBeUndefined();
  });
});
