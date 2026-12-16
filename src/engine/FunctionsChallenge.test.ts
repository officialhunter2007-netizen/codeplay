import { describe, expect, it } from 'vitest';
import { functionsChallenge } from '../packs/cpp/scenes/functions';
import questions from '../packs/cpp/curriculum/checks/functions.questions.json';
import bugs from '../packs/cpp/curriculum/checks/functions.bugs.json';
import { verifyAdvancedChallenge } from './AdvancedChallengeTestUtils';
import type { CheckCondition } from '../types/scene';

function structuralRules(condition: CheckCondition, collected: Array<Record<string, unknown>> = []): Array<Record<string, unknown>> {
  if (condition.type === 'code_structure') collected.push(condition as unknown as Record<string, unknown>);
  if (condition.type === 'all' || condition.type === 'any') condition.conditions.forEach((child) => structuralRules(child, collected));
  if (condition.type === 'not') structuralRules(condition.condition, collected);
  return collected;
}

describe('التحدي السابع: الدوال', () => {
  it('يتحقق من الرحلة والبنوك والتحولات والاختبارات المتغيرة', () => {
    verifyAdvancedChallenge(functionsChallenge, questions, bugs, 'FN');
  });

  it('يفرض بنية الدالتين ومعاملاتهما وإرجاع المساحة في المشروع', () => {
    const project = functionsChallenge.scenes.find((scene) => scene.id === 'functions-project');
    const give = project?.steps.find((step) => 'give_task' in step);
    const rules = give && 'give_task' in give ? structuralRules(give.give_task.check) : [];
    expect(rules).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'function', name: 'printFrame', beforeMain: true, parameters: 1 }),
      expect.objectContaining({ rule: 'function', name: 'area', beforeMain: true, parameters: 2, returnsValue: true }),
      expect.objectContaining({ rule: 'call', name: 'printFrame', minimum: 2 }),
      expect.objectContaining({ rule: 'call', name: 'area' }),
    ]));
    expect(project?.steps.some((step) => 'reference_output' in step && step.reference_output.expectedOutput?.includes('المساحة: 24'))).toBe(true);
  });
});
