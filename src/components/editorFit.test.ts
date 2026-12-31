import { describe, expect, it } from 'vitest';
import { editorWidth, fontSize, longestLine } from './editorFit';

describe('editorFit', () => {
  it('لا يحسب طول تعليق الخانة العربي', () => {
    expect(longestLine('int a;\n    // اكتب حساب تكلفة الدفاتر هنا في هذا السطر الطويل')).toBe(6);
  });
  it('يوسع المحرر ويبقي للنتيجة حداً أدنى', () => {
    expect(editorWidth(400, 500, 420)).toBe(500);
    expect(editorWidth(600, 500, 420)).toBe(600);
    expect(editorWidth(2000, 500, 420)).toBe(660);
  });
  it('يصغر الخط حتى الحد الأدنى فقط', () => {
    expect(fontSize(16, 500, 400)).toBe(16);
    expect(fontSize(16, 450, 500)).toBe(14.25);
    expect(fontSize(16, 100, 500)).toBeCloseTo(13.12);
  });
});
