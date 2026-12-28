import { describe, expect, it } from 'vitest';
import { fillStudentInputs } from './studentInputs';

describe('كلام المعلم يذكر ما كتبه الطالب', () => {
  it('يذكر إدخال المرتين بحروفه', () => {
    expect(fillStudentInputs('الأولى {{prev}} والثانية {{last}}', ['sara\n', 'ahmed\n'])).toBe('الأولى sara والثانية ahmed');
  });

  it('يفصل الكلمة التي قُرئت عن بقية الاسم', () => {
    expect(fillStudentInputs('{{word}} / {{rest}}', ['Lina Saleh\n'])).toBe('Lina / Saleh');
  });

  it('لا يخترع اسماً حين لا يوجد إدخال', () => {
    expect(fillStudentInputs('{{prev}} {{last}}', [])).toBe('الاسم الأول ما كتبته');
  });
});
