import { describe, expect, it } from 'vitest';
import { billHint } from './billHint';

const values = 'price = 5\ncount = 3\npaid = 20\n';
const sums = `${values}total = price * count\nrest = paid - total\n`;
const solution = `${sums}print("Total:", total)\nprint("Rest:", rest)`;

describe('تلميح تحدي الكاشير', () => {
  it.each([
    ['', '`price`'],
    ['price = 5', '`count`'],
    ['Price = 5', '`Price`'],
    ['price = 5\ncount = 3\npaid = 50', '`20`'],
    [values, '`total =`'],
    [`${values}total = price x count`, '`*`'],
    [`${values}total = 15`, 'بيدك'],
    [`${values}total = price + count`, 'الضرب'],
    [`${values}total = price * count`, '`rest =`'],
    [`${values}total = price * count\nrest = total - paid`, 'الطرح'],
    [sums, '`total`'],
    [`${sums}print("total")`, 'بقي أن تعرض `total`'],
    [`${sums}print(total)`, 'علامتي تنصيص'],
    [`${sums}print("Total:", total)`, '`rest`'],
    [`${sums}print("T:", total, rest)`, 'سطرين'],
    [`${sums}print("Total:, total)`, 'تنصيص واحدة'],
  ])('%s', (code, part) => expect(billHint({ code })).toContain(part));

  it.each([solution, solution.replace('print("Total:", total)', 'print(f"Total: {total}")')])('لا تلميح للحل الصحيح', (code) => {
    expect(billHint({ code })).toBeNull();
  });
});
