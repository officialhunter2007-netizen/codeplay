import type { Challenge, Scene, SceneStep } from '../../../types/scene';
import {
  advancedChallenge,
  bonusScene,
  bugScene,
  closingScene,
  cpp,
  explanationScene,
  structure,
  taskScenes,
} from './advanced';

function withDefinitions(code: string, definitions: string): string {
  return code.replace(
    'using namespace std;\n\nint main()',
    `using namespace std;\n\n${definitions.trim()}\n\nint main()`,
  );
}

interface TeacherSceneOptions {
  id: string;
  title: string;
  code: string;
  next: string;
  messages: string[];
  questionId?: string;
}

/** عرض تنفيذي حقيقي بلا هدف ثابت أو diff أو إخفاء للكود أثناء الشرح. */
function teacherScene(options: TeacherSceneOptions): Scene {
  return {
    id: options.id,
    title: options.title,
    steps: [
      ...options.messages.map((say): SceneStep => ({ say })),
      { set_editable: false },
      { teacher_demo: { code: options.code } },
      ...(options.questionId ? [{ quick_check: { question_id: options.questionId } } as SceneStep] : []),
      { wait_for: { event: 'next' } },
      { goto: { scene_id: options.next } },
    ],
  };
}

/** كل مهمة إلزامية أو اختيارية تمنح درجتين في مشهد نجاحها. */
function gradedTask(options: Parameters<typeof taskScenes>[0]): Scene[] {
  return taskScenes(options).map((scene) => {
    if (scene.id !== `${options.id}-success`) return scene;
    const steps = [...scene.steps];
    const gotoIndex = steps.findIndex((step) => 'goto' in step);
    steps.splice(gotoIndex < 0 ? steps.length : gotoIndex, 0, { award_stars: { count: 2 } });
    return { ...scene, steps };
  });
}

// م1: النسخة مستقلة، أما المؤشر فيفتح score الأصلية.
const needDemoCode = cpp(`
    int score = 10;
    int copy = score;
    int* p = &score;
    copy = 99;
    cout << "بعد النسخة: " << score << endl;
    *p = 20;
    cout << "بعد المؤشر: " << score << endl;
`);

const declareCode = cpp(`
    int score = 30;
    int* p = &score;
    cout << (p == &score) << " " << score << endl;
`);

const twoPointersCode = cpp(`
    int x = 3;
    int y = 8;
    int* px = &x;
    int* py = &y;
    cout << (px == &x) << endl;
    cout << (py == &y) << endl;
    cout << *px << " " << *py << endl;
`);

const doublePointerCode = cpp(`
    double score = 2.5;
    double* p = &score;
    *p = *p + 0.5;
    cout << score << " " << *p << endl;
`);

// م4: قراءة *p ثم الكتابة فيها تغيّر المتغير الأصلي.
const dereferenceDemoCode = cpp(`
    int score = 8;
    int* p = &score;
    cout << *p << endl;
    *p = 15;
    cout << score << endl;
`);

const writeCode = cpp(`
    int score = 7;
    int* p = &score;
    cout << score << endl;
    *p = 42;
    cout << score << " " << *p << endl;
`);

const doubleScoreCode = cpp(`
    int score = 30;
    int* p = &score;
    cout << score << endl;
    *p = *p * 2;
    cout << score << endl;
`);

const swapDefinitions = `
void swapValues(int* pa, int* pb) {
    int temp = *pa;
    *pa = *pb;
    *pb = temp;
}
`;

const swapCode = withDefinitions(cpp(`
    int a = 5;
    int b = 9;
    cout << a << " " << b << endl;
    swapValues(&a, &b);
    cout << a << " " << b << endl;
`), swapDefinitions);

const retargetCode = cpp(`
    int x = 3;
    int y = 8;
    int* p = &x;
    cout << *p << endl;
    p = &y;
    cout << *p << endl;
    cout << x << " " << y << endl;
`);

const chooseBigCode = cpp(`
    int a = 3;
    int b = 8;
    int* p = &a;
    if (b > a) {
        p = &b;
    }
    cout << *p << endl;
`);

const raiseBigCode = cpp(`
    int a = 3;
    int b = 8;
    int* p = &a;
    if (b > a) {
        p = &b;
    }
    *p = *p + 100;
    cout << a << " " << b << endl;
`);

const smallZeroCode = cpp(`
    int a = 3;
    int b = 8;
    int* p = &a;
    if (a > b) {
        p = &b;
    }
    *p = 0;
    cout << a << " " << b << endl;
`);

// م7: &arr[i] عنوان عنصر واحد، ولا نحتاج حساب مؤشرات.
const arrayDemoCode = cpp(`
    int arr[3] = {5, 8, 13};
    int i = 1;
    int* p = &arr[i];
    *p = 21;
    cout << arr[1] << endl;
`);

const arrayElementCode = cpp(`
    int arr[5] = {1, 2, 3, 4, 5};
    int i = 0;
    int* p = &arr[i];
    *p = 100;
    cout << arr[0] << " " << arr[1] << " " << arr[2] << " " << arr[3] << " " << arr[4] << endl;
`);

const doubleArrayCode = cpp(`
    double arr[3] = {1.5, 2, 4};
    int i = 1;
    double* p = &arr[i];
    *p = *p * 2;
    cout << arr[0] << " " << arr[1] << " " << arr[2] << endl;
`);

const nullSafeCode = cpp(`
    int grade = 80;
    int exists = 0;
    cin >> exists;
    int* p = nullptr;
    if (exists == 1) {
        p = &grade;
    }
    if (p != nullptr) {
        cout << "الدرجة: " << *p << endl;
    } else {
        cout << "لا درجة" << endl;
    }
`);

// م9: النسخة المصححة من PT1؛ المطاردة التالية تعرض int* p = n.
const bugDemoCode = cpp(`
    int n = 12;
    int* p = &n;
    cout << *p << endl;
`);

const projectBody = `
    int a = 10;
    int b = 20;
    int c = 30;
    int* p = nullptr;
    int choice = 0;

    cout << "بيوت: a = " << a << ", b = " << b << ", c = " << c << endl;
    while (choice != 6) {
        if (p == nullptr) {
            cout << "الورقة لا تشير إلى شيء" << endl;
        }
        cout << "1) وجّه إلى a  2) وجّه إلى b  3) وجّه إلى c  4) افتح  5) غيّر  6) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            switch (choice) {
                case 1:
                    p = &a;
                    cout << "الورقة تشير إلى a" << endl;
                    break;
                case 2:
                    p = &b;
                    cout << "الورقة تشير إلى b" << endl;
                    break;
                case 3:
                    p = &c;
                    cout << "الورقة تشير إلى c" << endl;
                    break;
                case 4:
                    if (p != nullptr) {
                        cout << "القيمة: " << *p << endl;
                    } else {
                        cout << "الورقة فارغة، لا أفتح شيئاً" << endl;
                    }
                    break;
                case 5:
                    if (p != nullptr) {
                        int value;
                        cout << "القيمة الجديدة: ";
                        cin >> value;
                        *p = value;
                        cout << "تم" << endl;
                    } else {
                        cout << "الورقة فارغة، لا أغيّر شيئاً" << endl;
                    }
                    break;
                case 6:
                    cout << "إلى اللقاء!" << endl;
                    break;
                default:
                    throw "اختيار غير موجود";
            }
        } catch (const char* msg) {
            cout << "تنبيه: " << msg << endl;
        }
    }
`;

const projectCode = cpp(projectBody);
const projectDemoCode = projectCode;

const projectStarter = cpp(`
    int a = 10;
    int b = 20;
    int c = 30;
    int* p = nullptr;
    int choice = 0;

    cout << "بيوت: a = " << a << ", b = " << b << ", c = " << c << endl;
    while (choice != 6) {
        if (p == nullptr) {
            cout << "الورقة لا تشير إلى شيء" << endl;
        }
        cout << "1) وجّه إلى a  2) وجّه إلى b  3) وجّه إلى c  4) افتح  5) غيّر  6) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            switch (choice) {
                case 1:
                    // وجّه p إلى &a واطبع «الورقة تشير إلى a»
                    break;
                case 2:
                    // وجّه p إلى &b واطبع «الورقة تشير إلى b»
                    break;
                case 3:
                    // وجّه p إلى &c واطبع «الورقة تشير إلى c»
                    break;
                case 4:
                    // افحص nullptr ثم اطبع «القيمة: » أو «الورقة فارغة، لا أفتح شيئاً»
                    break;
                case 5:
                    // افحص nullptr ثم اقرأ value واكتب *p = value واطبع «تم»
                    // وعند الفراغ اطبع «الورقة فارغة، لا أغيّر شيئاً»
                    break;
                case 6:
                    cout << "إلى اللقاء!" << endl;
                    break;
                default:
                    throw "اختيار غير موجود";
            }
        } catch (const char* msg) {
            cout << "تنبيه: " << msg << endl;
        }
    }
`);

// لا يظهر new/delete إلا في هذه المكافأة المموهة، وليس في أي مهمة.
const bonusCode = cpp(`
    int* p = new int(19);
    cout << "المكافأة: " << *p << endl;
    delete p;
    p = nullptr;
`);

export const pointersChallenge: Challenge = advancedChallenge({
  id: 'pointers',
  number: 19,
  title: 'العنوان المحفوظ في صندوق',
  shortTitle: 'المؤشرات',
  description: 'احفظ عنوان المتغير في ورقة مؤشر، وافتح الصندوق الأصلي بأمان لتقرأ القيم وتحدثها ثم ابنِ دليل بيوت تفاعلياً.',
  scenes: [
    // م0 — تمهيد.
    explanationScene('welcome', 'العنوان المحفوظ في صندوق', [
      'القيمة تعيش داخل صندوق لها اسم، والمؤشر ورقة تحفظ عنوان ذلك الصندوق.',
      'سنقارن العناوين بنتائج 0 و1 فقط، ولن نطبع عنوان ذاكرة حقيقياً. ثم نفتح الصندوق بـ*p ونغيّر الأصل.',
    ], 'pointer_flow', 'pointers-need-demo'),

    // م1 — حاجة المؤشر، بعرض تنفيذي حقيقي.
    teacherScene({
      id: 'pointers-need-demo', title: 'لماذا لا تكفي النسخة؟', code: needDemoCode, next: 'pointers-address',
      messages: ['شاهد: تغيير copy يترك score عند 10، ثم الكتابة عبر *p تجعل score نفسها 20.'],
    }),

    // م2 — العامل & يأخذ العنوان ولا يغيّر القيمة.
    explanationScene('pointers-address', '& تعني عنوان الصندوق', [
      'اكتب score لتحصل على القيمة، واكتب &score لتحصل على عنوان المتغير. العامل & هنا لا يعرّف مرجعاً؛ لأنه يقف داخل تعبير أمام اسم المتغير.',
      'يمكن مقارنة مؤشر بعنوان معروف: (p == &score) نتيجتها 1 عندما يحمل p عنوان score. هذه مقارنة آمنة وليست طباعة للعنوان.',
    ], 'pointer_flow', 'pointers-declaration-intro', 'pt-address-of'),

    // م3 — تعريف int* وورقتان مستقلتان ثم double* اختيارية.
    explanationScene('pointers-declaration-intro', 'ورقة من النوع int*', [
      'التعريف int* p = &score; يجعل p مؤشراً إلى int ويحفظ عنوان score. النجمة جزء من نوع المؤشر هنا.',
      'كل ورقة تحفظ عنواناً واحداً: px لصندوق x وpy لصندوق y. لا تضع القيمة نفسها مكان العنوان.',
    ], 'pointer_flow', 'pointers-declare', 'pt-pointer-declaration'),

    ...gradedTask({
      id: 'pointers-declare', title: 'المهمة: العنوان الصحيح في p', next: 'pointers-two-pointers', concept: 'pointer-declaration',
      intro: 'main يطبع نتيجة مقارنة p مع &score ثم يطبع قيمة score. النتيجة الأولى يجب أن تكون 1.',
      task: 'عرّف int* p = &score; بعد تعريف score. اترك المقارنة (p == &score) كما هي، ولا تطبع p أو &score مباشرة.',
      starter: declareCode.replace('    int* p = &score;', '    // عرّف p ليحفظ عنوان score'),
      reference: declareCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int score = 30;', to: 'int score = 12;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int score = 30;', to: 'int score = -4;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'score', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: 'int* p = &score;' },
      ],
      hints: ['القيمة 30 ليست عنواناً.', 'ضع النجمة مع النوع: int* p.', 'أضف & قبل score عند تهيئة p.', 'السطر الكامل int* p = &score; والمقارنة تبقى (p == &score).'],
    }),

    ...gradedTask({
      id: 'pointers-two-pointers', title: 'المهمة: ورقتان وصندوقان', next: 'pointers-double-pointer', concept: 'pointer-two-declarations',
      intro: 'المقارنتان تطبعان 1 ثم 1 عندما تحمل px عنوان x وpy عنوان y. السطر الأخير يفتح الورقتين لعرض القيم.',
      task: 'عرّف int* px = &x; وint* py = &y;. لا تجعل الورقتين تشيران إلى الصندوق نفسه.',
      starter: twoPointersCode
        .replace('    int* px = &x;\n    int* py = &y;', '    // عرّف px لعنوان x ثم py لعنوان y'),
      reference: twoPointersCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int x = 3;', to: 'int x = 0;' }, { from: 'int y = 8;', to: 'int y = 1;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int x = 3;', to: 'int x = -2;' }, { from: 'int y = 8;', to: 'int y = 5;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'px', inMain: true }),
        structure('pointer-declaration', { name: 'py', inMain: true }),
        structure('address-of', { name: 'x', inMain: true, minimum: 2 }),
        structure('address-of', { name: 'y', inMain: true, minimum: 2 }),
        structure('pointer-dereference', { name: 'px', inMain: true }),
        structure('pointer-dereference', { name: 'py', inMain: true }),
        { type: 'code_contains', value: 'int* px = &x;' },
        { type: 'code_contains', value: 'int* py = &y;' },
      ],
      hints: ['لكل متغير ورقة مستقلة.', 'px تحتاج &x وpy تحتاج &y.', 'اكتب النوع int* في التعريفين.', 'السطران int* px = &x; وint* py = &y; ثم اترك الطباعة.'],
    }),

    ...gradedTask({
      id: 'pointers-double-pointer', title: 'اختياري: ورقة إلى double', next: 'pointers-dereference-demo', optional: true, concept: 'pointer-double',
      intro: 'النوع الذي تشير إليه الورقة يجب أن يطابق نوع الصندوق. هنا score من النوع double.',
      task: 'استعمل double* p = &score; ثم نفّذ *p = *p + 0.5; ليتغير score الأصلي نصف درجة.',
      starter: doublePointerCode
        .replace('    double* p = &score;', '    // عرّف مؤشراً مناسباً إلى score')
        .replace('    *p = *p + 0.5;', '    // زد الأصل نصفاً عبر المؤشر'),
      reference: doublePointerCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'double score = 2.5;', to: 'double score = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'double score = 2.5;', to: 'double score = -1.25;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'score', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: 'double* p = &score;' },
      ],
      hints: ['int* لا يناسب صندوق double.', 'اكتب double* p = &score;.', 'اقرأ الأصل بـ*p وأضف إليه 0.5.', 'الإسناد الكامل *p = *p + 0.5; ثم اطبع score.'],
    }),

    // م4 — فتح الصندوق بعرض حقيقي ثم ثلاث مهمات كتابة.
    teacherScene({
      id: 'pointers-dereference-demo', title: '*p تفتح الصندوق', code: dereferenceDemoCode, next: 'pointers-write', questionId: 'pt-dereference-write',
      messages: ['عندما يحمل p عنوان score فإن *p هي score نفسها: القراءة تعطي 8، والإسناد *p = 15 يجعل الأصل 15.'],
    }),

    ...gradedTask({
      id: 'pointers-write', title: 'المهمة: اكتب 42 داخل الأصل', next: 'pointers-double-score', concept: 'pointer-dereference-write',
      intro: 'الطباعة الأولى تثبت قيمة البداية. بعدها يجب أن تصبح score و*p كلتاهما 42 لأنهما الصندوق نفسه.',
      task: 'بعد int* p = &score; نفّذ *p = 42;. لا تستبدلها بإسناد مباشر إلى score؛ المطلوب فتح المؤشر.',
      starter: writeCode.replace('    *p = 42;', '    // اكتب 42 في score عبر p'),
      reference: writeCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int score = 7;', to: 'int score = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int score = 7;', to: 'int score = -5;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'score', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: '*p = 42;' },
      ],
      hints: ['p وحدها هي الورقة، أما *p فهي الصندوق.', 'اترك int* p = &score; كما هو.', 'ضع 42 على يمين إسناد إلى *p.', 'اكتب *p = 42; ولا تكتب p = 42 ولا score = 42.'],
    }),

    ...gradedTask({
      id: 'pointers-double-score', title: 'المهمة: ضاعف score عبر الورقة', next: 'pointers-swap', concept: 'pointer-read-write',
      intro: 'يجب أن يعتمد الضعف على القيمة الحالية: 30 تصبح 60 و0 يبقى 0 و-4 يصبح -8.',
      task: 'نفّذ *p = *p * 2; حتى تقرأ النجمة قيمة score الحالية ثم تكتب ضعفها في الأصل.',
      starter: doubleScoreCode.replace('    *p = *p * 2;', '    // ضاعف قيمة score عبر *p'),
      reference: doubleScoreCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int score = 30;', to: 'int score = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int score = 30;', to: 'int score = -4;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'score', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: '*p = *p * 2;' },
      ],
      hints: ['لا تضعف العدد 30 ثابتاً؛ اقرأ القيمة الحالية.', 'النجمة يمين الإسناد تقرأ الأصل.', 'النجمة يسار الإسناد تكتب في الأصل.', 'السطر المطلوب *p = *p * 2;.'],
    }),

    ...gradedTask({
      id: 'pointers-swap', title: 'المهمة: swap بقيم المؤشرين', next: 'pointers-break', concept: 'pointer-swap',
      intro: 'الدالة تستقبل عنواني a وb. temp يحفظ *pa قبل أن تنتقل *pb إلى *pa ثم temp إلى *pb.',
      task: 'أكمل swapValues(int* pa, int* pb) باستعمال int temp = *pa; ثم *pa = *pb; ثم *pb = temp;. اترك النداء swapValues(&a, &b).',
      starter: swapCode.replace(
        '    int temp = *pa;\n    *pa = *pb;\n    *pb = temp;',
        '    // احفظ *pa في temp ثم بدّل القيمتين عبر المؤشرين',
      ),
      reference: swapCode,
      tests: [
        { input: '' },
        { input: '', hidden: true, replacements: [{ from: 'int a = 5;', to: 'int a = 2;' }, { from: 'int b = 9;', to: 'int b = 2;' }] },
      ],
      checks: [
        structure('function', { name: 'swapValues', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('pointer-declaration', { functionName: 'swapValues', name: 'pa' }),
        structure('pointer-declaration', { functionName: 'swapValues', name: 'pb' }),
        structure('pointer-dereference', { functionName: 'swapValues', name: 'pa', minimum: 2 }),
        structure('pointer-dereference', { functionName: 'swapValues', name: 'pb', minimum: 2 }),
        structure('call', { name: 'swapValues' }),
        structure('address-of', { name: 'a', inMain: true }),
        structure('address-of', { name: 'b', inMain: true }),
      ],
      hints: ['احفظ القيمة لا العنوان: int temp = *pa;.', 'بعد الحفظ اكتب *pa = *pb;.', 'أخيراً *pb = temp;.', 'النداء يحتاج عنواني الصندوقين: swapValues(&a, &b);.'],
    }),

    // م5 — استراحة وتمييز مرجع التعريف من عنوان التعبير.
    explanationScene('pointers-break', 'استراحة: نجمتان في موضعين مختلفين', [
      'خذ نفساً. النجمة في int* p جزء من تعريف الورقة، والنجمة في *p فعل فتح للصندوق. السياق هو الذي يوضح المعنى.',
      'وبالمثل & في int& r = a تعرّف مرجعاً، بينما &a داخل int* p = &a تأخذ العنوان. لا نحتاج عنواناً حقيقياً لنفهم الفرق.',
    ], 'pointer_flow', 'pointers-retarget-intro', 'pt-reference-declaration'),

    // م6 — نقل الورقة ثم اختيار الأكبر وتغييره، ودرجة small=0 اختيارية.
    explanationScene('pointers-retarget-intro', 'انقل الورقة لا الصندوق', [
      'الإسناد p = &y; يغيّر العنوان المحفوظ في p، فتنتقل الورقة من x إلى y. لا تتغير قيمة x ولا قيمة y بسبب النقل.',
      'أما *p = value; فيغيّر محتوى الصندوق الذي تشير إليه الورقة حالياً. راقب وجود النجمة لتعرف أي شيء يتغير.',
    ], 'pointer_flow', 'pointers-retarget', 'pt-retarget'),

    ...gradedTask({
      id: 'pointers-retarget', title: 'المهمة: من x إلى y', next: 'pointers-choose-big', concept: 'pointer-retarget',
      intro: 'أول سطر يطبع *p وهي على x، والثاني يطبعها بعد النقل إلى y. السطر الأخير يثبت أن قيمتي الأصل لم تتبدلا.',
      task: 'ابدأ بـint* p = &x; ثم بعد الطباعة الأولى نفّذ p = &y;. لا تكتب *p = &y ولا تبدّل القيمتين.',
      starter: retargetCode.replace('    p = &y;', '    // انقل p إلى عنوان y'),
      reference: retargetCode,
      tests: [
        { input: '' },
        { input: '', hidden: true, replacements: [{ from: 'int x = 3;', to: 'int x = 0;' }, { from: 'int y = 8;', to: 'int y = 1;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'x', inMain: true }),
        structure('address-of', { name: 'y', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: 'p = &y;' },
      ],
      hints: ['الورقة تبدأ بعنوان x.', 'النقل يغيّر p نفسها لا *p.', 'اكتب p = &y; بعد أول cout.', 'لا تضع نجمة قبل p في سطر النقل.'],
    }),

    ...gradedTask({
      id: 'pointers-choose-big', title: 'المهمة: وجّه الورقة إلى الأكبر', next: 'pointers-raise-big', concept: 'pointer-choice',
      intro: 'ابدأ على a. إذا كانت b أكبر فانقل p إلى b؛ عند التساوي تبقى الورقة على a والنتيجة صحيحة أيضاً.',
      task: 'استعمل if (b > a) { p = &b; } بعد int* p = &a; ثم اطبع *p للقيم (3,8) و(9,2) و(5,5).',
      starter: chooseBigCode.replace('    if (b > a) {\n        p = &b;\n    }', '    // إذا كانت b أكبر فانقل p إليها'),
      reference: chooseBigCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int a = 3;', to: 'int a = 9;' }, { from: 'int b = 8;', to: 'int b = 2;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int a = 3;', to: 'int a = 5;' }, { from: 'int b = 8;', to: 'int b = 5;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'a', inMain: true }),
        structure('address-of', { name: 'b', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true }),
        structure('if', { minimum: 1 }),
        { type: 'code_contains', value: 'p = &b;' },
      ],
      hints: ['ابدأ بالورقة على a.', 'الشرط b > a يكشف أن b هي الأكبر.', 'داخل if انقل الورقة بـp = &b;.', 'عند التساوي لا حاجة إلى else لأن a وb تحملان القيمة نفسها.'],
    }),

    ...gradedTask({
      id: 'pointers-raise-big', title: 'المهمة: ارفع الأكبر مئة', next: 'pointers-small-zero', concept: 'pointer-selected-write',
      intro: 'بعد اختيار الصندوق الأكبر تفتحه بـ*p وتضيف 100. للزوج (3,8) تصبح الحصيلة 3 108، وللزوج (9,2) تصبح 109 2.',
      task: 'أبقِ اختيار الأكبر ثم نفّذ *p = *p + 100;. اطبع a وb من main حتى يظهر أي أصل تغيّر.',
      starter: raiseBigCode
        .replace('    if (b > a) {\n        p = &b;\n    }', '    // اختر عنوان الأكبر')
        .replace('    *p = *p + 100;', '    // زد الصندوق المختار مئة عبر p'),
      reference: raiseBigCode,
      tests: [
        { input: '' },
        { input: '', hidden: true, replacements: [{ from: 'int a = 3;', to: 'int a = 9;' }, { from: 'int b = 8;', to: 'int b = 2;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'a', inMain: true }),
        structure('address-of', { name: 'b', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        structure('if', { minimum: 1 }),
        { type: 'code_contains', value: '*p = *p + 100;' },
      ],
      hints: ['أعد شرط اختيار الأكبر من المهمة السابقة.', 'p يجب أن تشير إلى b فقط عندما b > a.', 'اقرأ القيمة المختارة وارفعها بـ*p = *p + 100;.', 'لا تغيّر a وb مباشرة؛ التغيير يتم عبر *p.'],
    }),

    ...gradedTask({
      id: 'pointers-small-zero', title: 'اختياري: صفّر الصندوق الأصغر', next: 'pointers-array-demo', optional: true, concept: 'pointer-small-zero',
      intro: 'هذه المرة تبقى p على a إلا عندما a > b، فتنتقل إلى b. بعدها يصفّر *p الأصغر فقط.',
      task: 'استعمل if (a > b) { p = &b; } ثم *p = 0;. عند التساوي تبقى p على a ويصبح a صفراً.',
      starter: smallZeroCode
        .replace('    if (a > b) {\n        p = &b;\n    }', '    // إذا كانت a أكبر فاختر b الأصغر')
        .replace('    *p = 0;', '    // صفّر الصندوق الأصغر عبر p'),
      reference: smallZeroCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int a = 3;', to: 'int a = 9;' }, { from: 'int b = 8;', to: 'int b = 2;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int a = 3;', to: 'int a = 5;' }, { from: 'int b = 8;', to: 'int b = 5;' }] },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'a', inMain: true }),
        structure('address-of', { name: 'b', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true }),
        structure('if', { minimum: 1 }),
        { type: 'code_contains', value: '*p = 0;' },
      ],
      hints: ['الشرط هنا عكس شرط الأكبر.', 'إذا a > b فالصندوق b هو الأصغر.', 'انقل الورقة بـp = &b; داخل الشرط.', 'بعد الاختيار نفّذ *p = 0; واترك main يطبع الأصلين.'],
    }),

    // م7 — عنصر المصفوفة بعرض حقيقي، ثم int وdouble اختيارية.
    teacherScene({
      id: 'pointers-array-demo', title: 'ورقة لعربة واحدة', code: arrayDemoCode, next: 'pointers-array-element', questionId: 'pt-array-address',
      messages: ['عندما i = 1 يكون &arr[i] عنوان العنصر الثاني. لذلك *p = 21 يغيّر arr[1] فقط دون حساب مؤشرات.'],
    }),

    ...gradedTask({
      id: 'pointers-array-element', title: 'المهمة: اجعل العربة المختارة 100', next: 'pointers-double-array', concept: 'pointer-array-element',
      intro: 'المصفوفة {1,2,3,4,5} والفهرس i يحدد عربة واحدة. main يطبع العربات الخمس بعد الكتابة.',
      task: 'عرّف int* p = &arr[i]; ثم نفّذ *p = 100;. جرّب الفهارس 0 و4 و2، ولا تستعمل p+1.',
      starter: arrayElementCode
        .replace('    int* p = &arr[i];', '    // احفظ عنوان العنصر ذي الفهرس i')
        .replace('    *p = 100;', '    // اجعل العنصر المختار 100 عبر p'),
      reference: arrayElementCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int i = 0;', to: 'int i = 4;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int i = 0;', to: 'int i = 2;' }] },
      ],
      checks: [
        structure('array', { name: 'arr' }),
        structure('array-access', { name: 'arr', minimum: 1 }),
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true }),
        { type: 'code_contains', value: 'int* p = &arr[i];' },
        { type: 'code_contains', value: '*p = 100;' },
      ],
      hints: ['الفهرس i موجود داخل أقواس arr[i].', 'أضف & قبل arr[i] لأخذ عنوان العربة.', 'التعريف الكامل int* p = &arr[i]; مع إغلاق قوس الفهرس وقوس العنوان.', 'بعد التعريف اكتب *p = 100; ولا تحتج إلى p+1.'],
    }),

    ...gradedTask({
      id: 'pointers-double-array', title: 'اختياري: ضاعف عربة double', next: 'pointers-null-intro', optional: true, concept: 'pointer-double-array',
      intro: 'الفكرة نفسها تعمل مع double: الورقة double* وعنوانها &arr[i]، والفتح يغيّر العربة المختارة.',
      task: 'عرّف double* p = &arr[i]; ثم نفّذ *p = *p * 2;. الفهارس 1 و0 و2 تختار ثلاث عربات مختلفة.',
      starter: doubleArrayCode
        .replace('    double* p = &arr[i];', '    // عرّف مؤشر double للعربة i')
        .replace('    *p = *p * 2;', '    // ضاعف العربة عبر p'),
      reference: doubleArrayCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int i = 1;', to: 'int i = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int i = 1;', to: 'int i = 2;' }] },
      ],
      checks: [
        structure('array', { name: 'arr' }),
        structure('array-access', { name: 'arr', minimum: 1 }),
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, minimum: 2 }),
        { type: 'code_contains', value: 'double* p = &arr[i];' },
      ],
      hints: ['نوع العربات double لذا نوع الورقة double*.', 'العنوان هو &arr[i].', 'اكتب double* p = &arr[i];.', 'ضاعف القيمة المختارة بـ*p = *p * 2;.'],
    }),

    // م8 — nullptr وفحص يسبق كل فتح محتمل.
    explanationScene('pointers-null-intro', 'ورقة فارغة لا تُفتح', [
      'nullptr تعني أن الورقة لا تحمل عنوان صندوق. لا تفتح *p قبل أن تتأكد أن p != nullptr.',
      'عند exists = 1 نمنح p عنوان grade فتظهر الدرجة 80. عند exists = 0 تبقى الورقة فارغة ونطبع «لا درجة» بلا فتح.',
    ], 'pointer_flow', 'pointers-null-safe', 'pt-null-check'),

    ...gradedTask({
      id: 'pointers-null-safe', title: 'المهمة: اعرض الدرجة بأمان', next: 'pointers-bug-demo', concept: 'nullptr-guard',
      intro: 'p تبدأ nullptr ولا تحصل على عنوان grade إلا عندما exists = 1. الفرع الآخر يجب ألا يفتحها.',
      task: 'ضع cout الخاص بالدرجة داخل if (p != nullptr)، واطبع «لا درجة» في else. استعمل *p داخل الفرع الآمن فقط.',
      starter: nullSafeCode.replace(
        '    if (p != nullptr) {\n        cout << "الدرجة: " << *p << endl;\n    } else {\n        cout << "لا درجة" << endl;\n    }',
        '    // افحص p != nullptr قبل طباعة الدرجة، وأضف else بلا فتح',
      ),
      reference: nullSafeCode,
      tests: [{ input: '1\n' }, { input: '0\n', hidden: true }],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'grade', inMain: true }),
        structure('null-pointer-check', { name: 'p', inMain: true }),
        structure('pointer-dereference', { name: 'p', inMain: true }),
        structure('if', { minimum: 2 }),
        structure('else', { minimum: 1 }),
      ],
      hints: ['التهيئة int* p = nullptr; لا تكفي وحدها للحماية.', 'استعمل الشرط if (p != nullptr).', 'ضع *p داخل جسم الشرط فقط.', 'أضف else { cout << "لا درجة" << endl; } للحالة 0.'],
    }),

    // م9 — عرض مصحح ثم مطاردة PT1 الحقيقية.
    teacherScene({
      id: 'pointers-bug-demo', title: 'قبل PT1: القيمة أم العنوان؟', code: bugDemoCode, next: 'pointers-bug',
      messages: ['هذه النسخة السليمة تطبع 12 لأن int* p = &n يحفظ العنوان. في PT1 حُذفت & فصارت التهيئة int* p = n ورفضها المترجم.'],
    }),
    bugScene('pointers-bug', 'PT1', 'pointers-project-demo'),

    // م10 — عرض المشروع الحقيقي ثم بناء دليل البيوت.
    teacherScene({
      id: 'pointers-project-demo', title: 'عرض مشروع دليل البيوت', code: projectDemoCode, next: 'pointers-project',
      messages: ['العرض يختار a ويغيّرها عبر *p إلى 77 ويعرضها، ثم ينتقل إلى b ويعرض 20. الحالة باقية في a وb وc خارج الحلقة.'],
    }),

    ...gradedTask({
      id: 'pointers-project', title: 'مشروع: دليل البيوت', next: 'pointers-bonus', concept: 'pointers-project',
      intro: 'a=10 وb=20 وc=30 وp=nullptr خارج while. الاختيارات 1/2/3 تنقل الورقة، و4 يعرض بأمان، و5 يقرأ قيمة ويكتبها عبر *p فقط، و6 يغلق الدليل.',
      task: 'أكمل switch داخل while (choice != 6) وtry/catch: وجّه p إلى &a/&b/&c، وافحص nullptr قبل الفتح أو التغيير. استعمل *p = value للتغيير، وdefault يرمي "اختيار غير موجود" لتظهر «تنبيه».',
      starter: projectStarter,
      reference: projectCode,
      tests: [
        { input: '4\n6\n' },
        { input: '2\n4\n6\n' },
        { input: '1\n5\n77\n4\n6\n' },
        { input: '3\n5\n5\n2\n4\n3\n4\n6\n' },
        { input: '9\n6\n', hidden: true },
        { input: '5\n6\n', hidden: true },
      ],
      checks: [
        structure('pointer-declaration', { name: 'p', inMain: true }),
        structure('address-of', { name: 'a', inMain: true, insideLoop: true }),
        structure('address-of', { name: 'b', inMain: true, insideLoop: true }),
        structure('address-of', { name: 'c', inMain: true, insideLoop: true }),
        structure('pointer-dereference', { name: 'p', inMain: true, insideLoop: true, minimum: 2 }),
        structure('null-pointer-check', { name: 'p', inMain: true, insideLoop: true, minimum: 2 }),
        structure('while', { minimum: 1 }),
        structure('cin-in-loop', { minimum: 2 }),
        structure('variable-outside-loop', { name: 'a' }),
        structure('variable-outside-loop', { name: 'b' }),
        structure('variable-outside-loop', { name: 'c' }),
        structure('variable-outside-loop', { name: 'p' }),
        structure('variable-outside-loop', { name: 'choice' }),
        structure('try', { inMain: true, insideLoop: true }),
        structure('catch', { inMain: true, insideLoop: true }),
        structure('throw', { inMain: true, insideLoop: true }),
        { type: 'code_contains', value: 'catch (const char*' },
        { type: 'code_contains', value: 'while (choice != 6)' },
        { type: 'code_contains', value: 'switch (choice)' },
        { type: 'code_contains', value: 'case 1:' },
        { type: 'code_contains', value: 'case 2:' },
        { type: 'code_contains', value: 'case 3:' },
        { type: 'code_contains', value: 'case 4:' },
        { type: 'code_contains', value: 'case 5:' },
        { type: 'code_contains', value: 'case 6:' },
        { type: 'code_contains', value: 'default:' },
        { type: 'code_contains', value: 'break;' },
        { type: 'code_contains', value: '*p = value;' },
      ],
      hints: ['ثبّت p=nullptr والبيوت الثلاثة قبل while. في case 1/2/3 انقل الورقة إلى عنوان البيت المختار.', 'case 4 يفحص p != nullptr ويطبع «القيمة: » وإلا «الورقة فارغة، لا أفتح شيئاً». case 5 يفحص قبل قراءة value.', 'التغيير الوحيد داخل case 5 هو *p = value;. ضع break في كل case، وdefault: throw "اختيار غير موجود";.', 'جرّب 3 ثم 5 ثم 5 ثم 2 ثم 4 ثم 3 ثم 4 ثم 6: يعرض 20 ثم 5، وهذا يثبت تغير c عبر الورقة.'],
    }),

    bonusScene('pointers-bonus', 'المكافأة المخفية: صندوق يُنشأ ويُحذف', bonusCode, 'pointers-closing'),
    closingScene('pointers-closing', [
      'pointer-declaration', 'pointer-dereference-write', 'pointer-retarget',
      'pointer-array-element', 'nullptr-guard', 'pointers-project',
    ]),
  ],
});
