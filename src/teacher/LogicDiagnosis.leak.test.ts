import { describe, expect, it } from 'vitest';
import { challengesByNumber as cpp } from '../packs/cpp/scenes';
import { diagnoseLogicFailure } from './LogicDiagnosis';

describe('رسائل المعلم لا تكشف الشروط الداخلية', () => {
  it('لا يظهر أي نمط برمجي في أي مشهد', () => {
    for (const challenge of cpp) {
      for (const scene of challenge.scenes) {
        for (const step of scene.steps) {
          const check = 'wait_for' in step ? step.wait_for.check : 'give_task' in step ? step.give_task.check : undefined;
          if (!check) continue;
          const message = diagnoseLogicFailure({
            code: '', initialCode: '', output: 'x', check,
            context: { code: '', output: 'x' } as never,
          })?.message ?? '';
          expect(message, `${challenge.id}/${scene.id}`).not.toMatch(/النمط|\\[sSbdt]|\^|_regex/);
        }
      }
    }
  });
});
