import { describe, expect, it } from 'vitest';
import { revealsSolution, SILENT_FALLBACK } from './silentCoach';

const code = 'int age;\ncin >> age;';

describe('حارس جواب التحدي', () => {
  it.each(['استعمل getline', 'أضف ws', 'اكتب `cin >> age;`', '```cpp\nx\n```', 'جرّب cin.ignore()'])('يرفض: %s', (answer) => {
    expect(revealsSolution(answer, 'int age;')).toBe(true);
  });

  it('يسمح بذكر ما كتبه الطالب، وبالسؤال الموجِّه', () => {
    expect(revealsSolution('ماذا يقرأ cin في سطرك؟', code)).toBe(false);
    expect(revealsSolution('ما الذي بقي بعد أن ضغطت Enter؟', code)).toBe(false);
    expect(revealsSolution(SILENT_FALLBACK, '')).toBe(false);
  });
});
