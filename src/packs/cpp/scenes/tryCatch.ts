import type { Challenge, CheckCondition, Scene, SceneStep } from '../../../types/scene';
import {
  advancedChallenge,
  bonusScene,
  bugScene,
  closingScene,
  cpp,
  explanationScene,
  questionScene,
  structure,
  taskScenes,
  teacherExampleScene,
  type MutationTest,
} from './advanced';

function withDefinitions(code: string, definitions: string): string {
  return code.replace('using namespace std;\n\nint main()', `using namespace std;\n\n${definitions.trim()}\n\nint main()`);
}

interface TaskOptions {
  id: string;
  title: string;
  intro: string;
  task: string;
  starter: string;
  reference: string;
  tests: MutationTest[];
  next: string;
  optional?: boolean;
  checks?: CheckCondition[];
  hints?: string[];
  concept?: string;
}

function gradedTask(options: TaskOptions): Scene[] {
  return taskScenes(options).map((scene) => scene.id.endsWith('-success')
    ? { ...scene, steps: [{ award_stars: { count: 2 } } as SceneStep, ...scene.steps] }
    : scene);
}

const safetyChecks: CheckCondition[] = [
  structure('try'), structure('catch'), structure('throw'),
  { type: 'code_contains', value: 'catch (const char*' },
];
const catchBlock = `    cout << "تنبيه: " << msg << endl;`;

const divideCode = cpp(`
    int a;
    int b;
    cout << "اكتب رقمين: ";
    cin >> a >> b;
    try {
        if (b == 0) {
            throw "لا يمكن القسمة على صفر";
        }
        cout << "الناتج: " << a / b << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
    cout << "انتهى" << endl;
`);

const remainderCode = divideCode
  .replace('a / b', 'a % b')
  .replace('الناتج: ', 'الباقي: ')
  .replace('لا يمكن القسمة على صفر', 'لا يوجد باقي لصفر');

const threeDivisionsCode = cpp(`
    for (int i = 0; i < 3; i++) {
        int a;
        int b;
        cin >> a >> b;
        try {
            if (b == 0) {
                throw "لا يمكن القسمة على صفر";
            }
            cout << a / b << endl;
        } catch (const char* msg) {
            ${catchBlock}
        }
    }
`);

const temperatureCode = cpp(`
    int temp;
    cin >> temp;
    try {
        if (temp < 0) {
            throw "الحرارة تحت الصفر";
        }
        cout << "الحرارة: " << temp << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`);

const scoreCode = cpp(`
    int score;
    cin >> score;
    try {
        if (score < 0 || score > 100) {
            throw "الدرجة خارج المدى";
        }
        cout << "درجة صحيحة: " << score << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`);

const twoMessagesCode = scoreCode
  .replace('if (score < 0 || score > 100)', 'if (score < 0) {\n            throw "الدرجة سالبة";\n        }\n        if (score > 100)')
  .replace('throw "الدرجة خارج المدى";', 'throw "الدرجة فوق المئة";');

const safeDivideCode = withDefinitions(cpp(`
    int a;
    int b;
    cin >> a >> b;
    try {
        cout << "الناتج: " << safeDivide(a, b) << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`), `
int safeDivide(int a, int b) {
    if (b == 0) {
        throw "لا يمكن القسمة على صفر";
    }
    return a / b;
}
`);

const checkScoreCode = withDefinitions(cpp(`
    int score;
    cin >> score;
    try {
        cout << "درجة: " << checkScore(score) << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`), `
int checkScore(int score) {
    if (score < 0 || score > 100) {
        throw "درجة غير صحيحة";
    }
    return score;
}
`);

const monthCode = withDefinitions(cpp(`
    int month;
    cin >> month;
    try {
        cout << monthName(month) << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`), `
string monthName(int month) {
    switch (month) {
        case 1: return "يناير";
        case 2: return "فبراير";
        case 3: return "مارس";
        default: throw "الشهر غير موجود";
    }
}
`);

const repeatNumberCode = cpp(`
    int n = 0;
    int done = 0;
    while (done == 0) {
        cout << "اكتب رقماً من 1 إلى 10: ";
        cin >> n;
        try {
            if (n < 1 || n > 10) {
                throw "الرقم خارج المدى";
            }
            done = 1;
        } catch (const char* msg) {
            ${catchBlock}
        }
    }
    cout << "شكراً! اخترت " << n << endl;
`);

const ageCode = repeatNumberCode
  .replace('من 1 إلى 10', 'من 1 إلى 120')
  .replace('n < 1 || n > 10', 'n < 1 || n > 120')
  .replace('شكراً! اخترت ', 'عمرك: ');

const attemptsCode = cpp(`
    int n = 0;
    int done = 0;
    int attempts = 0;
    while (done == 0 && attempts < 3) {
        cout << "اكتب رقماً من 1 إلى 10: ";
        cin >> n;
        attempts = attempts + 1;
        try {
            if (n < 1 || n > 10) {
                throw "الرقم خارج المدى";
            }
            done = 1;
        } catch (const char* msg) {
            ${catchBlock}
        }
    }
    if (done == 1) {
        cout << "شكراً! اخترت " << n << endl;
    } else {
        cout << "انتهت المحاولات" << endl;
    }
`);

const projectDefinitions = `
int divide(int a, int b) {
    if (b == 0) {
        throw "لا يمكن القسمة على صفر";
    }
    return a / b;
}

int getRemainder(int a, int b) {
    if (b == 0) {
        throw "لا يوجد باقي لصفر";
    }
    return a % b;
}
`;

const projectBody = `
    int choice = 0;
    while (choice != 3) {
        cout << "1) قسمة  2) باقي  3) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            if (choice == 1 || choice == 2) {
                int a;
                int b;
                cout << "اكتب رقمين: ";
                cin >> a >> b;
                if (choice == 1) {
                    int result = divide(a, b);
                    cout << "الناتج: " << result << endl;
                } else {
                    int result = getRemainder(a, b);
                    cout << "الباقي: " << result << endl;
                }
            } else if (choice == 3) {
                cout << "إلى اللقاء!" << endl;
            } else {
                throw "اختيار غير موجود";
            }
        } catch (const char* msg) {
            ${catchBlock}
        }
    }
`;

const projectCode = withDefinitions(cpp(projectBody), projectDefinitions);
const projectStarter = withDefinitions(cpp(projectBody
  .replace('int result = divide(a, b);\n                    cout << "الناتج: " << result << endl;', '// احسب divide ثم اطبع الناتج داخل الشبكة')
  .replace('int result = getRemainder(a, b);\n                    cout << "الباقي: " << result << endl;', '// احسب getRemainder ثم اطبع الباقي داخل الشبكة')
  .replace('throw "اختيار غير موجود";', '// أعلن أن الاختيار غير موجود')), projectDefinitions);

export const projectIfCode = withDefinitions(cpp(`
    int choice = 0;
    while (choice != 3) {
        cout << "1) قسمة  2) باقي  3) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        if (choice == 1 || choice == 2) {
            int a;
            int b;
            cout << "اكتب رقمين: ";
            cin >> a >> b;
            if (b == 0) {
                cout << (choice == 1 ? "تنبيه: لا يمكن القسمة على صفر" : "تنبيه: لا يوجد باقي لصفر") << endl;
            } else if (choice == 1) {
                cout << "الناتج: " << a / b << endl;
            } else {
                cout << "الباقي: " << a % b << endl;
            }
        } else if (choice == 3) {
            cout << "إلى اللقاء!" << endl;
        } else {
            cout << "تنبيه: اختيار غير موجود" << endl;
        }
    }
`), projectDefinitions);

const halfCode = cpp(`
    int n;
    cin >> n;
    try {
        if (n < 0) {
            throw "الرقم سالب";
        }
        cout << n / 2 << endl;
    } catch (const char* msg) {
        ${catchBlock}
    }
`);

const crashDemoCode = cpp(`
    int a;
    int b;
    cout << "اكتب رقمين: ";
    cin >> a >> b;
    cout << "الناتج: " << a / b << endl;
    cout << "انتهى البرنامج بسلام" << endl;
`);

const bugCrashDemoCode = cpp(`
    int age;
    cin >> age;
    if (age < 0) {
        throw "العمر سالب";
    }
    cout << "العمر مقبول" << endl;
`);

const repeatBonusCode = withDefinitions(cpp(`
    int n;
    cout << "كم صفاً؟ ";
    cin >> n;
    for (int i = 1; i <= n; i++) {
        cout << repeat(" ", n - i) << repeat("*", 2 * i - 1) << endl;
    }
`), `
string repeat(string text, int times) {
    string result = "";
    for (int i = 0; i < times; i++) {
        result = result + text;
    }
    return result;
}
`);

export const tryCatchChallenge: Challenge = advancedChallenge({
  id: 'try-catch', number: 16, title: 'الأخطاء الأنيقة', shortTitle: 'المحاولة والاحتياط',
  description: 'ضع شبكة أمان لبرنامجك: جرّب، وإن حدث خطأ نفّذ الخطة البديلة واكمل.',
  scenes: [
    explanationScene('welcome', 'شبكة الأمان', [
      'بعض المدخلات قد تفسد خطوة رغم أن الكود صحيح. اليوم نتعلم: جرّب هذا، وإن حدث خطأ افعل ذاك.',
      'في النهاية تصنع حاسبة لا تنهار مع القسمة على صفر أو الاختيار الغريب.',
    ], 'try_flow', 'try-catch-crash-demo'),

    teacherExampleScene({ id: 'try-catch-crash-demo', title: 'المدخل قد يوقف البرنامج', code: crashDemoCode, next: 'try-catch-safe-demo',
      intro: 'شغّل أولاً 8 و2، ثم أعد التجربة بـ8 و0. راقب هل تظهر رسالة النهاية في المرتين.',
      explanation: 'الكود نفسه، والمدخل هو سبب التوقف. الآن سنرى نسخة لها خطة بديلة.' }),
    teacherExampleScene({ id: 'try-catch-safe-demo', title: 'المحاولة والاحتياط', code: divideCode, next: 'try-catch-parts',
      intro: 'هذه النسخة تستعمل try وthrow وcatch. جرّب 8 و2 ثم 8 و0 وراقب إكمال البرنامج.',
      explanation: 'جرّب داخل try، وأعلن المشكلة برسالة، ودع catch تنفذ الخطة البديلة.' }),
    explanationScene('try-catch-parts', 'ثلاث قطع فقط', [
      'try تحمل المحاولة، وthrow تعلن الرسالة، وcatch تلتقطها. العبارة الجاهزة: catch (const char* msg).',
      'بعد throw لا تعمل الأسطر التالية داخل try؛ ينتقل التنفيذ إلى catch مباشرة، ثم يكمل البرنامج.',
    ], 'try_flow', 'try-catch-q1'),
    questionScene('try-catch-q1', 'tc-after-throw', 'try-catch-net'),

    ...gradedTask({ id: 'try-catch-net', title: 'قلّد: شبكة القسمة', next: 'try-catch-remainder', concept: 'try-catch',
      intro: 'المحاولة والإعلان جاهزان. أضف الشبكة مباشرة بعد قوس try.',
      task: 'اكتب catch (const char* msg) تطبع «تنبيه: » ثم msg. يجب أن يظهر انتهى في الحالتين.',
      starter: divideCode.replace(/    \} catch \(const char\* msg\) \{[\s\S]*?\n    \}/, '    }\n    // أضف الشبكة هنا'),
      reference: divideCode,
      tests: [{ input: '8\n2\n' }, { input: '8\n0\n' }, { input: '9\n3\n', hidden: true }],
      checks: safetyChecks }),
    ...gradedTask({ id: 'try-catch-remainder', title: 'ابنِ: شبكة الباقي', next: 'try-catch-three', concept: 'try-catch',
      intro: 'الباقي أيضاً يحتاج شبكة عندما يكون المقسوم عليه صفراً.',
      task: 'اقرأ رقمين واطبع الباقي، وأعلن «لا يوجد باقي لصفر» عند الصفر ثم اطبع انتهى.',
      starter: remainderCode.replace('        if (b == 0) {', '        // افحص b هنا\n        if (false) {'),
      reference: remainderCode,
      tests: [{ input: '17\n5\n' }, { input: '10\n0\n' }, { input: '20\n5\n', hidden: true }],
      checks: safetyChecks }),
    ...gradedTask({ id: 'try-catch-three', title: 'اختياري: قسمة ثلاث مرات', next: 'try-catch-age-demo', optional: true,
      intro: 'الشبكة داخل الحلقة تلتقط الخطأ وتسمح بالمحاولة التالية.',
      task: 'اقرأ ثلاثة أزواج واطبع القسمة أو الرسالة في كل لفة دون توقف.',
      starter: threeDivisionsCode.replace('            cout << a / b << endl;', '            // اطبع ناتج القسمة هنا'),
      reference: threeDivisionsCode,
      tests: [{ input: '8\n2\n5\n0\n9\n3\n' }, { input: '4\n2\n6\n3\n8\n4\n', hidden: true }],
      checks: [structure('for'), ...safetyChecks.map((condition) => ({ ...condition, insideLoop: true }))] }),

    teacherExampleScene({ id: 'try-catch-age-demo', title: 'أنت من يعلن الخطأ', code: withDefinitions(cpp(`
    int age;
    cout << "اكتب عمرك: ";
    cin >> age;
    try {
        checkAge(age);
        cout << "أهلاً! عمرك " << age << endl;
    } catch (const char* msg) {
        cout << "خطأ: " << msg << endl;
    }
`), `
void checkAge(int age) {
    if (age < 0) throw "العمر لا يكون سالباً";
    if (age > 120) throw "العمر كبير جداً";
}
`), next: 'try-catch-temp',
      intro: 'جرّب 12 ثم -5 ثم 200. نحن الذين نقرر القيم المرفوضة ونعلن رسالتها.',
      explanation: 'كل if يختار مشكلة، وthrow يعلنها، والشبكة نفسها تلتقط الرسالتين.' }),
    ...gradedTask({ id: 'try-catch-temp', title: 'قلّد: حرارة الغرفة', next: 'try-catch-score', concept: 'throw-message',
      intro: 'أضف الإعلان عندما تكون الحرارة سالبة فقط؛ الصفر قيمة صحيحة.',
      task: 'اكتب throw "الحرارة تحت الصفر"; داخل if، واترك بقية الشبكة كما هي.',
      starter: temperatureCode.replace('            throw "الحرارة تحت الصفر";', '            // أعلن المشكلة هنا'),
      reference: temperatureCode,
      tests: [{ input: '20\n' }, { input: '-3\n' }, { input: '0\n', hidden: true }], checks: safetyChecks }),
    ...gradedTask({ id: 'try-catch-score', title: 'ابنِ: درجة الاختبار', next: 'try-catch-two-messages', concept: 'throw-message',
      intro: 'الدرجة الصحيحة بين 0 و100، والطرفان مقبولان.',
      task: 'إن كانت الدرجة أقل من 0 أو أكبر من 100 أعلن خطأ، وإلا اطبع درجة صحيحة مع القيمة.',
      starter: scoreCode.replace('score < 0 || score > 100', 'false'),
      reference: scoreCode,
      tests: [{ input: '85\n' }, { input: '0\n' }, { input: '100\n' }, { input: '-1\n' }, { input: '101\n', hidden: true }],
      checks: [...safetyChecks, structure('if', { minimum: 1 })] }),
    ...gradedTask({ id: 'try-catch-two-messages', title: 'اختياري: رسالتان مختلفتان', next: 'try-catch-break', optional: true,
      intro: 'شبكة واحدة تكفي لرسالتين مختلفتين.',
      task: 'اجعل السالب يعلن «الدرجة سالبة» والقيمة فوق 100 تعلن «الدرجة فوق المئة».',
      starter: twoMessagesCode.replace('throw "الدرجة سالبة";', '// أعلن أن الدرجة سالبة').replace('throw "الدرجة فوق المئة";', '// أعلن أن الدرجة فوق المئة'),
      reference: twoMessagesCode,
      tests: [{ input: '-5\n' }, { input: '150\n' }, { input: '50\n', hidden: true }], checks: [...safetyChecks, structure('if', { minimum: 2 })] }),

    explanationScene('try-catch-break', 'محطة الحفظ', ['أنجزت نصف الرحلة: صرت تضع الشبكة وتعلن الخطأ بنفسك. خذ نفَساً، وبعدها دالة آمنة.'], 'safety_net', 'try-catch-function-demo'),
    teacherExampleScene({ id: 'try-catch-function-demo', title: 'الدالة تعلن والشبكة تلتقط', code: safeDivideCode, next: 'try-catch-safe-divide',
      intro: 'جرّب 8 و2 ثم 8 و0. الدالة تعلن المشكلة، لكن الشبكة في main تلتقطها حول الاستدعاء.',
      explanation: 'يمكن أن يكون throw داخل وصفة، وتبقى try/catch حول نداء الوصفة في main.' }),
    ...gradedTask({ id: 'try-catch-safe-divide', title: 'قلّد: دالة آمنة', next: 'try-catch-check-score', concept: 'safe-function',
      intro: 'الدالة تعلن الخطأ، والشبكة في main تلتقطه حول الاستدعاء.',
      task: 'أكمل throw داخل safeDivide عندما يكون b صفراً، واترك try/catch في main.',
      starter: safeDivideCode.replace('        throw "لا يمكن القسمة على صفر";', '        // أعلن الخطأ من الدالة'),
      reference: safeDivideCode,
      tests: [{ input: '8\n2\n' }, { input: '8\n0\n' }, { input: '7\n7\n', hidden: true }],
      checks: [structure('function', { name: 'safeDivide', beforeMain: true, returnsValue: true }), structure('throw', { functionName: 'safeDivide' }), structure('try', { inMain: true }), structure('catch', { inMain: true }), { type: 'code_contains', value: 'catch (const char*' }] }),
    ...gradedTask({ id: 'try-catch-check-score', title: 'ابنِ: دالة الدرجة', next: 'try-catch-month', concept: 'safe-function',
      intro: 'checkScore تعيد الدرجة الصحيحة وتعلن الخطأ، والشبكة حول الاستدعاء.',
      task: 'اكتب الدالة قبل main، ثم اطبع «درجة: » مع الناتج داخل try/catch في main.',
      starter: checkScoreCode.replace('    if (score < 0 || score > 100) {', '    if (false) {'),
      reference: checkScoreCode,
      tests: [{ input: '85\n' }, { input: '120\n' }, { input: '-3\n' }, { input: '100\n', hidden: true }],
      checks: [structure('function', { name: 'checkScore', beforeMain: true, returnsValue: true }), structure('throw', { functionName: 'checkScore' }), structure('try', { inMain: true }), structure('catch', { inMain: true }), { type: 'code_contains', value: 'catch (const char*' }] }),
    ...gradedTask({ id: 'try-catch-month', title: 'اختياري: القائمة المحمية', next: 'try-catch-repeat-demo', optional: true,
      intro: 'default مكان مناسب للإعلان عن رقم شهر غير موجود.',
      task: 'أكمل monthName بـswitch: 1 يناير و2 فبراير و3 مارس، وأي رقم آخر يرمي رسالة.',
      starter: monthCode.replace('case 3: return "مارس";', 'case 3: return ""; // أضف مارس'),
      reference: monthCode,
      tests: [{ input: '1\n' }, { input: '3\n' }, { input: '7\n', hidden: true }],
      checks: [structure('function', { name: 'monthName', beforeMain: true, returnsValue: true }), structure('throw', { functionName: 'monthName' }), { type: 'code_contains', value: 'catch (const char*' }] }),

    teacherExampleScene({ id: 'try-catch-repeat-demo', title: 'أعد السؤال حتى يصيب', code: repeatNumberCode, next: 'try-catch-repeat',
      intro: 'اكتب 15 ثم 0 ثم 7 في التشغيل نفسه. لاحظ كيف تعود الشبكة إلى السؤال.',
      explanation: 'done = 1 داخل try لا يُنفذ عند الخطأ، لذلك يتوقف الدوّار فقط مع قيمة صحيحة.' }),
    ...gradedTask({ id: 'try-catch-repeat', title: 'قلّد: حتى يصيب', next: 'try-catch-age', concept: 'safe-loop',
      intro: 'الدوّار والشبكة جاهزان؛ ناقص رفع العلم بعد المحاولة الناجحة.',
      task: 'اكتب done = 1; داخل try بعد فحص المدى، ثم اطبع شكراً مع الرقم.',
      starter: repeatNumberCode.replace('            done = 1;', '            // ارفع علم النجاح هنا'),
      reference: repeatNumberCode,
      tests: [{ input: '15\n0\n7\n' }, { input: '5\n' }, { input: '11\n10\n', hidden: true }],
      checks: [structure('while'), structure('cin-in-loop'), structure('variable-outside-loop', { name: 'done' }), structure('try', { insideLoop: true }), structure('catch', { insideLoop: true })] }),
    ...gradedTask({ id: 'try-catch-age', title: 'ابنِ: عمر صحيح', next: 'try-catch-attempts', concept: 'safe-loop',
      intro: 'كرر السؤال حتى يكون العمر بين 1 و120، ثم اطبعه.',
      task: 'استعمل done والدوّار والشبكة؛ كل قيمة خارج المدى تعيد السؤال، والقيمة الصحيحة تنهيه.',
      starter: ageCode.replace('            done = 1;', '            // متى نرفع done؟'),
      reference: ageCode,
      tests: [{ input: '200\n-2\n30\n' }, { input: '12\n' }, { input: '0\n1\n', hidden: true }],
      checks: [structure('while'), structure('cin-in-loop'), structure('try', { insideLoop: true }), structure('catch', { insideLoop: true })] }),
    ...gradedTask({ id: 'try-catch-attempts', title: 'اختياري: ثلاث محاولات فقط', next: 'try-catch-bug', optional: true,
      intro: 'عدّاد خارج الدوّار يوقف المحاولات بعد ثلاث، والقيمة الصحيحة توقفه قبل ذلك.',
      task: 'نفّذ ثلاث محاولات كحد أقصى ثم اطبع انتهت المحاولات، أو شكراً مع الرقم الصحيح.',
      starter: attemptsCode.replace('            done = 1;', '            // ارفع done عند النجاح'),
      reference: attemptsCode,
      tests: [{ input: '15\n0\n7\n' }, { input: '15\n20\n30\n' }, { input: '5\n', hidden: true }],
      checks: [structure('while'), structure('cin-in-loop'), structure('variable-outside-loop', { name: 'attempts' })] }),

    bugScene('try-catch-bug', 'TC1', 'try-catch-bug-demo'),
    teacherExampleScene({ id: 'try-catch-bug-demo', title: 'قبل المطاردة: رمي بلا شبكة', code: bugCrashDemoCode, next: 'try-catch-project-demo',
      intro: 'أدخل -1. الرسالة تُرمى خارج try، لذلك يتوقف البرنامج بدل أن تلتقطه شبكة.',
      explanation: 'ابحث في المطاردة عن مكان الشبكة أو نوعها أو علم النجاح، ولا تفترض أن كل رمي ملتقط.' }),
    teacherExampleScene({ id: 'try-catch-project-demo', title: 'حاسبة الأمان', code: projectCode, next: 'try-catch-project',
      intro: 'جرّب 1 ثم 8 و0، ثم 2 ثم 17 و5، ثم 9، ثم 3. حاول إسقاطها بلا أن تنهار.',
      explanation: 'الشبكة داخل الدوّار، والدالتان تعلنان، والقائمة تعود بعد كل خطأ.' }),
    ...gradedTask({ id: 'try-catch-project', title: 'مشروع: حاسبة الأمان', next: 'try-catch-half', concept: 'try-catch-project',
      intro: 'قسّمها إلى قائمة ودالتين وشبكة داخل الدوّار وفرع للخروج.',
      task: 'أكمل divide/getRemainder والشبكة والاختيار الخاطئ. جرّب القسمة والباقي والصفر والعودة بعد الخطأ.',
      starter: projectStarter,
      reference: projectCode,
      tests: [
        { input: '1\n8\n2\n3\n' }, { input: '1\n8\n0\n3\n' }, { input: '2\n17\n5\n3\n' },
        { input: '2\n10\n0\n3\n' }, { input: '9\n3\n' }, { input: '3\n' },
        { input: '1\n9\n0\n1\n9\n3\n3\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'divide', beforeMain: true, returnsValue: true }),
        structure('function', { name: 'getRemainder', beforeMain: true, returnsValue: true }),
        structure('while'), structure('cin-in-loop'),
        { type: 'any', conditions: [
          { type: 'all', conditions: [structure('try', { inMain: true, insideLoop: true }), structure('catch', { inMain: true, insideLoop: true })] },
          structure('if', { minimum: 2 }),
        ] },
        { type: 'code_contains', value: 'else' },
      ] }),
    ...gradedTask({ id: 'try-catch-half', title: 'اختياري: نصف آمن', next: 'try-catch-bonus', optional: true,
      intro: 'اختر أنت ما الذي يستحق الإعلان: السالب هنا غير مقبول.',
      task: 'اقرأ رقماً واطبع نصفه، وأعلن خطأ إن كان سالباً. الصفر يطبع صفراً.',
      starter: halfCode.replace('        if (n < 0) {', '        if (false) {'),
      reference: halfCode,
      tests: [{ input: '10\n' }, { input: '-4\n' }, { input: '0\n', hidden: true }], checks: safetyChecks }),

    bonusScene('try-catch-bonus', 'المكافأة: دوال صغيرة ترسم', repeatBonusCode, 'try-catch-closing'),
    closingScene('try-catch-closing', ['try-catch', 'throw-message', 'safe-function', 'safe-loop', 'try-catch-project']),
  ],
});
