import type { Challenge } from '../../../types/scene';
import { bonusScene, bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const firstLastCode = cpp(`
    int scores[5] = {80, 90, 70, 100, 60};
    cout << scores[0] << endl;
    cout << scores[4] << endl;
`);
const changeThirdCode = cpp(`
    int scores[5] = {80, 90, 70, 100, 60};
    scores[2] = 95;
    for (int i = 0; i < 5; i++) {
        cout << scores[i] << endl;
    }
`);
const readPrintCode = cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) {
        cout << "درجة " << i + 1 << ": ";
        cin >> scores[i];
    }
    for (int i = 0; i < 5; i++) {
        cout << scores[i] << endl;
    }
`);
const reverseCode = cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) {
        cin >> scores[i];
    }
    for (int i = 4; i >= 0; i--) {
        cout << scores[i] << " ";
    }
`);
const averageCode = cpp(`
    int scores[5];
    int total = 0;
    for (int i = 0; i < 5; i++) {
        cin >> scores[i];
        total = total + scores[i];
    }
    double avg = total / 5.0;
    cout << "المجموع: " << total << endl;
    cout << "المتوسط: " << avg << endl;
`);
const maximumCode = cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) cin >> scores[i];
    int best = scores[0];
    for (int i = 1; i < 5; i++) {
        if (scores[i] > best) {
            best = scores[i];
        }
    }
    cout << best << endl;
`);
const minimumCode = cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) cin >> scores[i];
    int lowest = scores[0];
    for (int i = 1; i < 5; i++) {
        if (scores[i] < lowest) {
            lowest = scores[i];
        }
    }
    cout << lowest << endl;
`);
const averageFunctionCode = cpp(`
    int scores[4] = {80, 90, 70, 100};
    cout << average(scores, 4) << endl;
`).replace('using namespace std;\n\nint main()', `using namespace std;

double average(int arr[], int size) {
    int total = 0;
    for (int i = 0; i < size; i++) {
        total = total + arr[i];
    }
    return total / (size * 1.0);
}

int main()`);
const reportCode = cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) {
        cout << "درجة " << i + 1 << ": ";
        cin >> scores[i];
    }
    cout << "=== بطاقة الدرجات ===" << endl;
    for (int i = 0; i < 5; i++) {
        cout << i + 1 << ") " << scores[i] << endl;
    }
    int total = 0;
    int best = scores[0];
    for (int i = 0; i < 5; i++) {
        total = total + scores[i];
        if (scores[i] > best) {
            best = scores[i];
        }
    }
    double avg = total / 5.0;
    cout << "المجموع: " << total << endl;
    cout << "المتوسط: " << avg << endl;
    cout << "أعلى درجة: " << best << endl;
`);

export const arraysChallenge: Challenge = challengeBase(
  'arrays', 8, 'القطار ذو العربات', 'المصفوفات',
  'صندوق واحد بخانات مرقمة من 0، نقرؤه بحلقة ونجمعه ونحسب متوسطه وأعلى قيمة.',
  [
    explanationScene('welcome', 'القطار ذو العربات', [
      'بدل خمسة صناديق بخمسة أسماء، نصنع صندوقاً واحداً بخمس خانات. هكذا تصبح قائمة الدرجات قطاراً مرتباً.',
      'كل عربة تحمل راكباً واحداً، ورقمها يبدأ من 0. في قطار من خمس عربات الأرقام 0 1 2 3 4.',
      'في النهاية تصنع بطاقة درجات تقرأ القيم وتطبع مجموعها ومتوسطها وأعلى درجة.',
    ], 'stations', 'arrays-anatomy'),
    explanationScene('arrays-anatomy', 'التعريف والوصول', [
      'في int scores[5] الرقم 5 يعني عدد العربات. أما scores[2] فتعني العربة رقم 2، وهي الثالثة لأن العد يبدأ من صفر.',
      'أول عربة scores[0] وآخر عربة scores[4]. العربة scores[5] خارج القطار، ولهذا نستعمل i < 5 لا i <= 5.',
      'لا يهمك الآن لماذا بدأ المبرمجون من صفر؛ ستلاحظ أنه يناسب for تماماً.',
    ], 'array_flow', 'arrays-first-last', 'ar-index'),
    ...taskScenes({
      id: 'arrays-first-last', title: 'أول وآخر', next: 'arrays-change', concept: 'array-index',
      intro: 'القطار جاهز بخمس درجات. اطبع أول راكب وآخر راكب برقم العربة، لا بكتابة قيمتها.',
      task: 'اطبع scores[0] ثم scores[4].',
      starter: firstLastCode.replace('    cout << scores[0] << endl;\n    cout << scores[4] << endl;', '    // اطبع أول عربة وآخر عربة'),
      reference: firstLastCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: '{80, 90, 70, 100, 60}', to: '{70, 85, 65, 95, 50}' }] }],
      checks: [structure('array'), structure('array-access', { minimum: 2 })],
      hints: ['أول عربة رقمها 0 وليس 1.', 'آخر عربة في خمس رقمها 4 وليس 5.', 'اكتب cout << scores[0] << endl;.', 'ثم cout << scores[4] << endl;.'],
    }),
    ...taskScenes({
      id: 'arrays-change', title: 'غيّر العربة', next: 'arrays-loop', concept: 'array-assign',
      intro: 'المعلم صحح الدرجة الثالثة إلى 95. نغيّر الراكب بسطر إسناد، لا بتعديل القائمة الأولية.',
      task: 'اكتب scores[2] = 95 ثم اطبع العربات الخمس بحلقة.',
      starter: cpp('    int scores[5] = {80, 90, 70, 100, 60};\n    // غيّر العربة الثالثة بسطر إسناد ثم اطبع بحلقة'),
      reference: changeThirdCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: '{80, 90, 70, 100, 60}', to: '{10, 20, 30, 40, 50}' }] }],
      checks: [structure('array-access'), structure('for')],
      hints: ['الدرجة الثالثة في العربة رقم 2.', 'العربة موجودة؛ لا تكتب int ولا حجماً عند التغيير.', 'اكتب scores[2] = 95;.', 'للطباعة استعمل for من 0 إلى أقل من 5 وscores[i].'],
    }),
    explanationScene('arrays-loop', 'القطار والحلقة', [
      'العدّاد i هو رقم العربة. لذلك scores[i] تتغير مع كل لفة، بينما i وحدها تطبع رقم العربة لا الراكب.',
      'في القراءة نكتب cin >> scores[i] داخل for. ونطبع i + 1 للمستخدم ليرى «درجة 1» بينما العربة رقمها 0.',
    ], 'array_flow', 'arrays-read', 'ar-loop-count'),
    ...taskScenes({
      id: 'arrays-read', title: 'اقرأ ثم اطبع', next: 'arrays-reverse', concept: 'array-loop',
      intro: 'حلقة القراءة جاهزة. أضف حلقة ثانية تمر على العربات وتطبع الركاب بالترتيب نفسه.',
      task: 'اطبع الدرجات الخمس، كل درجة في سطر، باستعمال scores[i].',
      starter: readPrintCode.replace('    for (int i = 0; i < 5; i++) {\n        cout << scores[i] << endl;\n    }', '    // حلقة الطباعة هنا'),
      reference: readPrintCode,
      tests: [{ input: '80\n90\n70\n100\n60\n' }, { input: '10\n20\n30\n40\n50\n', hidden: true }],
      checks: [structure('array'), structure('cin-in-loop'), structure('for', { minimum: 2 })],
      hints: ['اجعل i يبدأ من 0.', 'الحد i < 5 وليس <= 5.', 'اطبع scores[i] وليس i.', 'لا تستعمل cout << scores؛ اطبع عربة عربة.'],
    }),
    ...taskScenes({
      id: 'arrays-reverse', title: 'من الآخر إلى الأول', next: 'arrays-review', concept: 'array-reverse',
      intro: 'تذكر العدّ التنازلي i--. آخر عربة رقمها 4، وننزل حتى العربة 0.',
      task: 'بعد القراءة، اطبع الدرجات بالعكس على سطر واحد.',
      starter: reverseCode.replace('    for (int i = 4; i >= 0; i--) {\n        cout << scores[i] << " ";\n    }', '    // حلقة تنازلية من آخر عربة إلى أول عربة'),
      reference: reverseCode,
      tests: [{ input: '1\n2\n3\n4\n5\n' }, { input: '80\n90\n70\n100\n60\n', hidden: true }],
      checks: [structure('for', { minimum: 2 }), structure('array-access')],
      hints: ['ابدأ من 4 لا من 5.', 'استمر ما دام i >= 0.', 'استعمل i--.', 'اطبع scores[i] مع مسافة.'],
    }),
    explanationScene('arrays-review', 'إحماء قصير', [
      'الحصّالة القديمة تعود: total تبدأ صفراً قبل الحلقة. والقسمة على 5.0 تحفظ الكسر.',
      'هذا تذكير في الطريق، لا اختبار جديد. سنضع محتوى العربة scores[i] في الحصّالة بدلاً من رقمها.',
    ], 'variables', 'arrays-average', 'adaptive'),
    ...taskScenes({
      id: 'arrays-average', title: 'بطاقة المتوسط', next: 'arrays-max', concept: 'array-average',
      intro: 'نجمع الركاب أثناء القراءة، ثم نقسم المجموع على 5.0 ليظهر المتوسط حتى مع الكسر.',
      task: 'اقرأ خمس درجات واطبع المجموع ثم المتوسط.',
      starter: cpp('    int scores[5];\n    int total = 0;\n    // اقرأ العربات واجمعها\n    // اطبع المجموع والمتوسط بنوع double'),
      reference: averageCode,
      tests: [{ input: '80\n90\n70\n100\n60\n' }, { input: '85\n90\n92\n89\n90\n' }, { input: '1\n2\n3\n4\n5\n', hidden: true }],
      checks: [structure('array'), structure('cin-in-loop'), structure('variable-outside-loop', { name: 'total' })],
      hints: ['total خارج الحلقة ومن صفر.', 'أضف scores[i] وليس i.', 'اكتب double avg = total / 5.0;.', 'استعمل cin >> scores[i] داخل الحلقة.'],
    }),
    ...taskScenes({
      id: 'arrays-max', title: 'أعلى درجة', next: 'arrays-min', concept: 'array-max',
      intro: 'نمسك أول راكب كأنه الأعلى، ثم نقارنه بالباقي. إن وجدنا أكبر منه نبدّل.',
      task: 'اقرأ خمس درجات واطبع أعلى درجة باستعمال best = scores[0] وif داخل الحلقة.',
      starter: cpp('    int scores[5];\n    for (int i = 0; i < 5; i++) cin >> scores[i];\n    int best = scores[0];\n    // قارن بقية العربات بـbest'),
      reference: maximumCode,
      tests: [{ input: '80\n90\n70\n100\n60\n' }, { input: '5\n3\n9\n1\n7\n' }, { input: '9\n3\n5\n1\n7\n', hidden: true }],
      checks: [structure('array'), structure('if'), structure('array-access')],
      hints: ['ابدأ من العربة 1 لأن الأولى معنا.', 'الشرط scores[i] > best.', 'عند تحققه best = scores[i] وليس i.', 'اطبع best بعد الحلقة.'],
    }),
    ...taskScenes({
      id: 'arrays-min', title: 'أقل درجة', next: 'arrays-function', optional: true, concept: 'array-min',
      intro: 'الفكرة نفسها مع علامة واحدة مختلفة: نبحث عن الأصغر.',
      task: 'اقرأ خمس درجات واطبع أقل درجة.',
      starter: cpp('    int scores[5];\n    for (int i = 0; i < 5; i++) cin >> scores[i];\n    int lowest = scores[0];\n    // قارن واطبع الأصغر'),
      reference: minimumCode,
      tests: [{ input: '80\n90\n70\n100\n60\n' }, { input: '5\n3\n9\n1\n7\n' }, { input: '1\n2\n3\n4\n5\n', hidden: true }],
      checks: [structure('array'), structure('if')],
      hints: ['ابدأ lowest بأول عربة.', 'استعمل scores[i] < lowest.', 'حدّث lowest عند العثور على أصغر.', 'اطبع lowest لا رقم العربة.'],
    }),
    ...taskScenes({
      id: 'arrays-function', title: 'المتوسط بدالة', next: 'arrays-bug', optional: true, concept: 'array-function',
      intro: 'نمرر القطار وعدد عرباته إلى الدالة، لأنها لا تعرف الحجم من تلقاء نفسها. احفظ الشكل كعبارة جاهزة الآن.',
      task: 'أكمل average(int arr[], int size) لتعيد متوسطاً من نوع double.',
      starter: averageFunctionCode.replace('        total = total + arr[i];', '        // اجمع العربات').replace('    return total / (size * 1.0);', '    // أعد المتوسط بكسر'),
      reference: averageFunctionCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: '{80, 90, 70, 100}', to: '{10, 20, 30, 40}' }] }],
      checks: [structure('function', { name: 'average', beforeMain: true, parameters: 2, returnsValue: true }), structure('for')],
      hints: ['الدالة تستقبل arr وsize.', 'اجمع arr[i] داخل for حتى size.', 'أعد total / (size * 1.0) ليحفظ الكسر.', 'لا تنسَ return؛ main يطبع الجواب.'],
    }),
    bugScene('arrays-bug', 'AR4', 'arrays-project'),
    ...taskScenes({
      id: 'arrays-project', title: 'مشروع: بطاقة الدرجات', next: 'arrays-bonus', concept: 'arrays-project',
      intro: 'قطار واحد يجمع القراءة والطباعة والحصّالة والمتوسط والمقارنة في بطاقة تعمل لأي درجات.',
      task: 'اقرأ خمس درجات، واطبع القائمة المرقمة ثم المجموع والمتوسط وأعلى درجة.',
      starter: cpp('    int scores[5];\n    // قراءة، قائمة مرقمة، مجموع، متوسط، أعلى درجة'),
      reference: reportCode,
      tests: [{ input: '80\n90\n70\n100\n60\n' }, { input: '85\n90\n92\n89\n90\n' }, { input: '5\n3\n9\n1\n7\n', hidden: true }],
      checks: [structure('array'), structure('cin-in-loop'), structure('variable-outside-loop', { name: 'total' }), structure('if')],
      hints: ['ابدأ بقراءة العربات بحلقة.', 'القائمة تطبع i + 1 وscores[i].', 'total خارج الحلقة والمتوسط total / 5.0.', 'best يبدأ scores[0] ويتحدث داخل if.'],
    }),
    bonusScene('arrays-bonus', 'المكافأة: الحرف السحري', cpp(`
    string word;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "الحرف الأول: " << word[0] << endl;
    cout << "طول الكلمة: " << word.length() << endl;
    cout << "بالعكس: ";
    for (int i = word.length() - 1; i >= 0; i--) cout << word[i];
    cout << endl;
`), 'arrays-closing', 'moon\n'),
    closingScene('arrays-closing', ['array-index', 'array-loop', 'array-average', 'array-max', 'arrays-project']),
  ],
);
