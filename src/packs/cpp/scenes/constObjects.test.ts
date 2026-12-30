import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as l from './constObjects';

const o = l.outputs;
function runCpp(code: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'l24-'));
  writeFileSync(join(dir, 'a.cpp'), code);
  execFileSync('g++', ['-std=c++17', join(dir, 'a.cpp'), '-o', join(dir, 'a')], { stdio: 'pipe' });
  return execFileSync(join(dir, 'a')).toString().trimEnd();
}
const good: Array<[string, string]> = [[l.s1Open, o.s1], [l.s1Const, o.s1], [l.s1Solution, o.s1Task], [l.s2Open, o.s2Open], [l.s2Const, o.s2], [l.s2Solution, o.s2Task], [l.s3Fixed, o.s3], [l.s3Solution, o.s2Task], [l.s4Demo, o.s4], [l.orderSolution, o.order]];
const bad = [
  l.s1Const.replace('cout << "ID: " << id << endl;', '$& name = "Scanner";'),
  l.s2Open.replace('Device d1(', 'const Device d1('),
  l.s2Solution.replace('return 0;', 'p1.price = 60; return 0;'),
  l.s3Broken, l.s3Starter,
  l.s4Demo.replace('return 0;', 'reviewDevice.changeName("Scanner"); return 0;'),
];

describe('الدرس 24', () => {
  it.each(good.map((c, i) => [i, ...c] as const))('البرنامج %i يطبع الناتج المطلوب (g++)', (_i, code, expected) => {
    expect(runCpp(code)).toBe(expected);
  }, 30_000);
  it.each(bad.map((c, i) => [i, c] as const))('المثال %i يعطي خطأ ترجمة كما في المشهد', (_i, code) => {
    expect(() => runCpp(code)).toThrow();
  }, 30_000);
});
