import type { Challenge } from '../../../types/scene';
import { bonusScene, bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const helloCode = cpp(`
    sayHello();
    sayHello();
    sayHello();
`, '',).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nvoid sayHello() {\n    cout << "أهلاً بك في عالم البرمجة!" << endl;\n}\n\nint main()');
const starsCode = cpp(`
    printStars();
    printStars();
    printStars();
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nvoid printStars() {\n    cout << "*****" << endl;\n}\n\nint main()');
const framesCode = cpp(`
    printFrame(5);
    printFrame(12);
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nvoid printFrame(int width) {\n    for (int i = 1; i <= width; i++) cout << "=";\n    cout << endl;\n}\n\nint main()');
const greetCode = cpp(`
    string name;
    cout << "ما اسمك؟ ";
    cin >> name;
    greet(name);
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nvoid greet(string name) {\n    cout << "أهلاً يا " << name << endl;\n}\n\nint main()');
const doubleCode = cpp(`
    int n;
    cout << "اكتب رقماً: ";
    cin >> n;
    cout << "الضعف: " << doubleIt(n) << endl;
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nint doubleIt(int x) {\n    return x * 2;\n}\n\nint main()');
const areaCode = cpp(`
    int w;
    int h;
    cout << "كم العرض؟ ";
    cin >> w;
    cout << "كم الارتفاع؟ ";
    cin >> h;
    cout << "المساحة: " << area(w, h) << endl;
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nint area(int w, int h) {\n    return w * h;\n}\n\nint main()');
const maxCode = cpp(`
    int a;
    int b;
    cin >> a >> b;
    cout << maxOf(a, b) << endl;
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\nint maxOf(int a, int b) {\n    if (a > b) return a;\n    return b;\n}\n\nint main()');
const cafeCode = cpp(`
    int cups;
    int cakes;
    cin >> cups >> cakes;
    double coffeeTotal = total(2.75, cups);
    double cakeTotal = total(4.5, cakes);
    cout << coffeeTotal << endl;
    cout << cakeTotal << endl;
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\ndouble total(double price, int qty) {\n    return price * qty;\n}\n\nint main()');
const changeCode = cpp(`
    double sum;
    double paid;
    cin >> sum >> paid;
    cout << change(sum, paid) << endl;
`).replace('using namespace std;\n\nint main()', 'using namespace std;\n\ndouble change(double sum, double paid) {\n    return paid - sum;\n}\n\nint main()');
const rectangleCode = cpp(`
    int w;
    int h;
    cout << "كم العرض؟ ";
    cin >> w;
    cout << "كم الارتفاع؟ ";
    cin >> h;
    printFrame(w);
    cout << "المستطيل " << w << " × " << h << endl;
    cout << "المساحة: " << area(w, h) << endl;
    printFrame(w);
`).replace('using namespace std;\n\nint main()', `using namespace std;

void printFrame(int n) {
    for (int i = 1; i <= n; i++) cout << "=";
    cout << endl;
}

int area(int w, int h) {
    return w * h;
}

int main()`);

export const functionsChallenge: Challenge = challengeBase(
  'functions', 7, 'اخترع أمرك', 'الدوال',
  'اكتب الخطوات مرة ونعطيها اسماً، ثم نناديها ونمرر لها قيماً ونستقبل جوابها.',
  [
    explanationScene('welcome', 'اخترع أمرك', [
      'حين تقول لهاتفك «شغّل الموسيقى» لا تشرح الخطوات من جديد؛ الأمر جاهز باسم. اليوم تخترع أوامرك أنت.',
      'الدالة وصفة مكتوبة مرة. نكتبها فوق main ثم ننادي اسمها مع قوسين.',
      'في النهاية تبني بطاقة مستطيل من أمرين: واحد يرسم الإطار وواحد يحسب المساحة.',
    ], 'stations', 'functions-anatomy', undefined, {
      output: 'كم العرض؟ 6\nكم الارتفاع؟ 4\n======\nالمستطيل 6 × 4\nالمساحة: 24\n======',
      label: 'هذا ما ستصنعه اليوم',
    }),
    explanationScene('functions-anatomy', 'الوصفة والنداء', [
      'التعريف يبدأ بـ void ثم الاسم ثم () ثم { }. كلمة void تعني أن الوصفة تعمل ولا تعيد جواباً.',
      'كتابة الوصفة لا تطبخها! نحتاج نداء مثل printFrame(); داخل main، وتُكتب الوصفة قبل main ليعرفها الكمبيوتر.',
      'فائدتها أن نغيّر مكاناً واحداً فتتغير كل النداءات، بدلاً من نسخ الأسطر في ست بطاقات.',
    ], 'function_flow', 'functions-hello', 'fn-definition'),
    ...taskScenes({
      id: 'functions-hello', title: 'ناديها ثلاث مرات', next: 'functions-stars', concept: 'function-call',
      intro: 'الوصفة sayHello مكتوبة. اجعلها تظهر ثلاث مرات بثلاثة نداءات، لا بثلاثة أسطر طباعة منسوخة.',
      task: 'اكتب sayHello(); ثلاث مرات داخل main.',
      starter: helloCode.replace('    sayHello();\n    sayHello();\n    sayHello();', '    // ناد الدالة ثلاث مرات'),
      reference: helloCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: 'أهلاً بك في عالم البرمجة!', to: 'أهلاً بك في CodePlay!' }] }],
      checks: [structure('function', { name: 'sayHello', beforeMain: true }), structure('call', { name: 'sayHello', minimum: 3 })],
      hints: ['الوصفة موجودة، لكن لا أحد طلبها.', 'النداء هو الاسم مع قوسين وفاصلة منقوطة.', 'اكتب sayHello(); لا sayHello;.', 'كرر النداء ثلاث مرات ولا تنسخ cout.'],
    }),
    ...taskScenes({
      id: 'functions-stars', title: 'صف النجوم', next: 'functions-frame', concept: 'function-define',
      intro: 'الآن اكتب الوصفة بنفسك فوق main، ثم نادها ثلاث مرات.',
      task: 'عرّف void printStars() تطبع *****، واستدعها ثلاث مرات.',
      starter: cpp('    // عرّف الدالة فوق main، ثم نادها ثلاث مرات هنا'),
      reference: starsCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: '*****', to: '=====' }] }],
      checks: [structure('function', { name: 'printStars', beforeMain: true, returnsValue: false }), structure('call', { name: 'printStars', minimum: 3 })],
      hints: ['الصف هو ما نكتبه مرة واحدة داخل الدالة.', 'التعريف فوق main: void printStars() { }.', 'ضع cout << "*****" << endl; داخلها.', 'في main ثلاثة نداءات printStars();.'],
    }),
    ...taskScenes({
      id: 'functions-frame', title: 'إطار بقيمتين', next: 'functions-greet', concept: 'function-parameters',
      intro: 'الدالة لا ترى صناديق main، لذلك نعطيها العرض بين القوسين. اسم المدخل قد يختلف عن اسم الصندوق الخارجي؛ المهم القيمة.',
      task: 'ناد printFrame مرتين: بعرض 5 ثم بعرض 12.',
      starter: framesCode.replace('    printFrame(5);\n    printFrame(12);', '    // نداءان بقيمتين مختلفتين'),
      reference: framesCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: 'printFrame(5);', to: 'printFrame(3);' }] }],
      checks: [structure('function', { name: 'printFrame', beforeMain: true, parameters: 1 }), structure('call', { name: 'printFrame', minimum: 2 })],
      hints: ['الدالة تنتظر قيمة بين القوسين.', 'اكتب printFrame(5); أولاً.', 'ثم printFrame(12); لا تكتب الإطارين بيدك.', 'القيمة تدخل فتحة int width داخل الدالة.'],
    }),
    ...taskScenes({
      id: 'functions-greet', title: 'ترحيب باسمك', next: 'functions-return', concept: 'function-parameters',
      intro: 'الاسم قيمة من نوع string. تقرأه main ثم تمرره إلى الوصفة، فلا تحتاج greet إلى رؤية صناديقها.',
      task: 'اكتب void greet(string name) تطبع «أهلاً يا ...»، واقرأ اسماً في main ونادها به.',
      starter: cpp('    string name;\n    cout << "ما اسمك؟ ";\n    cin >> name;\n    // عرّف greet فوق main ثم نادها بالاسم'),
      reference: greetCode,
      tests: [{ input: 'Sara\n' }, { input: 'Omar\n', hidden: true }],
      checks: [structure('function', { name: 'greet', beforeMain: true, parameters: 1 }), structure('call', { name: 'greet' })],
      hints: ['القيمة التي تحتاجها الوصفة هي الاسم.', 'اكتب void greet(string name) فوق main.', 'داخلها cout << "أهلاً يا " << name << endl;.', 'في main استدع greet(name); بعد cin.'],
    }),
    explanationScene('functions-return', 'الدالة التي تعيد جواباً', [
      'بعض الدوال مثل الحاسبة: تدخل قيمة ويخرج جواب. نكتب نوع الجواب قبل الاسم ونستعمل return.',
      'return لا تطبع؛ cout << square(5) هي التي تستقبل 25 وتطبعها. وreturn تنهي الدالة، فما بعدها لا ينفذ.',
    ], 'function_flow', 'functions-double', 'fn-return'),
    ...taskScenes({
      id: 'functions-double', title: 'المضاعف', next: 'functions-area', concept: 'function-return',
      intro: 'الدالة doubleIt تأخذ رقماً وتعيد ضعفه. main يستقبل الجواب ويطبعه.',
      task: 'أكمل return داخل doubleIt بحيث تعيد x * 2.',
      starter: doubleCode.replace('    return x * 2;', '    // أعد ضعف الرقم'),
      reference: doubleCode,
      tests: [{ input: '4\n' }, { input: '10\n' }, { input: '0\n', hidden: true }],
      checks: [structure('function', { name: 'doubleIt', beforeMain: true, parameters: 1, returnsValue: true }), structure('return')],
      hints: ['الذي يدخل هو x.', 'الذي يخرج هو ضعفه، وليس طباعته.', 'اكتب return x * 2;.', 'لا تستبدل return بـcout داخل الدالة.'],
    }),
    ...taskScenes({
      id: 'functions-area', title: 'المساحة', next: 'functions-max', concept: 'function-return',
      intro: 'فتحتان بينهما فاصلة: العرض والارتفاع. جواب واحد يخرج بـreturn.',
      task: 'اكتب int area(int w, int h) تعيد المساحة، واطبع area(w, h) في main.',
      starter: cpp('    int w;\n    int h;\n    cout << "كم العرض؟ ";\n    cin >> w;\n    cout << "كم الارتفاع؟ ";\n    cin >> h;\n    // عرّف area فوق main ثم اطبع المساحة بالعنوان المطلوب'),
      reference: areaCode,
      tests: [{ input: '4\n5\n' }, { input: '7\n3\n' }, { input: '10\n10\n', hidden: true }],
      checks: [structure('function', { name: 'area', beforeMain: true, parameters: 2, returnsValue: true }), structure('call', { name: 'area' })],
      hints: ['الدالة تنتظر رقمين.', 'التعريف int area(int w, int h).', 'أعد w * h بـreturn.', 'في main اطبع cout << "المساحة: " << area(w, h) << endl;.'],
    }),
    ...taskScenes({
      id: 'functions-max', title: 'الأكبر', next: 'functions-cafe', optional: true, concept: 'function-return',
      intro: 'الدالة تستطيع أن تقرر بـif ثم تعيد جواباً.',
      task: 'اكتب maxOf تعيد الأكبر بين رقمين، وتعيد أيّهما عند التساوي.',
      starter: cpp('    int a;\n    int b;\n    cin >> a >> b;\n    // عرّف maxOf فوق main ثم اطبع نتيجتها'),
      reference: maxCode,
      tests: [{ input: '3\n9\n' }, { input: '8\n2\n' }, { input: '5\n5\n', hidden: true }],
      checks: [structure('function', { name: 'maxOf', beforeMain: true, parameters: 2, returnsValue: true }), structure('if')],
      hints: ['قارن a > b.', 'إن صحت أعد a.', 'وإلا أعد b؛ التساوي يدخل الإعادة الثانية.', 'لا تطبع داخل maxOf، بل أعد القيمة.'],
    }),
    ...taskScenes({
      id: 'functions-cafe', title: 'العودة إلى المقهى', next: 'functions-change', concept: 'function-reuse',
      intro: 'السعر × العدد حساب واحد يتكرر للقهوة والكعك. وصفة total تجعلنا نكتبه مرة ونناديها مرتين.',
      task: 'استعمل total(2.75, cups) وtotal(4.5, cakes) لحساب السعرين وطباعتهما.',
      starter: cafeCode.replace('    double coffeeTotal = total(2.75, cups);\n    double cakeTotal = total(4.5, cakes);', '    // احسب coffeeTotal وcakeTotal بنداء الدالة'),
      reference: cafeCode,
      tests: [{ input: '3\n2\n' }, { input: '1\n4\n', hidden: true }],
      checks: [structure('function', { name: 'total', beforeMain: true, parameters: 2, returnsValue: true }), structure('call', { name: 'total', minimum: 2 })],
      hints: ['الدالة تعرف price وqty.', 'القهوة total(2.75, cups).', 'الكعك total(4.5, cakes).', 'لا تكرر price * qty داخل main.'],
    }),
    ...taskScenes({
      id: 'functions-change', title: 'الباقي بدالة', next: 'functions-bug', optional: true, concept: 'function-return',
      intro: 'الدالة تأخذ المجموع والمدفوع وتعيد الباقي.',
      task: 'اكتب double change(double sum, double paid) واستعملها.',
      starter: cpp('    double sum;\n    double paid;\n    cin >> sum >> paid;\n    // عرّف change فوق main واطبع جوابها'),
      reference: changeCode,
      tests: [{ input: '17.25\n20\n' }, { input: '10\n10\n' }, { input: '8.25\n10\n', hidden: true }],
      checks: [structure('function', { name: 'change', beforeMain: true, parameters: 2, returnsValue: true })],
      hints: ['المدفوع نطرح منه المجموع.', 'التعريف يبدأ double change(double sum, double paid).', 'return paid - sum;.', 'اطبع change(sum, paid) في main.'],
    }),
    bugScene('functions-bug', 'FN3', 'functions-project'),
    ...taskScenes({
      id: 'functions-project', title: 'مشروع: بطاقة المستطيل', next: 'functions-bonus', concept: 'functions-project',
      intro: 'أمران من صنعك: printFrame يرسم بأي عرض وarea تحسب بأي ضلعين.',
      task: 'اقرأ w وh، واطبع إطاراً بعرض w ثم «المستطيل w × h» و«المساحة: » ثم المساحة، وأعد الإطار.',
      starter: cpp('    int w;\n    int h;\n    cout << "كم العرض؟ ";\n    cin >> w;\n    cout << "كم الارتفاع؟ ";\n    cin >> h;\n    // عرّف printFrame وarea فوق main، ثم استعملهما'),
      reference: rectangleCode,
      target: 'كم العرض؟ 6\nكم الارتفاع؟ 4\n======\nالمستطيل 6 × 4\nالمساحة: 24\n======',
      tests: [{ input: '6\n4\n' }, { input: '3\n5\n' }, { input: '10\n2\n', hidden: true }],
      checks: [structure('function', { name: 'printFrame', beforeMain: true, parameters: 1 }), structure('function', { name: 'area', beforeMain: true, parameters: 2, returnsValue: true }), structure('call', { name: 'printFrame', minimum: 2 }), structure('call', { name: 'area' })],
      hints: ['أنشئ printFrame وarea قبل main.', 'printFrame تدور for حتى n.', 'area تعيد w * h ولا تطبع.', 'ناد printFrame(w) مرتين واطبع area(w, h).'],
    }),
    bonusScene('functions-bonus', 'المكافأة: القطار ذو العربات', cpp(`
    int scores[5];
    for (int i = 0; i < 5; i++) {
        cout << "درجة " << i + 1 << ": ";
        cin >> scores[i];
    }
    cout << "من الآخر إلى الأول: ";
    for (int i = 4; i >= 0; i--) cout << scores[i] << " ";
    cout << endl;
`), 'functions-closing', '80\n90\n70\n100\n60\n'),
    closingScene('functions-closing', ['function-define', 'function-call', 'function-parameters', 'function-return', 'functions-project']),
  ],
);
