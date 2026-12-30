import { describe, expect, it } from 'vitest';
import { questionBanks } from '../packs/cpp/curriculum/checks';
import { constructorsChallenge } from '../packs/cpp/scenes/constructors';
import { diagnoseConstructorMistake } from '../teacher/ConstructorFeedback';
import { cleanUp, passes, scriptedTasks } from './scriptedTestUtils';

const tasks = scriptedTasks(constructorsChallenge);
const inMain = (code: string, lines: string) => code.replace(/\/\/ أنشئ[^\n]*/, () => lines.replace(/\n/g, '\n    '));
const project = (code: string, main: string) => inMain(code, main).replace(/\/\/ عرّف[^\n]*/, () => `class MaintenanceRequest {
private:
    string device, status;
public:
    MaintenanceRequest() { device = "Not assigned"; status = "New"; }
    MaintenanceRequest(string d, string s) { device = d; status = s; }
    void display() { cout << "Device: " << device << endl; cout << "Status: " << status << endl; }
};`);

type Solve = (starter: string, previous: string) => string;
/** مهام «شغّل كما هو» (اكتشاف الخطأ والتحقق) لا تحتاج إلى تعديل. */
const solutions: Array<Solve | null> = [
  null,
  (s) => s.replace('class MaintenanceRequest {\n', 'class MaintenanceRequest {\nprivate:\n    string device;\n    string status;\n'),
  (s) => inMain(s, 'MaintenanceRequest first;\nMaintenanceRequest second;\nfirst.display();\nsecond.display();'),
  null,
  (s) => s.replace('request("Laptop")', 'request("Laptop", "Open")'),
  (s) => inMain(s, 'MaintenanceRequest a("Router", "New"), b("Monitor", "Waiting"), c("Keyboard", "Completed");\na.display();\nb.display();\nc.display();'),
  null,
  null,
  (s) => s.replace('MaintenanceRequest() {\n        device = "Unknown";', 'MaintenanceRequest(string d, string s) {\n        device = d;').replace('device = d;\n        status = "New";', 'device = d;\n        status = s;').replace('device = "Not assigned";\n    }', 'device = "Not assigned";\n        status = "New";\n    }'),
  (s) => project(s, 'MaintenanceRequest a;\nMaintenanceRequest b("Printer", "Waiting");\nMaintenanceRequest c("Router", "New");\nMaintenanceRequest d("Server", "Open");\na.display();\nb.display();\nc.display();\nd.display();'),
  (s) => project(s, 'MaintenanceRequest a;\nMaintenanceRequest b("Scanner", "Waiting");\na.display();\nb.display();'),
];

describe('درس المُنشئات', () => {
  it('كل مهمة تقبل الحل الصحيح، ومهام الكتابة ترفض ما قبل التعديل', () => {
    expect(solutions).toHaveLength(tasks.length);
    tasks.forEach(({ scene, starter, check }, index) => {
      const solve = solutions[index];
      const code = solve ? solve(starter, '') : starter;
      expect(passes(check, code), `المهمة ${index + 1} (${scene.id})`).toBe(true);
      if (solve) expect(passes(check, starter), `دون تعديل ${index + 1}`).toBe(false);
    });
    cleanUp();
  }, 60_000);

  it('كل سؤال يشير إليه مشهد موجود وله إجابة صحيحة واحدة', () => {
    const bank = questionBanks.constructors as Array<{ id: string; options: Array<{ correct?: boolean }> }>;
    const used = constructorsChallenge.scenes.flatMap((scene) => scene.steps.flatMap((step) => ('quick_check' in step ? [step.quick_check.question_id] : [])));
    expect([...used].sort()).toEqual(bank.map((question) => question.id).sort());
    for (const question of bank) expect(question.options.filter((option) => option.correct)).toHaveLength(1);
  });

  it('كل موضع يضيئه عمرو موجود في الكود المعروض', () => {
    let code = '';
    for (const step of constructorsChallenge.scenes.flatMap((scene) => scene.steps)) {
      if ('set_code' in step) code = step.set_code.code;
      if ('highlight_text' in step) expect(code).toContain(step.highlight_text.anchor);
    }
  });

  it('يسمي الخطأ الشائع بسببه، ولا يتهم الكود الصحيح', () => {
    const d = (code: string) => diagnoseConstructorMistake('ct-overload', code);
    const fields = 'class MaintenanceRequest {\n string device;\n string status;\n';
    expect(d(`${fields} void MaintenanceRequest() { }\n};`)).toContain('void');
    expect(d(`${fields} Maintenance() {\n device = "x";\n }\n};`)).toContain('يطابق');
    expect(d('class MaintenanceRequest {\n MaintenanceRequest() {\n device = "x";\n }\n};')).toContain('لم تعرّفها');
    expect(d('request.MaintenanceRequest("a", "b");')).toContain('بعد إنشاء');
    expect(d('MaintenanceRequest first();')).toContain('دالة');
    expect(d('MaintenanceRequest(string d, string s) {}\nMaintenanceRequest r("Laptop");')).toContain('معاملين');
    expect(d('MaintenanceRequest(string d, string s) {}\nMaintenanceRequest r;')).toContain('دون معاملات');
    expect(d('MaintenanceRequest r("New", "Router");')).toContain('معكوس');
    tasks.forEach(({ starter }, index) => {
      const solve = solutions[index];
      if (solve) expect(d(solve(starter, '')), `الحل ${index + 1}`).toBeNull();
    });
  });
});
