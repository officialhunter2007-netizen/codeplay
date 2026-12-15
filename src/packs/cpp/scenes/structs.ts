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
} from './advanced';

const bookStruct = `struct Book {
    string title;
    int pages;
};`;

const petStruct = `struct Pet {
    string name;
    int age;
    double weight;
};`;

const playerStruct = `struct Player {
    string name;
    int level;
    double score;
};`;

function withDefinitions(code: string, definitions: string): string {
  return code.replace(
    'using namespace std;\n\nint main()',
    `using namespace std;\n\n${definitions.trim()}\n\nint main()`,
  );
}

const bookCode = withDefinitions(cpp(`
    Book b = {"Moon", 120};
    cout << b.title << endl;
    cout << b.pages << endl;
`), bookStruct);

const petCode = withDefinitions(cpp(`
    Pet p;
    cin >> p.name >> p.age >> p.weight;
    cout << p.name << " " << p.age << " " << p.weight << endl;
`), petStruct);

const largerPetCode = withDefinitions(cpp(`
    Pet first;
    Pet second;
    cin >> first.name >> first.age >> first.weight;
    cin >> second.name >> second.age >> second.weight;
    if (first.age >= second.age) {
        cout << first.name << endl;
    } else {
        cout << second.name << endl;
    }
`), petStruct);

const teamCode = withDefinitions(cpp(`
    Player team[3];
    for (int i = 0; i < 3; i++) {
        cin >> team[i].name >> team[i].level >> team[i].score;
    }
    for (int i = 0; i < 3; i++) {
        cout << i + 1 << ") " << team[i].name << " - مستوى " << team[i].level << " - نقاط " << team[i].score << endl;
    }
`), playerStruct);

const averageCode = withDefinitions(cpp(`
    Player team[3];
    double total = 0;
    for (int i = 0; i < 3; i++) {
        cin >> team[i].name >> team[i].level >> team[i].score;
        total = total + team[i].score;
    }
    double average = total / 3.0;
    cout << average << endl;
`), playerStruct);

const printPetDefinition = `void printPet(Pet p) {
    cout << p.name << " " << p.age << " " << p.weight << endl;
}`;
const printPetCode = withDefinitions(cpp(`
    Pet p;
    cin >> p.name >> p.age >> p.weight;
    printPet(p);
`), `${petStruct}\n\n${printPetDefinition}`);

const priceDefinition = `double price(Player p) {
    return p.level * 10 + p.score;
}`;
const priceCode = withDefinitions(cpp(`
    Player p;
    cin >> p.name >> p.level >> p.score;
    cout << price(p) << endl;
`), `${playerStruct}\n\n${priceDefinition}`);

const bestPlayerCode = withDefinitions(cpp(`
    Player team[3];
    for (int i = 0; i < 3; i++) {
        cin >> team[i].name >> team[i].level >> team[i].score;
    }
    int best = 0;
    for (int i = 1; i < 3; i++) {
        if (team[i].level > team[best].level) {
            best = i;
        }
    }
    cout << team[best].name << endl;
`), playerStruct);

const projectDefinitions = `${playerStruct}

void printRow(int index, Player p) {
    cout << index << ") " << p.name << " - مستوى " << p.level << " - نقاط " << p.score << endl;
}

int bestIndex(Player team[], int n) {
    int best = 0;
    for (int i = 1; i < n; i++) {
        if (team[i].score > team[best].score) {
            best = i;
        }
    }
    return best;
}`;
const projectCode = withDefinitions(cpp(`
    int n;
    Player team[10];
    cout << "كم لاعباً؟ ";
    cin >> n;
    for (int i = 0; i < n; i++) {
        cin >> team[i].name >> team[i].level >> team[i].score;
    }
    cout << "=== دفتر اللاعبين ===" << endl;
    for (int i = 0; i < n; i++) {
        printRow(i + 1, team[i]);
    }
    int winner = bestIndex(team, n);
    cout << "الأفضل: " << team[winner].name << endl;
`), projectDefinitions);

const projectStarter = withDefinitions(cpp(`
    int n;
    Player team[10];
    cout << "كم لاعباً؟ ";
    cin >> n;
    // اقرأ n لاعباً داخل team
    // اطبع كل لاعب بنداء printRow
    // ابحث عن أول صاحب أعلى score بنداء bestIndex واطبع اسمه بعد «الأفضل: »
`), `${playerStruct}

void printRow(int index, Player p) {
    // اطبع index ثم حقول p
}

int bestIndex(Player team[], int n) {
    int best = 0;
    // قارن النقاط، وحدّث best فقط عند نقاط أكبر
    return best;
}`);

const fileBonusCode = withDefinitions(cpp(`
    ofstream output("players.txt");
    output << "Sara 7 98.5" << endl;
    output << "Omar 5 80" << endl;
    output.close();
    Player saved;
    ifstream input("players.txt");
    while (input >> saved.name >> saved.level >> saved.score) {
        cout << saved.name << " - " << saved.level << " - " << saved.score << endl;
    }
    input.close();
`, '#include <fstream>\n'), playerStruct);

const projectTarget = '=== دفتر اللاعبين ===\n1) Sara - مستوى 7 - نقاط 98.5\n2) Omar - مستوى 5 - نقاط 80\n3) Lina - مستوى 9 - نقاط 91.5\nالأفضل: Sara';

export const structsChallenge: Challenge = advancedChallenge({
  id: 'structs',
  number: 14,
  title: 'الصندوق الذي يجمع أشياء مختلفة',
  shortTitle: 'struct',
  description: 'اجمع الاسم والمستوى والنقاط في سجل Player، ثم مرّر السجلات إلى الدوال وابنِ دفتر فريق يختار أول صاحب أعلى نقاط.',
  scenes: [
    explanationScene('welcome', 'الصندوق الذي يجمع أشياء مختلفة', [
      'في دفتر اللاعبين لا نريد اسماً في صفحة ومستواه في صفحة أخرى ونقاطه في صفحة ثالثة؛ نريد بطاقة واحدة تحمل الثلاثة.',
      'اليوم نصنع النوع Player الذي يجمع string وint في صندوق واحد، ثم نصنع فريقاً من هذه البطاقات.',
      'في النهاية تكتب دفتراً يقرأ اللاعبين ويطبع صفوفهم ويختار أول صاحب أعلى score عند التعادل.',
    ], 'stations', 'structs-scattered', undefined, {
      output: projectTarget,
      label: 'دفتر اللاعبين الذي ستصنعه',
    }),
    explanationScene('structs-scattered', 'صناديق متناثرة ثم struct', [
      'الصناديق name وlevel وscore وحدها لا تقول إنها تخص اللاعب نفسه. إذا تغيّر ترتيبها ضاعت العلاقة بينها.',
      'تجمع struct الحقول في سجل واحد: Player p يعني أن p يملك name وlevel وscore معاً.',
      'نكتب القالب مرة واحدة، ثم ننشئ منه p أو first أو team كما ننشئ أرقاماً من int.',
    ], 'struct_flow', 'structs-anatomy'),
    explanationScene('structs-anatomy', 'القالب والنقطة والنوع', [
      'القالب يبدأ بـstruct Player ثم أقواس تحتوي الحقول، وبعد القوس الأخير فاصلة منقوطة: };.',
      'Player نوع جديد مثل int، ولذلك نكتب Player p;. للوصول إلى حقل داخل p نكتب اسمه بعد نقطة: p.name وp.level.',
      'النقطة تعني «من داخل هذا السجل». لا يوجد متغير مستقل اسمه name داخل main؛ الاسم المطلوب هو p.name.',
    ], 'struct_flow', 'structs-book', 'st-semicolon'),
    ...taskScenes({
      id: 'structs-book', title: 'بطاقة Book', next: 'structs-pet-intro', concept: 'struct-dot',
      intro: 'البطاقة b تحمل عنواناً وعدد صفحات. اطبع القيمتين بالترتيب. يمكنك استعمال b.title وb.pages أو صندوقين منفصلين title وpages.',
      task: 'اطبع Moon في سطر ثم 120 في سطر. لا تمنع نفسك من تجربة حل بصناديق منفصلة؛ ستتدرج على النقطة في المهمة التالية.',
      starter: bookCode.replace('    cout << b.title << endl;\n    cout << b.pages << endl;', '    // اطبع عنوان الكتاب ثم عدد صفحاته'),
      reference: bookCode,
      target: 'Moon\n120',
      tests: [
        { input: '' },
        { input: '', hidden: true, replacements: [{ from: '"Moon"', to: '"Sun"' }, { from: '120', to: '80' }] },
      ],
      checks: [],
      hints: ['المطلوب سطران: العنوان أولاً ثم الصفحات.', 'مع السجل تكتب b.title وb.pages.', 'يسمح هنا أيضاً بـstring title وint pages ثم طباعتهما.', 'لا تطبع 120 قبل Moon، وحافظ على القيم حتى يغيّرها الاختبار المخفي.'],
    }),
    explanationScene('structs-pet-intro', 'Book وPet: القالب يتغير والفكرة ثابتة', [
      'Book جمع string مع int، وPet يجمع string وint وdouble. الأنواع داخل السجل قد تختلف.',
      'إذا كان المتغير Pet p فإن p.name نص وp.age عدد صحيح وp.weight عدد عشري.',
      'يمكن أن يحمل السجل قيماً مثل Tom و3 و4.5، والنقطة تربط كل قراءة وطباعة بالحقل المناسب.',
    ], 'struct_flow', 'structs-pet', 'st-dot'),
    ...taskScenes({
      id: 'structs-pet', title: 'سجل Pet بثلاثة حقول', next: 'structs-larger', concept: 'struct-fields',
      intro: 'القالب Pet جاهز. اقرأ الحقول في p ثم اطبعها على سطر واحد وبينها مسافات.',
      task: 'اقرأ name وage وweight من المدخلات إلى p، ثم اطبع p.name وp.age وp.weight.',
      starter: petCode
        .replace('    cin >> p.name >> p.age >> p.weight;', '    // اقرأ الحقول الثلاثة داخل p')
        .replace('    cout << p.name << " " << p.age << " " << p.weight << endl;', '    // اطبع الحقول الثلاثة بمسافات'),
      reference: petCode,
      target: 'Tom 3 4.5',
      tests: [
        { input: 'Tom\n3\n4.5\n' },
        { input: 'Max\n7\n10\n' },
        { input: 'Zoe\n1\n2.5\n', hidden: true },
      ],
      checks: [
        { type: 'code_matches_regex', pattern: 'struct\\s+Pet\\b' },
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*name' },
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*age' },
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*weight' },
      ],
      hints: ['المدخلات بالترتيب: الاسم ثم العمر ثم الوزن.', 'كل قراءة تحتاج نقطة: p.name وp.age وp.weight.', 'استعمل cin >> p.name >> p.age >> p.weight;.', 'اطبع الحقول الثلاثة مع " " بينها ثم endl.'],
    }),
    ...taskScenes({
      id: 'structs-larger', title: 'سجلان: من الأكبر؟', next: 'structs-team-explain', concept: 'struct-compare',
      intro: 'لدينا سجلان first وsecond لحيوانين. المقارنة بين السجلين تعني هنا مقارنة حقل age فيهما، وعند التعادل نختار first.',
      task: 'اقرأ السجلين كاملين، ثم اطبع اسم صاحب age الأكبر. إذا تساويا اطبع first.name.',
      starter: largerPetCode.replace('    if (first.age >= second.age) {\n        cout << first.name << endl;\n    } else {\n        cout << second.name << endl;\n    }', '    // قارن first.age بـsecond.age واطبع الاسم'),
      reference: largerPetCode,
      target: 'Max',
      tests: [
        { input: 'Tom\n3\n4.5\nMax\n7\n10\n' },
        { input: 'Max\n7\n10\nZoe\n1\n2.5\n' },
        { input: 'Zoe\n4\n6.5\nTom\n4\n5\n', hidden: true },
      ],
      checks: [
        structure('if'),
        structure('else'),
        { type: 'code_matches_regex', pattern: 'first\\s*\\.\\s*age' },
        { type: 'code_matches_regex', pattern: 'second\\s*\\.\\s*age' },
      ],
      hints: ['لا تقارن name؛ المطلوب أكبر age.', 'اكتب if (first.age >= second.age) ليبقى الأول عند التعادل.', 'داخل الفرع الأول اطبع first.name.', 'في else اطبع second.name، ولا تطبع العمر.'],
    }),
    explanationScene('structs-team-explain', 'team[] خزانة السجلات', [
      'الخزانة Player team[3] تحمل ثلاث بطاقات، ورقم أول بطاقة 0 كما تعلمنا في المصفوفات.',
      'نقرأ الفهرس أولاً ثم الحقل: team[0].name. العبارة team.name[0] غلط لأن team نفسها لا تملك name؛ البطاقة داخلها هي التي تملكه.',
      'مع الحلقة نكتب team[i].name وteam[i].level وteam[i].score، فتتغير البطاقة كل لفة بينما تبقى أسماء الحقول ثابتة.',
    ], 'array_flow', 'structs-team', 'st-team-dot'),
    ...taskScenes({
      id: 'structs-team', title: 'اقرأ الفريق واطبعه', next: 'structs-average', concept: 'struct-array',
      intro: 'الخزانة تتسع لثلاثة لاعبين. حلقة تقرأ كل بطاقة وحلقة تطبعها؛ لا توجد طباعة سحرية لكل team دفعة واحدة.',
      task: 'اقرأ ثلاثة لاعبين في team ثم اطبعهم مرقّمين: 1) name - مستوى level - نقاط score.',
      starter: withDefinitions(cpp(`
    Player team[3];
    // حلقة قراءة ثلاث بطاقات
    // حلقة طباعة ثلاث بطاقات
`), playerStruct),
      reference: teamCode,
      target: '1) Sara - مستوى 7 - نقاط 98.5\n2) Omar - مستوى 5 - نقاط 80\n3) Lina - مستوى 9 - نقاط 91.5',
      tests: [
        { input: 'Sara\n7\n98.5\nOmar\n5\n80\nLina\n9\n91.5\n' },
        { input: 'Ali\n3\n70\nDan\n8\n85.5\nEva\n6\n60\n' },
        { input: 'A\n1\n10\nB\n2\n20\nC\n3\n30\n', hidden: true },
      ],
      checks: [
        structure('for', { minimum: 2 }),
        structure('array-access', { name: 'team', minimum: 2 }),
        { type: 'code_matches_regex', pattern: 'team\\s*\\[\\s*i\\s*\\]\\s*\\.\\s*name' },
      ],
      hints: ['أنشئ Player team[3] قبل الحلقتين.', 'القراءة: cin >> team[i].name >> team[i].level >> team[i].score;.', 'اجعل كلتا الحلقتين من i = 0 إلى i < 3.', 'في الطباعة استعمل team[i] مع النقطة والحقول الثلاثة.'],
    }),
    ...taskScenes({
      id: 'structs-average', title: 'متوسط نقاط الفريق', next: 'structs-function-explain', optional: true, concept: 'struct-average',
      intro: 'هذه درجة اختيارية. نجمع score لكل بطاقة في total الذي يبدأ قبل الحلقة، ثم نقسم على 3.0.',
      task: 'اقرأ ثلاثة لاعبين، واحسب متوسط score واطبعه. total وaverage من نوع double.',
      starter: withDefinitions(cpp(`
    Player team[3];
    double total = 0;
    // اقرأ البطاقات واجمع team[i].score
    // اطبع total / 3.0
`), playerStruct),
      reference: averageCode,
      target: '80',
      tests: [
        { input: 'Sara\n1\n60\nOmar\n2\n60\nLina\n3\n90\n' },
        { input: 'Ali\n4\n60\nDan\n5\n90\nEva\n6\n90\n' },
        { input: 'A\n7\n50\nB\n8\n75\nC\n9\n100\n', hidden: true },
      ],
      checks: [
        structure('for'),
        structure('array-access', { name: 'team' }),
        structure('variable-outside-loop', { name: 'total' }),
      ],
      hints: ['total يبدأ صفراً قبل for.', 'أضف team[i].score وليس level داخل الحلقة.', 'بعد الحلقة double average = total / 3.0;.', 'اطبع average؛ القسمة على 3.0 تحفظ الكسر عند تغيير القيم.'],
    }),
    explanationScene('structs-function-explain', 'السجل يدخل دالة', [
      'يمكن تمرير Player كاملاً إلى دالة مثلما نمرر int. داخل int price(Player p) نقرأ الحقول بـp.level وp.score.',
      'الدالة void printPet(Pet p) تطبع بطاقة ولا تعيد قيمة، أما int price(Player p) فتستعمل return لإعادة السعر.',
      'اسم المعامل p مستقل عن اسم المتغير خارج الدالة؛ الذي ينتقل هو السجل وقيم حقوله.',
    ], 'function_flow', 'structs-print-pet', 'st-function'),
    ...taskScenes({
      id: 'structs-print-pet', title: 'printPet تطبع السجل', next: 'structs-price', concept: 'struct-function',
      intro: 'بدلاً من تكرار حقول الطباعة، نعطي Pet كاملاً إلى printPet. أكمل جسم الدالة فوق main.',
      task: 'اكتب داخل void printPet(Pet p) طباعة name وage وweight بمسافات، ثم استعمل النداء الموجود في main.',
      starter: printPetCode.replace('    cout << p.name << " " << p.age << " " << p.weight << endl;', '    // اطبع حقول p هنا'),
      reference: printPetCode,
      target: 'Tom 3 4.5',
      tests: [
        { input: 'Tom\n3\n4.5\n' },
        { input: 'Max\n7\n10\n' },
        { input: 'Zoe\n1\n2.5\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'printPet', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('call', { name: 'printPet' }),
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*name' },
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*weight' },
      ],
      hints: ['الدالة تعرف السجل باسم p.', 'داخل printPet اطبع p.name لا name وحده.', 'أضف p.age وp.weight وبين الحقول " ".', 'اترك printPet(p); داخل main ولا تستبدلها بطباعة منفصلة.'],
    }),
    ...taskScenes({
      id: 'structs-price', title: 'price تحسب من حقلين', next: 'structs-best', concept: 'struct-return',
      intro: 'الدالة تستقبل Player p وتعيد double. السعر هو عشرة أضعاف level مضافاً إليها score.',
      task: 'أكمل price(Player p) بحيث تعيد p.level * 10 + p.score، واترك main يطبع price(p).',
      starter: priceCode.replace('    return p.level * 10 + p.score;', '    // أعد السعر من حقول p'),
      reference: priceCode,
      target: '168.5',
      tests: [
        { input: 'Sara\n7\n98.5\n' },
        { input: 'Omar\n5\n80\n' },
        { input: 'Lina\n9\n91.5\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'price', beforeMain: true, parameters: 1, returnsValue: true }),
        structure('call', { name: 'price' }),
        structure('return'),
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*level\\s*\\*\\s*10\\s*\\+\\s*p\\s*\\.\\s*score' },
      ],
      hints: ['level يضرب في 10 أولاً ثم يضاف score.', 'الحقول داخل الدالة هي p.level وp.score.', 'اكتب return p.level * 10 + p.score;.', 'لا تستعمل cout داخل price؛ main يستقبل الجواب ويطبعه.'],
    }),
    ...taskScenes({
      id: 'structs-best', title: 'أفضل لاعب وأول تعادل', next: 'structs-bug', optional: true, concept: 'struct-best',
      intro: 'هذه الدرجة اختيارية. احفظ رقم أفضل بطاقة في best، وابدأ بالبطاقة 0. التحديث عند مستوى أكبر فقط يبقي الأول عند التعادل.',
      task: 'اقرأ ثلاثة لاعبين واطبع اسم صاحب أكبر level. إذا تقاسم لاعبان المستوى الأعلى فاختر الذي جاء أولاً.',
      starter: withDefinitions(cpp(`
    Player team[3];
    // اقرأ البطاقات الثلاث
    int best = 0;
    // قارن من البطاقة 1 وحدّث best عند level أكبر فقط
    // اطبع team[best].name
`), playerStruct),
      reference: bestPlayerCode,
      target: 'Lina',
      tests: [
        { input: 'Sara\n7\n30\nOmar\n5\n50\nLina\n9\n20\n' },
        { input: 'Ali\n3\n15\nDan\n8\n25\nEva\n6\n40\n' },
        { input: 'Sam\n4\n10\nMax\n4\n20\nZed\n2\n30\n', hidden: true },
      ],
      checks: [
        structure('for'),
        structure('if'),
        structure('array-access', { name: 'team' }),
        structure('variable-outside-loop', { name: 'best' }),
        { type: 'code_matches_regex', pattern: 'team\\s*\\[\\s*i\\s*\\]\\s*\\.\\s*level\\s*>\\s*team\\s*\\[\\s*best\\s*\\]\\s*\\.\\s*level' },
      ],
      hints: ['best رقم بطاقة وليس قيمة level، ويبدأ 0.', 'ابدأ المقارنة من i = 1 مع team[best].level.', 'استعمل > وليس >= حتى لا يزاحم المتأخر الأول عند التعادل.', 'بعد الحلقة اطبع team[best].name وليس best.'],
    }),
    bugScene('structs-bug', 'ST5', 'structs-project'),
    ...taskScenes({
      id: 'structs-project', title: 'مشروع: دفتر اللاعبين', next: 'structs-bonus', concept: 'structs-project',
      intro: 'الخزانة الآن Player team[10] وn يخبرنا بعدد البطاقات المستعملة. دالة للصف ودالة للبحث تجعلان الدفتر واضحاً وقابلاً لإعادة الاستعمال.',
      task: 'اقرأ n ثم n لاعباً. اطبع «=== دفتر اللاعبين ===» ثم كل صف بـprintRow، وأظهر «الأفضل: » مع اسم أول صاحب أعلى score.',
      starter: projectStarter,
      reference: projectCode,
      target: projectTarget,
      tests: [
        { input: '3\nSara\n7\n98.5\nOmar\n5\n80\nLina\n9\n91.5\n' },
        { input: '2\nAli\n3\n70\nDan\n8\n85.5\n' },
        { input: '1\nEva\n6\n60\n' },
        { input: '4\nA\n1\n10\nB\n2\n30\nC\n3\n20\nD\n4\n30\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'printRow', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function', { name: 'bestIndex', beforeMain: true, parameters: 2, returnsValue: true }),
        structure('call', { name: 'printRow' }),
        structure('call', { name: 'bestIndex' }),
        structure('return'),
        structure('for', { minimum: 2 }),
        structure('if'),
        structure('array-access', { name: 'team', minimum: 2 }),
        structure('variable-outside-loop', { name: 'best' }),
        { type: 'code_matches_regex', pattern: 'Player\\s+team\\s*\\[\\s*10\\s*\\]' },
        { type: 'code_matches_regex', pattern: '\\bint\\s+n\\s*;' },
        { type: 'code_matches_regex', pattern: 'p\\s*\\.\\s*name' },
        { type: 'code_matches_regex', pattern: 'team\\s*\\[\\s*i\\s*\\]\\s*\\.\\s*score\\s*>\\s*team\\s*\\[\\s*best\\s*\\]\\s*\\.\\s*score' },
      ],
      hints: ['printRow(int index, Player p) تطبع index ثم ") " ثم name - مستوى - نقاط.', 'bestIndex يبدأ best = 0 ويدور من 1 إلى n ويعيد best.', 'الشرط على score وحده يحافظ على أول أعلى نقاط عند التعادل.', 'في main اقرأ واطبع بحلقتين، ثم cout << "الأفضل: " << team[bestIndex(team, n)].name أو خزّن الرقم في winner.'],
    }),
    bonusScene('structs-bonus', 'المكافأة: الدفتر في ملف', fileBonusCode, 'structs-closing'),
    closingScene('structs-closing', ['struct-dot', 'struct-fields', 'struct-array', 'struct-function', 'struct-return', 'structs-project']),
  ],
});
