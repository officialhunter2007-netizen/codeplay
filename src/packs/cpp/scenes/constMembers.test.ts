import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as l from './constMembers';

const o = l.outputs;
function runCpp(code: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'l21-'));
  writeFileSync(join(dir, 'a.cpp'), code);
  execFileSync('g++', ['-std=c++17', join(dir, 'a.cpp'), '-o', join(dir, 'a')], { stdio: 'pipe' });
  return execFileSync(join(dir, 'a')).toString().trimEnd();
}
const good: Array<[string, string]> = [[l.s1Open, o.s1], [l.s2Fixed, o.s2], [l.s2Solution, o.s2Task], [l.s3Fixed, o.s3], [l.s3Solution, o.s3Task], [l.s4Demo, o.s4], [l.projectSolution, o.project]];
const bad = [
  l.s1Open.replace('Device d1(', 'const Device d1('), l.s1Const, l.s1Attempt, l.s2Broken, l.s2Starter, l.s3Broken, l.s3Starter,
  l.s4Demo.replace('return 0;', 'd2.changeName("New Scanner"); return 0;'),
  l.projectSolution.replace('return 0;', 'approvedDevice.changeName("New Laptop"); return 0;'),
];

describe('الدرس 21', () => {
  it.each(good.map((c, i) => [i, ...c] as const))('البرنامج %i يطبع الناتج المطلوب (g++)', (_i, code, expected) => {
    expect(runCpp(code)).toBe(expected);
  }, 30_000);
  it.each(bad.map((c, i) => [i, c] as const))('المثال %i يعطي خطأ ترجمة كما في المشهد', (_i, code) => {
    expect(() => runCpp(code)).toThrow();
  }, 30_000);
});
