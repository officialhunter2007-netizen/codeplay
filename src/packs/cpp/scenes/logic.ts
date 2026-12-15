import type { Challenge, Scene } from '../../../types/scene';
import { bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const gateStarter = cpp(`
    int age;
    int height;
    cin >> age >> height;
    // اطبع "تفضل" عند تحقق الشرطين، وإلا اطبع "عذراً"
`);
const gateReference = cpp(`
    int age;
    int height;
    cin >> age >> height;
    if (age >= 10 && height >= 120) {
        cout << "تفضل" << endl;
    } else {
        cout << "عذراً" << endl;
    }
`);

const playgroundStarter = cpp(`
    int age;
    int registered;
    cin >> age >> registered;
    // العمر من 6 إلى 12، وregistered تساوي 1
`);
const playgroundReference = cpp(`
    int age;
    int registered;
    cin >> age >> registered;
    if (age >= 6 && age <= 12 && registered == 1) {
        cout << "ادخل الملعب" << endl;
    } else {
        cout << "اختر نشاطاً آخر" << endl;
    }
`);

const freeStarter = cpp(`
    int age;
    cin >> age;
    // مجاني قبل 5 أو عند 60 فأكثر
`);
const freeReference = cpp(`
    int age;
    cin >> age;
    if (age < 5 || age >= 60) {
        cout << "مجاني" << endl;
    } else {
        cout << "مدفوع" << endl;
    }
`);

const weekendStarter = cpp(`
    int day;
    cin >> day;
    // يوم 5 أو 6 عطلة
`);
const weekendReference = cpp(`
    int day;
    cin >> day;
    if (day == 5 || day == 6) {
        cout << "عطلة" << endl;
    } else {
        cout << "يوم عادي" << endl;
    }
`);

const scoreStarter = cpp(`
    int hour;
    cin >> hour;
    // ساعة الأمان: من 8 إلى 21 بما فيهما
`);
const scoreReference = cpp(`
    int hour;
    cin >> hour;
    if (hour >= 8 && hour <= 21) {
        cout << "وقت اللعب" << endl;
    } else {
        cout << "وقت الراحة" << endl;
    }
`);

const youthStarter = cpp(`
    int hour;
    cin >> hour;
    // خارج ساعات اللعب: أقل من 8 أو أكبر من 21
`);
const youthReference = cpp(`
    int hour;
    cin >> hour;
    if (hour < 8 || hour > 21) {
        cout << "خارج الساعات" << endl;
    }
`);

const couponStarter = cpp(`
    int age;
    int coupon;
    cin >> age >> coupon;
    // كبار السن، أو حامل قسيمة عمره 18 فأكثر
`);
const couponReference = cpp(`
    int age;
    int coupon;
    cin >> age >> coupon;
    if (age >= 60 || (coupon == 1 && age >= 18)) {
        cout << "قسيمة مجانية" << endl;
    } else {
        cout << "لا قسيمة" << endl;
    }
`);

const ticketStarter = cpp(`
    int age;
    int height;
    int withAdult;
    cout << "كم عمرك؟ ";
    cin >> age;
    cout << "كم طولك بالسنتيمتر؟ ";
    cin >> height;
    cout << "هل معك بالغ؟ (1 نعم، 0 لا) ";
    cin >> withAdult;
    // مجانية، ثم دخول كامل، ثم ألعاب الصغار مع السعر لكل حالة
`);
const ticketReference = cpp(`
    int age;
    int height;
    int withAdult;
    cout << "كم عمرك؟ ";
    cin >> age;
    cout << "كم طولك بالسنتيمتر؟ ";
    cin >> height;
    cout << "هل معك بالغ؟ (1 نعم، 0 لا) ";
    cin >> withAdult;
    if (age < 4) {
        cout << "تذكرتك: مجانية" << endl;
        cout << "السعر: 0" << endl;
    } else if (age >= 10 && height >= 120) {
        cout << "تذكرتك: دخول كامل" << endl;
        cout << "السعر: 30" << endl;
    } else {
        cout << "تذكرتك: ألعاب الصغار" << endl;
        cout << "السعر: 15" << endl;
    }
`);

const switchCode = cpp(`
    int day;
    cin >> day;
    switch (day) {
        case 5:
        case 6:
            cout << "عطلة" << endl;
            break;
        default:
            cout << "يوم عادي" << endl;
    }
`);

function withOptionalStar(scenes: Scene[], successId: string): Scene[] {
  return scenes.map((scene) => {
    if (scene.id !== successId) return scene;
    const steps = [...scene.steps];
    steps.splice(-1, 0, { award_stars: { count: 1 } });
    return { ...scene, steps };
  });
}

const scenes: Scene[] = [
  explanationScene('welcome', 'الشرطان معاً', [
    'هدفنا نظام تذاكر يعرف من يدخل ومن يحصل على السعر المناسب.',
    'سنجمع سؤالين بـ&&، ونفتح طريقاً لأي سؤال بـ||، ونحمي حدود المدى.',
    'الخاتمة تمنح نجمتين، ودرجة التقدير تمنح نجمة ثالثة اختيارية.',
  ], 'logic_flow', 'logic-and-experiment', undefined, {
    label: 'نظام التذاكر الذي ستصنعه',
    output: 'كم عمرك؟ 12\nكم طولك بالسنتيمتر؟ 125\nهل معك بالغ؟ (1 نعم، 0 لا) 0\nتذكرتك: دخول كامل\nالسعر: 30',
  }),
  {
    id: 'logic-and-experiment',
    title: 'قبل الكود: جرّب &&',
    steps: [
      { say: 'البوابة تسأل عن العمر والطول. جرّب الحالات قبل أن ترى أي كود.' },
      { show_diagram: { type: 'logic_flow', data: {
        title: 'تجربة البوابة',
        steps: ['السؤالان نعم: تفضل.', 'إذا كان أحدهما لا: عذراً.'],
        operator: '&&',
        cases: [
          { ageReady: true, heightReady: true, result: 'تفضل' },
          { ageReady: true, heightReady: false, result: 'عذراً' },
          { ageReady: false, heightReady: true, result: 'عذراً' },
        ],
      } } },
      { quick_check: { question_id: 'lg-and-before-code' } },
      { goto: { scene_id: 'logic-truth-table' } },
    ],
  },
  {
    id: 'logic-truth-table',
    title: 'جدول الحقيقة',
    steps: [
      { say: 'مع && لا تكون النتيجة نعم إلا عندما يكون السؤالان نعم.' },
      { show_diagram: { type: 'logic_flow', data: {
        title: 'جدول حقيقة &&',
        steps: ['نعم && نعم = نعم.', 'كل صف فيه لا يعطي لا.'],
        operator: '&&',
        rows: [
          { first: true, second: true, result: true },
          { first: true, second: false, result: false },
          { first: false, second: true, result: false },
          { first: false, second: false, result: false },
        ],
      } } },
      { quick_check: { question_id: 'lg-truth-table' } },
      { goto: { scene_id: 'logic-and' } },
    ],
  },
  explanationScene('logic-and', 'الشرطان بعلامة &&', [
    'نكتب السؤال الأول، ثم &&، ثم السؤال الثاني داخل قوسي if.',
    'الحدود المساواة مهمة: age >= 10 تقبل 10، وheight >= 120 تقبل 120.',
  ], 'logic_flow', 'logic-gate', 'lg-and-boundary'),
  ...taskScenes({
    id: 'logic-gate', title: 'الدرجة الأولى: بوابة الدخول', next: 'logic-playground', concept: 'logic-and',
    intro: 'العمر وحده لا يكفي، والطول وحده لا يكفي. نحتاج الشرطين معاً.',
    task: 'استعمل if مع &&: اطبع «تفضل» عند age>=10 وheight>=120، وإلا «عذراً».',
    starter: gateStarter,
    reference: gateReference,
    tests: [
      { input: '12\n125\n' },
      { input: '12\n100\n' },
      { input: '8\n125\n' },
      { input: '10\n120\n' },
      { input: '9\n120\n', hidden: true },
      { input: '10\n119\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*age\\s*>=\\s*10\\s*&&\\s*height\\s*>=\\s*120\\s*\\)' },
    ],
    hints: ['ضع الشرطين داخل قوسي if.', 'اكتب && بينهما.', 'الشرطان age >= 10 وheight >= 120.', 'استعمل else لطباعة «عذراً».'],
  }),
  ...taskScenes({
    id: 'logic-playground', title: 'ملعب المسجلين', next: 'logic-or', concept: 'logic-range-and',
    intro: 'هنا ثلاثة أسئلة: بداية المدى، ونهايته، والتسجيل.',
    task: 'اطبع «ادخل الملعب» إذا كان age من 6 إلى 12 وregistered==1، وإلا «اختر نشاطاً آخر». استعمل &&.',
    starter: playgroundStarter,
    reference: playgroundReference,
    tests: [
      { input: '6\n1\n' },
      { input: '12\n1\n' },
      { input: '5\n1\n' },
      { input: '13\n1\n' },
      { input: '8\n0\n' },
      { input: '6\n0\n', hidden: true },
      { input: '12\n0\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*age\\s*>=\\s*6\\s*&&\\s*age\\s*<=\\s*12\\s*&&\\s*registered\\s*==\\s*1\\s*\\)' },
    ],
    hints: ['اجمع ثلاثة شروط بعلامتي &&.', 'المدى يبدأ بـage >= 6.', 'المدى ينتهي بـage <= 12.', 'أضف registered == 1 ثم اكتب else.'],
  }),
  explanationScene('logic-or', 'طريق واحد يكفي مع ||', [
    'مع || تكفي نعم واحدة. الدخول المجاني قبل 5 أو عند 60 فأكثر.',
    'انتبه للحد: age >= 60 تقبل 60، بينما age > 60 تستبعدها.',
  ], 'logic_flow', 'logic-or-truth-table', 'lg-or-boundary'),
  {
    id: 'logic-or-truth-table',
    title: '«أو» تكفي واحدة',
    steps: [
      { say: 'قاعدة الدخول الآن: age >= 12 || withAdult == 1. لن تدخل إلا إذا صح أحد الشرطين.' },
      { show_diagram: { type: 'logic_flow', data: {
        title: 'جدول حقيقة || مع age >= 12 || withAdult == 1',
        operator: '||',
        steps: ['8 و0: عذراً.', '8 و1: تفضل.', '15 و0: تفضل.', '15 و1: تفضل.'],
        rows: [
          { first: false, second: false, result: false },
          { first: false, second: true, result: true },
          { first: true, second: false, result: true },
          { first: true, second: true, result: true },
        ],
      } } },
      { quick_check: { question_id: 'lg-or-boundary' } },
      { goto: { scene_id: 'logic-free' } },
    ],
  },
  ...taskScenes({
    id: 'logic-free', title: 'تذكرة مجانية', next: 'logic-weekend', concept: 'logic-or',
    intro: 'طريقان يوصلان إلى السعر المجاني؛ لا نطلب تحققهما معاً.',
    task: 'استعمل || لتطبع «مجاني» إذا age<5 أو age>=60، وإلا اطبع «مدفوع».',
    starter: freeStarter,
    reference: freeReference,
    tests: [
      { input: '4\n' },
      { input: '5\n' },
      { input: '59\n' },
      { input: '60\n' },
      { input: '0\n', hidden: true },
      { input: '61\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*age\\s*<\\s*5\\s*\\|\\|\\s*age\\s*>=\\s*60\\s*\\)' },
    ],
    hints: ['ضع || بين طريقي المجاني.', 'الأول age < 5.', 'الثاني age >= 60 وليس >.', 'else للأعمار المدفوعة.'],
  }),
  ...taskScenes({
    id: 'logic-weekend', title: 'يوم العطلة', next: 'logic-range', concept: 'logic-or-equality',
    intro: 'العطلة يومان مختلفان، ويكفي أن يطابق اليوم أحدهما.',
    task: 'استعمل ||: اطبع «عطلة» عند day==5 أو day==6، وإلا «يوم عادي».',
    starter: weekendStarter,
    reference: weekendReference,
    tests: [
      { input: '5\n' },
      { input: '6\n' },
      { input: '4\n' },
      { input: '7\n', hidden: true },
      { input: '0\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*day\\s*==\\s*5\\s*\\|\\|\\s*day\\s*==\\s*6\\s*\\)' },
    ],
    hints: ['قارن كل يوم بعلامة ==.', 'اكتب day == 5 أولاً.', 'أضف || ثم day == 6.', 'لا تكتب day == 5 || 6؛ كرر اسم الصندوق.'],
  }),
  explanationScene('logic-range', 'داخل المدى وخارجه', [
    'ساعة الأمان من 8 إلى 21 تعني hour >= 8 وhour <= 21 معاً.',
    'الساعة 8 و21 داخلتان. خارجها يكون hour < 8 أو hour > 21.',
  ], 'logic_flow', 'logic-score-range', 'lg-range'),
  ...taskScenes({
    id: 'logic-score-range', title: 'ساعة الأمان', next: 'logic-not-parentheses', concept: 'logic-range',
    intro: 'اقبل حدي ساعة الأمان أيضاً. يمكنك جمع السؤالين أو استعمال if متداخلة.',
    task: 'اطبع «وقت اللعب» عندما hour من 8 إلى 21 بما فيهما، وإلا «وقت الراحة».',
    starter: scoreStarter,
    reference: scoreReference,
    tests: [
      { input: '8\n' },
      { input: '21\n' },
      { input: '14\n' },
      { input: '7\n' },
      { input: '22\n' },
      { input: '0\n', hidden: true },
      { input: '30\n', hidden: true },
    ],
    checks: [structure('if'), structure('else')],
    hints: ['الساعة 8 داخل المدى.', 'الساعة 21 داخل أيضاً.', 'تحقق من hour >= 8 وhour <= 21.', 'الساعة 7 و22 و0 و30 خارج المدى.'],
  }),
  explanationScene('logic-not-parentheses', 'النفي والأقواس', [
    '! تعكس النتيجة. ضع الأقواس حول ما تريد عكسه كله.',
    'في age >= 60 || (coupon == 1 && age >= 18) تبين الأقواس مجموعة القسيمة.',
  ], 'logic_flow', 'logic-estimate', 'lg-parens'),
  ...withOptionalStar(taskScenes({
    id: 'logic-estimate', title: 'تقدير اختياري: خارج الساعات', next: 'logic-coupon', optional: true, concept: 'logic-estimate',
    intro: 'اقبل حدود 8 و21 ثم اكتب خارجها بـ||: أقل من 8 أو أكبر من 21.',
    task: 'اطبع «خارج الساعات» فقط عند hour < 8 || hour > 21. لا تطبع شيئاً داخل المدى.',
    starter: youthStarter,
    reference: youthReference,
    tests: [
      { input: '7\n' },
      { input: '22\n' },
      { input: '12\n' },
      { input: '8\n' },
      { input: '21\n' },
      { input: '0\n', hidden: true },
      { input: '30\n', hidden: true },
    ],
    checks: [
      structure('if'),
      { type: 'code_matches_regex', pattern: 'hour\\s*<\\s*8\\s*\\|\\|\\s*hour\\s*>\\s*21' },
    ],
    hints: ['الساعة 8 و21 لا تطبعان شيئاً.', 'الساعة 7 تطبع «خارج الساعات».', 'الساعة 22 و0 و30 تطبع «خارج الساعات».', 'استعمل if (hour < 8 || hour > 21) فقط.'],
  }), 'logic-estimate-success'),
  ...taskScenes({
    id: 'logic-coupon', title: 'قسيمة داخل الأقواس', next: 'logic-not-small', concept: 'logic-parentheses',
    intro: 'كبير السن لا يحتاج قسيمة. أما غيره فيحتاج قسيمة وعمراً 18 فأكثر.',
    task: 'استعمل age>=60 || (coupon==1 && age>=18): اطبع «قسيمة مجانية»، وإلا «لا قسيمة».',
    starter: couponStarter,
    reference: couponReference,
    tests: [
      { input: '60\n0\n' },
      { input: '59\n0\n' },
      { input: '18\n1\n' },
      { input: '17\n1\n' },
      { input: '30\n1\n' },
      { input: '30\n0\n', hidden: true },
      { input: '75\n0\n', hidden: true },
      { input: '18\n0\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*age\\s*>=\\s*60\\s*\\|\\|\\s*\\(\\s*coupon\\s*==\\s*1\\s*&&\\s*age\\s*>=\\s*18\\s*\\)\\s*\\)' },
    ],
    hints: ['ابدأ بـage >= 60 ||.', 'ضع شرطي القسيمة داخل أقواس.', 'داخلها coupon == 1 && age >= 18.', 'لا تجعل القسيمة وحدها تكفي لمن عمره 17.'],
  }),
  ...taskScenes({
    id: 'logic-not-small', title: 'ليس صغيراً', next: 'logic-bug', optional: true, concept: 'logic-not',
    intro: 'ليس طفلاً يعني age ليس أقل من 12. يمكنك كتابة age >= 12 أو !(age < 12).',
    task: 'اطبع «ليس طفلاً» عندما age >= 12، ولا تطبع شيئاً قبل ذلك.',
    starter: cpp('    int age;\n    cin >> age;\n    // اكتب شرط ليس أقل من 12'),
    reference: cpp('    int age;\n    cin >> age;\n    if (age >= 12) {\n        cout << "ليس طفلاً" << endl;\n    }'),
    tests: [{ input: '12\n' }, { input: '30\n' }, { input: '11\n', hidden: true }],
    checks: [structure('if')],
    hints: ['12 ليست أقل من 12.', 'استعمل if (age >= 12) أو if (!(age < 12)).', 'لا تكتب !age >= 12 دون أقواس.', 'عمر 11 لا يطبع شيئاً.'],
  }),
  bugScene('logic-bug', 'LG5', 'logic-project'),
  ...taskScenes({
    id: 'logic-project', title: 'مشروع: نظام التذاكر', next: 'logic-bonus', concept: 'logic-project',
    intro: 'الآن تختار التذكرة بثلاث طرق مرتبة: مجانية، ثم كاملة، ثم ألعاب الصغار.',
      task: 'اقرأ العمر والطول وهل معه بالغ. اكتب if age<4 ثم else if age>=10 && height>=120 ثم else، واطبع نوع التذكرة والسعر بالعناوين المطلوبة.',
    starter: ticketStarter,
    reference: ticketReference,
      target: 'كم عمرك؟ 12\nكم طولك بالسنتيمتر؟ 125\nهل معك بالغ؟ (1 نعم، 0 لا) 0\nتذكرتك: دخول كامل\nالسعر: 30',
      tests: [
        { input: '12\n125\n0\n' },
        { input: '8\n110\n0\n' },
        { input: '4\n100\n1\n' },
        { input: '3\n90\n0\n' },
        { input: '10\n120\n0\n' },
        { input: '9\n125\n0\n', hidden: true },
        { input: '12\n119\n0\n', hidden: true },
    ],
    checks: [
      structure('if'), structure('else'),
      { type: 'code_matches_regex', pattern: 'if\\s*\\(\\s*age\\s*<\\s*4\\s*\\)[\\s\\S]*?else\\s+if\\s*\\(\\s*age\\s*>=\\s*10\\s*&&\\s*height\\s*>=\\s*120\\s*\\)[\\s\\S]*?else\\s*\\{' },
    ],
    hints: ['ابدأ بالتذكرة المجانية if (age < 4).', 'الفرع الثاني else if وليس if مستقلة.', 'شرط الدخول الكامل age >= 10 && height >= 120.', 'اجعل else أخيراً لألعاب الصغار.'],
  }),
  {
    id: 'logic-bonus',
    title: 'مكافأة: switch تختار اليوم',
    steps: [
      { set_code: { code: switchCode, mode: 'instant' } },
      { set_editable: false },
      { say: 'مكافأة قصيرة: switch تختار case المطابق لليوم. لن نستعملها في المهام.' },
      { quick_check: { question_id: 'lg-case' } },
      { blur: { target: 'editor' } },
      { run: { auto_input: '5\n' } },
      { unblur: { target: 'editor' } },
      { say: 'case 5 وcase 6 يشتركان في الناتج نفسه. هذا تشويق فقط.' },
      { goto: { scene_id: 'logic-closing' } },
    ],
  },
  closingScene('logic-closing', ['logic-and', 'logic-or', 'logic-range', 'logic-parentheses', 'logic-project']),
];

export const logicChallenge: Challenge = challengeBase(
  'logic', 12, 'الشرطان معاً', 'و / أو',
  'تجمع الشروط بـ&& و||، وتضبط المدى والأقواس، ثم تبني نظام تذاكر كاملاً.',
  scenes,
);
