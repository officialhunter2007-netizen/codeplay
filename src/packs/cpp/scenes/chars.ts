import type { Challenge } from '../../../types/scene';
import { bonusScene, bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const shiftFunction = `string shiftWord(string word, int shift) {
    for (int i = 0; i < word.length(); i++) {
        int pos = word[i] - 'a';
        pos = (pos + shift) % 26;
        word[i] = pos + 'a';
    }
    return word;
}`;
const nextCode = cpp(`
    char c;
    cout << "اكتب حرفاً: ";
    cin >> c;
    char nextLetter = c + 1;
    cout << nextLetter << endl;
`);
const neighborsCode = cpp(`
    char c;
    cin >> c;
    char before = c - 1;
    char after = c + 1;
    cout << before << " " << c << " " << after << endl;
`);
const positionCode = cpp(`
    char c;
    cin >> c;
    cout << c - 'a' + 1 << endl;
`);
const shiftBasicCode = cpp(`
    string word;
    int shift;
    cin >> word >> shift;
    for (int i = 0; i < word.length(); i++) {
        word[i] = word[i] + shift;
    }
    cout << word << endl;
`);
const wrapCode = cpp(`
    string word;
    int shift;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "كم الإزاحة؟ ";
    cin >> shift;
    cout << shiftWord(word, shift) << endl;
`).replace('using namespace std;\n\nint main()', `using namespace std;\n\n${shiftFunction}\n\nint main()`);
const decodeCode = cpp(`
    string word;
    int shift;
    cin >> word >> shift;
    cout << shiftWord(word, 26 - shift) << endl;
`).replace('using namespace std;\n\nint main()', `using namespace std;\n\n${shiftFunction}\n\nint main()`);
const compareCode = cpp(`
    char a;
    char b;
    cin >> a >> b;
    if (a < b) {
        cout << a << endl;
    } else if (b < a) {
        cout << b << endl;
    } else {
        cout << "نفس الحرف" << endl;
    }
`);
const cipherCode = cpp(`
    int choice;
    string word;
    int shift;
    string result;
    cout << "1) تشفير  2) فك" << endl;
    cout << "اختر: ";
    cin >> choice;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "كم الإزاحة؟ ";
    cin >> shift;
    if (choice == 1) {
        result = shiftWord(word, shift);
    } else {
        result = shiftWord(word, 26 - shift);
    }
    cout << "النتيجة: " << result << endl;
`).replace('using namespace std;\n\nint main()', `using namespace std;\n\n${shiftFunction}\n\nint main()`);

export const charsChallenge: Challenge = challengeBase(
  'chars', 10, 'الحرف الذي يتحول إلى رقم', 'char والشيفرة',
  'يكتشف الطالب الرقم الخفي للحرف، ويحركه ويدوّر الأبجدية بـ%26، ثم يصنع آلة شيفرة.',
  [
    explanationScene('welcome', 'الحرف الذي يتحول إلى رقم', [
      'كل حرف يخبئ رقماً، وحروف الأبجدية أرقامها متتابعة. لذلك نستطيع تحريك الحرف كما نحرك الرقم.',
      'سنلعب بالحروف الإنجليزية الصغيرة a إلى z فقط. لا تحفظ 97 أو 122؛ المهم أن الأرقام متتابعة.',
      'في النهاية تصنع آلة تشفّر أي كلمة وتفكّها، مثل moon مع 13 تصبح zbba.',
    ], 'stations', 'chars-next'),
    ...taskScenes({
      id: 'chars-next', title: 'الحرف التالي', next: 'chars-alphabet', concept: 'char-next',
      intro: 'الصندوق char للحرف الواحد بين علامتين مفردتين. جمع 1 ينقل إلى الحرف التالي، لكن خزّن الناتج في char قبل الطباعة.',
      task: 'اقرأ حرفاً واطبع الحرف التالي باستعمال char nextLetter = c + 1.',
      starter: cpp('    char c;\n    cout << "اكتب حرفاً: ";\n    cin >> c;\n    // خزّن الحرف التالي في char ثم اطبعه'),
      reference: nextCode,
      tests: [{ input: 'a\n' }, { input: 'm\n' }, { input: 'x\n', hidden: true }],
      checks: [{ type: 'code_matches_regex', pattern: 'char\\s+nextLetter\\s*=\\s*c\\s*\\+\\s*1' }],
      hints: ['الحرف الواحد بين علامتين مفردتين \'a\'.', 'اكتب char nextLetter = c + 1;.', 'اطبع nextLetter لا c + 1.', 'cout << c + 1 يطبع رقماً؛ صندوق char يعيده حرفاً.'],
    }),
    explanationScene('chars-alphabet', 'لوحة الأبجدية', [
      'int(c) يظهر الرقم الخفي؛ a رقمه 97 وb رقمه 98. لا نحفظ الأرقام، بل نستفيد من تتابعها.',
      'c - \'a\' يعطي الموضع من 0: a=0 وb=1 وd=3. ولإعادة الموضع حرفاً نضيف \'a\'.',
    ], 'char_flow', 'chars-neighbors', 'ch-position'),
    ...taskScenes({
      id: 'chars-neighbors', title: 'الجيران', next: 'chars-position', concept: 'char-arithmetic',
      intro: 'الجمع يحرك إلى الأمام والطرح إلى الخلف. نخزّن الجارين في char قبل الطباعة.',
      task: 'اقرأ حرفاً واطبع الذي قبله ثم هو ثم الذي بعده، بينها مسافات.',
      starter: cpp('    char c;\n    cin >> c;\n    // before وafter من نوع char'),
      reference: neighborsCode,
      tests: [{ input: 'm\n' }, { input: 'b\n' }, { input: 'y\n', hidden: true }],
      checks: [],
      hints: ['الذي قبله c - 1.', 'الذي بعده c + 1.', 'خزّنهما في char before وchar after.', 'اطبع before << " " << c << " " << after.'],
    }),
    ...taskScenes({
      id: 'chars-position', title: 'رقم الحرف في الأبجدية', next: 'chars-word', optional: true, concept: 'char-position',
      intro: 'c - \'a\' يعطي الموضع من صفر. لنطبع من 1 نضيف واحداً.',
      task: 'اقرأ حرفاً واطبع موضعه: a=1 وc=3 وz=26.',
      starter: cpp('    char c;\n    cin >> c;\n    // اطبع الموضع من 1'),
      reference: positionCode,
      tests: [{ input: 'a\n' }, { input: 'c\n' }, { input: 'z\n', hidden: true }],
      checks: [],
      hints: ['ابدأ بـc - \'a\'.', 'الناتج من 0، فأضف 1.', 'اكتب cout << c - \'a\' + 1 << endl;.', 'لا تستعمل int(c) فلن يعطي الموضع من 1.'],
    }),
    explanationScene('chars-word', 'حرّك الكلمة كلها', [
      'حلقة الحروف من التحدي التاسع تعود: word[i] = word[i] + shift تغيّر كل عربة.',
      'في هذه المهمة الأولى نختار كلمات وإزاحات لا تتجاوز z. بعد قليل نحل مشكلة الدوران.',
    ], 'string_flow', 'chars-shift', 'adaptive'),
    ...taskScenes({
      id: 'chars-shift', title: 'تشفير بإزاحة تختارها', next: 'chars-review', concept: 'char-shift',
      intro: 'الصديقان يتفقان على رقم سري. نقرأه ونضيفه إلى كل حرف بدلاً من جمع 1 فقط.',
      task: 'اقرأ كلمة وإزاحة وحرّك كل حرف بعدد الإزاحة.',
      starter: cpp('    string word;\n    int shift;\n    cin >> word >> shift;\n    // حلقة تغيّر word[i]'),
      reference: shiftBasicCode,
      tests: [{ input: 'abc\n3\n' }, { input: 'moon\n3\n' }, { input: 'abc\n0\n', hidden: true }],
      checks: [structure('for'), structure('array-access', { name: 'word' })],
      hints: ['الحلقة i < word.length().', 'غيّر word[i] نفسه.', 'اكتب word[i] = word[i] + shift;.', 'لا تطبع word[i] + shift فرقماً؛ اطبع الكلمة بعد التعديل.'],
    }),
    explanationScene('chars-review', 'الحرف الذي يهرب بعد z', [
      'بعد z لا يأتي a تلقائياً. نحوّل الحرف إلى موضع من 0، ونحرك، ثم نستعمل % 26 لنعود إلى أول الدائرة.',
      'المحطات: pos = word[i] - \'a\'، ثم pos = (pos + shift) % 26، ثم word[i] = pos + \'a\'.',
      'نضع هذه المحطات في دالة shiftWord تعيد الكلمة بـreturn.',
    ], 'char_flow', 'chars-wrap', 'ch-wrap'),
    ...taskScenes({
      id: 'chars-wrap', title: 'دالتك للدوران', next: 'chars-decoding', concept: 'char-wrap',
      intro: 'الدالة shiftWord تستقبل الكلمة والإزاحة وتعيد نسخة مشفرة. أكملها واستعملها في main.',
      task: 'اكتب المحطات الأربع داخل shiftWord مع % 26 و-return.',
      starter: wrapCode.replace('        pos = (pos + shift) % 26;', '        // دوّر الموضع بالباقي % 26'),
      reference: wrapCode,
      tests: [{ input: 'xyz\n3\n' }, { input: 'abc\n3\n' }, { input: 'moon\n13\n' }, { input: 'abc\n26\n', hidden: true }],
      checks: [
        structure('function', { name: 'shiftWord', beforeMain: true, parameters: 2, returnsValue: true }),
        structure('for'), structure('return'),
        { type: 'code_matches_regex', pattern: '%\\s*26' },
        { type: 'code_matches_regex', pattern: "word\\[i\\]\\s*-\\s*'a'" },
        { type: 'code_matches_regex', pattern: "pos\\s*\\+\\s*'a'" },
      ],
      hints: ['الموضع pos = word[i] - \'a\'.', 'بعد الجمع دوّر pos = (pos + shift) % 26;.', 'أعد الرقم حرفاً بـword[i] = pos + \'a\';.', 'لا تنسَ return word بعد الحلقة.'],
    }),
    explanationScene('chars-decoding', 'فك الشيفرة', [
      'في دائرة من 26، الرجوع 3 يساوي التقدم 23. لذلك لا نحتاج دالة جديدة.',
      'فك الشيفرة هو shiftWord(word, 26 - shift). هكذا نتجنب الخروج إلى ما قبل a.',
    ], 'char_flow', 'chars-decode', 'ch-decode'),
    ...taskScenes({
      id: 'chars-decode', title: 'افتح الرسالة', next: 'chars-compare', concept: 'char-decode',
      intro: 'الدالة جاهزة. نمرر لها 26 - shift للرجوع إلى الأصل.',
      task: 'اقرأ كلمة مشفرة وإزاحتها واطبع الأصل باستعمال shiftWord(word, 26 - shift).',
      starter: decodeCode.replace('    cout << shiftWord(word, 26 - shift) << endl;', '    // اطبع فك الشيفرة بالدالة نفسها'),
      reference: decodeCode,
      tests: [{ input: 'def\n3\n' }, { input: 'zbba\n13\n' }, { input: 'abc\n0\n', hidden: true }],
      checks: [
        structure('function', { name: 'shiftWord', beforeMain: true }),
        structure('call', { name: 'shiftWord' }),
        { type: 'code_matches_regex', pattern: '26\\s*-\\s*shift' },
      ],
      hints: ['لا تستعمل -shift مباشرة.', 'في الدائرة نتقدم 26 - shift.', 'اكتب shiftWord(word, 26 - shift).', 'اطبع الجواب بـcout.'],
    }),
    ...taskScenes({
      id: 'chars-compare', title: 'أيّ الحرفين أولاً؟', next: 'chars-bug', optional: true, concept: 'char-compare',
      intro: 'الحروف أرقام متتابعة، لذلك تعمل < و> كما في الأرقام.',
      task: 'اقرأ حرفين واطبع الأول أبجدياً، أو «نفس الحرف» عند التساوي.',
      starter: cpp('    char a;\n    char b;\n    cin >> a >> b;\n    // ثلاث حالات: أصغر وأكبر ومتساويان'),
      reference: compareCode,
      tests: [{ input: 'b\nd\n' }, { input: 'm\nc\n' }, { input: 'k\nk\n', hidden: true }],
      checks: [structure('if'), structure('else')],
      hints: ['ابدأ if (a < b) واطبع a.', 'ثم else if (b < a) واطبع b.', 'الفرع الأخير else للتساوي.', 'قارن الحرفين نفسيهما لا أرقامهما المحولة.'],
    }),
    bugScene('chars-bug', 'CH4', 'chars-project'),
    ...taskScenes({
      id: 'chars-project', title: 'مشروع: آلة الشيفرة السرية', next: 'chars-bonus', concept: 'chars-project',
      intro: 'آلة واحدة تشفّر وتفك: الاختيار1 يمرر shift، والاختيار2 يمرر 26 - shift.',
      task: 'اقرأ choice وword وshift، واستعمل shiftWord ثم اطبع «النتيجة: ».',
      starter: cpp('    int choice;\n    string word;\n    int shift;\n    string result;\n    cin >> choice >> word >> shift;\n    // عرّف shiftWord فوق main، ثم اختر الإزاحة واطبع النتيجة'),
      reference: cipherCode,
      tests: [{ input: '1\nmoon\n13\n' }, { input: '2\nzbba\n13\n' }, { input: '1\nxyz\n3\n' }, { input: '2\nabc\n3\n' }, { input: '1\nabc\n0\n', hidden: true }],
      checks: [
        structure('function', { name: 'shiftWord', beforeMain: true, parameters: 2, returnsValue: true }),
        structure('call', { name: 'shiftWord' }), structure('if'), structure('else'),
        { type: 'code_matches_regex', pattern: '%\\s*26' },
        { type: 'code_matches_regex', pattern: "\\+\\s*'a'" },
        { type: 'code_matches_regex', pattern: '26\\s*-\\s*shift' },
        { type: 'code_matches_regex', pattern: 'choice\\s*==\\s*1' },
      ],
      hints: ['shiftWord فوق main وتعيد word.', 'التشفير if (choice == 1) يستعمل shift.', 'الفك else يستعمل 26 - shift.', 'لا تكتب zbba أو moon بيدك؛ اطبع result.'],
    }),
    bonusScene('chars-bonus', 'المكافأة: النرد', cpp(`
    srand(time(0));
    for (int i = 1; i <= 3; i++) {
        cout << "رمية " << i << ": " << rand() % 6 + 1 << endl;
    }
`, '#include <cstdlib>\n#include <ctime>\n'), 'chars-closing'),
    closingScene('chars-closing', ['char-next', 'char-position', 'char-wrap', 'char-decode', 'chars-project']),
  ],
);
