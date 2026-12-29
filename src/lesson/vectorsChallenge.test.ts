import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { vectorsChallenge } from '../packs/cpp/scenes/vectors';
import { diagnoseVectorMistake } from '../teacher/VectorFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

const tasks = scriptedTasks(vectorsChallenge);

/** يضيف سطور الطالب مكان خانة الكتابة، أو قبل return 0. */
const fill = (code: string, lines: string) => (/\/\/.*$/m.test(code)
  ? code.replace(/\/\/.*$/m, lines.replace(/\n/g, '\n    '))
  : code.replace('    return 0;', `    ${lines.replace(/\n/g, '\n    ')}\n    return 0;`));
const loop = (name: string) => `for (int i = 0; i < ${name}.size(); i++) cout << ${name}[i] << endl;`;
const pushes = (...values: string[]) => values.map((value) => `expenses.push_back(${value});`).join('\n');

const solutions: Array<(starter: string, previous: string) => string> = [
  (s) => s.replace(/\/\/.*$/m, 'vector<int> scores;').replace(/\/\/.*$/m, 'vector<double> prices;'),
  (s) => s.replace(/\/\/.*$/m, '#include <vector>').replace(/\/\/.*$/m, 'vector<string> cities;'),
  (s) => fill(s, pushes('12.00', '7.50', '15')),
  (s) => fill(s, pushes('15.00', '12', '7.5')),
  (s) => fill(s, pushes('5.00', '9.50')),
  (_s, previous) => previous.replace('expenses.push_back(9.50);', 'expenses.push_back(9.50);\n    expenses.push_back(3.25);'),
  (s) => fill(s, 'cout << expenses.size() << endl;\nexpenses.push_back(20);\ncout << expenses.size() << endl;'),
  (s) => fill(s, 'cout << orderNumbers[3];'),
  (s) => fill(s, 'cout << visits[0] << endl;\ncout << visits[visits.size() - 1];'),
  (s) => fill(s, 'cout << requests[1] << endl << requests[3] << endl;'),
  (s) => fill(s, `quantities[2] = 18;\n${loop('quantities')}`),
  (s) => fill(s, `stock[0] = 7;\n${loop('stock')}`),
  (s) => fill(s, loop('scores')),
  (_s, previous) => previous.replace('scores.push_back(68);', 'scores.push_back(68);\n    scores.push_back(80);\n    scores.push_back(99);'),
  (s) => fill(s, `bookings.pop_back();\ncout << bookings.size() << endl;\n${loop('bookings')}`),
  (s) => s.replace('bookings.pop_back();', 'if (bookings.size() > 0) {\n        bookings.pop_back();\n    }'),
  (s) => fill(s, 'for (int i = 0; i < numberOfShipments; i++) {\n    int quantity;\n    cin >> quantity;\n    quantities.push_back(quantity);\n}'),
  (_s, previous) => fill(previous, `cout << endl;\ncout << "Original shipment records:" << endl;\n${loop('quantities')}`),
  (_s, previous) => fill(previous, 'if (quantities.size() >= 2) {\n    quantities[1] = 25;\n}'),
  (_s, previous) => fill(previous, 'if (!quantities.empty()) {\n    quantities.pop_back();\n}'),
  (_s, previous) => fill(previous, `int total = 0;\nfor (int i = 0; i < quantities.size(); i++) total += quantities[i];\ncout << endl;\ncout << "Final shipment records:" << endl;\n${loop('quantities')}\ncout << "Number of shipments: " << quantities.size() << endl;\ncout << "Total quantity: " << total << endl;`),
];

describe('درس vector', () => {
  it('كل مهمة تقبل الحل الصحيح وترفض الكود قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    let previous = '';
    tasks.forEach(({ scene, starter, check }, index) => {
      const solution = solutions[index]!(starter, previous);
      const input = scene.id === 'vx-project' ? '4\n15\n20\n8\n12\n' : '';
      expect(passes(check, solution, input), `المهمة ${index + 1} (${scene.id})`).toBe(true);
      expect(passes(check, index && starter === tasks[index - 1]!.starter ? previous : starter, input), `دون تعديل ${index + 1}`).toBe(false);
      previous = solution;
    });
    cleanUp();
  }, 240_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.vectors as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = vectorsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('يسمي الخطأ الشائع بسببه', () => {
    const d = (scene: string, code: string) => diagnoseVectorMistake(scene, `#include <vector>\n${code}`, '', true);
    expect(d('vx-create', 'vector expenses;')).toContain('نوع القيم');
    expect(d('vx-index', 'cout << orderNumbers[4];')).toContain('الخامس');
    expect(d('vx-update', 'quantities.push_back(18);')).toContain('أضفت');
    expect(d('vx-project', 'quantities[3] = 0;')).toContain('بكمية صفر');
    expect(d('vx-project', 'quantities.push_back(quantity);')).toBeNull();
  });
});
