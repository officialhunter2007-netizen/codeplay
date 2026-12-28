import { describe, expect, it } from 'vitest';
import { diagnoseInputMistake as d } from './InputFeedback';

describe('input challenge feedback', () => {
  it.each([
    ['in-city', 'string city; cin << city;', '', false, 'رمز العرض'],
    ['in-city', 'string city; cout >> city;', '', false, 'أمر العرض'],
    ['in-city', 'cin >> city;', '', false, 'أنشئ المتغير'],
    ['in-age', 'int age; cin >> age; cout << "age";', '14', true, 'كنص'],
    ['in-reorder', 'string name; cout << name; cin >> name;', 'Mona', true, 'ترتيب التنفيذ'],
    ['i-card-project', 'string name; cin >> name; cout << name;', 'Sara Ahmed', true, 'سطر كامل'],
    ['i-card-project', 'int average;', '', true, 'الجزء العشري'],
    ['in-age', 'int age; cin >> age; cout << age;', 'abc', true, 'تنتظر عدداً'],
  ])('%s: %s', (scene, code, stdin, compiled, expected) => {
    expect(d(scene, code, stdin, compiled)).toContain(expected);
  });

  it('stays silent on a correct program', () => {
    expect(d('in-age', 'int age; cin >> age; cout << "Your age is " << age;', '14', true)).toBeNull();
  });
});
