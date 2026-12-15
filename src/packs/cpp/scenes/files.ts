import type { Challenge } from '../../../types/scene';
import {
  advancedChallenge,
  bonusScene,
  bugScene,
  closingScene,
  cpp,
  explanationScene,
  structure,
  taskScenes,
  type MutationTest,
} from './advanced';

interface FileRun {
  input: string;
  expectedFiles?: Record<string, string>;
  hidden?: boolean;
}

interface FileMutationTest extends MutationTest {
  initialFiles?: Record<string, string>;
  runs?: FileRun[];
}

// تمر الحقول الملفية كما هي عبر taskScenes/mutate إلى محرك التنفيذ.
function fileTests(tests: FileMutationTest[]): MutationTest[] {
  return tests;
}

function fileCpp(body: string): string {
  return cpp(body, '#include <fstream>\n');
}

function withDefinitions(code: string, definitions: string): string {
  return code.replace(
    'using namespace std;\n\nint main()',
    `using namespace std;\n\n${definitions.trim()}\n\nint main()`,
  );
}

const writeNameCode = fileCpp(`
    string name;
    cin >> name;
    ofstream out("name.txt");
    out << name << endl;
    out.close();
    cout << "حُفظ الاسم" << endl;
`);

const writeScoresCode = fileCpp(`
    int first;
    int second;
    int third;
    cin >> first >> second >> third;
    ofstream out("scores.txt");
    out << first << endl;
    out << second << endl;
    out << third << endl;
    out.close();
    cout << "حُفظت الدرجات" << endl;
`);

const readScoresCode = fileCpp(`
    ifstream in("scores.txt");
    int score;
    int total = 0;
    int count = 0;
    while (in >> score) {
        total = total + score;
        count = count + 1;
    }
    in.close();
    cout << "المجموع: " << total << endl;
    cout << "العدد: " << count << endl;
`);

const appendNameCode = fileCpp(`
    string name;
    cin >> name;
    ofstream out("names.txt", ios::app);
    out << name << endl;
    out.close();
    cout << "أُضيف الاسم" << endl;
`);

const visitsCode = fileCpp(`
    int visits = 0;
    ifstream in("visits.txt");
    if (in.is_open()) {
        in >> visits;
    }
    in.close();
    visits = visits + 1;
    ofstream out("visits.txt");
    out << visits << endl;
    out.close();
    cout << "الزيارة: " << visits << endl;
`);

const playersCode = withDefinitions(fileCpp(`
    Player player;
    cin >> player.name >> player.score;
    savePlayer(player);
    cout << "حُفظ اللاعب" << endl;
`), `
struct Player {
    string name;
    double score;
};

void savePlayer(Player player) {
    ofstream out("players.txt", ios::app);
    out << player.name << " " << player.score << endl;
    out.close();
}
`);

const gradeBookCode = withDefinitions(fileCpp(`
    int choice = 0;
    while (choice != 3) {
        cout << "1) إضافة لاعب  2) عرض الدفتر  3) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        switch (choice) {
            case 1:
                addPlayer();
                break;
            case 2:
                showBook();
                break;
            case 3:
                cout << "وداعاً" << endl;
                break;
            default:
                cout << "اختيار غير صحيح" << endl;
        }
    }
`), `
void addPlayer() {
    string name;
    double score;
    cout << "الاسم والنقاط: ";
    cin >> name >> score;
    ofstream out("scores.txt", ios::app);
    out << name << " " << score << endl;
    out.close();
    cout << "تم الحفظ!" << endl;
}

void showBook() {
    ifstream in("scores.txt");
    string name;
    double score;
    bool empty = true;
    while (in >> name >> score) {
        cout << name << " " << score << endl;
        empty = false;
    }
    in.close();
    if (empty) {
        cout << "الدفتر فارغ" << endl;
    }
}
`);

export const filesChallenge: Challenge = advancedChallenge({
  id: 'files',
  number: 15,
  title: 'الملفات الحقيقية',
  shortTitle: 'الحفظ والقراءة',
  description: 'احفظ الأسماء والنتائج في ملفات حقيقية، ثم اقرأها وأضف إليها بين تشغيل وآخر.',
  scenes: [
    explanationScene('welcome', 'دفتر لا ينسى', [
      'المتغيرات تنسى عند إغلاق البرنامج، أما الملف فيبقى مثل دفتر دائم.',
      'اليوم نحفظ نتيجة، نغلق البرنامج، ثم نجدها بانتظارنا.',
    ], 'stations', 'files-forgetting'),

    explanationScene('files-forgetting', 'من الذاكرة إلى الملف', [
      'ofstream يفتح باب الكتابة، وifstream يفتح باب القراءة.',
      'بعد الانتهاء نكتب close لإغلاق الباب وحفظ العمل بوضوح.',
    ], 'file_flow', 'files-write-name', 'fl-write'),

    ...taskScenes({
      id: 'files-write-name', title: 'اسم في دفتر', next: 'files-write-scores', concept: 'file-write',
      intro: 'سنكتب الاسم في name.txt. الكتابة العادية تستبدل المحتوى القديم.',
      task: 'اقرأ name واكتبه في name.txt باستعمال ofstream باسم out ثم أغلقه.',
      starter: writeNameCode.replace(
        '    ofstream out("name.txt");\n    out << name << endl;\n    out.close();',
        '    // افتح name.txt للكتابة، اكتب name، ثم أغلق الملف',
      ),
      reference: writeNameCode,
      tests: fileTests([
        {
          input: 'Sara\n', initialFiles: { 'name.txt': 'Old\n' },
          runs: [{ input: 'Sara\n', expectedFiles: { 'name.txt': 'Sara\n' } }],
        },
        {
          input: 'Omar\n', hidden: true, initialFiles: { 'name.txt': 'Sara\n' },
          runs: [{ input: 'Omar\n', hidden: true, expectedFiles: { 'name.txt': 'Omar\n' } }],
        },
      ]),
      checks: [
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"name\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'out\\s*<<\\s*name\\b' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['الكتابة تحتاج ofstream.', 'افتح name.txt باسم out.', 'اكتب out << name << endl;.', 'أغلقه بـout.close();.'],
    }),

    ...taskScenes({
      id: 'files-write-scores', title: 'ثلاث درجات محفوظة', next: 'files-read', concept: 'file-write-values',
      intro: 'يمكن حفظ الأرقام مثل الأسماء. سنضع كل درجة في سطر لتسهل قراءتها.',
      task: 'اقرأ ثلاث درجات واكتبها في scores.txt، كل درجة في سطر، ثم أغلق out.',
      starter: writeScoresCode.replace(
        '    ofstream out("scores.txt");\n    out << first << endl;\n    out << second << endl;\n    out << third << endl;\n    out.close();',
        '    // افتح scores.txt واكتب الدرجات الثلاث ثم أغلقه',
      ),
      reference: writeScoresCode,
      tests: fileTests([
        {
          input: '80\n90\n70\n', initialFiles: { 'scores.txt': '' },
          runs: [{ input: '80\n90\n70\n', expectedFiles: { 'scores.txt': '80\n90\n70\n' } }],
        },
        {
          input: '5\n15\n25\n', hidden: true, initialFiles: { 'scores.txt': '100\n' },
          runs: [{ input: '5\n15\n25\n', hidden: true, expectedFiles: { 'scores.txt': '5\n15\n25\n' } }],
        },
      ]),
      checks: [
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"scores\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'out\\s*<<\\s*first\\b' },
        { type: 'code_matches_regex', pattern: 'out\\s*<<\\s*second\\b' },
        { type: 'code_matches_regex', pattern: 'out\\s*<<\\s*third\\b' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['اقرأ القيم الثلاث أولاً.', 'ofstream out("scores.txt"); يفتح الملف.', 'اكتب كل قيمة مع endl.', 'لا تنسَ out.close();.'],
    }),

    explanationScene('files-read', 'القراءة حتى النهاية', [
      'نعرف كيف نقرأ قيمة واحدة، لكننا لا نعرف عدد القيم مسبقاً.',
      'while (in >> score) تقرأ قيمة جديدة كل لفة، وتتوقف عند نهاية الملف.',
    ], 'file_flow', 'files-read-scores', 'fl-read'),

    ...taskScenes({
      id: 'files-read-scores', title: 'حصّالة من ملف', next: 'files-append', concept: 'file-read-loop',
      intro: 'الملف جاهز. سنجمع درجاته ونعدها مهما كان عددها.',
      task: 'اقرأ scores.txt بحلقة while (in >> score)، ثم اطبع المجموع والعدد وأغلق in.',
      starter: readScoresCode.replace(
        '    while (in >> score) {\n        total = total + score;\n        count = count + 1;\n    }\n    in.close();',
        '    // اقرأ كل score واجمعه وعدّه، ثم أغلق in',
      ),
      reference: readScoresCode,
      tests: fileTests([
        {
          input: '', initialFiles: { 'scores.txt': '80\n90\n70\n' },
          runs: [{ input: '', expectedFiles: { 'scores.txt': '80\n90\n70\n' } }],
        },
        {
          input: '', initialFiles: { 'scores.txt': '10\n20\n30\n40\n' },
          runs: [{ input: '', expectedFiles: { 'scores.txt': '10\n20\n30\n40\n' } }],
        },
        {
          input: '', hidden: true, initialFiles: { 'scores.txt': '5\n15\n25\n35\n45\n' },
          runs: [{ input: '', hidden: true, expectedFiles: { 'scores.txt': '5\n15\n25\n35\n45\n' } }],
        },
      ]),
      checks: [
        structure('while'),
        structure('variable-outside-loop', { name: 'total' }),
        structure('variable-outside-loop', { name: 'count' }),
        { type: 'code_matches_regex', pattern: 'ifstream\\s+in\\s*\\(\\s*"scores\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'while\\s*\\(\\s*in\\s*>>\\s*score\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'in\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['افتح الملف بـifstream.', 'total وcount يبدآن صفراً قبل الحلقة.', 'الشرط while (in >> score).', 'اجمع داخل الحلقة وأغلق in بعدها.'],
    }),

    explanationScene('files-append', 'محو أم إضافة؟', [
      'فتح ملف قديم بـofstream وحده يمحو ما فيه.',
      'ios::app يحفظ القديم ويضيف الجديد إلى النهاية.',
    ], 'file_flow', 'files-append-name', 'fl-append'),

    ...taskScenes({
      id: 'files-append-name', title: 'اسم جديد بلا محو', next: 'files-visits', concept: 'file-append',
      intro: 'في names.txt اسم Sara. سنضيف اسماً جديداً بعده لا بدلاً منه.',
      task: 'افتح names.txt بـofstream وios::app، وأضف name ثم أغلق out.',
      starter: appendNameCode.replace(
        '    ofstream out("names.txt", ios::app);\n    out << name << endl;\n    out.close();',
        '    // افتح names.txt للإضافة واكتب name ثم أغلقه',
      ),
      reference: appendNameCode,
      tests: fileTests([
        {
          input: 'Omar\n', initialFiles: { 'names.txt': 'Sara\n' },
          runs: [{ input: 'Omar\n', expectedFiles: { 'names.txt': 'Sara\nOmar\n' } }],
        },
        {
          input: 'Lina\n', hidden: true, initialFiles: { 'names.txt': 'Sara\nOmar\n' },
          runs: [{ input: 'Lina\n', hidden: true, expectedFiles: { 'names.txt': 'Sara\nOmar\nLina\n' } }],
        },
      ]),
      checks: [
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"names\\.txt"\\s*,\\s*ios::app\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'out\\s*<<\\s*name\\b' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['لا نريد محو Sara.', 'أضف ios::app بعد اسم الملف وفاصلة.', 'ثم اكتب out << name << endl;.', 'أغلق الملف بـout.close();.'],
    }),

    ...taskScenes({
      id: 'files-visits', title: 'عداد يتذكر الزيارات', next: 'files-struct', concept: 'file-persistence',
      intro: 'كل تشغيل يقرأ العدد القديم ويزيده ويحفظه. لذلك يتذكر الدفتر زياراتك.',
      task: 'اقرأ visits.txt إن وجد، وزد visits واحداً، ثم احفظه واطبعه. استعمل if وclose.',
      starter: visitsCode.replace(
        '    if (in.is_open()) {\n        in >> visits;\n    }\n    in.close();\n    visits = visits + 1;\n    ofstream out("visits.txt");\n    out << visits << endl;\n    out.close();',
        '    // اقرأ العدد إن وجد، وزده، ثم احفظه مع إغلاق الملفين',
      ),
      reference: visitsCode,
      tests: fileTests([
        {
          input: '', initialFiles: {},
          runs: [
            { input: '', expectedFiles: { 'visits.txt': '1\n' } },
            { input: '', expectedFiles: { 'visits.txt': '2\n' } },
          ],
        },
        {
          input: '', hidden: true, initialFiles: { 'visits.txt': '4\n' },
          runs: [
            { input: '', hidden: true, expectedFiles: { 'visits.txt': '5\n' } },
            { input: '', hidden: true, expectedFiles: { 'visits.txt': '6\n' } },
          ],
        },
      ]),
      checks: [
        structure('if'),
        structure('variable-outside-loop', { name: 'visits' }),
        { type: 'code_matches_regex', pattern: 'ifstream\\s+in\\s*\\(\\s*"visits\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"visits\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'in\\.close\\s*\\(\\s*\\)\\s*;' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['ابدأ visits من صفر.', 'اقرأ القيمة القديمة فقط إذا كان الملف مفتوحاً.', 'زد visits قبل الكتابة.', 'أغلق in وout حتى تبقى القيمة للتشغيل التالي.'],
    }),

    explanationScene('files-struct', 'سجل واحد للاعب', [
      'struct Player يجمع الاسم والدرجة في سجل واحد بدل صندوقين منفصلين.',
      'الدرجة التالية اختيارية: نحفظ سجلات اللاعبين في players.txt.',
    ], 'file_flow', 'files-players', 'fl-close'),

    ...taskScenes({
      id: 'files-players', title: 'درجة اختيارية: سجلات اللاعبين', next: 'files-bug', optional: true, concept: 'file-struct',
      intro: 'كل لاعب له name وscore. الدالة savePlayer تحفظ السجل كاملاً.',
      task: 'عرّف struct Player وvoid savePlayer(Player player)، وأضف السجل إلى players.txt ثم ناد الدالة.',
      starter: playersCode.replace(
        '    ofstream out("players.txt", ios::app);\n    out << player.name << " " << player.score << endl;\n    out.close();',
        '    // افتح players.txt للإضافة واحفظ الاسم والدرجة ثم أغلقه',
      ).replace('    savePlayer(player);', '    // ناد savePlayer هنا'),
      reference: playersCode,
      tests: fileTests([
        {
          input: 'Sara\n90\n', initialFiles: { 'players.txt': '' },
          runs: [
            { input: 'Sara\n90\n', expectedFiles: { 'players.txt': 'Sara 90\n' } },
            { input: 'Omar\n85\n', expectedFiles: { 'players.txt': 'Sara 90\nOmar 85\n' } },
          ],
        },
        {
          input: 'Lina\n100\n', hidden: true, initialFiles: { 'players.txt': 'Existing 50\n' },
          runs: [{ input: 'Lina\n100\n', hidden: true, expectedFiles: { 'players.txt': 'Existing 50\nLina 100\n' } }],
        },
      ]),
      checks: [
        structure('function', { name: 'savePlayer', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'savePlayer' }),
        { type: 'code_matches_regex', pattern: 'struct\\s+Player\\s*\\{' },
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"players\\.txt"\\s*,\\s*ios::app\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['Player يحتوي string name وint score.', 'savePlayer تستقبل Player player.', 'افتح players.txt بـios::app.', 'اطبع player.name وplayer.score ثم أغلق out وناد الدالة.'],
    }),

    bugScene('files-bug', 'FL2', 'files-project'),

    ...taskScenes({
      id: 'files-project', title: 'مشروع: دفتر النتائج الدائم', next: 'files-bonus', concept: 'files-project',
      intro: 'دفتر واحد يضيف النتائج ويعرضها ويتذكرها بعد انتهاء البرنامج.',
      task: 'اكتب addPlayer وshowBook. كرر while (choice != 3) مع switch: 1 إضافة، 2 عرض، 3 خروج، وdefault لاختيار خاطئ. أظهر «الدفتر فارغ» عند الحاجة.',
      starter: gradeBookCode.replace(
        '    int choice = 0;\n    while (choice != 3) {',
        '    int choice = 0;\n    // أكمل دفتر النتائج بالحلقة وswitch\n    while (choice != 3) {',
      ).replace('                addPlayer();', '                // ناد addPlayer').replace('                showBook();', '                // ناد showBook'),
      reference: gradeBookCode,
      target: 'بعد الحفظ والخروج، اختر 2 في التشغيل التالي لتجد Sara 98.5 كما هما.',
      tests: fileTests([
        {
          input: '1\nSara\n98.5\n3\n', initialFiles: { 'scores.txt': '' },
          runs: [
            { input: '1\nSara\n98.5\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
            { input: '2\n3\n', expectedFiles: { 'scores.txt': 'Sara 98.5\n' } },
          ],
        },
        {
          input: '1\nOmar\n87\n1\nLina\n92.25\n2\n3\n', initialFiles: { 'scores.txt': '' },
          runs: [{
            input: '1\nOmar\n87\n1\nLina\n92.25\n2\n3\n',
            expectedFiles: { 'scores.txt': 'Omar 87\nLina 92.25\n' },
          }],
        },
        {
          input: '2\n3\n', initialFiles: { 'scores.txt': '' },
          runs: [{ input: '2\n3\n', expectedFiles: { 'scores.txt': '' } }],
        },
        {
          input: '9\n3\n', hidden: true, initialFiles: { 'scores.txt': '' },
          runs: [{ input: '9\n3\n', hidden: true, expectedFiles: { 'scores.txt': '' } }],
        },
      ]),
      checks: [
        structure('function', { name: 'addPlayer', beforeMain: true, parameters: 0, returnsValue: false }),
        structure('function', { name: 'showBook', beforeMain: true, parameters: 0, returnsValue: false }),
        structure('call', { name: 'addPlayer' }),
        structure('call', { name: 'showBook' }),
        structure('while'),
        structure('if'),
        structure('variable-outside-loop', { name: 'choice' }),
        { type: 'code_matches_regex', pattern: 'while\\s*\\(\\s*choice\\s*!=\\s*3\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'switch\\s*\\(\\s*choice\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'case\\s+1\\s*:' },
        { type: 'code_matches_regex', pattern: 'case\\s+2\\s*:' },
        { type: 'code_matches_regex', pattern: 'default\\s*:' },
        { type: 'code_matches_regex', pattern: 'ofstream\\s+out\\s*\\(\\s*"scores\\.txt"\\s*,\\s*ios::app\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'ifstream\\s+in\\s*\\(\\s*"scores\\.txt"\\s*\\)' },
        { type: 'code_matches_regex', pattern: 'out\\.close\\s*\\(\\s*\\)\\s*;' },
        { type: 'code_matches_regex', pattern: 'in\\.close\\s*\\(\\s*\\)\\s*;' },
      ],
      hints: ['addPlayer تضيف name وscore إلى scores.txt.', 'showBook تقرأ while (in >> name >> score) وتعرف هل كان فارغاً.', 'choice خارج while، وداخل switch نداء للدالة المناسبة.', 'استعمل ios::app وأغلق الملفين حتى تنجح القراءة في التشغيل التالي.'],
    }),

    bonusScene('files-bonus', 'المكافأة: ملف بلا تعطل', fileCpp(`
    try {
        ifstream in("scores.txt");
        if (!in.is_open()) {
            throw runtime_error("الملف غير موجود");
        }
        string name;
        double score;
        while (in >> name >> score) {
        cout << name << " - " << score << endl;
        }
        in.close();
    } catch (const exception& error) {
        cout << "تعذر فتح الدفتر، لكن البرنامج لم يتعطل." << endl;
    }
`).replace('#include <fstream>', '#include <fstream>\n#include <stdexcept>'), 'files-closing'),

    closingScene('files-closing', ['file-write', 'file-read-loop', 'file-append', 'file-persistence', 'files-project']),
  ],
});
