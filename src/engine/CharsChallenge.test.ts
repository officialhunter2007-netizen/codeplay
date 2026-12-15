import { describe, expect, it } from 'vitest';
import { charsChallenge } from '../packs/cpp/scenes/chars';
import questions from '../packs/cpp/curriculum/checks/chars.questions.json';
import bugs from '../packs/cpp/curriculum/checks/chars.bugs.json';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';
import type { CheckCondition } from '../types/scene';

function conditions(condition: CheckCondition, found: CheckCondition[] = []): CheckCondition[] {
  found.push(condition);
  if (condition.type === 'all' || condition.type === 'any') condition.conditions.forEach((child) => conditions(child, found));
  if (condition.type === 'not') conditions(condition.condition, found);
  return found;
}

describe('التحدي العاشر: الحروف والشيفرة', () => {
  it('يتحقق من الرحلة والبنوك والتحولات والاختبارات المتغيرة', () => {
    verifyAdvancedChallenge(charsChallenge, questions, bugs, 'CH');
  });

  it('يفرض مشروع التشفير والفك والعمليات الأربع', () => {
    const project = charsChallenge.scenes.find((scene) => scene.id === 'chars-project');
    const give = project?.steps.find((step) => 'give_task' in step);
    const checks = give && 'give_task' in give ? conditions(give.give_task.check) : [];
    const structures = checks.filter((condition) => condition.type === 'code_structure');
    expect(structures).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function', name: 'shiftWord', beforeMain: true, parameters: 2, returnsValue: true }),
      expect.objectContaining({ rule: 'call', name: 'shiftWord' }),
      expect.objectContaining({ rule: 'if' }),
      expect.objectContaining({ rule: 'else' }),
    ]));
    const regexes = checks
      .map((condition) => condition.type === 'code_matches_regex' && 'pattern' in condition ? condition.pattern : '')
      .filter(Boolean);
    expect(regexes).toEqual(expect.arrayContaining(['%\\s*26', "\\+\\s*'a'", '26\\s*-\\s*shift', 'choice\\s*==\\s*1']));
    const mutation = checks.find((condition) => condition.type === 'mutate_and_run');
    expect(mutation?.type === 'mutate_and_run' && mutation.tests.map((test) => test.input))
      .toEqual(['1\nmoon\n13\n', '2\nzbba\n13\n', '1\nxyz\n3\n', '2\nabc\n3\n', '1\nabc\n0\n']);
  });

  it('يحتوي تدريب الحرف التالي على صندوق char وتحتوي المكافأة على ساعة ونرد', () => {
    const next = charsChallenge.scenes.find((scene) => scene.id === 'chars-next');
    const nextGive = next?.steps.find((step) => 'give_task' in step);
    const patterns = nextGive && 'give_task' in nextGive
      ? conditions(nextGive.give_task.check)
        .map((condition) => condition.type === 'code_matches_regex' && 'pattern' in condition ? condition.pattern : '')
        .filter(Boolean)
      : [];
    expect(patterns).toContain('char\\s+nextLetter\\s*=\\s*c\\s*\\+\\s*1');
    const bonus = charsChallenge.scenes.find((scene) => scene.id === 'chars-bonus');
    const setCode = bonus?.steps.find((step) => 'set_code' in step);
    const code = setCode && 'set_code' in setCode ? setCode.set_code.code : '';
    expect(code).toContain('srand(time(0))');
    expect(code).toContain('rand() % 6 + 1');
  });
});
