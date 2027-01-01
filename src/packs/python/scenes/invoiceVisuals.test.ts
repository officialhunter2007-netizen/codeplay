import { describe, expect, it } from 'vitest';
import { findAnchorOffsets } from '../../../engine/ranges';
import { invoiceChallenge } from './invoice';

const steps = invoiceChallenge.scenes.flatMap((scene) => scene.steps.map((step) => ({ scene: scene.id, step })));
const says = steps.flatMap(({ step }) => ('say' in step ? [step.say] : []));

describe('عرض درس الفاتورة', () => {
  it('لا يعرض قوساً أو علامة تنصيص منفردة في بطاقة', () => {
    for (const text of says) expect(text).not.toMatch(/`[()[\]{}"]`/);
  });

  it('يرقّم الخطوات بقائمة لا ببطاقات كود', () => {
    for (const text of says) expect(text).not.toMatch(/`\d+\.`/);
  });

  it('كل إضاءة تجد موضعها في الكود المعروض', () => {
    let code = '';
    for (const { scene, step } of steps) {
      if ('set_code' in step) code = step.set_code.code;
      if (!('highlight_texts' in step)) continue;
      for (const { anchor, line, occurrence } of step.highlight_texts.anchors) {
        expect(findAnchorOffsets(code, anchor, line, occurrence), `${scene}: ${anchor}`).not.toBeNull();
      }
    }
  });
});
