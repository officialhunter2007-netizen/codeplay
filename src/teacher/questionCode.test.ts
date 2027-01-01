import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * سؤال يتكلم عن برنامج يجب أن يراه الطالب: إما `code` مكتوب في السؤال، أو يُترك
 * الحقل كله فتعرض البطاقة برنامج المحرر. `code: ''` تخفي الكود.
 */
const NEEDS_CODE = /كتبنا|وضعنا|وضعت|حُفظت|هنا|البرنامج|السطر|الطلب/;
const folders = ['cpp/curriculum/checks', 'python/curriculum'];
const packsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../packs');
const questions = folders.flatMap((folder) => {
  const directory = resolve(packsRoot, folder);
  return readdirSync(directory).filter((name) => name.endsWith('questions.json')).flatMap((name) => {
    const data = JSON.parse(readFileSync(resolve(directory, name), 'utf8'));
    return (Array.isArray(data) ? data : data.questions) as Array<{ id: string; prompt: string; code?: string }>;
  });
});

describe('كود بطاقة السؤال', () => {
  it('لا يسأل عن برنامج لا يظهر أمام الطالب', () => {
    // أسئلة نصها يحمل المقطع المقصود بين علامتي كود، أو مكتملة بنصها.
    const complete = ['mem-final-reserve'];
    const hidden = questions.filter((item) => item.code === '' && NEEDS_CODE.test(item.prompt) && !item.prompt.includes('`') && !complete.includes(item.id));
    expect(hidden.map((item) => item.id)).toEqual([]);
  });
});
