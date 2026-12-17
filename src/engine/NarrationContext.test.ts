import { describe, expect, it } from 'vitest';
import { buildNarrationUser } from '../../server/narrate';

describe('narration full-code context', () => {
  it('places every source line in a readable numbered block from first through last', () => {
    const code = [
      '#include <iostream>',
      '// FIRST_LINE_SENTINEL',
      'using namespace std;',
      '',
      'int main() {',
      '    cout << "middle";',
      '    return 0;',
      '}',
      '// LAST_LINE_SENTINEL',
    ].join('\n');
    const prompt = buildNarrationUser({ code, teachingPlan: 'اختبار الكود الكامل' }, [
      { id: 's0', text: 'اشرح المهمة الحالية.', kind: 'scene' },
    ]);

    expect(prompt).toContain('<student_code_complete>\n  1 | #include <iostream>');
    expect(prompt).toContain('  2 | // FIRST_LINE_SENTINEL');
    expect(prompt).toContain('  9 | // LAST_LINE_SENTINEL\n</student_code_complete>');
    expect(prompt).toContain('كود الطالب كاملاً من السطر 1 إلى السطر 9.');
    expect(prompt).toContain('"code_is_complete":true,"code_line_count":9');
    expect(prompt.indexOf('FIRST_LINE_SENTINEL')).toBeLessThan(prompt.indexOf('LAST_LINE_SENTINEL'));
  });

  it('keeps all source-derived findings instead of truncating them to the first three', () => {
    const findings = Array.from({ length: 6 }, (_, index) => ({
      error_id: `error-${index + 1}`,
      line: index + 1,
      column: 2,
      explanation: `تفسير مستقل ${index + 1}`,
      suggested_fix: '',
      line_text: `source line ${index + 1}`,
    }));
    const prompt = buildNarrationUser({ code: 'first\nlast', source_findings: findings }, [
      { id: 'dynamic', text: 'عالج جميع الأخطاء المؤكدة.', kind: 'feedback' },
    ]);

    for (let index = 1; index <= 6; index += 1) {
      expect(prompt).toContain(`"error_id":"error-${index}"`);
      expect(prompt).toContain(`source line ${index}`);
    }
  });

  it('drops execution results and legacy compiler diagnostics even when supplied by a caller', () => {
    const prompt = buildNarrationUser({
      code: 'int main() { return 0; }',
      output: 'STDOUT_CONTEXT_SECRET',
      lastRunOk: false,
      last_run: {
        ok: false,
        stdout: 'STDOUT_RUN_SECRET',
        stderr: 'STDERR_RUN_SECRET',
        compileOutput: 'COMPILE_OUTPUT_SECRET',
      },
      errors: [{ explanation: 'COMPILER_DIAGNOSTIC_SECRET' }],
      source_findings: [{ error_id: 'source-only', line: 1, explanation: 'SOURCE_FINDING_ONLY' }],
    }, [{ id: 'dynamic', text: 'حلّل المصدر فقط.', kind: 'feedback' }]);

    expect(prompt).toContain('SOURCE_FINDING_ONLY');
    expect(prompt).not.toMatch(/STDOUT_CONTEXT_SECRET|STDOUT_RUN_SECRET|STDERR_RUN_SECRET|COMPILE_OUTPUT_SECRET|COMPILER_DIAGNOSTIC_SECRET/);
    expect(prompt).not.toMatch(/"output"|"lastRunOk"|"last_run"|"stdout"|"stderr"|"compileOutput"|"errors"/);
  });
});
