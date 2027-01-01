import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** لا استطرادات تشتت الطالب في نصوص الدروس، الحالية والقادمة. */
const DISTRACTIONS = /لا علاقة ل|ليس المقصود|لا يهمك الآن|درس مستقل|درساً خاصاً|في مشهد لاحق|مرحلة لاحقة|ملاحظة تعليمية|الطابعة/;
const files = ['cpp/scenes', 'python/scenes', 'cpp/curriculum/checks', 'python/curriculum'].flatMap((folder) => {
  const directory = new URL(`../packs/${folder}/`, import.meta.url);
  return readdirSync(directory).filter((name) => /\.(ts|json)$/.test(name) && !name.includes('.test.')).map((name) => new URL(name, directory));
});

describe('تركيز الطالب', () => {
  it('لا يذكر عمرو ما لا تحتاجه الخطوة', () => {
    const found = files.flatMap((file) => readFileSync(file, 'utf8').split('\n')
      .filter((line) => DISTRACTIONS.test(line))
      .map((line) => `${file.pathname.split('/packs/')[1]}: ${line.trim().slice(0, 100)}`));
    expect(found).toEqual([]);
  });
});
