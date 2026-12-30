import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { initListsChallenge } from '../packs/cpp/scenes/initLists';
import { diagnoseInitListMistake } from '../teacher/InitListFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

const tasks = scriptedTasks(initListsChallenge);
const slot = (code: string, lines: string) => code.replace(/\/\/ اكتب[^\n]*/, () => lines);
const program = (code: string, type: string, main: string) => code.replace(/\/\/ عرّف[^\n]*/, () => type).replace(/\/\/ أنشئ[^\n]*/, () => main);
const employee = `class Employee {
private:
    const int employeeId; string name; double salary;
public:
    Employee(int id, string n, double s) : employeeId(id), name(n), salary(s) {}
    void display() { cout << "Employee ID: " << employeeId << endl << "Name: " << name << endl << "Salary: " << salary << endl; }
};`;
const device = `class Device {
private:
    const int id;
    string name;
    double cost;
public:
    Device(int i, string n, double c) : id(i), name(n), cost(c) {}
    void display() { cout << "Device ID: " << id << endl << "Name: " << name << endl << "Maintenance cost: " << cost << endl; }
};`;
const devices = 'Device d1(101, "Laptop", 50), d2(102, "Printer", 35), d3(103, "Scanner", 25);\n    d1.display();\n    cout << "----------" << endl;\n    d2.display();\n    cout << "----------" << endl;\n    d3.display();';

/** null = مهمة «شغّل كما هو» لقراءة خطأ المترجم. */
const solutions: Array<((starter: string) => string) | null> = [
  (s) => s.replace('int id) {\n        deviceName = name;\n        requestId = id;', 'int id)\n        : deviceName(name), requestId(id) {'),
  (s) => s.replace('int id) {\n        name = n;\n        employeeId = id;', 'int id)\n        : name(n), employeeId(id) {'),
  (s) => slot(s, 'Product(string n, double p) : name(n), price(p) {}'),
  (s) => s.replace('salary(s), name(n), id(i)', 'id(i), name(n), salary(s)'),
  (s) => slot(s, 'Rectangle(int w, int h) : width(w), height(h), area(width * height) {}'),
  null,
  (s) => s.replace('string name) {\n        requestId = id;\n        deviceName = name;', 'string name)\n        : requestId(id), deviceName(name) {'),
  (s) => program(s, employee, 'Employee e1(501, "Ahmed", 750);\n    e1.display();'),
  (s) => slot(s, 'Product(int id) : productId(id) {}'),
  (s) => program(s, device, devices),
];

describe('درس قائمة التهيئة', () => {
  it('كل مهمة تقبل الحل الصحيح، ومهام الكتابة ترفض ما قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    tasks.forEach(({ scene, starter, check }, index) => {
      const solve = solutions[index];
      const code = solve ? solve(starter) : starter;
      expect(passes(check, code), `المهمة ${index + 1} (${scene.id})\n${code}`).toBe(true);
      if (solve) expect(passes(check, starter), `دون تعديل ${index + 1}`).toBe(false);
    });
    cleanUp();
  }, 60_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks['init-lists'] as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = initListsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('كل موضع يضيئه عمرو موجود في الكود المعروض', () => {
    let code = '';
    for (const step of initListsChallenge.scenes.flatMap((scene) => scene.steps)) {
      if ('set_code' in step) code = step.set_code.code;
      if ('highlight_text' in step) expect(code).toContain(step.highlight_text.anchor);
    }
  });

  it('يسمي الخطأ الشائع بسببه، ولا يتهم الكود الصحيح', () => {
    const d = (code: string) => diagnoseInitListMistake('li-syntax', code);
    const head = 'class A {\n  string name;\n  int id;\npublic:\n  ';
    expect(d(`${head}A(string n, int i) { : name(n), id(i) }\n};`)).toContain('قبل `{`');
    expect(d(`${head}A(string n, int i) : name(n) id(i) {}\n};`)).toContain('بفاصلة');
    expect(d(`${head}A(string n, int i) : n(name), id(i) {}\n};`)).toContain('ليس عضواً');
    expect(d(`${head}A(string n, int i) : id(i), name(n) {}\n};`)).toContain('رتّب');
    expect(d(`${head}A(string n, int i) { name = n; id = i; }\n};`)).toContain('إسناد');
    expect(d('class A {\n  const int id;\npublic:\n  A(int i) { id = i; }\n};')).toContain('ثابت');
    expect(d('class A {\n  const int id;\npublic:\n  A(int i) {}\n};')).toContain('يجب أن يُهيّأ');
    tasks.forEach(({ starter }, index) => {
      const solve = solutions[index];
      if (solve) expect(d(solve(starter)), `الحل ${index + 1}`).toBeNull();
    });
  });
});
