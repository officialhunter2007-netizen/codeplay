import { spawnSync } from 'node:child_process';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PythonErrorView from '../components/PythonErrorView';
import { parsePythonError, withoutTraceback } from './pythonError';

/** أخطاء حقيقية من Python، لا نصوص مكتوبة يدوياً. */
const fail = (code: string) => parsePythonError(spawnSync('python3', ['-I', '-X', 'utf8', '-c', code], { encoding: 'utf8' }).stderr, code)!;

describe('خطأ Python المبسط', () => {
  it('يبقي السطر والموضع ونوع الخطأ كما يظهر في العمل الحقيقي', () => {
    const error = fail('price = 5\ncups = 3\n\ntotal = price * Cups\n');
    expect(error).toMatchObject({ line: 4, source: 'total = price * Cups', name: 'NameError', detail: "name 'Cups' is not defined" });
    expect(error.source!.slice(error.caret!.start, error.caret!.start + error.caret!.length)).toBe('Cups');
    expect(error.meaning).toContain('`cups`');
    const html = renderToStaticMarkup(createElement(PythonErrorView, { error }));
    expect(html).toContain('<mark>Cups</mark>');
    expect(html).not.toContain('Traceback');
  });

  it.each([
    'print("hi)', 'print("a"', 'print("a"))', 'print "a"', ' x = 1', 'for i in range(3)\n    pass',
    'x = 4x2', 'print("a" "b" c)', 'print("x" + 1)', 'print(1/0)', 'int("a")', 'print([1][5])', 'print(Cups)',
  ])('يشرح بالعربية دون انتظار النموذج: %s', (code) => {
    expect(fail(code).meaning).toMatch(/[\u0621-\u064A]/);
  });

  it('الخطأ غير المعروف يُترك للمعلم الذكي', () => {
    expect(fail('x = = 1').meaning).toBeUndefined();
  });

  it('يزيل نص الخطأ من الناتج إن اختلط به', () => {
    expect(withoutTraceback('5\nTraceback (most recent call last):\n  File "/work/main.py", line 2\nNameError: x')).toBe('5');
  });

  it('لا يعد الناتج العادي خطأ', () => {
    expect(parsePythonError('', 'print(1)')).toBeNull();
  });
});
