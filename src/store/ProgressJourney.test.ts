import { describe, expect, it } from 'vitest';
import { detailForConcept } from '../screens/ProfileScreen';
import { calculateChallengeProgress } from './useProgressStore';
import { challengesByNumber } from '../packs/cpp/scenes';

const ids = [
  'first-word', 'variables', 'input', 'math', 'conditions', 'loops', 'functions', 'arrays', 'strings', 'chars',
  'random', 'logic', 'switch', 'structs', 'files', 'try-catch', 'shape-functions', 'references', 'pointers',
];

describe('رحلة التقدم والملف الشخصي', () => {
  it('يحسب النسبة من تسعة عشر تحدياً بدلاً من رقم ثابت', () => {
    expect(calculateChallengeProgress({}, ids)).toEqual({ completed: 0, total: 19, percentage: 0 });
    expect(calculateChallengeProgress({ 'first-word': { stars: 2, completedAt: '2026-01-01', output: '' } }, ids))
      .toEqual({ completed: 1, total: 19, percentage: 5 });
    const all = Object.fromEntries(ids.map((id) => [id, { stars: 3, completedAt: '2026-01-01', output: '' }]));
    expect(calculateChallengeProgress(all, ids)).toEqual({ completed: 19, total: 19, percentage: 100 });
  });

  it('يعرض مفاهيم التحديات 6–19 بعنوان ومثال عربي بدلاً من حذفها', () => {
    expect(detailForConcept('for').title).toBe('حلقة for');
    expect(detailForConcept('while').title).toBe('حلقة while');
    expect(detailForConcept('function-return').example).toContain('return');
    expect(detailForConcept('array-index').example).toContain('scores[i]');
    expect(detailForConcept('string-reverse').title).toBe('عكس الكلمة');
    expect(detailForConcept('char-wrap').title).toBe('الدوران حول الأبجدية');
    expect(detailForConcept('rand-modulo').title).toBe('تحويل العشوائية إلى مدى');
    expect(detailForConcept('rand-modulo').example).toBe('rand() % n + 1');
    expect(detailForConcept('logic-and').title).toBe('الشرطان معاً بـ&&');
    expect(detailForConcept('switch-break').example).toBe('break;');
    expect(detailForConcept('struct-dot').example).toBe('p.name');
    expect(detailForConcept('structs-project').example).toContain('score');
    expect(detailForConcept('file-append').example).toContain('ios::app');
    expect(detailForConcept('reference-parameter').title).toBe('تعديل الأصل بمعامل مرجعي');
    expect(detailForConcept('reference-parameter').example).toContain('int&');
    expect(detailForConcept('shape-repeat').title).toBe('دالة ختم النص');
    expect(detailForConcept('shape-repeat').example).toContain('return result');
    expect(detailForConcept('pointer-declaration').title).toBe('تعريف مؤشر يحفظ عنواناً');
    expect(detailForConcept('pointer-declaration').example).toBe('int* p = &score;');
    expect(detailForConcept('concept-from-future').title).toBe('مهارة C++ تطبيقية');
    expect(detailForConcept('concept-from-future').example.length).toBeGreaterThan(0);
  });

  it('يعطي عنواناً ومثالاً خاصاً لكل مفهوم معلّم في المشاهد', () => {
    const learned = new Set<string>();
    for (const challenge of challengesByNumber) {
      for (const scene of challenge.scenes) {
        for (const step of scene.steps) {
          if ('mark_concept_learned' in step) learned.add(step.mark_concept_learned.concept_id);
        }
      }
    }
    expect(learned.size).toBeGreaterThan(100);
    for (const id of learned) {
      const detail = detailForConcept(id);
      expect(detail.title, id).not.toBe('مهارة C++ تطبيقية');
      expect(detail.example, id).not.toBe('total = total + value;');
    }
  });
});
