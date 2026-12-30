import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { objectListsChallenge } from '../packs/cpp/scenes/objectLists';
import { diagnoseObjectListMistake } from '../teacher/ObjectListFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

/** يضيف موظفاً بعد آخر push_back. */
const addPerson = (code: string, variable: string, name: string, salary: number) => code.replace(/(employees\.push_back\(\w+\);)(?![\s\S]*push_back)/, (last) => `${last}\n    Employee ${variable};\n    ${variable}.setData("${name}", ${salary});\n    employees.push_back(${variable});`);
const person = (variable: string, name: string, salary: number) => `Employee ${variable}; ${variable}.setData("${name}", ${salary}); employees.push_back(${variable});`;
const slot = /\/\/.*$/m;
const loop = 'for (int i = 0; i < employees.size(); i++) { employees[i].showData(); }';

const tasks = scriptedTasks(objectListsChallenge);
type Solve = (starter: string, previous: string) => string;
const solutions: Partial<Record<number, Solve>> = {
  // 1: إضافة Omar ثم إثبات الفهم
  2: (s) => addPerson(s, 'emp3', 'Omar', 900).replace('employees[1].showData();', 'employees[1].showData();\n    employees[2].showData();'),
  3: (s) => s.replace(slot, `vector<Employee> employees; ${person('a', 'Huda', 400)} ${person('b', 'Sami', 620)} ${person('c', 'Lina', 880)} employees[0].showData(); employees[1].showData(); employees[2].showData();`),
  // 2: الحلقة
  4: (s) => s.replace(slot, loop),
  5: (_s, p) => p.replace('i < employees.size()', 'i < 2'),
  6: (_s, p) => addPerson(addPerson(p.replace('i < 2', 'i < employees.size()'), 'emp4', 'Khaled', 650), 'emp5', 'Mona', 820),
  // 3: البحث
  8: (s) => s.replace('searchName = "Sara"', 'searchName = "Nader"'),
  9: (_s, p) => addPerson(p, 'emp4', 'Nader', 1000),
  10: (_s, p) => p.replace('searchName = "Nader"', 'searchName = "Zaid"'),
  // 4: التعديل
  12: (s) => s.replace('if (employees[i].getName() == searchName) {', 'if (employees[i].getName() == "Ahmed") { employees[i].setSalary(700); }\n        if (employees[i].getName() == "Sara") { employees[i].setSalary(950); }\n        if (employees[i].getName() == "Nobody") {'),
};
const reference = tasks[14]!.starter; // البرنامج المعطوب المعروض بعد التحدي
const correct = reference.replace('getSalary() < 800', 'getSalary() > 800');
solutions[13] = () => correct;
solutions[15] = (s) => s.replace('getSalary() < 800', 'getSalary() > 800');

describe('درس مجموعة الكائنات', () => {
  it('كل مهمة تقبل الحل الصحيح، ومهام الكتابة ترفض ما قبل التعديل', () => {
    expect(tasks).toHaveLength(16);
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
    const bank = questionBanks['object-lists'] as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = objectListsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('كل موضع يضيئه عمرو موجود في الكود المعروض', () => {
    let code = '';
    for (const step of objectListsChallenge.scenes.flatMap((scene) => scene.steps)) {
      if ('set_code' in step) code = step.set_code.code;
      if ('highlight_text' in step) expect(code).toContain(step.highlight_text.anchor);
    }
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = diagnoseObjectListMistake;
    expect(d('ol-many', 'vector<int> employees;')).toContain('Employee');
    expect(d('ol-update', 'employees.setSalary(1100);')).toContain('المجموعة');
    expect(d('ol-search', 'if (employees[i].getName() = searchName)')).toContain('==');
    expect(d('ol-report', 'for (int i = 0; i < employees.size(); i++) {\n employees[0].showData(); }')).toContain('الأول');
    expect(d('ol-update', objectListsChallenge.starterCode)).toBeNull();
  });
});
