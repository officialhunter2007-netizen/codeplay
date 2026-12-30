import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as lesson from './copyConstructor';

const { outputs } = lesson;
const cases: Array<[string, string]> = [
  [lesson.s1Demo, outputs.s1Demo], [lesson.s1Solution, outputs.s1], [lesson.s2Demo, outputs.s2Demo],
  [lesson.s2Changed, outputs.s2Changed], [lesson.s2Solution, outputs.s2], [lesson.s3Demo, outputs.s3Demo],
  [lesson.s3Solution, outputs.s3], [lesson.s4Demo, outputs.s4], [lesson.orderSolution, outputs.order],
];

describe('الدرس 25', () => {
  it('أربعة مشاهد ثم اختبار إتقان', () => {
    expect(lesson.copyConstructorChallenge.scenes).toHaveLength(5);
  });
  it.each(cases.map((c, i) => [i, ...c] as const))('البرنامج %i يطبع الناتج المطلوب (يتطلب g++)', (_i, code, expected) => {
    const dir = mkdtempSync(join(tmpdir(), 'l25-'));
    writeFileSync(join(dir, 'a.cpp'), code);
    execFileSync('g++', ['-std=c++17', join(dir, 'a.cpp'), '-o', join(dir, 'a')]);
    expect(execFileSync(join(dir, 'a')).toString().trimEnd()).toBe(expected);
  }, 30_000);
});
