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

/**
 * These two fields are consumed by the deterministic random executor.  They
 * stay on the test objects (rather than replacing rand() in the source), so
 * the student and the reference see exactly the same sequence.
 */
type RandomMutationTest = Omit<MutationTest, 'replacements'> & {
  randomValues: number[];
  timeValue?: number;
};

function deterministicTests(tests: RandomMutationTest[]): MutationTest[] {
  return tests;
}

function randomCpp(body: string): string {
  return cpp(body, '#include <cstdlib>\n#include <ctime>\n');
}

const diceCode = randomCpp(`
    int dice = rand() % 6 + 1;
    cout << dice << endl;
`);

const twoDiceCode = randomCpp(`
    srand(time(0));
    int first = rand() % 6 + 1;
    int second = rand() % 6 + 1;
    cout << first << " " << second << " " << first + second << endl;
`);

const coinCode = randomCpp(`
    srand(time(0));
    int coin = rand() % 2;
    if (coin == 1) {
        cout << "كتابة" << endl;
    } else {
        cout << "صورة" << endl;
    }
`);

const moduloCode = randomCpp(`
    srand(time(0));
    int n;
    cin >> n;
    int value = rand() % n + 1;
    cout << value << endl;
`);

const rangeCode = randomCpp(`
    srand(time(0));
    int lo;
    int hi;
    cin >> lo >> hi;
    int value = lo + rand() % (hi - lo + 1);
    cout << value << endl;
`);

const fiveRollsCode = randomCpp(`
    srand(time(0));
    for (int i = 0; i < 5; i++) {
        int dice = rand() % 6 + 1;
        cout << dice;
        if (i < 4) {
            cout << " ";
        }
    }
    cout << endl;
`);

const shuffleCode = randomCpp(`
    srand(time(0));
    int numbers[4] = {1, 2, 3, 4};
    for (int i = 3; i > 0; i--) {
        int j = rand() % (i + 1);
        int temporary = numbers[i];
        numbers[i] = numbers[j];
        numbers[j] = temporary;
    }
    for (int i = 0; i < 4; i++) {
        cout << numbers[i];
        if (i < 3) {
            cout << " ";
        }
    }
    cout << endl;
`);

const arrayCountCode = randomCpp(`
    srand(time(0));
    int counts[7] = {};
    for (int i = 0; i < 6; i++) {
        int dice = rand() % 6 + 1;
        counts[dice] = counts[dice] + 1;
    }
    for (int face = 1; face <= 6; face++) {
        cout << face << ": " << counts[face] << endl;
    }
`);

const guessCode = randomCpp(`
    srand(time(0));
    int secret = rand() % 100 + 1;
    int guess = 0;
    int attempts = 0;
    while (guess != secret) {
        cout << "خمّن: ";
        cin >> guess;
        attempts = attempts + 1;
        if (guess > secret) {
            cout << "رقمك كبير، جرّب أصغر" << endl;
        } else if (guess < secret) {
            cout << "رقمك صغير، جرّب أكبر" << endl;
        }
    }
    cout << "أحسنت! خمّنت الرقم بعد " << attempts << " محاولات" << endl;
`);

const projectCode = randomCpp(`
    srand(time(0));
    int secret = rand() % 100 + 1;
    int guess = 0;
    int attempts = 0;
    cout << "خمّنت رقماً من 1 إلى 100" << endl;
    while (guess != secret) {
        cout << "خمّن: ";
        cin >> guess;
        attempts = attempts + 1;
        if (guess > secret) {
            cout << "رقمك كبير، جرّب أصغر" << endl;
        } else if (guess < secret) {
            cout << "رقمك صغير، جرّب أكبر" << endl;
        }
    }
    cout << "أحسنت! خمّنت الرقم بعد " << attempts << " محاولات" << endl;
    if (attempts <= 7) {
        cout << "ممتاز! أنت تفكر مثل المبرمجين" << endl;
    } else {
        cout << "أحسنت! في المرة القادمة ستكون أسرع" << endl;
    }
`);

const diceTests = deterministicTests([
  { input: '', randomValues: [13] },
  { input: '', randomValues: [5] },
  { input: '', randomValues: [0], hidden: true },
]);
const twoDiceTests = deterministicTests([
  { input: '', randomValues: [13, 5], timeValue: 1700000000 },
  { input: '', randomValues: [0, 0], timeValue: 1700000001 },
  { input: '', randomValues: [4, 9], timeValue: 1700000002, hidden: true },
]);
const coinTests = deterministicTests([
  { input: '', randomValues: [3], timeValue: 1700000000 },
  { input: '', randomValues: [4], timeValue: 1700000001 },
  { input: '', randomValues: [0], timeValue: 1700000002, hidden: true },
]);
const moduloTests = deterministicTests([
  { input: '10\n', randomValues: [17], timeValue: 1700000000 },
  { input: '5\n', randomValues: [17], timeValue: 1700000001 },
  { input: '1\n', randomValues: [0], timeValue: 1700000002, hidden: true },
]);
const rangeTests = deterministicTests([
  { input: '1\n6\n', randomValues: [13], timeValue: 1700000000 },
  { input: '5\n10\n', randomValues: [13], timeValue: 1700000001 },
  { input: '20\n30\n', randomValues: [7], timeValue: 1700000002, hidden: true },
]);
const fiveRollsTests = deterministicTests([
  { input: '', randomValues: [0, 1, 2, 3, 4], timeValue: 1700000000 },
  { input: '', randomValues: [5, 4, 3, 2, 1], timeValue: 1700000001 },
  { input: '', randomValues: [13, 13, 13, 13, 13], timeValue: 1700000002, hidden: true },
]);
const shuffleTests = deterministicTests([
  { input: '', randomValues: [0, 0, 0], timeValue: 1700000000 },
  { input: '', randomValues: [3, 2, 1], timeValue: 1700000001 },
  { input: '', randomValues: [2, 1, 0], timeValue: 1700000002, hidden: true },
]);
const guessTests = deterministicTests([
  { input: '50\n30\n42\n', randomValues: [41], timeValue: 1700000000 },
  { input: '1\n', randomValues: [0], timeValue: 1700000001 },
  { input: '50\n99\n', randomValues: [98], timeValue: 1700000002, hidden: true },
]);
const arrayCountTests = deterministicTests([
  { input: '', randomValues: [0, 1, 2, 0, 5, 4], timeValue: 1700000000 },
  { input: '', randomValues: [5, 5, 5, 5, 5, 5], timeValue: 1700000001 },
  { input: '', randomValues: [2, 3, 4, 1, 0, 5], timeValue: 1700000002, hidden: true },
]);
const projectTests = deterministicTests([
  { input: '50\n30\n42\n', randomValues: [41], timeValue: 1700000000 },
  { input: '1\n', randomValues: [0], timeValue: 1700000001 },
  {
    input: '10\n20\n30\n40\n50\n60\n70\n80\n99\n',
    randomValues: [98],
    timeValue: 1700000002,
    hidden: true,
  },
]);

const secretBeforeLoop = 'int\\s+secret\\s*=\\s*rand\\s*\\(\\s*\\)\\s*%\\s*100\\s*\\+\\s*1\\s*;[\\s\\S]*while\\s*\\(\\s*guess\\s*!=\\s*secret\\s*\\)';
const attemptsIncrement = 'attempts\\s*(?:=\\s*attempts\\s*\\+\\s*1|\\+\\+)';
const randomDiceExpression = 'rand\\s*\\(\\s*\\)\\s*%\\s*6\\s*\\+\\s*1';
const seedExpression = 'srand\\s*\\(\\s*time\\s*\\(\\s*0\\s*\\)\\s*\\)';

export const randomChallenge: Challenge = {
  ...advancedChallenge({
    id: 'random',
    number: 11,
    title: 'النرد والحظ',
    shortTitle: 'الأرقام العشوائية',
    description: 'نصنع نرداً وعملة ومدى عشوائياً، ثم نبني لعبة تخمين تحسب المحاولات وتكافئ السرعة.',
    scenes: [
      explanationScene('welcome', 'النرد والحظ', [
        'أهلاً بك في لعبة الحظ! هدفنا اليوم أن نصنع لعبة «خمّن» يختار فيها الكمبيوتر رقماً سرياً وتقترب منه بالتلميحات.',
        'سنبدأ بنرد وعملة، ثم نتعلم كيف نجعل العشوائية متنوعة وقابلة للتجربة. في النهاية سيكتب برنامجك «كبير» أو «صغير» ويحسب عدد المحاولات.',
        'لا تكتب الناتج الذي تتوقعه بيدك؛ اكتب القاعدة، ودع rand() تختار القيمة في كل مرة.',
      ], 'stations', 'random-basics', undefined, {
        output: 'خمّنت رقماً من 1 إلى 100\nخمّن: 50\nرقمك كبير، جرّب أصغر\nخمّن: 30\nرقمك صغير، جرّب أكبر\nخمّن: 42\nأحسنت! خمّنت الرقم بعد 3 محاولات\nممتاز! أنت تفكر مثل المبرمجين',
        label: 'هدفك: لعبة خمّن كاملة',
      }),
      explanationScene('random-basics', 'rand والباقي', [
        'rand() تعطينا عدداً صحيحاً عشوائياً كبيراً. لا نحتاج إلى معرفة قيمته الأصلية؛ نحوله بالباقي إلى نطاق صغير.',
        'الباقي % 6 يعطي قيماً من 0 إلى 5. لذلك rand() % 6 + 1 يعطي وجوه النرد من 1 إلى 6، وليس من 0 إلى 5.',
        'القيم العشوائية في الاختبارات مثبتة بالتسلسل حتى نستطيع مقارنة القاعدة، لا حفظ ناتج واحد.',
      ], 'random_flow', 'random-dice', 'rn-rand-plus-one'),
      ...taskScenes({
        id: 'random-dice', title: 'أول رمية نرد', next: 'random-seed', concept: 'rand-modulo',
        intro: 'النرد له ستة وجوه. اكتب التحويل الذي يجعل الباقي من 0 إلى 5 وجهاً من 1 إلى 6.',
        task: 'عرّف dice بقيمة rand() % 6 + 1 ثم اطبعها. لا تثبت الرقم 2 أو أي وجه آخر.',
        starter: randomCpp('    // أنشئ dice من rand() % 6 + 1 ثم اطبعه'),
        reference: diceCode,
        tests: diceTests,
        checks: [{ type: 'code_matches_regex', pattern: randomDiceExpression }],
        hints: ['rand() % 6 تعطي من 0 إلى 5.', 'أضف 1 بعد الباقي لتبدأ من 1.', 'اكتب int dice = rand() % 6 + 1;.', 'اطبع المتغير dice بـcout.'],
        target: '2',
      }),
      explanationScene('random-seed', 'srand والبذرة', [
        'العشوائية في C++ متتابعة من بذرة. srand(time(0)) تزرع بذرة مختلفة مع مرور الوقت، فلا تتكرر اللعبة نفسها في كل تشغيل.',
        'نكتب srand(time(0)) مرة واحدة في بداية main، قبل أول rand(). لا نضعها داخل الحلقة ولا نعيدها بعد كل رمية.',
        'بعد البذرة، كل rand() تسحب القيمة التالية في التسلسل؛ لذلك نردان يحتاجان نداءين لا نداءً واحداً.',
      ], 'random_flow', 'random-two-dice', 'rn-srand-once'),
      ...taskScenes({
        id: 'random-two-dice', title: 'نردان ومجموعهما', next: 'random-coin', concept: 'rand-sequence',
        intro: 'كل نداء rand() يمضي إلى القيمة التالية. ازرع مرة واحدة، ثم خذ وجهين واحسب مجموعهما.',
        task: 'استعمل srand(time(0)) مرة، ثم first وsecond بقيمة rand() % 6 + 1، واطبع الوجهين والمجموع بمسافات.',
        starter: randomCpp('    srand(time(0));\n    // خذ first وsecond من رميتين ثم اطبع الوجهين والمجموع'),
        reference: twoDiceCode,
        tests: twoDiceTests,
        checks: [
          { type: 'code_matches_regex', pattern: seedExpression },
          { type: 'code_matches_regex', pattern: `${randomDiceExpression}[\\s\\S]*${randomDiceExpression}` },
        ],
        hints: ['البذرة سطر واحد قبل الرميتين.', 'first وsecond كل واحد من rand() % 6 + 1.', 'المجموع first + second وليس رقماً ثابتاً.', 'اطبع first << " " << second << " " << first + second.'],
        target: '2 6 8',
      }),
      ...taskScenes({
        id: 'random-coin', title: 'كتابة أم صورة', next: 'random-range-intro', optional: true, concept: 'random-choice',
        intro: 'العملة وجهان فقط. الباقي على 2 يعطي 0 أو 1، وif تحول أحدهما إلى كتابة والآخر إلى صورة.',
        task: 'اجعل coin = rand() % 2، واطبع «كتابة» عند 1 و«صورة» عند 0.',
        starter: randomCpp('    srand(time(0));\n    // ارمِ العملة ثم اختر كتابة أو صورة'),
        reference: coinCode,
        tests: coinTests,
        checks: [structure('if'), structure('else'), { type: 'code_matches_regex', pattern: 'rand\\s*\\(\\s*\\)\\s*%\\s*2' }],
        hints: ['لا تحتاج +1 هنا؛ الوجهان 0 و1.', 'اختبر coin == 1 بـif.', 'الفرع else يعني القيمة الأخرى 0.', 'اكتب الكلمتين العربيتين كما هما: كتابة وصورة.'],
        target: 'كتابة',
      }),
      explanationScene('random-range-intro', 'من الباقي إلى المدى', [
        'إذا أردنا الأرقام من 1 إلى n نكتب rand() % n + 1. تذكر أن n هنا عدد القيم، وليس أكبر قيمة بعد الإضافة.',
        'ولمدى يبدأ من lo وينتهي عند hi، عدد القيم هو hi - lo + 1. نأخذ الباقي ثم نضيف lo فيعود المدى كاملاً.',
      ], 'random_flow', 'random-modulo'),
      ...taskScenes({
        id: 'random-modulo', title: 'من 1 إلى n', next: 'random-range', concept: 'random-range-n',
        intro: 'المدى يتغير مع مدخل المستخدم. اقرأ n أولاً، ثم استعمله في الباقي بدلاً من رقم ثابت.',
        task: 'ازرع مرة، واقرأ n، واطبع rand() % n + 1.',
        starter: randomCpp('    srand(time(0));\n    int n;\n    cin >> n;\n    // احسب value من 1 إلى n ثم اطبعه'),
        reference: moduloCode,
        tests: moduloTests,
        checks: [{ type: 'code_matches_regex', pattern: 'rand\\s*\\(\\s*\\)\\s*%\\s*n\\s*\\+\\s*1' }],
        hints: ['n هي عدد القيم في المدى.', 'اكتب rand() % n + 1 وليس rand() % (n + 1).', 'خزّن الناتج في value أو اطبعه مباشرة.', 'مع 17 وn=10 يكون الباقي 7 والناتج 8.'],
        target: '8',
      }),
      ...taskScenes({
        id: 'random-range', title: 'مدى يبدأ حيث تريد', next: 'random-five-rolls', concept: 'random-range-lo-hi',
        intro: 'لا يبدأ كل نطاق من 1. احسب عدد القيم أولاً، ثم أضف البداية lo حتى لا تخرج عن hi.',
        task: 'اقرأ lo وhi، واحسب lo + rand() % (hi - lo + 1)، ثم اطبع الناتج.',
        starter: randomCpp('    srand(time(0));\n    int lo;\n    int hi;\n    cin >> lo >> hi;\n    // احسب قيمة داخل المدى المغلق [lo, hi]'),
        reference: rangeCode,
        tests: rangeTests,
        checks: [{ type: 'code_matches_regex', pattern: 'lo\\s*\\+\\s*rand\\s*\\(\\s*\\)\\s*%\\s*\\(\\s*hi\\s*-\\s*lo\\s*\\+\\s*1\\s*\\)' }],
        hints: ['عدد القيم يتضمن الطرفين: hi - lo + 1.', 'الباقي يعطي إزاحة من صفر، ثم أضف lo.', 'اكتب lo + rand() % (hi - lo + 1).', 'مع 13 والمدى 1..6 يكون الناتج 2.'],
        target: '2',
      }),
      ...taskScenes({
        id: 'random-five-rolls', title: 'خمس رميات', next: 'random-clock', optional: true, concept: 'random-loop',
        intro: 'لا ننسخ سطر النرد خمس مرات. for تكرر الرمية، وكل لفة تسحب القيمة التالية من randomValues.',
        task: 'اطبع خمسة وجوه نرد بمسافات على سطر واحد باستعمال for وrand() % 6 + 1.',
        starter: randomCpp('    srand(time(0));\n    // كرر خمس رميات واطبع كل وجه مع مسافة'),
        reference: fiveRollsCode,
        tests: fiveRollsTests,
        checks: [structure('for'), structure('if'), { type: 'code_matches_regex', pattern: randomDiceExpression }],
        hints: ['اجعل for تدور من i=0 إلى i<5.', 'ضع rand() % 6 + 1 داخل الحلقة.', 'اطبع مسافة بين الوجوه ولا تطبعها بعد الأخير.', 'لا تكتب 1 2 3 4 5 كنص ثابت.'],
        target: '1 2 3 4 5',
      }),
      explanationScene('random-clock', 'الساعة والخلط', [
        'time(0) يعطي وقتاً يتغير، ولذلك يصلح بذرةً لـsrand. في الاختبارات نثبت timeValue حتى نعيد التجربة نفسها.',
        'لخلط مصفوفة نمشي من آخر خانة، ونختار j عشوائياً بين 0 وi، ثم نبدّل numbers[i] مع numbers[j]. هذه فكرة خلط فيشر–ييتس.',
        'البدّال temporary يحفظ القيمة مؤقتاً حتى لا تضيع عند الإسناد. الخلط يغير ترتيب القيم ولا يخترع قيماً جديدة.',
      ], 'random_flow', 'random-shuffle'),
      ...taskScenes({
        id: 'random-shuffle', title: 'خلط البطاقات', next: 'random-game-secret', concept: 'random-shuffle',
        intro: 'أربع بطاقات مرتبة. اختر j من المدى المتقلص وبدّل البطاقتين، ثم اطبع المصفوفة بعد الخلط.',
        task: 'استعمل for تنازلية وj = rand() % (i + 1) وtemporary للتبديل، ثم اطبع numbers الأربع.',
        starter: randomCpp('    srand(time(0));\n    int numbers[4] = {1, 2, 3, 4};\n    // اخلط البطاقات ثم اطبعها'),
        reference: shuffleCode,
        tests: shuffleTests,
        checks: [
          structure('array', { name: 'numbers' }),
          structure('for', { minimum: 2 }),
          structure('array-access', { name: 'numbers' }),
          { type: 'code_matches_regex', pattern: 'rand\\s*\\(\\s*\\)\\s*%\\s*\\(\\s*i\\s*\\+\\s*1\\s*\\)' },
          { type: 'code_matches_regex', pattern: seedExpression },
        ],
        hints: ['ابدأ i من 3 وتوقف عند i>0.', 'j = rand() % (i + 1) يشمل كل المواضع الممكنة.', 'استعمل temporary قبل تغيير numbers[i].', 'اطبع numbers[i] في حلقة ثانية بعد الخلط.'],
        target: '2 3 4 1',
      }),
      explanationScene('random-game-secret', 'السر قبل الدوّار', [
        'في لعبة التخمين نختار secret مرة واحدة قبل while. لو اخترناه داخل الحلقة لتغير الهدف بعد كل تخمين وضاعت اللعبة.',
        'secret = rand() % 100 + 1 يعطي رقماً من 1 إلى 100. أما guess وattempts فيبقيان خارج الحلقة حتى تحتفظ المحاولات بقيمتها.',
      ], 'random_flow', 'random-game-loop', 'rn-secret-before-loop'),
      explanationScene('random-game-loop', 'كرر حتى الإصابة', [
        'لا نعرف عدد التخمينات مسبقاً، لذلك while (guess != secret) تستمر ما دام الرقم مختلفاً. عند التساوي تتوقف الحلقة.',
        'داخل الحلقة نقرأ guess ونزيد attempts، ثم نقارن: أكبر من السر نطبع «كبير»، وأصغر نطبع «صغير». بعد الحلقة نعلن النجاح.',
      ], 'random_flow', 'random-guess', 'rn-while-not-equal'),
      ...taskScenes({
        id: 'random-guess', title: 'لعبة خمّن', next: 'random-array-count', concept: 'random-guess-game',
        intro: 'الآن تظهر اللعبة كاملة: سر ثابت، حلقة حتى الإصابة، تلميحان، وعدّاد محاولات لا يُصفّر داخل الحلقة.',
        task: 'اختر secret = rand() % 100 + 1 قبل while، واقرأ التخمينات حتى الإصابة، واطبع كبير/صغير وعدد المحاولات.',
        starter: randomCpp('    srand(time(0));\n    // اختر secret مرة، ثم كرر القراءة والمقارنة مع عدّ attempts'),
        reference: guessCode,
        tests: guessTests,
        checks: [
          structure('while'),
          structure('if'),
          structure('variable-outside-loop', { name: 'attempts' }),
          structure('cin-in-loop'),
          structure('srand'),
          structure('secret-outside-loop'),
          { type: 'code_matches_regex', pattern: secretBeforeLoop },
          { type: 'code_matches_regex', pattern: attemptsIncrement },
        ],
        hints: ['secret يُنشأ قبل while ولا يتغير داخلها.', 'الشرط while (guess != secret)، وليس ==.', 'attempts = attempts + 1 داخل الحلقة وتعريفه قبلها.', 'بعد الحلقة اطبع attempts مع عبارة أحسنت، ولا تضف قيمة secret في الناتج.'],
        target: 'خمّن: 50\nرقمك كبير، جرّب أصغر\nخمّن: 30\nرقمك صغير، جرّب أكبر\nخمّن: 42\nأحسنت! خمّنت الرقم بعد 3 محاولات',
      }),
      ...taskScenes({
        id: 'random-array-count', title: 'كم مرة ظهر كل وجه؟', next: 'random-bug', optional: true, concept: 'random-array-count',
        intro: 'نستطيع جمع إحصاء الرميات في مصفوفة. الخانة 1 تعد ظهور الوجه 1، والخانة 6 تعد الوجه 6؛ الخانة 0 لا نحتاجها.',
        task: 'ارمِ النرد ست مرات، وحدّث counts[dice]، ثم اطبع face: counts[face] للوجوه من 1 إلى 6.',
        starter: randomCpp('    srand(time(0));\n    int counts[7] = {};\n    // اجمع ست رميات ثم اطبع عدّ كل وجه'),
        reference: arrayCountCode,
        tests: arrayCountTests,
        checks: [
          structure('array', { name: 'counts' }),
          structure('array-access', { name: 'counts' }),
          structure('for', { minimum: 2 }),
          { type: 'code_matches_regex', pattern: randomDiceExpression },
        ],
        hints: ['counts[7] = {} يجعل العدّات تبدأ من صفر.', 'في كل لفة counts[dice] = counts[dice] + 1.', 'استعمل counts[face] في الطباعة لا counts[dice].', 'اطبع الوجوه من 1 إلى 6 بحلقة ثانية.'],
        target: '1: 2\n2: 1\n3: 1\n4: 0\n5: 1\n6: 1',
      }),
      bugScene('random-bug', 'RN4', 'random-project'),
      ...taskScenes({
        id: 'random-project', title: 'مشروع: لعبة خمّن كاملة', next: 'random-bonus', concept: 'random-project',
        intro: 'المشروع يجمع كل شيء: بذرة واحدة، سر ثابت، while وif، عدّاد محاولات، وتقييم لطيف للسرعة.',
        task: 'اصنع اللعبة كاملة مع عنوان البداية ورسالة النجاح. إن كانت attempts <= 7 اطبع «ممتاز! أنت تفكر مثل المبرمجين»، وإلا اطبع «أحسنت! في المرة القادمة ستكون أسرع».',
        starter: randomCpp('    srand(time(0));\n    // ابنِ لعبة التخمين كاملة مع attempts وتقييم السرعة'),
        reference: projectCode,
        tests: projectTests,
        checks: [
          structure('while'),
          structure('if', { minimum: 2 }),
          structure('else'),
          structure('variable-outside-loop', { name: 'attempts' }),
          structure('cin-in-loop'),
          structure('srand'),
          structure('secret-outside-loop'),
          { type: 'code_matches_regex', pattern: secretBeforeLoop },
          { type: 'code_matches_regex', pattern: attemptsIncrement },
          { type: 'code_matches_regex', pattern: 'attempts\\s*<=\\s*7' },
        ],
        hints: ['لا تضع secret داخل while؛ الاختبارات تغير التخمينات فقط.', 'attempts خارج الحلقة ويزيد بعد كل قراءة.', 'رسالة attempts <= 7 هي «ممتاز! أنت تفكر مثل المبرمجين» ورسالة else هي «أحسنت! في المرة القادمة ستكون أسرع».', 'اختبر 50 ثم 30 ثم 42 مع randomValues [41] لتسمع كبير ثم صغير.'],
        target: 'خمّنت رقماً من 1 إلى 100\nخمّن: 50\nرقمك كبير، جرّب أصغر\nخمّن: 30\nرقمك صغير، جرّب أكبر\nخمّن: 42\nأحسنت! خمّنت الرقم بعد 3 محاولات\nممتاز! أنت تفكر مثل المبرمجين',
      }),
      bonusScene('random-bonus', 'المكافأة: شرطان معاً', randomCpp(`
    srand(time(0));
    int dice = rand() % 6 + 1;
    int coin = rand() % 2;
    cout << "النرد: " << dice << endl;
    if (dice >= 4 && coin == 1) {
        cout << "نرد قوي وكتابة: مكافأة مضاعفة!" << endl;
    } else {
        cout << "نحتاج نرداً من 4 إلى 6 وكتابة معاً." << endl;
    }
`), 'random-closing'),
      closingScene('random-closing', ['rand-modulo', 'rand-sequence', 'random-range-lo-hi', 'random-guess-game', 'random-project']),
    ],
  }),
  starterCode: randomCpp('    // سنبدأ بلعبة النرد ثم نصنع لعبة خمّن'),
};
