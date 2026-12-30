import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { classesChallenge } from '../packs/cpp/scenes/classes';
import { diagnoseClassMistake } from '../teacher/ClassFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

/** يضيف أسطراً داخل main قبل return 0. */
const inMain = (code: string, lines: string) => code.replace('    return 0;', () => `    ${lines.replace(/\n/g, '\n    ')}\n    return 0;`);
/** يضيف عضواً إلى الفئة بعد public: */
const member = (code: string, lines: string) => code.replace('public:', () => `public:\n${lines}`);
const slot = /\/\/.*$/m;

type Solve = (starter: string, previous: string) => string;
const solutions: Partial<Record<number, Solve>> = {
  1: (s) => s.replace('"Completed");', '"InProgress");').replace('printRequest(second);', 'printRequest(second);\n    ServiceRequest third;\n    third.number = 103;\n    third.device = "Phone";\n    printRequest(third);'),
  3: (s) => s.replace('string status;', 'string status;\n    string technician;'),
  5: (s) => s.replace('string technician', 'string technician;'),
  6: (_s, p) => p.replace('string status;', 'string status;\n    string receivedDate;'),
  8: (s) => s.replace('"Ali"', '"Omar"').replace('string status;', 'string status;\n    string technician;')
    .replace('cout << request1.customer << endl;', 'request1.technician = "Hassan";\n    request2.technician = "Nora";\n    cout << request1.customer << " - " << request1.technician << endl;')
    .replace('cout << request2.customer << endl;', 'cout << request2.customer << " - " << request2.technician << endl;'),
  9: (_s, p) => inMain(p, 'request3.customer = "Khaled";'),
  10: (_s, p) => p.replace('request3.customer', 'ServiceRequest request3;\n    request3.customer'),
  11: (s) => s.replace(slot, 'ServiceRequest a, b, c, d;\n    a.number = 1; b.number = 2; c.number = 3; d.number = 4;\n    cout << a.number << endl << b.number << endl << c.number << endl << d.number << endl;'),
  13: (s) => s.replace('string status;', 'string status;\n    string problem;').replace('request1.status = "Received";', 'request1.status = "Received";\n    request1.problem = "NoPower";').replace('cout << "Status: " << status << endl;', 'cout << "Status: " << status << endl;\n        cout << "Problem: " << problem << endl;'),
  14: (_s, p) => inMain(p, 'printDetails();'),
  15: (_s, p) => p.replace('\n    printDetails();', ''),
  16: (_s, p) => inMain(member(p, '    void printNumber() { cout << number << endl; }'), 'ServiceRequest request2;\nrequest2.number = 302;\nrequest1.printNumber();\nrequest2.printNumber();'),
  18: (s) => inMain(s, 'request1.status = "Completed";'),
  19: (_s, p) => p.replace(/\n    request1\.status = "Completed";/, '').replace('request1.printDetails();', 'request1.changeStatus("Completed");\n    request1.printDetails();'),
  20: (_s, p) => member(p.replace('string status;', 'string status;\n    string technician;'), '    void assignTechnician(string name) { technician = name; }')
    .replace('cout << "Status: " << status << endl;', 'cout << "Status: " << status << endl;\n        cout << "Technician: " << technician << endl;')
    .replace('request1.printDetails();', 'request1.assignTechnician("Hassan");\n    request1.printDetails();'),
  21: (_s, p) => inMain(p, 'request1.technician = "Nora";'),
  22: (_s, p) => p.replace(/\n    request1\.technician = "Nora";/, ''),
  25: (_s, p) => inMain(p, 'first.status = "Completed";'),
  26: (_s, p) => p.replace('first.status = "Completed";', 'first.changeStatus = "Completed";'),
  27: (_s, p) => p.replace('first.changeStatus = "Completed";', 'first.changeStatus("Completed");'),
};

const tasks = scriptedTasks(classesChallenge);
const workshop = tasks[23]!.starter;
solutions[24] = () => workshop;
solutions[29] = () => workshop.replace('501', '601').replace('"Ahmed"', '"Huda"').replace('"Laptop"', '"Tablet"').replace('"NoPower"', '"BrokenScreen"')
  .replace('502', '602').replace('"Mona"', '"Samir"').replace('"Printer"', '"Phone"').replace('"PaperJam"', '"Battery"').replace('"Unknown"', '"Done"');

describe('درس الفئات', () => {
  it('كل مهمة تقبل الحل الصحيح، ومهام الكتابة ترفض ما قبل التعديل', () => {
    expect(tasks).toHaveLength(30);
    let previous = '';
    tasks.forEach(({ scene, starter, check }, index) => {
      const solve = solutions[index];
      const carries = starter === tasks[index - 1]?.starter;
      const code = solve ? solve(starter, previous) : carries ? previous : starter;
      expect(passes(check, code), `المهمة ${index + 1} (${scene.id})\n${code}`).toBe(true);
      if (solve) expect(passes(check, carries ? previous : starter), `دون تعديل ${index + 1}`).toBe(false);
      previous = code;
    });
    cleanUp();
  }, 90_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.classes as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = classesChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('كل موضع يضيئه عمرو موجود في الكود المعروض', () => {
    let code = '';
    for (const step of classesChallenge.scenes.flatMap((scene) => scene.steps)) {
      if ('set_code' in step) code = step.set_code.code;
      if ('highlight_text' in step) expect(code).toContain(step.highlight_text.anchor);
    }
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = diagnoseClassMistake;
    expect(d('cl-type', 'class ServiceRequest { public: int number; }\nint main() {}')).toContain('};');
    expect(d('cl-type', 'class Servicerequest { };\nint main() {}')).toContain('الحروف');
    expect(d('cl-objects', 'class ServiceRequest { };\nint main() { request3.customer = "K"; }')).toContain('request3');
    expect(d('cl-method', 'class ServiceRequest { };\nint main() { ServiceRequest request1; request1.printDetails; }')).toContain('القوسين');
    expect(d('cl-private', 'class ServiceRequest { private: void changeStatus(string s) {} };\nint main() {}')).toContain('public');
    expect(d('cl-private', classesChallenge.starterCode)).toBeNull();
  });
});
