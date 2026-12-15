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

/** عرض تنفيذي حقيقي: لا هدفاً ثابتاً ولا مقارنة مخرجات ولا إخفاء للمحرر. */
function teacherScene(options: TeacherSceneOptions): Scene {
  const steps: SceneStep[] = [
    ...options.messages.map((say): SceneStep => ({ say })),
    { set_editable: false },
    { teacher_demo: { code: options.code } },
    ...(options.questionId ? [{ quick_check: { question_id: options.questionId } } as SceneStep] : []),
    { wait_for: { event: 'next' } },
    { goto: { scene_id: options.next } },
  ];
  return { id: options.id, title: options.title, steps };
}

/** كل مهمة، إلزامية أو اختيارية، تمنح درجتين عند نجاحها. */
function gradedTask(options: Parameters<typeof taskScenes>[0]): Scene[] {
  return taskScenes(options).map((scene) => {
    if (scene.id !== `${options.id}-success`) return scene;
    const steps = [...scene.steps];
    const gotoIndex = steps.findIndex((step) => 'goto' in step);
    steps.splice(gotoIndex < 0 ? steps.length : gotoIndex, 0, { award_stars: { count: 2 } });
    return { ...scene, steps };
  });
}

const copyDemoCode = withDefinitions(cpp(`
    int score = 5;
    cout << "قبل: " << score << endl;
    addTenCopy(score);
    cout << "بعد: " << score << endl;
`), `
void addTenCopy(int n) {
    n = n + 10;
    cout << "داخل النسخة: " << n << endl;
}
`);

const addTenCode = withDefinitions(cpp(`
    int score = 5;
    cout << "قبل: " << score << endl;
    addTen(score);
    cout << "بعد: " << score << endl;
`), `
void addTen(int& n) {
    n = n + 10;
}
`);

const resetScoreCode = withDefinitions(cpp(`
    int score = 85;
    cout << "قبل: " << score << endl;
    resetScore(score);
    cout << "بعد: " << score << endl;
`), `
void resetScore(int& score) {
    score = 0;
}
`);

const boostCode = withDefinitions(cpp(`
    int power = 3;
    boost(power);
    cout << "بعد الأولى: " << power << endl;
    boost(power);
    cout << "بعد الثانية: " << power << endl;
`), `
void boost(int& n) {
    n = n * 2 + 1;
}
`);

const swapDefinitions = `
void swapNums(int& a, int& b) {
    int temp = a;
    a = b;
    b = temp;
}
`;

const swapCode = withDefinitions(cpp(`
    int first = 5;
    int second = 9;
    cout << "قبل: " << first << " " << second << endl;
    swapNums(first, second);
    cout << "بعد: " << first << " " << second << endl;
`), swapDefinitions);

const bugDemoCode = withDefinitions(cpp(`
    int x = 3;
    int y = 8;
    swapNums(x, y);
    cout << x << " " << y << endl;
`), swapDefinitions);

const sortTwoCode = withDefinitions(cpp(`
    int a = 9;
    int b = 3;
    sortTwo(a, b);
    cout << a << " " << b << endl;
`), `
void sortTwo(int& a, int& b) {
    if (a > b) {
        int temp = a;
        a = b;
        b = temp;
    }
}
`);

const sortThreeCode = withDefinitions(cpp(`
    int a = 3;
    int b = 1;
    int c = 2;
    sortThree(a, b, c);
    cout << a << " " << b << " " << c << endl;
`), `
void sortTwo(int& a, int& b) {
    if (a > b) {
        int temp = a;
        a = b;
        b = temp;
    }
}

void sortThree(int& a, int& b, int& c) {
    sortTwo(a, b);
    sortTwo(b, c);
    sortTwo(a, b);
}
`);

const readTwoCode = withDefinitions(cpp(`
    int first = 0;
    int second = 0;
    readTwo(first, second);
    cout << first << " " << second << endl;
`), `
void readTwo(int& first, int& second) {
    cin >> first >> second;
}
`);

const personDefinition = `
struct Person {
    string name;
    int age;
};
`;

const readPersonCode = withDefinitions(cpp(`
    Person person = {"", 0};
    readPerson(person);
    cout << person.name << " " << person.age << endl;
`), `${personDefinition}

void readPerson(Person& person) {
    cin >> person.name >> person.age;
}
`);

const roomDefinition = `
struct Room {
    int width;
    int height;
};
`;

const readRoomCode = withDefinitions(cpp(`
    Room room = {0, 0};
    readRoom(room);
    cout << room.width * room.height << endl;
`), `${roomDefinition}

void readRoom(Room& room) {
    cin >> room.width >> room.height;
}
`);

const statsCode = withDefinitions(cpp(`
    int a;
    int b;
    int sum = 0;
    int diff = 0;
    cin >> a >> b;
    stats(a, b, sum, diff);
    cout << sum << " " << diff << endl;
`), `
void stats(int a, int b, int& sum, int& diff) {
    sum = a + b;
    if (a >= b) {
        diff = a - b;
    } else {
        diff = b - a;
    }
}
`);

const playerDefinition = `
struct Player {
    string name;
    double score;
};
`;

const playerCode = withDefinitions(cpp(`
    Player player;
    double points;
    cin >> player.name >> player.score >> points;
    addPoints(player, points);
    cout << player.name << " " << player.score << endl;
`), `${playerDefinition}

void addPoints(Player& player, double points) {
    player.score = player.score + points;
}
`);

const copyChoiceCode = withDefinitions(cpp(`
    int score;
    cin >> score;
    showScore(score);
    addBonus(score);
    showScore(score);
`), `
void showScore(int score) {
    cout << score << endl;
}

void addBonus(int& score) {
    score = score + 5;
}
`);

const projectDefinitions = `
void show(int x, int y) {
    cout << "x = " << x << ", y = " << y << endl;
}

void addOne(int& n) {
    n = n + 1;
}

void resetBoth(int& a, int& b) {
    a = 0;
    b = 0;
}

void swapNums(int& a, int& b) {
    int temp = a;
    a = b;
    b = temp;
}

void readTwo(int& a, int& b) {
    cout << "اكتب الأول: ";
    cin >> a;
    cout << "اكتب الثاني: ";
    cin >> b;
}
`;

const projectBody = `
    int x = 5;
    int y = 9;
    int choice = 0;
    while (choice != 5) {
        show(x, y);
        cout << "1) زِد x  2) بدّل  3) صفّر  4) اقرأ جديدين  5) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            switch (choice) {
                case 1:
                    addOne(x);
                    break;
                case 2:
                    swapNums(x, y);
                    break;
                case 3:
                    resetBoth(x, y);
                    break;
                case 4:
                    readTwo(x, y);
                    break;
                case 5:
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

const projectCode = withDefinitions(cpp(projectBody), projectDefinitions);
const projectDemoCode = projectCode;

const projectStarter = withDefinitions(cpp(`
    int x = 5;
    int y = 9;
    int choice = 0;
    while (choice != 5) {
        show(x, y);
        cout << "1) زِد x  2) بدّل  3) صفّر  4) اقرأ جديدين  5) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            switch (choice) {
                // 1: addOne، و2: swapNums، و3: resetBoth، و4: readTwo
                // 5: اطبع «إلى اللقاء!»، وضع break في كل case
                // default: ارمِ "اختيار غير موجود"
            }
        } catch (const char* msg) {
            cout << "تنبيه: " << msg << endl;
        }
    }
`), `
void show(int x, int y) {
    // اطبع x وy بالصيغة: x = 5, y = 9
}

void addOne(int& n) {
    // زد n واحداً
}

void resetBoth(int& a, int& b) {
    // اجعل الصندوقين صفرين
}

void swapNums(int& a, int& b) {
    // بدّل القيمتين بمتغير temp
}

void readTwo(int& a, int& b) {
    // اقرأ الصندوقين من cin
}
`);

const rotateCode = withDefinitions(cpp(`
    int a;
    int b;
    int c;
    cin >> a >> b >> c;
    rotate(a, b, c);
    cout << a << " " << b << " " << c << endl;
`), `
void rotate(int& a, int& b, int& c) {
    int temp = a;
    a = b;
    b = c;
    c = temp;
}
`);

const minMaxCode = withDefinitions(cpp(`
    int a;
    int b;
    int smaller = 0;
    int bigger = 0;
    cin >> a >> b;
    minMax(a, b, smaller, bigger);
    cout << smaller << " " << bigger << endl;
`), `
void minMax(int a, int b, int& smaller, int& bigger) {
    if (a <= b) {
        smaller = a;
        bigger = b;
    } else {
        smaller = b;
        bigger = a;
    }
}
`);

const pointerBonusCode = cpp(`
    int letters = 42;
    int* key = &letters;
    cout << "المؤشر يفتح الصندوق: " << *key << endl;
`);

export const referencesChallenge: Challenge = advancedChallenge({
  id: 'references',
  number: 18,
  title: 'ساعي البريد',
  shortTitle: 'المراجع &',
  description: 'مرّر مفتاح الصندوق نفسه بـint& بدل صورة عنه، وبدّل الرسائل والسجلات ثم ابنِ صندوق بريد يحتفظ بحالته بين العمليات.',
  scenes: [
    explanationScene('welcome', 'ساعي البريد', [
      'لكل صندوق بريد صورة ومفتاح. الصورة تُظهر الشكل، أما المفتاح فيفتح الصندوق الأصلي ويغيّر ما فيه.',
      'اليوم نرسل مفتاح المتغير إلى الدالة بعلامة &، ثم نبني صندوق بريد يتذكر x وy بين اختيارات القائمة.',
    ], 'reference_flow', 'references-copy-demo'),

    teacherScene({
      id: 'references-copy-demo', title: 'دالة تغيّر الصورة لا الأصل', code: copyDemoCode, next: 'references-analogy', questionId: 'rf-copy-output',
      messages: ['شاهد التنفيذ الحقيقي: تصبح النسخة 15 داخل الدالة، بينما يبقى score في main كما هو 5.'],
    }),

    explanationScene('references-analogy', 'الصورة أم المفتاح؟', [
      'المعامل int n صورة مستقلة؛ تعديلها لا يغيّر متغير main. المعامل int& n مفتاح للصندوق الأصلي، ولذلك يظهر التعديل بعد عودة الدالة.',
      'نكتب العلامة في تعريف المعامل: void addTen(int& n). النداء يبقى addTen(score); بلا علامة &.',
    ], 'reference_flow', 'references-add-ten', 'rf-amp-position'),

    ...gradedTask({
      id: 'references-add-ten', title: 'المهمة: عشر رسائل إضافية', next: 'references-reset-score', concept: 'reference-parameter',
      intro: 'اجعل addTen تفتح الصندوق الأصلي. main يطبع score قبل النداء وبعده، لذلك سيظهر أثر المفتاح فوراً.',
      task: 'أكمل void addTen(int& n) بحيث تزيد n عشرة. اترك int& في التعريف والنداء addTen(score) بلا &.',
      starter: addTenCode.replace('    n = n + 10;', '    // زد الصندوق الأصلي عشرة'),
      reference: addTenCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int score = 5;', to: 'int score = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int score = 5;', to: 'int score = -3;' }] },
      ],
      checks: [
        structure('function', { name: 'addTen', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'addTen' }),
        structure('reference-parameter', { functionName: 'addTen', name: 'n' }),
      ],
      hints: ['الصورة int n لا تكفي هنا.', 'اكتب & بجوار نوع المعامل في التعريف: int& n.', 'داخل الدالة نفذ n = n + 10;.', 'النداء addTen(score); لا يحتوي علامة &.'],
    }),

    ...gradedTask({
      id: 'references-reset-score', title: 'المهمة: إعادة العداد', next: 'references-boost', concept: 'reference-reset',
      intro: 'resetScore لا تعيد جواباً بـreturn؛ هي تضع صفراً في الصندوق الذي وصلها مفتاحه.',
      task: 'أكمل resetScore(int& score) لتجعل قيمة score الأصلية صفراً، واترك طباعة main قبل النداء وبعده.',
      starter: resetScoreCode.replace('    score = 0;\n}', '    // صفّر الصندوق الأصلي\n}'),
      reference: resetScoreCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int score = 85;', to: 'int score = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int score = 85;', to: 'int score = 120;' }] },
      ],
      checks: [
        structure('function', { name: 'resetScore', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'resetScore' }),
        structure('reference-parameter', { functionName: 'resetScore', name: 'score' }),
      ],
      hints: ['المعامل يحتاج & في التعريف.', 'الإسناد داخل الدالة يكون إلى score نفسه.', 'اكتب score = 0;.', 'لا تطبع صفراً فقط؛ غيّر المتغير ليطبعه main بعد النداء.'],
    }),

    ...gradedTask({
      id: 'references-boost', title: 'المهمة: شحنتان متتاليتان', next: 'references-swap-demo', concept: 'reference-state',
      intro: 'ستنادي main الدالة مرتين على power نفسه. كل شحنة تحسب ضعف القيمة الحالية ثم تضيف واحداً.',
      task: 'أكمل boost(int& n) بـn = n * 2 + 1. النتيجة تُحفظ في الأصل، لذلك تبدأ الشحنة الثانية من ناتج الأولى.',
      starter: boostCode.replace('    n = n * 2 + 1;', '    // ضعف القيمة الحالية ثم زيادة واحد'),
      reference: boostCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int power = 3;', to: 'int power = 0;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int power = 3;', to: 'int power = 1;' }] },
      ],
      checks: [
        structure('function', { name: 'boost', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'boost', minimum: 2 }),
        structure('reference-parameter', { functionName: 'boost', name: 'n' }),
      ],
      hints: ['الحالة الجديدة تعتمد على n الحالية.', 'اكتب n = n * 2 + 1;.', 'لا تعِد n إلى قيمة البداية في النداء الثاني.', 'وجود int& هو ما ينقل أثر الشحنة الأولى إلى الثانية.'],
    }),

    teacherScene({
      id: 'references-swap-demo', title: 'مفتاحان لتبديل رسالتين', code: swapCode, next: 'references-swap', questionId: 'rf-swap-two-refs',
      messages: ['التبديل يحتاج مفتاحين: a يشير إلى الصندوق الأول وb إلى الثاني، وtemp يحفظ القيمة مؤقتاً حتى لا تضيع.'],
    }),

    ...gradedTask({
      id: 'references-swap', title: 'المهمة: swap بالمفتاحين', next: 'references-sort-two', concept: 'reference-swap',
      intro: 'النداء swapNums(first, second) يرسل الصندوقين. main هو الذي يطبعهما بعد التبديل.',
      task: 'أكمل swapNums(int& a, int& b) باستعمال temp: احفظ a، ثم a = b، ثم b = temp.',
      starter: swapCode.replace('    int temp = a;\n    a = b;\n    b = temp;', '    // احفظ a في temp ثم بدّل القيمتين'),
      reference: swapCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int first = 5;', to: 'int first = 2;' }, { from: 'int second = 9;', to: 'int second = 7;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int first = 5;', to: 'int first = 4;' }, { from: 'int second = 9;', to: 'int second = 4;' }] },
      ],
      checks: [
        structure('function', { name: 'swapNums', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('call', { name: 'swapNums' }),
        structure('reference-parameter', { functionName: 'swapNums', minimum: 2 }),
      ],
      hints: ['كلا المعاملين يحتاج &.', 'ابدأ int temp = a; قبل تغيير a.', 'بعدها a = b; ثم b = temp;.', 'لا تكتب & في swapNums(first, second); داخل main.'],
    }),

    ...gradedTask({
      id: 'references-sort-two', title: 'المهمة: الأصغر أولاً', next: 'references-sort-three', concept: 'reference-sort-two',
      intro: 'sortTwo تبدل فقط عندما يكون a أكبر من b؛ عند الترتيب الصحيح أو التساوي لا تغيّر شيئاً.',
      task: 'أكمل sortTwo(int& a, int& b): إذا كان a > b بدّل القيمتين، ثم اترك main يطبع الأصلين.',
      starter: sortTwoCode.replace('        int temp = a;\n        a = b;\n        b = temp;', '        // بدّل a وb باستعمال temp'),
      reference: sortTwoCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int a = 9;', to: 'int a = 2;' }, { from: 'int b = 3;', to: 'int b = 8;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int a = 9;', to: 'int a = 5;' }, { from: 'int b = 3;', to: 'int b = 5;' }] },
      ],
      checks: [
        structure('function', { name: 'sortTwo', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('call', { name: 'sortTwo' }),
        structure('reference-parameter', { functionName: 'sortTwo', minimum: 2 }),
        structure('if'),
      ],
      hints: ['الشرط a > b يحافظ على التساوي بلا تبديل.', 'ضع temp داخل if.', 'المعاملان int& a وint& b.', 'بعد sortTwo(a, b) اطبع a وb من main.'],
    }),

    ...gradedTask({
      id: 'references-sort-three', title: 'المهمة: ثلاث رسائل مرتبة', next: 'references-return-break', concept: 'reference-sort-three',
      intro: 'بدلاً من نسخ المقارنة، تنادي sortThree الدالة sortTwo ثلاث مرات على أزواج الصناديق.',
      task: 'أكمل sortThree بنداء sortTwo(a, b) ثم sortTwo(b, c) ثم sortTwo(a, b)، مع إبقاء المعاملات الثلاثة مراجع.',
      starter: sortThreeCode.replace('    sortTwo(a, b);\n    sortTwo(b, c);\n    sortTwo(a, b);', '    // ناد sortTwo على الزوجين ثم أعد ترتيب الزوج الأول'),
      reference: sortThreeCode,
      tests: [
        { input: '' },
        { input: '', replacements: [{ from: 'int a = 3;', to: 'int a = 5;' }, { from: 'int b = 1;', to: 'int b = 5;' }, { from: 'int c = 2;', to: 'int c = 1;' }] },
        { input: '', hidden: true, replacements: [{ from: 'int a = 3;', to: 'int a = 1;' }, { from: 'int b = 1;', to: 'int b = 2;' }, { from: 'int c = 2;', to: 'int c = 3;' }] },
      ],
      checks: [
        structure('function', { name: 'sortThree', beforeMain: true, parameters: 3, returnsValue: false }),
        structure('reference-parameter', { functionName: 'sortThree', minimum: 3 }),
        structure('function-calls-function', { functionName: 'sortThree', name: 'sortTwo', minimum: 3 }),
      ],
      hints: ['الترتيب المطلوب: (a,b)، ثم (b,c)، ثم (a,b).', 'كل نداء يغيّر الصندوقين الأصليين.', 'لا تكتب sortThree داخل نفسها؛ المطلوب sortTwo.', 'المعاملات a وb وc كلها تحمل & في التعريف.'],
    }),

    explanationScene('references-return-break', 'استراحة: return ليست مفتاحاً', [
      'خذ نفساً قصيراً. return n; تعيد قيمة منسوخة، وليست اسماً بديلاً يظل مرتبطاً بصندوق main بعد انتهاء الدالة.',
      'المرجع int& يكون في المعامل ويظل الاتصال قائماً طوال النداء؛ بعدها نستعمل متغير main الأصلي كالمعتاد.',
    ], 'function_flow', 'references-read-two-intro', 'rf-return-alias'),

    explanationScene('references-read-two-intro', 'القراءة تملأ الصندوقين', [
      'يمكن للدالة أن تستعمل cin على معاملين مرجعين. ما يقرأه المستخدم يدخل متغيري main مباشرة، ثم يستطيع main طباعتهما.',
    ], 'reference_flow', 'references-read-two', 'rf-readtwo'),

    ...gradedTask({
      id: 'references-read-two', title: 'المهمة: readTwo تملأ الأصلين', next: 'references-struct-intro', concept: 'reference-input',
      intro: 'first وsecond يبدآن صفرين في main. بعد readTwo يجب أن يحملا العددين اللذين كتبهما المستخدم.',
      task: 'أكمل readTwo(int& first, int& second) بقراءة الصندوقين من cin، واترك main يطبعهما بعد النداء.',
      starter: readTwoCode.replace('    cin >> first >> second;', '    // اقرأ العددين داخل المعاملين المرجعين'),
      reference: readTwoCode,
      tests: [{ input: '10\n20\n' }, { input: '-4\n7\n' }, { input: '0\n0\n', hidden: true }],
      checks: [
        structure('function', { name: 'readTwo', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('call', { name: 'readTwo' }),
        structure('reference-parameter', { functionName: 'readTwo', minimum: 2 }),
      ],
      hints: ['cin تحتاج اسمي المعاملين.', 'اكتب cin >> first >> second;.', 'لا تنشئ متغيرين جديدين داخل الدالة.', 'العلامة & في التعريف فقط، لا في النداء.'],
    }),

    explanationScene('references-struct-intro', 'مفتاح لسجل كامل', [
      'يمكن أن يحمل المرجع سجلاً كاملاً: Person& person يفتح name وage معاً، وRoom& room يفتح العرض والارتفاع.',
      'داخل الدالة نستعمل النقطة كالمعتاد: person.name وroom.width؛ الاختلاف أن التعديل يبقى في سجل main.',
    ], 'struct_flow', 'references-read-person', 'rf-player-ref'),

    ...gradedTask({
      id: 'references-read-person', title: 'المهمة: قراءة Person', next: 'references-read-room', concept: 'reference-struct-input',
      intro: 'السجل person في main فارغ. readPerson ستملأ اسمه وعمره عبر مرجع واحد.',
      task: 'أكمل readPerson(Person& person) بقراءة person.name وperson.age، ثم اطبع main السجل الأصلي.',
      starter: readPersonCode.replace('    cin >> person.name >> person.age;', '    // اقرأ الاسم والعمر داخل person'),
      reference: readPersonCode,
      tests: [{ input: 'Sara\n14\n' }, { input: 'Omar\n9\n', hidden: true }],
      checks: [
        structure('function', { name: 'readPerson', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'readPerson' }),
        structure('reference-parameter', { functionName: 'readPerson', name: 'person' }),
      ],
      hints: ['السجل يمر بـPerson& person.', 'الاسم يقرأ في person.name.', 'العمر يقرأ في person.age.', 'اجمع القراءتين في cin واحدة أو اثنتين، ولا تغيّر طباعة main.'],
    }),

    ...gradedTask({
      id: 'references-read-room', title: 'المهمة: مساحة Room', next: 'references-stats', concept: 'reference-room',
      intro: 'readRoom تملأ العرض والارتفاع، لكن حساب المساحة والطباعة يبقيان في main ليتضح أن السجل الأصلي تغيّر.',
      task: 'اقرأ room.width وroom.height داخل readRoom(Room& room). الناتج هو room.width * room.height بعد النداء.',
      starter: readRoomCode.replace('    cin >> room.width >> room.height;', '    // اقرأ العرض والارتفاع داخل room'),
      reference: readRoomCode,
      tests: [{ input: '4\n6\n' }, { input: '1\n1\n' }, { input: '10\n3\n', hidden: true }],
      checks: [
        structure('function', { name: 'readRoom', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'readRoom' }),
        structure('reference-parameter', { functionName: 'readRoom', name: 'room' }),
      ],
      hints: ['Room& room يفتح السجل الأصلي.', 'الحقول هما room.width وroom.height.', 'استعمل cin >> room.width >> room.height;.', 'لا تحسب المساحة داخل الدالة؛ main يطبع حاصل ضرب الحقلين.'],
    }),

    ...gradedTask({
      id: 'references-stats', title: 'المهمة: جوابان عبر مرجعين', next: 'references-player', concept: 'reference-output-parameters',
      intro: 'stats تستقبل a وb بالقيمة، وتكتب المجموع والفرق المطلق في sum وdiff اللذين يخصان main.',
      task: 'أكمل stats(a, b, sum, diff): sum = a + b، وdiff = a - b إن كان a >= b وإلا b - a. اجعل sum وdiff فقط مرجعين.',
      starter: statsCode.replace('    sum = a + b;\n    if (a >= b) {\n        diff = a - b;\n    } else {\n        diff = b - a;\n    }', '    // احسب sum ثم احسب الفرق المطلق في diff'),
      reference: statsCode,
      tests: [{ input: '7\n3\n' }, { input: '2\n9\n' }, { input: '5\n5\n', hidden: true }],
      checks: [
        structure('function', { name: 'stats', beforeMain: true, parameters: 4, returnsValue: false }),
        structure('call', { name: 'stats' }),
        structure('reference-parameter', { functionName: 'stats', name: 'sum' }),
        structure('reference-parameter', { functionName: 'stats', name: 'diff' }),
        structure('if'),
        structure('else'),
      ],
      hints: ['a وb نسختان للقراءة، أما sum وdiff فمفتاحان.', 'المجموع sum = a + b;.', 'استعمل if (a >= b) للفرق a - b.', 'في else استعمل b - a حتى يكون الفرق موجباً أو صفراً.'],
    }),

    ...gradedTask({
      id: 'references-player', title: 'المهمة: نقاط Player', next: 'references-choice-intro', concept: 'reference-player',
      intro: 'addPoints تفتح سجل Player الأصلي وتضيف points إلى score. main يطبع الاسم والنقاط بعد النداء.',
      task: 'أكمل addPoints(Player& player, double points) بجمع points في player.score. لا تجعل player نسخة.',
      starter: playerCode.replace('    player.score = player.score + points;', '    // أضف points إلى نقاط player الأصلية'),
      reference: playerCode,
      tests: [{ input: 'Sara\n98.5\n1.5\n' }, { input: 'Omar\n80\n10\n' }, { input: 'Lina\n91.5\n0\n', hidden: true }],
      checks: [
        structure('function', { name: 'addPoints', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('call', { name: 'addPoints' }),
        structure('reference-parameter', { functionName: 'addPoints', name: 'player' }),
      ],
      hints: ['المرجع هو Player& player، أما points فقيمة double.', 'اكتب player.score = player.score + points;.', 'النقطة تسبق score كما في مهام struct.', 'اطبع player من main بعد addPoints، لا نسخة داخل الدالة.'],
    }),

    explanationScene('references-choice-intro', 'اختر النسخة أو المفتاح', [
      'للقراءة فقط تكفي نسخة مثل int score؛ أما عندما يجب أن يتغير أصل main فنحتاج int& score. هذه المهمة اختيارية وتجمع القرارين في برنامج صغير.',
    ], 'reference_flow', 'references-choice', 'rf-read-copy'),

    ...gradedTask({
      id: 'references-choice', title: 'اختياري: نسخة للعرض ومرجع للزيادة', next: 'references-bug-demo', optional: true, concept: 'reference-choice',
      intro: 'showScore تقرأ فقط فتستقبل نسخة. addBonus تزيد الأصل خمساً فتستقبل مرجعاً. ستظهر القيمة قبل الزيادة وبعدها بنداءي showScore.',
      task: 'أكمل showScore وaddBonus مع إبقاء التوقيعين: int score للعرض وint& score للزيادة بخمس.',
      starter: copyChoiceCode.replace('    cout << score << endl;', '    // اطبع النسخة المقروءة').replace('    score = score + 5;', '    // زد الأصل خمساً'),
      reference: copyChoiceCode,
      tests: [{ input: '7\n' }, { input: '0\n' }, { input: '-2\n', hidden: true }],
      checks: [
        structure('function', { name: 'showScore', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function', { name: 'addBonus', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('reference-parameter', { functionName: 'addBonus', name: 'score' }),
        structure('function-calls-function', { functionName: 'main', name: 'showScore', inMain: true, minimum: 2 }),
      ],
      hints: ['showScore لا تحتاج & لأنها لا تعدل.', 'addBonus تحتاج int& score.', 'داخل addBonus اكتب score = score + 5;.', 'استعمل showScore(score) قبل addBonus وبعدها.'],
    }),

    teacherScene({
      id: 'references-bug-demo', title: 'قبل المطاردة: النداء بلا علامة', code: bugDemoCode, next: 'references-bug',
      messages: ['هذا تنفيذ سليم: التعريف يحمل int& a وint& b، والنداء swapNums(x, y) بلا &. في RF1 سترى علامات زائدة في النداء تمنع الترجمة.'],
    }),
    bugScene('references-bug', 'RF1', 'references-project-demo'),

    teacherScene({
      id: 'references-project-demo', title: 'عرض مشروع صندوق البريد', code: projectDemoCode, next: 'references-project',
      messages: ['جرّب 1 ثم 5 أولاً، ثم أعد العرض واكتب 1 ثم 1 ثم 2 ثم 5. سترى show تعرض الأصل في main قبل كل قائمة، وreadTwo تقرأ في الصندوقين عند اختيار 4.'],
    }),

    ...gradedTask({
      id: 'references-project', title: 'مشروع: صندوق البريد', next: 'references-rotate', concept: 'references-project',
      intro: 'x = 5 وy = 9 خارج while. القائمة تزيد x أو تبدل أو تصفّر أو تقرأ قيمتين، ثم show تعرض الحالة. الاختيار 5 يغلق الصندوق.',
      task: 'أكمل show(int,int) بالقيمة وaddOne/resetBoth/swapNums/readTwo بالمراجع. استعمل while (choice != 5) وswitch مع break في كل case، وdefault يرمي "اختيار غير موجود" داخل try/catch. أبقِ الحالة بين العمليات.',
      starter: projectStarter,
      reference: projectCode,
      tests: [
        { input: '1\n5\n' },
        { input: '2\n5\n' },
        { input: '3\n5\n' },
        { input: '4\n7\n2\n5\n' },
        { input: '1\n1\n2\n5\n' },
        { input: '9\n5\n' },
        { input: '5\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'show', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function', { name: 'addOne', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function', { name: 'resetBoth', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function', { name: 'swapNums', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function', { name: 'readTwo', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('reference-parameter', { functionName: 'addOne', name: 'n' }),
        structure('reference-parameter', { functionName: 'resetBoth', minimum: 2 }),
        structure('reference-parameter', { functionName: 'swapNums', minimum: 2 }),
        structure('reference-parameter', { functionName: 'readTwo', minimum: 2 }),
        structure('function-calls-function', { functionName: 'main', name: 'show', inMain: true }),
        structure('while'),
        structure('cin-in-loop'),
        structure('variable-outside-loop', { name: 'x' }),
        structure('variable-outside-loop', { name: 'y' }),
        structure('try', { inMain: true, insideLoop: true }),
        structure('catch', { inMain: true, insideLoop: true }),
        { type: 'code_contains', value: 'catch (const char*' },
        { type: 'code_contains', value: 'switch (choice)' },
        { type: 'code_contains', value: 'break;' },
        { type: 'code_contains', value: 'default:' },
      ],
      hints: ['show نسخة للقراءة، وبقية الدوال التي تملأ أو تغيّر تحتاج &.', 'عرّف x وy قبل while؛ ناد show قبل القائمة، ثم ناد دالة العملية في case وضع break;.', 'case 5 يطبع «إلى اللقاء!» وbreak، وdefault يرمي "اختيار غير موجود" ليلتقطه catch (const char* msg).', 'جرّب 1 ثم 1 ثم 2 ثم 5: يجب أن ترى 7/9 ثم 9/7، وجرّب 9 لرسالة الاختيار غير الموجود.'],
    }),

    ...gradedTask({
      id: 'references-rotate', title: 'اختياري: rotate لثلاث رسائل', next: 'references-min-max', optional: true, concept: 'reference-rotate',
      intro: 'rotate تنقل قيمة a إلى temp، ثم b إلى a، وc إلى b، وtemp إلى c. كل الصناديق أصلية.',
      task: 'أكمل rotate(int& a, int& b, int& c) لتتحول (a,b,c) من (1,2,3) إلى (2,3,1).',
      starter: rotateCode.replace('    int temp = a;\n    a = b;\n    b = c;\n    c = temp;', '    // أدر القيم الثلاث إلى اليسار'),
      reference: rotateCode,
      tests: [{ input: '1\n2\n3\n' }, { input: '5\n5\n1\n' }, { input: '0\n-1\n2\n', hidden: true }],
      checks: [
        structure('function', { name: 'rotate', beforeMain: true, parameters: 3, returnsValue: false }),
        structure('call', { name: 'rotate' }),
        structure('reference-parameter', { functionName: 'rotate', minimum: 3 }),
      ],
      hints: ['احفظ a قبل أول إسناد.', 'الإسنادات: a = b ثم b = c.', 'أخيراً c = temp.', 'التعريف يحتاج ثلاث علامات &: واحدة لكل معامل.'],
    }),

    ...gradedTask({
      id: 'references-min-max', title: 'اختياري: minMax بجوابين', next: 'references-bonus', optional: true, concept: 'reference-min-max',
      intro: 'minMax تقرأ a وb بالقيمة، وتعيد الأصغر والأكبر عبر smaller وbigger المرجعين.',
      task: 'إذا كان a <= b اجعل smaller = a وbigger = b، وإلا اعكسهما. اترك main يطبع المرجعين بعد النداء.',
      starter: minMaxCode.replace('        smaller = a;\n        bigger = b;\n    } else {\n        smaller = b;\n        bigger = a;', '        // smaller يأخذ a وbigger يأخذ b\n    } else {\n        // اعكس الإسنادين هنا'),
      reference: minMaxCode,
      tests: [{ input: '8\n2\n' }, { input: '4\n4\n' }, { input: '-1\n6\n', hidden: true }],
      checks: [
        structure('function', { name: 'minMax', beforeMain: true, parameters: 4, returnsValue: false }),
        structure('call', { name: 'minMax' }),
        structure('reference-parameter', { functionName: 'minMax', name: 'smaller' }),
        structure('reference-parameter', { functionName: 'minMax', name: 'bigger' }),
        structure('if'),
        structure('else'),
      ],
      hints: ['a وb بالقيمة، وsmaller وbigger بالمرجع.', 'استعمل <= حتى يبقى التعادل صحيحاً.', 'الفرع الأول smaller = a وbigger = b.', 'في else ضع b في smaller وa في bigger.'],
    }),

    bonusScene('references-bonus', 'المكافأة المخفية: مؤشر على الصندوق', pointerBonusCode, 'references-closing'),
    closingScene('references-closing', ['reference-parameter', 'reference-swap', 'reference-input', 'reference-player', 'references-project']),
  ],
});
