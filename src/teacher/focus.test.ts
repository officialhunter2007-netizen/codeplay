import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** لا استطرادات تشتت الطالب في نصوص الدروس، الحالية والقادمة. */
const DISTRACTIONS = /لا علاقة ل|ليس المقصود|لا يهمك الآن|درس مستقل|درساً خاصاً|في مشهد لاحق|مرحلة لاحقة|ملاحظة تعليمية|الطابعة/;
const packsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../packs');
const files = ['cpp/scenes', 'python/scenes', 'cpp/curriculum/checks', 'python/curriculum'].flatMap((folder) => {
  const directory = resolve(packsRoot, folder);
  return readdirSync(directory).filter((name) => /\.(ts|json)$/.test(name) && !name.includes('.test.')).map((name) => resolve(directory, name));
});

describe('تركيز الطالب', () => {
  it('لا يذكر عمرو ما لا تحتاجه الخطوة', () => {
    const found = files.flatMap((file) => readFileSync(file, 'utf8').split('\n')
      .filter((line) => DISTRACTIONS.test(line))
      .map((line) => `${file.split(/[\\/]packs[\\/]/)[1]}: ${line.trim().slice(0, 100)}`));
    expect(found).toEqual([]);
  });
});
