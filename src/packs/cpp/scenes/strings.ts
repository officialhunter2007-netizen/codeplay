import type { Challenge } from '../../../types/scene';
import { bonusScene, bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const lengthCode = cpp(`
    string word;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "الطول: " << word.length() << endl;
`);
const firstCode = cpp(`
    string word;
    cin >> word;
    cout << word[0] << endl;
`);
const firstLastCode = cpp(`
    string word;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "الأول: " << word[0] << endl;
    cout << "الأخير: " << word[word.length() - 1] << endl;
    cout << "الطول: " << word.length() << endl;
`);
const lettersCode = cpp(`
    string word;
    cin >> word;
    for (int i = 0; i < word.length(); i++) {
        cout << word[i] << endl;
    }
`);
const reverseCode = cpp(`
    string word;
    cin >> word;
    for (int i = word.length() - 1; i >= 0; i--) {
        cout << word[i];
    }
    cout << endl;
`);
const countCode = cpp(`
    string word;
    char letter;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "اكتب حرفاً: ";
    cin >> letter;
    int count = 0;
    for (int i = 0; i < word.length(); i++) {
        if (word[i] == letter) {
            count = count + 1;
        }
    }
    cout << "عدد " << letter << ": " << count << endl;
`);
const combineCode = cpp(`
    string first;
    string second;
    cin >> first >> second;
    string both = first + second;
    cout << both << endl;
`);
const passwordCode = cpp(`
    string word;
    string second;
    cin >> word;
    if (word == "open") {
        cout << "تفضل" << endl;
    } else {
        cout << "خطأ" << endl;
    }
    cin >> second;
    cout << word << " " << second << endl;
`);
const spacesCode = cpp(`
    string sentence;
    cout << "اكتب جملة: ";
    getline(cin, sentence);
    int count = 0;
    for (int i = 0; i < sentence.length(); i++) {
        if (sentence[i] == ' ') {
            count = count + 1;
        }
    }
    cout << "المسافات: " << count << endl;
`);
const workshopCode = cpp(`
    string word;
    char letter;
    cout << "اكتب كلمة: ";
    cin >> word;
    cout << "اكتب حرفاً: ";
    cin >> letter;
    cout << "=== ورشة الكلمات ===" << endl;
    cout << "الطول: " << word.length() << endl;
    cout << "أول حرف: " << word[0] << endl;
    cout << "آخر حرف: " << word[word.length() - 1] << endl;
    string reversed = "";
    for (int i = word.length() - 1; i >= 0; i--) {
        reversed = reversed + word[i];
    }
    cout << "بالعكس: " << reversed << endl;
    int count = 0;
    for (int i = 0; i < word.length(); i++) {
        if (word[i] == letter) {
            count = count + 1;
        }
    }
    cout << "عدد " << letter << ": " << count << endl;
    if (word == reversed) {
        cout << "الكلمة متناظرة: نعم" << endl;
    } else {
        cout << "الكلمة متناظرة: لا" << endl;
    }
`);

export const stringsChallenge: Challenge = challengeBase(
  'strings', 9, 'ألعاب مع الكلمات', 'النصوص',
  'الكلمة قطار حروف: طولها وفهرستها وعكسها وعدّها ومقارنتها، ثم ورشة الكلمات.',
  [
    explanationScene('welcome', 'ألعاب مع الكلمات', [
      'الكلمة قطار أيضاً؛ كل حرف في عربة والعد يبدأ من صفر. سنلعب بالكلمات الإنجليزية لأن الحرف العربي يحتاج درساً خاصاً لاحقاً.',
      'بدل كتابة الطول بيدك، تسأل الكلمة نفسها: word.length(). وفي النهاية تصنع ورشة تحلل أي كلمة.',
      'المحطات: الطول، الحرف، المرور، العدّ، ثم ورشتك.',
    ], 'stations', 'strings-length'),
    ...taskScenes({
      id: 'strings-length', title: 'الكلمة تعرف طولها', next: 'strings-index', concept: 'string-length',
      intro: 'كتابة «الطول: 4» تعمل لـmoon فقط. عبارة word.length() تعدّ الحروف مهما تغيرت الكلمة.',
      task: 'اقرأ كلمة واطبع «الطول: » ثم word.length().',
      starter: cpp('    string word;\n    cout << "اكتب كلمة: ";\n    cin >> word;\n    // اسأل الكلمة عن طولها'),
      reference: lengthCode,
      tests: [{ input: 'moon\n' }, { input: 'sunshine\n' }, { input: 'a\n', hidden: true }],
      checks: [],
      hints: ['لا تكتب الرقم بيدك.', 'استعمل النقطة ثم length ثم قوسين.', 'اكتب word.length() وليس word.length.', 'اطبع النص «الطول: » قبل النتيجة.'],
    }),
    explanationScene('strings-index', 'الحرف رقم كذا', [
      'word[0] أول حرف. آخر حرف رقمه word.length() - 1 لأن العد يبدأ من صفر.',
      'word[word.length()] يشير إلى ما بعد آخر حرف، لذلك نطرح 1. الحرف الواحد بين علامتين مفردتين مثل \'o\'.',
    ], 'string_flow', 'strings-first', 'st-index'),
    ...taskScenes({
      id: 'strings-first', title: 'الحرف الأول', next: 'strings-first-last', concept: 'string-index',
      intro: 'كما في قطار الدرجات، أول عربة رقمها 0. اطبع راكبها لا رقمها.',
      task: 'اقرأ كلمة واطبع word[0].',
      starter: firstCode.replace('    cout << word[0] << endl;', '    // اطبع أول حرف'),
      reference: firstCode,
      tests: [{ input: 'moon\n' }, { input: 'Sara\n' }, { input: 'apple\n', hidden: true }],
      checks: [structure('array-access', { name: 'word' })],
      hints: ['أول حرف رقمه 0.', 'استعمل word[0] بلا علامات تنصيص حوله.', 'لا تستعمل word[1] فهذا الحرف الثاني.', 'اطبع الحرف مع endl.'],
    }),
    ...taskScenes({
      id: 'strings-first-last', title: 'أول وآخر', next: 'strings-loop', concept: 'string-index',
      intro: 'الطول يعطي عدد الحروف، وآخر رقم أقل منه بواحد. هكذا تعمل العبارة مع أي كلمة.',
      task: 'اطبع الأول والأخير والطول، كل واحد في سطر بالعناوين المطلوبة.',
      starter: cpp('    string word;\n    cout << "اكتب كلمة: ";\n    cin >> word;\n    // الأول، الأخير، الطول'),
      reference: firstLastCode,
      tests: [{ input: 'Sara\n' }, { input: 'moon\n' }, { input: 'sunshine\n' }, { input: 'a\n', hidden: true }],
      checks: [structure('array-access', { name: 'word', minimum: 2 })],
      hints: ['الأول word[0].', 'الأخير word[word.length() - 1].', 'الطول word.length() بقوسين.', 'حتى الكلمة من حرف واحد تعطي الحرف نفسه أولاً وآخراً.'],
    }),
    explanationScene('strings-loop', 'مرّ على الحروف', [
      'الحلقة for (int i = 0; i < word.length(); i++) تمر على كل عربة موجودة.',
      'اطبع word[i] لا i؛ الأول هو الراكب والثاني رقم العربة. والشرط < لا <=.',
    ], 'string_flow', 'strings-letters', 'st-loop'),
    ...taskScenes({
      id: 'strings-letters', title: 'حرف في كل سطر', next: 'strings-reverse', concept: 'string-loop',
      intro: 'الحلقة تتبع طول الكلمة تلقائياً. اطبع الراكب في كل لفة ثم انزل سطراً.',
      task: 'اقرأ كلمة واطبع كل حرف في سطر.',
      starter: cpp('    string word;\n    cin >> word;\n    // for على حروف الكلمة'),
      reference: lettersCode,
      tests: [{ input: 'sun\n' }, { input: 'apple\n', hidden: true }],
      checks: [structure('for'), structure('array-access', { name: 'word' })],
      hints: ['ابدأ i من 0.', 'الحد i < word.length().', 'اطبع word[i] << endl.', 'لا تضع ; بعد قوس for.'],
    }),
    ...taskScenes({
      id: 'strings-reverse', title: 'الكلمة بالعكس', next: 'strings-count-review', concept: 'string-reverse',
      intro: 'نبدأ من آخر عربة ونستعمل i-- حتى صفر، ونبقي الحروف على سطر واحد.',
      task: 'اقرأ كلمة واطبعها بالعكس.',
      starter: cpp('    string word;\n    cin >> word;\n    // من word.length() - 1 إلى 0'),
      reference: reverseCode,
      tests: [{ input: 'moon\n' }, { input: 'level\n' }, { input: 'abc\n' }, { input: 'a\n', hidden: true }],
      checks: [structure('for'), structure('array-access', { name: 'word' })],
      hints: ['ابدأ من word.length() - 1.', 'استمر بشرط i >= 0.', 'استعمل i--.', 'اطبع word[i] بلا endl داخل الحلقة ثم endl بعدها.'],
    }),
    explanationScene('strings-count-review', 'الحصّالة تعود', [
      'العدّاد count يبدأ صفراً خارج الحلقة. داخلها يسأل if: هل word[i] هو الحرف المطلوب؟',
      'الحرف الواحد بين علامتين مفردتين \'o\'، والكلمة بين علامتين مزدوجتين "moon". والحرف الكبير يختلف عن الصغير.',
    ], 'variables', 'strings-count', 'adaptive'),
    ...taskScenes({
      id: 'strings-count', title: 'عدّ الحرف الذي تختاره', next: 'strings-compare', concept: 'string-count',
      intro: 'نقرأ word ثم letter من نوع char، ونقارن كل عربة بالحرف الذي اختاره المستخدم.',
      task: 'اطبع كم مرة ظهر letter داخل word.',
      starter: cpp('    string word;\n    char letter;\n    cin >> word >> letter;\n    int count = 0;\n    // حلقة وشرط ثم اطبع العدد'),
      reference: countCode,
      tests: [{ input: 'banana\na\n' }, { input: 'banana\nn\n' }, { input: 'moon\nx\n', hidden: true }],
      checks: [structure('for'), structure('if'), structure('variable-outside-loop', { name: 'count' })],
      hints: ['count خارج الحلقة.', 'الشرط if (word[i] == letter).', 'استعمل == للسؤال لا =.', 'زد count = count + 1 عند التطابق.'],
    }),
    explanationScene('strings-compare', 'قارن واجمع', [
      '== تقارن كلمتين كاملتين، وMoon تختلف عن moon. و+ تجمع كلمتين في كلمة واحدة.',
      'المسافة كلمة أيضاً: first + " " + second. أما النص والرقم فنطبعهما بـ<< لا بـ+.',
    ], 'string_flow', 'strings-combine', 'st-quotes'),
    ...taskScenes({
      id: 'strings-combine', title: 'الكلمة المركّبة', next: 'strings-password', concept: 'string-combine',
      intro: 'قطاران يتصلان ويصيران قطاراً واحداً. اجمع صندوقي string في صندوق ثالث.',
      task: 'اقرأ كلمتين واطبع first + second.',
      starter: cpp('    string first;\n    string second;\n    cin >> first >> second;\n    // اجمعهما في both واطبع'),
      reference: combineCode,
      tests: [{ input: 'sun\nshine\n' }, { input: 'moon\nlight\n', hidden: true }],
      checks: [],
      hints: ['أنشئ string both.', 'اكتب both = first + second.', 'اطبع both لا اسم العملية.', 'لا تضف مسافة هنا؛ المطلوب كلمة مركبة.'],
    }),
    ...taskScenes({
      id: 'strings-password', title: 'كلمة السر والجمع', next: 'strings-getline', concept: 'string-compare',
      intro: 'نراجع بوابة كلمة السر ثم نجمع الكلمتين بمسافة.',
      task: 'إن كانت الكلمة open اطبع تفضل وإلا خطأ، ثم اقرأ كلمة ثانية واطبع الكلمتين بمسافة.',
      starter: cpp('    string word;\n    string second;\n    cin >> word;\n    // قرار، ثم قراءة second وطباعة الكلمتين'),
      reference: passwordCode,
      tests: [{ input: 'open\ndoor\n' }, { input: 'close\ndoor\n', hidden: true }],
      checks: [structure('if'), structure('else')],
      hints: ['استعمل if (word == "open").', 'الكلمة بين علامتين مزدوجتين لا مفردتين.', 'أضف else للحالة الأخرى.', 'اطبع word << " " << second.'],
    }),
    ...taskScenes({
      id: 'strings-getline', title: 'الجملة بكاملها', next: 'strings-bug', optional: true, concept: 'string-getline',
      intro: 'getline تسمع السطر كله والمسافة عربة أيضاً. نعدّها كما عددنا أي حرف آخر.',
      task: 'اقرأ جملة بـgetline واطبع عدد المسافات.',
      starter: cpp('    string sentence;\n    getline(cin, sentence);\n    int count = 0;\n    // عدّ الحرف \' \''),
      reference: spacesCode,
      tests: [{ input: 'a big moon\n' }, { input: 'hello\n' }, { input: 'one two three four\n', hidden: true }],
      checks: [structure('for'), structure('if')],
      hints: ['استعمل getline(cin, sentence) أولاً.', 'الحرف المطلوب مسافة بين علامتين مفردتين \' \'.', 'count خارج الحلقة.', 'استعمل if (sentence[i] == \' \').'],
    }),
    bugScene('strings-bug', 'ST2', 'strings-project'),
    ...taskScenes({
      id: 'strings-project', title: 'مشروع: ورشة الكلمات', next: 'strings-bonus', concept: 'strings-project',
      intro: 'اجمع الطول والفهرسة والعكس والعدّ والمقارنة في ورشة تحلل أي كلمة لاتينية.',
      task: 'اقرأ word وletter، واطبع الطول والأول والآخر والعكس وعدد الحرف وهل الكلمة متناظرة.',
      starter: cpp('    string word;\n    char letter;\n    cout << "اكتب كلمة: ";\n    cin >> word;\n    cout << "اكتب حرفاً: ";\n    cin >> letter;\n    cout << "=== ورشة الكلمات ===" << endl;\n    // الطول، أول وآخر، عكس، عدّ، مقارنة'),
      reference: workshopCode,
      tests: [{ input: 'level\ne\n' }, { input: 'moon\no\n' }, { input: 'a\na\n', hidden: true }],
      checks: [structure('for', { minimum: 2 }), structure('array-access', { name: 'word', minimum: 2 }), structure('variable-outside-loop', { name: 'count' }), structure('if'), structure('else')],
      hints: ['اطبع الطول والأول والآخر أولاً.', 'ابنِ reversed بحلقة تنازلية: reversed = reversed + word[i].', 'count خارج حلقة العدّ.', 'المتناظرة تعني word == reversed.'],
    }),
    bonusScene('strings-bonus', 'المكافأة: الحرف الذي يتغير', cpp(`
    string word;
    cout << "اكتب كلمة: ";
    cin >> word;
    for (int i = 0; i < word.length(); i++) {
        word[i] = word[i] + 1;
    }
    cout << "كلمتك السرية: " << word << endl;
`), 'strings-closing', 'abc\n'),
    closingScene('strings-closing', ['string-length', 'string-index', 'string-reverse', 'string-count', 'strings-project']),
  ],
);
