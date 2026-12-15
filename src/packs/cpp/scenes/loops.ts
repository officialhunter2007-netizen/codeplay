import type { Challenge } from '../../../types/scene';
import { bonusScene, bugScene, challengeBase, closingScene, cpp, explanationScene, structure, taskScenes } from './advanced';

const repeatCode = cpp(`
    for (int i = 1; i <= 5; i++) {
        cout << "سأرتب غرفتي" << endl;
    }
`);
const countCode = cpp(`
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++) {
        cout << i << " ";
    }
`);
const tableCode = cpp(`
    int n;
    cin >> n;
    for (int i = 1; i <= 10; i++) {
        cout << n << " × " << i << " = " << n * i << endl;
    }
`);
const countdownCode = cpp(`
    for (int i = 8; i >= 1; i--) {
        cout << i << " ";
    }
    cout << "انطلق!" << endl;
`);
const evenCode = cpp(`
    int limit;
    cin >> limit;
    for (int i = 2; i <= limit; i = i + 2) {
        cout << i << " ";
    }
`);
const vaultCode = cpp(`
    for (int i = 20; i >= 2; i = i - 3) {
        cout << i << " ";
    }
`);
const sumCode = cpp(`
    int n;
    int total = 0;
    cin >> n;
    for (int i = 1; i <= n; i++) {
        total = total + i;
    }
    cout << total << endl;
`);
const averageCode = cpp(`
    int count;
    double total = 0;
    cin >> count;
    for (int i = 1; i <= count; i++) {
        double mark;
        cin >> mark;
        total = total + mark;
    }
    cout << "المعدل: " << total / count << endl;
`);
const moneyCode = cpp(`
    long long money = 1;
    int days = 0;
    long long goal;
    cin >> goal;
    while (money < goal) {
        money = money * 2;
        days = days + 1;
    }
    cout << "الأيام: " << days << endl;
`);
const guessCode = cpp(`
    int secret = 7;
    int guess = 0;
    while (guess != secret) {
        cout << "خمّن: ";
        cin >> guess;
    }
    cout << "أحسنت!" << endl;
`);
const digitsCode = cpp(`
    int n;
    int digits = 0;
    cin >> n;
    while (n > 0) {
        n = n / 10;
        digits = digits + 1;
    }
    cout << "الخانات: " << digits << endl;
`);
const triangleCode = cpp(`
    int n;
    cin >> n;
    for (int r = 1; r <= n; r++) {
        for (int c = 1; c <= r; c++) {
            cout << "*";
        }
        cout << endl;
    }
`);
const panelCode = cpp(`
    int n;
    cout << "اكتب رقماً من 1 إلى 9: ";
    cin >> n;
    cout << "=== لوحة الرقم " << n << " ===" << endl;
    cout << "العدّ التنازلي: ";
    for (int i = n; i >= 1; i--) {
        cout << i << " ";
    }
    cout << "انطلق!" << endl;
    cout << "جدول الضرب:" << endl;
    for (int i = 1; i <= 3; i++) {
        cout << n << " × " << i << " = " << n * i << endl;
    }
    cout << "المثلث:" << endl;
    for (int r = 1; r <= n; r++) {
        for (int c = 1; c <= r; c++) {
            cout << "*";
        }
        cout << endl;
    }
    int total = 0;
    for (int i = 1; i <= n; i++) {
        total = total + i;
    }
    cout << "المجموع من 1 إلى " << n << ": " << total << endl;
    if (n % 2 == 0) {
        cout << n << " رقم زوجي" << endl;
    } else {
        cout << n << " رقم فردي" << endl;
    }
`);

export const loopsChallenge: Challenge = challengeBase(
  'loops', 6, 'الدوّار الذي لا يتعب', 'التكرار',
  'تتعلم for وwhile والخطوة والاتجاه والمجموع والتداخل، ثم تصنع لوحة الأرقام السحرية.',
  [
    explanationScene('welcome', 'الدوّار الذي لا يتعب', [
      'أهلاً بعودتك! حين يعدّ الصاروخ تنازلياً لا يكتب أحد الأرقام واحداً واحداً؛ الكمبيوتر يعدّ وحده.',
      'اليوم تكتب السطر مرة وتطلب من الدوّار تكراره. وفي النهاية ترسم لوحة أرقام كاملة لأي رقم من 1 إلى 9.',
      'المحطات: كرّر، العدّاد، الخطوة، اجمع، ثم لوحتك. لا يلزمك حفظ شكل for؛ بطاقة المفاتيح الثلاثة أمامك.',
    ], 'stations', 'loops-repeat'),
    ...taskScenes({
      id: 'loops-repeat', title: 'العقوبة الطويلة', next: 'loops-keys', concept: 'for',
      intro: 'معلم يطلب الجملة خمس مرات. النسخ صحيح، لكنه يتعب عند خمسين؛ سطر for واحد يقول للدوّار كم لفة يريد.',
      task: 'استعمل for لطباعة «سأرتب غرفتي» خمس مرات. بعد النجاح سنغيّر 5 إلى 20 بلا نسخ جديد.',
      starter: cpp('    for (int i = 1; i <= 5; i++) {\n        // اطبع الجملة هنا مرة واحدة\n    }'),
      reference: repeatCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: 'i <= 5', to: 'i <= 20' }] }],
      checks: [structure('for')],
      hints: ['اكتب الجملة مرة واحدة داخل { }.', 'الدوّار يبدأ من 1 ويتوقف بعد 5.', 'ضع cout << "سأرتب غرفتي" << endl; داخل الحلقة.', 'لا تنسخ cout خمس مرات؛ الحلقة هي التي تكرر.'],
    }),
    explanationScene('loops-keys', 'المفاتيح الثلاثة', [
      'المفتاح الأول: من أين أبدأ؟ int i = 1 وينفذ مرة واحدة. الثاني: هل أكمل؟ i <= 5 ويسأل قبل كل لفة.',
      'المفتاح الثالث: كيف أتقدم؟ i++ يزيد العدّاد بعد كل لفة. وما بين { } هو الذي يتكرر.',
      'انتبه للحد: < تتوقف قبل الرقم، و<= تدخل الرقم. والعدّاد لا يزيد وحده؛ نكتب الخطوة.',
    ], 'loop_flow', 'loops-count', 'l-count'),
    ...taskScenes({
      id: 'loops-count', title: 'اعدّ حتى رقمك', next: 'loops-table', concept: 'for-counter',
      intro: 'العدّاد i يتغير كل لفة ويمكن طباعته. الآن اجعل الحد رقماً يختاره المستخدم بدلاً من رقم ثابت.',
      task: 'اقرأ n واطبع الأرقام من 1 إلى n على سطر واحد وبينها مسافة.',
      starter: cpp('    int n;\n    cin >> n;\n    // اكتب for هنا واطبع i مع مسافة'),
      reference: countCode,
      tests: [{ input: '4\n' }, { input: '7\n' }, { input: '1\n', hidden: true }],
      checks: [structure('for')],
      hints: ['الرقم الذي كتبه المستخدم يعيش في n.', 'استعمل i <= n لتدخل الرقم الأخير.', 'اطبع i وليس n؛ أي صندوق يتغير؟', 'for (int i = 1; i <= n; i++) ثم cout << i << " ";'],
    }),
    ...taskScenes({
      id: 'loops-table', title: 'جدول الضرب', next: 'loops-countdown', optional: true, concept: 'for-table',
      intro: 'صندوق ثابت n وعدّاد متغير i. جدول كامل يخرج من حلقة قصيرة.',
      task: 'اقرأ n واطبع جدول ضربه من 1 إلى 10 بالشكل n × i = الناتج.',
      starter: cpp('    int n;\n    cin >> n;\n    // عشر لفات: اطبع n × i = n * i'),
      reference: tableCode,
      tests: [{ input: '3\n' }, { input: '7\n' }, { input: '10\n', hidden: true }],
      checks: [structure('for')],
      hints: ['أي صندوقين نضرب؟ واحد ثابت وواحد يتغير.', 'اجعل i من 1 إلى 10.', 'cout << n << " × " << i << " = " << n * i << endl;', 'استعمل الرمز × داخل النص، وعلامة * للحساب.'],
    }),
    ...taskScenes({
      id: 'loops-countdown', title: 'العدّ التنازلي', next: 'loops-evens', concept: 'loop-direction',
      intro: 'الدوّار يستطيع المشي للخلف. i-- تعني انقص واحداً بعد كل لفة.',
      task: 'ابدأ من 8 واطبع الأرقام تنازلياً حتى 1 ثم «انطلق!».',
      starter: cpp('    for (int i = 8; i >= 1; i--) {\n        // اطبع i مع مسافة\n    }\n    cout << "انطلق!" << endl;'),
      reference: countdownCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: 'int i = 8', to: 'int i = 5' }] }],
      checks: [structure('for')],
      hints: ['ابدأ من 8 وتوقف بعد 1.', 'الاتجاه للخلف: i-- وليست i++.', 'اطبع i مع مسافة داخل الحلقة.', 'اكتب انطلق! بعد الحلقة لا داخلها.'],
    }),
    ...taskScenes({
      id: 'loops-evens', title: 'الأرقام الزوجية', next: 'loops-vault', concept: 'loop-step',
      intro: 'مفتاح «كيف أتقدم» يستطيع القفز بخطوتين. تصلح أيضاً if مع %، والاختبار يقبل الطريقتين.',
      task: 'اقرأ حداً واطبع الأرقام الزوجية من 2 إلى ذلك الحد.',
      starter: cpp('    int limit;\n    cin >> limit;\n    // اقفز بخطوتين أو استعمل if مع الباقي'),
      reference: evenCode,
      tests: [{ input: '20\n' }, { input: '10\n' }, { input: '2\n', hidden: true }],
      checks: [structure('for')],
      hints: ['ابدأ من 2.', 'اكتب i = i + 2 في مفتاح التقدم.', 'أو استعمل i++ واطبع فقط عند i % 2 == 0.', 'لا تنسَ المسافة بين الأرقام.'],
    }),
    ...taskScenes({
      id: 'loops-vault', title: 'افتح الخزنة', next: 'loops-sum', optional: true, concept: 'loop-step',
      intro: 'الخزنة تعرض 20 17 14 11 8 5 2. من الأرقام وحدها نستنتج البداية والاتجاه والخطوة.',
      task: 'اكتب حلقة تنتج قاعدة الخزنة نفسها.',
      starter: cpp('    // من 20 إلى 2، بخطوة تنقص 3'),
      reference: vaultCode,
      tests: [{ input: '' }, { input: '', hidden: true, replacements: [{ from: 'int i = 20', to: 'int i = 17' }] }],
      checks: [structure('for')],
      hints: ['من أين تبدأ الخزنة وأين تنتهي؟', 'الخطوة ثلاثة إلى الخلف.', 'استعمل i = i - 3.', 'الحلقة: for (int i = 20; i >= 2; i = i - 3).'],
    }),
    ...taskScenes({
      id: 'loops-sum', title: 'مجموع حتى رقمك', next: 'loops-average', concept: 'accumulator',
      intro: 'الحصّالة total تبدأ صفراً خارج الدوّار. في كل لفة تضيف العدّاد وتحتفظ بما جمعته.',
      task: 'اقرأ n واطبع مجموع الأرقام من 1 إلى n.',
      starter: cpp('    int n;\n    int total = 0;\n    cin >> n;\n    // أضف i إلى total داخل for\n    cout << total << endl;'),
      reference: sumCode,
      tests: [{ input: '5\n' }, { input: '10\n' }, { input: '1\n' }, { input: '100\n', hidden: true }],
      checks: [structure('for'), structure('variable-outside-loop', { name: 'total' })],
      hints: ['أين تبدأ الحصّالة؟ خارج الحلقة ومن صفر.', 'أضف i وليس n في كل لفة.', 'اكتب total = total + i وليس total = i.', 'لا تعرّف total داخل الحلقة ولا تطبعها في كل لفة.'],
    }),
    ...taskScenes({
      id: 'loops-average', title: 'معدّل الصف', next: 'loops-money', optional: true, concept: 'accumulator',
      intro: 'عدد الطلاب غير معروف مسبقاً؛ cin داخل الحلقة يسأل في كل لفة. وdouble يحفظ النصف.',
      task: 'اقرأ عدد الطلاب ثم درجة كل طالب، واطبع المعدل.',
      starter: cpp('    int count;\n    double total = 0;\n    cin >> count;\n    // اقرأ الدرجات داخل الحلقة ثم اطبع total / count'),
      reference: averageCode,
      tests: [{ input: '3\n80\n90\n100\n' }, { input: '2\n70\n75\n' }, { input: '4\n85\n90\n92\n89\n', hidden: true }],
      checks: [structure('for'), structure('cin-in-loop')],
      hints: ['عدد اللفات هو count.', 'اقرأ mark داخل الحلقة.', 'اجعل total وmark من double.', 'المعدل هو total / count بعد الحلقة.'],
    }),
    ...taskScenes({
      id: 'loops-money', title: 'الحصّالة المضاعِفة', next: 'loops-guess', concept: 'while',
      intro: 'while تكرر ما دام الشرط صحيحاً حين لا نعرف عدد اللفات. لكن يجب أن يتغير شيء داخلها لتتوقف.',
      task: 'اقرأ الهدف، وضاعف المال من 1 حتى تصله أو تتجاوزه، واطبع عدد الأيام.',
      starter: cpp('    int money = 1;\n    int days = 0;\n    int goal;\n    cin >> goal;\n    // while: ضاعف money وزد days'),
      reference: moneyCode,
      tests: [{ input: '100\n' }, { input: '1000\n' }, { input: '1\n', hidden: true }],
      checks: [structure('while')],
      hints: ['الشرط money < goal.', 'داخل الحلقة money = money * 2.', 'زد days في كل لفة حتى لا تنسى عدّها.', 'اطبع days بعد الحلقة.'],
    }),
    ...taskScenes({
      id: 'loops-guess', title: 'خمّن الرقم السري', next: 'loops-digits', concept: 'while-input',
      intro: 'لا نعرف كم تخميناً يحتاج اللاعب. نكرر السؤال ما دام التخمين يختلف عن السر.',
      task: 'اجعل البرنامج يسأل «خمّن:» حتى يصيب الرقم 7، ثم يطبع «أحسنت!».',
      starter: cpp('    int secret = 7;\n    int guess = 0;\n    // كرر السؤال ما دام guess != secret\n    cout << "أحسنت!" << endl;'),
      reference: guessCode,
      tests: [{ input: '7\n' }, { input: '3\n9\n7\n' }, { input: '1\n2\n3\n4\n5\n6\n7\n', hidden: true }],
      checks: [structure('while'), structure('cin-in-loop')],
      hints: ['متى يتوقف الدوّار؟ عندما يصبح guess == secret.', 'الشرط المطلوب while (guess != secret).', 'اقرأ guess داخل الحلقة.', 'لا تستعمل == في شرط الاستمرار؛ نريد الاختلاف.'],
    }),
    ...taskScenes({
      id: 'loops-digits', title: 'عدّاد الخانات', next: 'loops-triangle', optional: true, concept: 'while-division',
      intro: 'القسمة على 10 تحذف خانة الآحاد. كم مرة نحذف حتى يصير الرقم صفراً؟',
      task: 'اقرأ رقماً موجباً واطبع عدد خاناته.',
      starter: cpp('    int n;\n    int digits = 0;\n    cin >> n;\n    // في كل لفة احذف خانة وزد digits'),
      reference: digitsCode,
      tests: [{ input: '5\n' }, { input: '47\n' }, { input: '2026\n' }, { input: '100\n', hidden: true }],
      checks: [structure('while')],
      hints: ['استعمل while (n > 0).', 'في كل لفة n = n / 10.', 'زد digits بعد الحذف.', 'اطبع digits بعد الحلقة.'],
    }),
    ...taskScenes({
      id: 'loops-triangle', title: 'المثلث الذي يرسم نفسه', next: 'loops-bug', concept: 'nested-loops',
      intro: 'الحلقة الداخلية تدور كاملة مع كل صف. عدد النجوم يتبع رقم الصف، لذلك حدها r وليس رقماً ثابتاً.',
      task: 'اقرأ n وارسم مثلثاً: نجمة في الأول ونجمتان في الثاني وهكذا.',
      starter: cpp('    int n;\n    cin >> n;\n    // for للصفوف r، وداخلها for للأعمدة c'),
      reference: triangleCode,
      tests: [{ input: '4\n' }, { input: '3\n' }, { input: '1\n' }, { input: '6\n', hidden: true }],
      checks: [structure('nested-loops')],
      hints: ['الخارجية تعد الصفوف والداخلية تعد النجوم.', 'في الصف r نريد r نجمة.', 'اكتب c <= r في الحلقة الداخلية.', 'ضع endl بعد الداخلية لا داخلها.'],
    }),
    bugScene('loops-bug', 'LP2', 'loops-project'),
    ...taskScenes({
      id: 'loops-project', title: 'مشروع: لوحة الأرقام السحرية', next: 'loops-bonus', concept: 'loops-project',
      intro: 'الآن تجمع العدّ والجدول والمثلث والحصّالة والقرار في لوحة واحدة تعمل لأي رقم.',
      task: 'اصنع اللوحة كاملة: عنوان، عدّ تنازلي، جدول من 1 إلى 3، مثلث، مجموع، ثم زوجي أو فردي.',
      starter: cpp('    int n;\n    cout << "اكتب رقماً من 1 إلى 9: ";\n    cin >> n;\n    // خمس محطات: العنوان، التنازلي، الجدول، المثلث والمجموع، ثم القرار'),
      reference: panelCode,
      tests: [{ input: '4\n' }, { input: '7\n' }, { input: '1\n', hidden: true }],
      checks: [structure('for', { minimum: 4 }), structure('nested-loops'), structure('variable-outside-loop', { name: 'total' })],
      hints: ['أنجز محطة واحدة ثم شغّل قبل التالية.', 'التنازلي يستعمل i-- والمثلث يستعمل c <= r.', 'total خارج حلقة المجموع.', 'القرار if (n % 2 == 0) ومعه else.'],
    }),
    bonusScene('loops-bonus', 'المكافأة: اخترع أمرك', '#include <iostream>\n#include <string>\nusing namespace std;\n\nvoid drawLine(int n) {\n    for (int i = 1; i <= n; i++) cout << "=";\n    cout << endl;\n}\n\nint main() {\n    string name;\n    int width;\n    cout << "ما اسمك؟ ";\n    cin >> name;\n    cout << "كم عرض الإطار؟ ";\n    cin >> width;\n    drawLine(width);\n    cout << "  بطاقة " << name << endl;\n    drawLine(width);\n    return 0;\n}\n', 'loops-closing', 'سارة\n16\n'),
    closingScene('loops-closing', ['for', 'while', 'accumulator', 'nested-loops', 'loops-project']),
  ],
);
