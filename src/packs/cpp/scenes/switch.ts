import type { Challenge, CheckCondition } from '../../../types/scene';
import { advancedChallenge, bonusScene, bugScene, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const elseIfMenuCode = cpp(`
    int choice;
    cin >> choice;
    if (choice == 1) cout << "add" << endl;
    else if (choice == 2) cout << "sub" << endl;
    else if (choice == 3) cout << "mul" << endl;
    else if (choice == 4) cout << "div" << endl;
    else cout << "unknown" << endl;
`);

const weatherCode = cpp(`
    int weather;
    cin >> weather;
    switch (weather) {
        case 1:
            cout << "مشمس" << endl;
            break;
        case 2:
            cout << "ممطر" << endl;
            break;
        case 3:
            cout << "مثلج" << endl;
            break;
        default:
            cout << "طقس غير معروف" << endl;
    }
`);

const daysCode = cpp(`
    int day;
    cin >> day;
    switch (day) {
        case 1: cout << "السبت" << endl; break;
        case 2: cout << "الأحد" << endl; break;
        case 3: cout << "الاثنين" << endl; break;
        case 4: cout << "الثلاثاء" << endl; break;
        case 5: cout << "الأربعاء" << endl; break;
        case 6: cout << "الخميس" << endl; break;
        case 7: cout << "الجمعة" << endl; break;
        default: cout << "رقم خارج الأسبوع" << endl;
    }
`);

const waterfallCode = cpp(`
    int choice;
    cin >> choice;
    switch (choice) {
        case 1:
            cout << "واحد" << endl;
            break;
        case 2:
            cout << "اثنان" << endl;
            break;
        default:
            cout << "غير معروف" << endl;
    }
`);

const levelsCode = cpp(`
    int level;
    cin >> level;
    switch (level) {
        case 1: cout << "سهل" << endl; break;
        case 2: cout << "متوسط" << endl; break;
        case 3: cout << "صعب" << endl; break;
        default: cout << "مستوى غير معروف" << endl;
    }
`);

const colorsCode = cpp(`
    int choice = 0;
    while (choice != 3) {
        cout << "1) أحمر  2) أزرق  3) خروج" << endl;
        cin >> choice;
        switch (choice) {
            case 1: cout << "أحمر" << endl; break;
            case 2: cout << "أزرق" << endl; break;
            case 3: cout << "انتهت الألوان" << endl; break;
            default: cout << "لون غير معروف" << endl;
        }
    }
`);

const songsCode = cpp(`
    int choice = 0;
    while (choice != 4) {
        cout << "1) الفضاء  2) المطر  3) الغابة  4) خروج" << endl;
        cin >> choice;
        switch (choice) {
            case 1: cout << "أغنية الفضاء" << endl; break;
            case 2: cout << "أغنية المطر" << endl; break;
            case 3: cout << "أغنية الغابة" << endl; break;
            case 4: cout << "توقفت الأغاني" << endl; break;
            default: cout << "لا توجد أغنية بهذا الرقم" << endl;
        }
    }
`);

const counterCode = cpp(`
    int page = 1;
    int choice = 0;
    while (choice != 3) {
        cout << "1) التالية  2) السابقة  3) خروج" << endl;
        cin >> choice;
        switch (choice) {
            case 1:
                page = page + 1;
                cout << "الصفحة: " << page << endl;
                break;
            case 2:
                if (page > 1) page = page - 1;
                cout << "الصفحة: " << page << endl;
                break;
            case 3:
                cout << "أغلق العداد" << endl;
                break;
            default:
                cout << "اختيار غير موجود" << endl;
        }
    }
`);

const levelFunctionCode = cpp(`
    int level;
    cin >> level;
    cout << levelName(level) << endl;
`).replace('using namespace std;\n\nint main()', `using namespace std;

string levelName(int level) {
    switch (level) {
        case 1: return "سهل";
        case 2: return "متوسط";
        case 3: return "صعب";
        default: return "مستوى غير معروف";
    }
}

int main()`);

const calculatorCode = cpp(`
    int choice = 0;
    while (choice != 5) {
        cout << "1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        if (choice >= 1 && choice <= 4) {
            double a, b;
            cout << "الرقم الأول: ";
            cin >> a;
            cout << "الرقم الثاني: ";
            cin >> b;
            switch (choice) {
                case 1:
                    cout << "الناتج: " << a + b << endl;
                    break;
                case 2:
                    cout << "الناتج: " << a - b << endl;
                    break;
                case 3:
                    cout << "الناتج: " << a * b << endl;
                    break;
                case 4:
                    if (b == 0) {
                        cout << "لا يمكن القسمة على صفر" << endl;
                    } else {
                        cout << "الناتج: " << a / b << endl;
                    }
                    break;
            }
        } else if (choice == 5) {
            cout << "إلى اللقاء!" << endl;
        } else {
            cout << "اختيار غير موجود" << endl;
        }
    }
`);

const structBonusCode = cpp(`
    struct Player {
        string name;
        int level;
        double score;
    };
    Player p;
    p.name = "Sara";
    p.level = 7;
    p.score = 98.5;
    cout << "اللاعب: " << p.name << endl;
    cout << "المستوى: " << p.level << endl;
    cout << "النقاط: " << p.score << endl;
`);

interface SwitchButton {
  id: string;
  label: string;
  value: string;
}

function diagramData(expression: string, buttons: SwitchButton[]) {
  return {
    title: 'أزرار القائمة بأرقام إنجليزية',
    expression,
    buttons,
    steps: buttons.map((button) => ({ label: button.label, value: button.value })),
  };
}

const calculatorButtons: SwitchButton[] = [
  { id: 'add', label: '1', value: 'add' },
  { id: 'sub', label: '2', value: 'sub' },
  { id: 'mul', label: '3', value: 'mul' },
  { id: 'div', label: '4', value: 'div' },
  { id: 'exit', label: '5', value: 'exit' },
];
const weatherButtons: SwitchButton[] = [
  { id: 'sunny', label: '1', value: 'مشمس' },
  { id: 'rainy', label: '2', value: 'ممطر' },
  { id: 'snowy', label: '3', value: 'مثلج' },
];

/** Fallback until shared code_structure grows switch/case/break/default rules. */
function switchRequirements(variable: string, cases: number[], requireBreaks = true): CheckCondition[] {
  return [
    { type: 'code_matches_regex', pattern: `\\bswitch\\s*\\(\\s*${variable}\\s*\\)` },
    ...cases.map((value): CheckCondition => ({ type: 'code_matches_regex', pattern: `\\bcase\\s+${value}\\s*:` })),
    { type: 'code_matches_regex', pattern: '\\bdefault\\s*:' },
    ...(requireBreaks
      ? cases.map((value): CheckCondition => ({
        type: 'code_matches_regex',
        pattern: `\\bcase\\s+${value}\\s*:[\\s\\S]*?\\bbreak\\s*;`,
      }))
      : []),
  ];
}

export const switchChallenge: Challenge = advancedChallenge({
  id: 'switch',
  number: 13,
  title: 'القوائم الذكية',
  shortTitle: 'switch',
  description: 'اختر بـswitch وcase وdefault، أوقف الشلال بـbreak، وكرر القائمة بـwhile ثم اصنع حاسبة جيب.',
  scenes: [
    {
      id: 'welcome',
      title: 'القوائم الذكية',
      steps: [
        { show_target: {
          label: 'هدفك: حاسبة جيب عند اختيار 1 ثم 8 و5 ثم 5',
          output: '1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: 1\nالرقم الأول: 8\nالرقم الثاني: 5\nالناتج: 13\n1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: 5\nإلى اللقاء!',
        } },
        { say: 'الحاسبة تسألك ماذا تريد، ثم تعود للقائمة. اليوم تبني واحدة بخمسة أزرار.' },
        { show_diagram: { type: 'switch_flow', data: diagramData('choice', calculatorButtons) } },
        { say: 'ستتعلم الاختيار والتكرار خطوة قصيرة في كل مرة. الأرقام في الأزرار إنجليزية: 1 و2 و3 و4 و5.' },
        { wait_for: { event: 'next' } },
        { goto: { scene_id: 'switch-else-if' } },
      ],
    },
    {
      id: 'switch-else-if',
      title: 'سلسلة else if الطويلة',
      steps: [
        { set_code: { code: elseIfMenuCode, mode: 'instant' } },
        { set_editable: false },
        { say: 'هذه السلسلة صحيحة، لكن choice == يتكرر. عندما نقارن قيمة واحدة بأرقام محددة تكون switch أوضح.' },
        { show_diagram: { type: 'switch_flow', data: diagramData('choice', calculatorButtons.slice(0, 4)) } },
        { say: 'لن نهجر if؛ سنختار الأداة الأقصر للفكرة. وتقبل الحاسبة النهائية الحل السليم بالطريقتين.' },
        { goto: { scene_id: 'switch-anatomy' } },
      ],
    },
    {
      id: 'switch-anatomy',
      title: 'switch وcase وdefault',
      steps: [
        { set_code: { code: weatherCode, mode: 'instant' } },
        { set_editable: false },
        { show_target: { label: 'خريطة الطقس', output: '1 ← مشمس\n2 ← ممطر\n3 ← مثلج\nأي رقم آخر ← طقس غير معروف' } },
        { say: 'switch (weather) تفحص الصندوق. كل case رقم ينتهي بنقطتين :، وdefault تستقبل ما لم يطابق أي case.' },
        { show_diagram: { type: 'switch_flow', data: diagramData('weather', weatherButtons) } },
        { quick_check: { question_id: 'sw-case' } },
        { goto: { scene_id: 'switch-weather' } },
      ],
    },
    ...taskScenes({
      id: 'switch-weather', title: 'الدرجة الأولى: مترجم الطقس', next: 'switch-days-intro', concept: 'switch-case', level: 'سهل',
      intro: 'ثلاث قيم منفصلة ومسار لكل قيمة. اكتبها مرة، وdefault تحمي الأرقام الأخرى.',
      task: 'استعمل switch: 1 مشمس، 2 ممطر، 3 مثلج، وdefault تطبع «طقس غير معروف». ضع break بعد كل حالة.',
      starter: cpp('    int weather;\n    cin >> weather;\n    switch (weather) {\n        // case 1 وcase 2 وcase 3 مع break\n        // default للطقس غير المعروف\n    }'),
      reference: weatherCode,
      target: '1 ← مشمس\n2 ← ممطر\n3 ← مثلج\n9 ← طقس غير معروف',
      diagram: { type: 'switch_flow', data: diagramData('weather', weatherButtons) },
      tests: [{ input: '1\n' }, { input: '2\n' }, { input: '3\n' }, { input: '9\n' }, { input: '0\n', hidden: true }],
      checks: switchRequirements('weather', [1, 2, 3]),
      hints: ['ابدأ case 1: ثم اطبع مشمس.', 'ضع break; بعد طباعة كل طقس.', 'اكتب default: بلا شرط.', 'النقطتان بعد الرقم: case 2: وليست case 2.'],
    }),
    explanationScene('switch-days-intro', 'سبعة أزرار ومسار احتياطي', [
      'الأيام قيم محددة أيضاً. سنكتب سبع حالات، ولن ننسى default للرقم 0 أو 8.',
      'default لا تعرف الرقم ولا تختبره؛ هي ببساطة المسار الباقي.',
    ], 'stations', 'switch-days', 'sw-default', {
      output: 'السبت، الأحد، الاثنين، الثلاثاء، الأربعاء، الخميس، الجمعة',
      label: 'الأيام من 1 إلى 7',
    }),
    ...taskScenes({
      id: 'switch-days', title: 'الدرجة الثانية: أيام الأسبوع', next: 'switch-break-lesson', concept: 'switch-default', level: 'متوسط',
      intro: 'سبع حالات متشابهة تدرب يدك على النمط. default تمنع الصمت عند رقم خارج الأسبوع.',
      task: 'اطبع أيام الأسبوع من السبت=1 إلى الجمعة=7، واطبع «رقم خارج الأسبوع» في default.',
      starter: cpp('    int day;\n    cin >> day;\n    switch (day) {\n        // سبع حالات من 1 إلى 7\n        // default لرقم خارج الأسبوع\n    }'),
      reference: daysCode,
      target: '1 السبت\n2 الأحد\n3 الاثنين\n4 الثلاثاء\n5 الأربعاء\n6 الخميس\n7 الجمعة\nغير ذلك: رقم خارج الأسبوع',
      tests: [
        { input: '1\n' }, { input: '2\n' }, { input: '3\n' }, { input: '4\n' },
        { input: '5\n' }, { input: '6\n' }, { input: '7\n' }, { input: '9\n' },
        { input: '0\n', hidden: true }, { input: '8\n', hidden: true },
      ],
      checks: switchRequirements('day', [1, 2, 3, 4, 5, 6, 7]),
      hints: ['ابدأ بالسبت في case 1.', 'الجمعة في case 7 وليس case 6.', 'بعد كل cout ضع break;.', 'default: cout << "رقم خارج الأسبوع" << endl;'],
    }),
    explanationScene('switch-break-lesson', 'شلال case', [
      'من دون break يكمل التنفيذ إلى الحالة التالية حتى لو لم يطابق رقمها المدخل. هذا اسمه السقوط أو الشلال.',
      'break تخرج من switch. أما return فتخرج من الدالة كلها، ولذلك سنستغني عن break داخل دالة قادمة.',
    ], 'stations', 'switch-break', 'sw-break', {
      output: 'المدخل 1 بلا break: واحد ثم اثنان\nالمدخل 1 مع break: واحد فقط',
      label: 'قارن الشلال بالتوقف',
    }),
    ...taskScenes({
      id: 'switch-break', title: 'أوقف الشلال', next: 'switch-levels', concept: 'switch-break',
      intro: 'النصوص صحيحة لكن break غائبة. عند إدخال 1 سيسقط البرنامج إلى 2 ثم default.',
      task: 'أضف break في المكانين المناسبين ليطبع كل اختيار رسالته فقط، وأبق default للأرقام الأخرى.',
      starter: waterfallCode.replace('            cout << "واحد" << endl;\n            break;', '            cout << "واحد" << endl;').replace('            cout << "اثنان" << endl;\n            break;', '            cout << "اثنان" << endl;'),
      reference: waterfallCode,
      target: '1 ← واحد فقط\n2 ← اثنان فقط\n9 ← غير معروف',
      tests: [
        { input: '1\n' }, { input: '2\n' }, { input: '9\n' },
        { input: '1\n', hidden: true, replacements: [{ from: '"واحد"', to: '"واحد فقط"' }] },
        { input: '0\n', hidden: true },
      ],
      checks: switchRequirements('choice', [1, 2]),
      hints: ['راقب الناتج عند 1: هل ظهر أكثر من سطر؟', 'ضع break; بعد cout الخاص بواحد.', 'أضف break; أيضاً بعد اثنان.', 'لا تحذف default؛ هي رسالة الأرقام الأخرى.'],
    }),
    ...taskScenes({
      id: 'switch-levels', title: 'سهل أم متوسط أم صعب', next: 'switch-menu-lesson', concept: 'switch-cases',
      intro: 'ثلاث درجات واضحة: الأولى والثانية إلزاميتان في رحلتك، وستأتي درجة الدالة الصعبة اختيارية.',
      task: 'حوّل level إلى نص: 1 سهل، 2 متوسط، 3 صعب، وdefault «مستوى غير معروف».',
      starter: cpp('    int level;\n    cin >> level;\n    switch (level) {\n        // سهل ومتوسط وصعب، ثم default\n    }'),
      reference: levelsCode,
      target: '1 ← سهل\n2 ← متوسط\n3 ← صعب\n7 ← مستوى غير معروف',
      tests: [
        { input: '1\n' }, { input: '2\n' }, { input: '3\n' }, { input: '7\n' },
        { input: '4\n', hidden: true, replacements: [{ from: 'case 3:', to: 'case 4:' }] },
      ],
      checks: switchRequirements('level', [1, 2, 3]),
      hints: ['كل مستوى case مستقلة.', 'case 1 تطبع سهل وcase 2 تطبع متوسط.', 'case 3 تطبع صعب ثم break.', 'default تطبع مستوى غير معروف.'],
    }),
    explanationScene('switch-menu-lesson', 'while تعيد فتح القائمة', [
      'switch تختار مرة، وwhile تعيد السؤال. نقرأ choice داخل الحلقة حتى تتغير قيمته في كل دورة.',
      'الشرط choice != 3 يعني: استمر ما دام المستخدم لم يختر الخروج. لا تضع cin مرة واحدة قبل الحلقة فقط.',
    ], 'loop_flow', 'switch-colors', 'sw-while', {
      output: '1 ثم 2 ثم 3\nأحمر\nأزرق\nانتهت الألوان',
      label: 'قائمة تدور حتى الخروج',
    }),
    ...taskScenes({
      id: 'switch-colors', title: 'قائمة ألوان حتى 3', next: 'switch-songs', concept: 'switch-while',
      intro: 'القائمة لا تغلق بعد أول لون. while تكررها، وcase 3 تطبع وداعاً ثم يصبح شرط الحلقة خطأ.',
      task: 'اعرض 1 أحمر و2 أزرق و3 خروج. كرر بـwhile حتى 3، واطبع «لون غير معروف» في default.',
      starter: cpp('    int choice = 0;\n    while (choice != 3) {\n        cout << "1) أحمر  2) أزرق  3) خروج" << endl;\n        // اقرأ choice ثم اكتب switch\n    }'),
      reference: colorsCode,
      target: 'المدخل 1 ثم 2 ثم 3\nأحمر\nأزرق\nانتهت الألوان',
      tests: [
        { input: '3\n' }, { input: '1\n2\n3\n' }, { input: '2\n9\n1\n3\n' },
        { input: '1\n1\n2\n3\n', hidden: true },
      ],
      checks: [structure('while'), structure('cin-in-loop'), ...switchRequirements('choice', [1, 2, 3])],
      hints: ['cin >> choice داخل while.', 'case 3 تطبع انتهت الألوان.', 'الحلقة تتوقف لأن choice أصبح 3.', 'جرّب 9 قبل 3 لتتأكد من default.'],
    }),
    ...taskScenes({
      id: 'switch-songs', title: 'مشغّل الأغاني حتى 4', next: 'switch-counter', concept: 'switch-menu',
      intro: 'الفكرة نفسها مع ثلاث أغانٍ وزر خروج رابع. المدخل قد يحمل عدة اختيارات في دورات متتالية.',
      task: 'اعرض أغاني 1 الفضاء و2 المطر و3 الغابة، و4 خروج. كرر حتى 4 مع default.',
      starter: cpp('    int choice = 0;\n    while (choice != 4) {\n        cout << "1) الفضاء  2) المطر  3) الغابة  4) خروج" << endl;\n        // قراءة ثم switch للأغاني الأربع\n    }'),
      reference: songsCode,
      target: '1 أغنية الفضاء\n2 أغنية المطر\n3 أغنية الغابة\n4 توقفت الأغاني',
      tests: [
        { input: '4\n' }, { input: '1\n2\n4\n' }, { input: '3\n9\n1\n4\n' },
        { input: '2\n3\n3\n1\n4\n', hidden: true },
      ],
      checks: [structure('while'), structure('cin-in-loop'), ...switchRequirements('choice', [1, 2, 3, 4])],
      hints: ['حد الخروج هنا 4 وليس 3.', 'كل أغنية case مع break.', 'case 4 تطبع توقفت الأغاني.', 'default للأرقام التي لا تحمل أغنية.'],
    }),
    ...taskScenes({
      id: 'switch-counter', title: 'عداد اختيار التالية', next: 'switch-function-lesson', concept: 'switch-state',
      intro: 'القائمة تتذكر page بين الدورات. اختيار التالية يزيدها، والسابقة تنقصها دون النزول عن 1.',
      task: '1 التالية تزيد page، 2 السابقة تنقصها مع حماية الحد، 3 خروج. اطبع «الصفحة: » بعد كل حركة.',
      starter: cpp('    int page = 1;\n    int choice = 0;\n    while (choice != 3) {\n        cout << "1) التالية  2) السابقة  3) خروج" << endl;\n        // اقرأ choice وغيّر page بـswitch\n    }'),
      reference: counterCode,
      target: '1 ثم 1 ثم 2 ثم 3\nالصفحة: 2\nالصفحة: 3\nالصفحة: 2\nأغلق العداد',
      tests: [
        { input: '3\n' }, { input: '1\n1\n1\n3\n' }, { input: '1\n2\n2\n3\n' },
        { input: '9\n1\n1\n2\n3\n', hidden: true },
      ],
      checks: [structure('while'), structure('cin-in-loop'), structure('if'), ...switchRequirements('choice', [1, 2, 3])],
      hints: ['page معرّفة خارج while لتبقى محفوظة.', 'التالية: page = page + 1.', 'السابقة تحتاج if (page > 1).', 'اطبع page بعد التغيير ثم أعد القائمة.'],
    }),
    explanationScene('switch-function-lesson', 'درجة صعبة اختيارية: دالة الاختيار', [
      'يمكن أن تعيد الدالة string من داخل كل case. return تنهي الدالة فوراً، فلا نحتاج break بعدها.',
      'هذه الدرجة اختيارية. جرّبها إن أردت تسمية المستويات بدالة مستقلة، أو تابع بلا عائق.',
    ], 'function_flow', 'switch-function', 'sw-return'),
    ...taskScenes({
      id: 'switch-function', title: 'الدرجة الثالثة الاختيارية: levelName', next: 'switch-if-vs-switch', optional: true, concept: 'switch-return', level: 'صعب',
      intro: 'الدالة تستقبل رقماً وتعيد اسماً. كل return جواب نهائي، لذلك لا شلال هنا.',
      task: 'اكتب string levelName(int level) مع switch تعيد سهل/متوسط/صعب لـ1/2/3، وdefault تعيد «مستوى غير معروف».',
      starter: cpp('    int level;\n    cin >> level;\n    cout << levelName(level) << endl;').replace('using namespace std;\n\nint main()', 'using namespace std;\n\nstring levelName(int level) {\n    switch (level) {\n        // أعد الاسم بـreturn في الحالات وdefault\n    }\n}\n\nint main()'),
      reference: levelFunctionCode,
      target: '1 ← سهل\n2 ← متوسط\n3 ← صعب\n9 ← مستوى غير معروف',
      tests: [{ input: '1\n' }, { input: '2\n' }, { input: '3\n' }, { input: '9\n' }, { input: '0\n', hidden: true }],
      checks: [
        structure('function', { name: 'levelName', beforeMain: true, parameters: 1, returnsValue: true }),
        structure('return', { minimum: 4 }),
        ...switchRequirements('level', [1, 2, 3], false),
      ],
      hints: ['نوع الإرجاع string وليس void.', 'case 1: return "سهل";', 'return تغني عن break داخل الدالة.', 'default: return "مستوى غير معروف";'],
    }),
    explanationScene('switch-if-vs-switch', 'if أم switch؟', [
      'اختار switch لقيم منفصلة من صندوق واحد: 1 أو2 أو3. واختار if للمدى والمقارنات المركبة مثل age >= 18 أو x > 0 && y > 0.',
      'الصواب ليس حفظ شكل واحد. الحاسبة التالية تقبل switch أو else if ما دامت النواتج والحماية صحيحة.',
    ], 'stations', 'switch-bugs', 'sw-if-switch'),
    bugScene('switch-bugs', 'SW2', 'switch-project'),
    ...taskScenes({
      id: 'switch-project', title: 'مشروع: حاسبة جيب', next: 'switch-bonus', concept: 'switch-project',
      intro: 'قائمة داخل while: 1 جمع، 2 طرح، 3 ضرب، 4 قسمة، 5 خروج. استعمل switch أو else if السليمة.',
      task: 'اقرأ choice ثم double a,b للعمليات 1..4. احم القسمة عند b == 0، واطبع «اختيار غير موجود» للمدخل الآخر، و«إلى اللقاء!» عند 5. كرر حتى الخروج.',
      starter: cpp('    int choice = 0;\n    while (choice != 5) {\n        cout << "1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج" << endl;\n        cout << "اختر: ";\n        cin >> choice;\n        // العمليات الأربع والخروج والخطأ\n    }'),
      reference: calculatorCode,
      target: '1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: 3\nالرقم الأول: 6\nالرقم الثاني: 7\nالناتج: 42\n1) جمع  2) طرح  3) ضرب  4) قسمة  5) خروج\nاختر: 5\nإلى اللقاء!',
      targetInput: '3\n6\n7\n5\n',
      tests: [
        { input: '1\n8\n5\n5\n' },
        { input: '3\n6\n7\n5\n' },
        { input: '2\n10\n4\n5\n' },
        { input: '4\n9\n2\n5\n' },
        { input: '4\n9\n0\n5\n' },
        { input: '9\n5\n' },
        { input: '5\n' },
        { input: '1\n8\n5\n3\n6\n7\n2\n10\n4\n4\n9\n2\n5\n' },
        { input: '9\n1\n2\n3\n4\n8\n0\n2\n7\n3\n5\n', hidden: true },
      ],
      checks: [
        structure('while'),
        structure('cin-in-loop'),
        structure('if'),
        { type: 'code_matches_regex', pattern: '\\bdouble\\s+(?:a\\s*,\\s*b|a\\b[\\s\\S]*?\\bdouble\\s+b\\b|b\\b[\\s\\S]*?\\bdouble\\s+a\\b)' },
        { type: 'code_matches_regex', pattern: '\\bb\\s*==\\s*0\\b' },
      ],
      hints: ['اجعل 5 تطبع إلى اللقاء ثم break من while.', 'default لا تقرأ a,b؛ أظهر اختيار غير موجود وأعد القائمة.', 'double a,b تحفظ div: 4.5 بدلاً من 4.', 'في القسمة if (b == 0) ثم رسالة الحماية، وإلا a / b.'],
    }),
    bonusScene('switch-bonus', 'المكافأة: قائمة داخل struct', structBonusCode, 'switch-closing'),
    closingScene('switch-closing', ['switch-case', 'switch-default', 'switch-break', 'switch-while', 'switch-return', 'switch-project']),
  ],
});
