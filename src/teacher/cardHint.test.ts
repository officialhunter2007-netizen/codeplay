import { describe, expect, it } from 'vitest';
import { cardHint } from './cardHint';

const solution = `#include <iostream>
using namespace std;
int main() {
    int age; string name; string city;
    cout << "Enter your age:" << endl;
    cin >> age;
    cout << "Enter your full name:" << endl;
    getline(cin >> ws, name);
    cout << "Enter your city:" << endl;
    getline(cin >> ws, city);
    cout << "Name: " << name << endl;
    cout << "City: " << city << endl;
    cout << "Age: " << age << endl;
}`;

describe('تلميح بطاقة المسافر', () => {
  it('لا تلميح للحل الصحيح', () => expect(cardHint({ code: solution })).toBeNull());

  it('لا يعدّ اختلاف صياغة النصوص خطأ', () => {
    expect(cardHint({ code: solution.replace('"Enter your age:" << endl', '"age?"').replace('"Name: "', '"name "') })).toBeNull();
  });

  it('يذكر الخطأ الإملائي والصحيح، وخطأ واحداً فقط', () => {
    const hint = cardHint({ code: solution.replace('getline', 'gitline').replace('"Name: "', '"name: "') });
    expect(hint).toContain('`gitline`');
    expect(hint).toContain('`getline`');
    expect(hint).not.toContain('Name');
  });

  it.each([
    ['getline(cin >> ws, name);', 'cin >> name;', 'كلمة واحدة'],
    ['getline(cin >> ws, name);', 'getline(cin, name);', '`cin >> ws`'],
  ])('%s', (from, to, expected) => {
    expect(cardHint({ code: solution.replace(from, to) })).toContain(expected);
  });
});
