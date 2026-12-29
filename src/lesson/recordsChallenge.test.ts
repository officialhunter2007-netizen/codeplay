import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { recordsChallenge } from '../packs/cpp/scenes/records';
import { diagnoseRecordMistake } from '../teacher/RecordFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

const tasks = scriptedTasks(recordsChallenge);

const indent = (lines: string) => lines.split('\n').join('\n    ');
/** يضيف سطور الطالب مكان خانة الكتابة، أو قبل return 0. */
const fill = (code: string, lines: string) => (/\/\/ (?!.*:).*$/m.test(code)
  ? code.replace(/\/\/.*$/m, () => indent(lines))
  : code.replace('    return 0;', () => `    ${indent(lines)}\n    return 0;`));
/** يملأ خانات الكتابة بالترتيب، ويمسح الباقية. */
const slots = (code: string, ...lines: string[]) => {
  let index = 0;
  return code.replace(/\/\/.*$/gm, () => indent(lines[index++] ?? ''));
};
const ticket = (name: string, number: number, customer: string, device: string, cost: number) => [
  `RepairTicket ${name};`, `${name}.number = ${number};`, `${name}.customer = "${customer}";`,
  `${name}.device = "${device}";`, `${name}.estimatedCost = ${cost};`].join('\n');
const say = (value: string) => `cout << ${value} << endl;`;
const report = `for (int i = 0; i < tickets.size(); i++) {\n    cout << "Ticket: " << tickets[i].number << endl;\n    cout << "Customer: " << tickets[i].customer << endl;\n    cout << "Cost: " << tickets[i].estimatedCost << endl;\n}`;
const loanInput = `int numberOfLoans;\ncout << "Number of loans: ";\ncin >> numberOfLoans;\nfor (int i = 0; i < numberOfLoans; i++) {\n    LibraryLoan currentLoan;\n    cout << "\\nCard number: ";\n    cin >> currentLoan.cardNumber;\n    cout << "Borrower name: ";\n    getline(cin >> ws, currentLoan.borrower);\n    cout << "Book title: ";\n    getline(cin, currentLoan.bookTitle);\n    cout << "Loan days: ";\n    cin >> currentLoan.loanDays;\n    loans.push_back(currentLoan);\n}`;
const loanReport = `cout << "\\n--- Library Loans Report ---" << endl;\nfor (int i = 0; i < loans.size(); i++) {\n    cout << "Card number: " << loans[i].cardNumber << endl;\n    cout << "Borrower: " << loans[i].borrower << endl;\n    cout << "Book: " << loans[i].bookTitle << endl;\n    cout << "Loan days: " << loans[i].loanDays << endl;\n    cout << "----------------------" << endl;\n}`;
const receipt = `#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct Receipt { int id; string supplier; string item; int quantity; };

int main() {
    int n;
    cin >> n;
    vector<Receipt> list;
    for (int i = 0; i < n; i++) {
        Receipt r;
        cin >> r.id;
        getline(cin >> ws, r.supplier);
        getline(cin, r.item);
        cin >> r.quantity;
        list.push_back(r);
    }
    for (int i = 0; i < list.size(); i++) {
        cout << "Receipt: " << list[i].id << endl;
        cout << "Supplier: " << list[i].supplier << endl;
        cout << "Item: " << list[i].item << endl;
        cout << "Quantity: " << list[i].quantity << endl;
    }
    return 0;
}
`;

type Solve = (starter: string, previous: string) => string;
const completeInput: Solve = (s) => slots(s, 'getline(cin, ticket.device);', 'cin >> ticket.estimatedCost;');
const solutions: Array<[Solve, string?]> = [
  [(s) => s.replace('<< device2', '<< device1').replace('<< cost2', '<< cost1')],
  [(s) => slots(s, 'string device;\ndouble estimatedCost;')],
  [(s) => slots(s, 'int bookingNumber;', 'string ownerName;', 'string hallName;', 'double deposit;')],
  [(s) => slots(s, 'RepairTicket firstTicket;', 'RepairTicket secondTicket;')],
  [(s) => slots(s, 'EmployeeRecord ali;', 'EmployeeRecord sara;')],
  [(s) => fill(s, `${ticket('firstTicket', 610, 'Salma', 'Scanner', 70)}\n${say('"Ticket: " << firstTicket.number')}\n${say('"Customer: " << firstTicket.customer')}`)],
  [(s) => fill(s, 'employee.name = "Nora";\ncout << employee.id;')],
  [(s) => fill(s, 'secondTicket.estimatedCost = 135;')],
  [(s) => fill(s, 'second.salary = 1000;')],
  [completeInput, '520\nOmar Hassan\nLaptop\n130.75\n'],
  [(_s, previous) => previous, '7\nAli\nLaser Printer\n85.5\n'],
  [(s) => fill(s, 'vector<RepairTicket> tickets;\ntickets.push_back(firstTicket);\ntickets.push_back(secondTicket);\ncout << "Number of tickets: " << tickets.size();')],
  [(_s, previous) => previous.replace('cout << "Number of tickets', () => `${indent(ticket('thirdTicket', 603, 'Salma', 'Scanner', 70))}\n    tickets.push_back(thirdTicket);\n    cout << "Number of tickets`)],
  [(s) => fill(s, 'vector<EmployeeRecord> staff;\nstaff.push_back(first);\nstaff.push_back(second);\ncout << staff.size();')],
  [(s) => fill(s, [say('tickets[0].customer'), say('tickets[2].device'), 'tickets[1].estimatedCost = 150;', say('tickets[1].estimatedCost')].join('\n'))],
  [(s) => fill(s, [say('tickets[2].customer'), say('tickets[1].device'), 'tickets[0].estimatedCost = 150;', say('tickets[0].estimatedCost')].join('\n'))],
  [(s) => fill(s, [say('tickets[2].customer'), 'tickets[0].estimatedCost = 80;', say('tickets[0].estimatedCost')].join('\n'))],
  [(s) => fill(s, report)],
  [(_s, previous) => previous.replace('for (int i', () => `${indent(ticket('fourth', 804, 'Ali', 'Monitor', 60))}\n    tickets.push_back(fourth);\n    for (int i`)],
  [(s) => slots(s, 'vector<LibraryLoan> loans;')],
  [(_s, previous) => fill(previous, loanInput), '1\n5\nNora\nDune\n3\n'],
  [(_s, previous) => fill(previous, loanReport), '1\n5\nNora\nDune\n3\n'],
  [(_s, previous) => previous
    .replace('"Borrower name: "', '"TEMP"').replace('"Book title: "', '"Borrower name: "').replace('"TEMP"', '"Book title: "')
    .replace('currentLoan.borrower);', 'currentLoan.TEMP);').replace('currentLoan.bookTitle);', 'currentLoan.borrower);').replace('currentLoan.TEMP);', 'currentLoan.bookTitle);'), '1\n5\nDune\nNora\n3\n'],
  [() => receipt, '1\n1\nSami\nPaper\n5\n'],
];

describe('درس struct', () => {
  it('كل مهمة تقبل الحل الصحيح وترفض الكود قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    let previous = '';
    tasks.forEach(({ scene, starter, check }, index) => {
      const [solve, input = ''] = solutions[index]!;
      const solution = solve(starter, previous);
      const label = `المهمة ${index + 1} (${scene.id})`;
      expect(passes(check, solution, input), label).toBe(true);
      const untouched = index && starter === tasks[index - 1]!.starter ? previous : starter;
      // مهمة «شغّل مرة أخرى باسم من كلمتين» تتحقق من المدخل لا من تعديل الكود.
      if (index === 10) expect(passes(check, solution, '7\nAli\nPrinter\n85.5\n'), `كلمة واحدة ${label}`).toBe(false);
      else expect(passes(check, untouched, input), `دون تعديل ${label}`).toBe(false);
      previous = solution;
    });
    cleanUp();
  }, 240_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.records as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = recordsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = (scene: string, code: string) => diagnoseRecordMistake(scene, code, '', true);
    expect(d('rc-define', 'struct A {\n int x;\n}\nint main() {}')).toContain('فاصلة منقوطة');
    expect(d('rc-create', 'RepairTicket;')).toContain('اسماً');
    expect(d('rc-create', 'firstTicket RepairTicket;')).toContain('النوع أولاً');
    expect(d('rc-fields', 'RepairTicket firstTicket;\nfirstTicket = 501;')).toContain('كله');
    expect(d('rc-fields', 'RepairTicket firstTicket;\ncout << firstTicket;')).toContain('.customer');
    expect(d('rc-input', 'cin >> ticket.customer;')).toContain('getline');
    expect(d('rc-input', 'cin >> ticket.number;\ncout << "x";\ngetline(cin, ticket.customer);')).toContain('ws');
    expect(d('rc-list', 'tickets.push_back(firstTicket.number);')).toContain('حقلاً واحداً');
    expect(d('rc-element', 'cout << tickets.customer;')).toContain('حدد العنصر');
    expect(d('rc-report', 'for (;;) { cout << tickets[0].customer; }')).toContain('الفهرس `i`');
    expect(d('rc-project', 'for (int i = 0; i < n; i++) { cin >> currentLoan.loanDays; }\nloans.push_back(currentLoan);')).toContain('خارج الحلقة');
    for (const task of tasks) expect(d(task.scene.id, loanInput + loanReport)).toBeNull();
    expect(d('rc-project', receipt)).toBeNull();
  });
});
