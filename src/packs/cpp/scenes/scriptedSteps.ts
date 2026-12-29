import type { CheckCondition, SceneStep } from '../../../types/scene';

/** أدوات مشتركة لمشاهد الدروس المكتوبة (vector و struct). */

// ---------- أدوات الفحص ----------
export const ran: CheckCondition = { type: 'ran_without_error' };
export const has = (pattern: string): CheckCondition => ({ type: 'code_matches_regex', pattern });
export const lacks = (pattern: string): CheckCondition => ({ type: 'not', condition: has(pattern) });
export const prints = (value: string): CheckCondition => ({ type: 'output_equals_trim_end', value });
export const all = (...conditions: CheckCondition[]): CheckCondition => ({ type: 'all', conditions });
/** يشغّل كود الطالب بعد إضافة سطر الفحص إليه، ويقارنه بالحل بعد الإضافة نفسها. */
export const same = (referenceCode: string, ...cases: Array<Array<[from: string, to: string]>>): CheckCondition => ({
  type: 'mutate_and_run',
  referenceCode,
  tests: cases.map((replacements, index) => ({ input: '', hidden: index > 0, replacements: replacements.map(([from, to]) => ({ from, to })) })),
});
export const tests = (...cases: Array<[input: string, expected: string]>): CheckCondition => ({
  type: 'custom_tests',
  tests: cases.map(([input, expected], index) => ({ input, expected, hidden: index > 0 })),
});

// ---------- خطوات المشهد ----------
export const say = (text: string, emotion: Extract<SceneStep, { say: string }>['emotion'] = 'encouraging'): SceneStep => ({ say: text, emotion });
export const next: SceneStep = { wait_for: { event: 'next' } };
export const show = (code: string, editable: boolean): SceneStep[] => [
  { set_code: { code, mode: 'typewriter' } },
  { set_editable: editable },
];
export const run: SceneStep = { run: {} };
export const task = (check: CheckCondition, hints: string[]): SceneStep => ({ wait_for: { event: 'run', check, hints, hint_after_sec: 35 } });
export const ask = (questionId: string): SceneStep[] => [{ quick_check: { question_id: questionId } }, next];
export const mark = (anchor: string): SceneStep => ({ highlight_text: { anchor } });
export const block = (code: string) => `\`\`\`cpp\n${code}\n\`\`\``;
