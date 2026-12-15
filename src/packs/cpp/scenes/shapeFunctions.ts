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

function shapeProgram(definitions: string, body: string): string {
  return withDefinitions(cpp(body), definitions);
}

interface TeacherSceneOptions {
  id: string;
  title: string;
  code: string;
  next: string;
  messages: string[];
  questionId?: string;
}

/** عرض تنفيذي حقيقي؛ المحرر مقفل ولا يوجد هدف ثابت أو diff أو إخفاء أثناء الكتابة. */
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

/** كل مهمة ناجحة تمنح درجتين، بما في ذلك المهام الاختيارية. */
function gradedTask(options: Parameters<typeof taskScenes>[0]): Scene[] {
  return taskScenes(options).map((scene) => {
    if (scene.id !== `${options.id}-success`) return scene;
    const steps = [...scene.steps];
    const gotoIndex = steps.findIndex((step) => 'goto' in step);
    steps.splice(gotoIndex < 0 ? steps.length : gotoIndex, 0, { award_stars: { count: 2 } });
    return { ...scene, steps };
  });
}

const repeatDefinition = `
string repeat(string s, int times) {
    string result = "";
    for (int i = 0; i < times; i++) {
        result = result + s;
    }
    return result;
}
`;

const rectangleDefinition = `
void printRectangle(int w, int h) {
    for (int row = 1; row <= h; row++) {
        for (int column = 1; column <= w; column++) {
            cout << "*";
        }
        cout << endl;
    }
}
`;

const triangleDefinition = `
void printTriangle(int n) {
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= i; j++) {
            cout << "*";
        }
        cout << endl;
    }
}
`;

const pyramidDefinition = `
void printPyramid(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat(" ", n - i);
        cout << repeat("*", 2 * i - 1) << endl;
    }
}
`;

const treeDefinition = `
void printTree(int n) {
    printPyramid(n);
    for (int row = 0; row < 2; row++) {
        cout << repeat(" ", n - 1) << "|" << endl;
    }
}
`;

const treeDemoCode = shapeProgram(`
string makeStamp() {
    return "  *\\n ***\\n*****\\n";
}
`, `
    cout << makeStamp();
    cout << makeStamp();
`);

const repeatCode = shapeProgram(repeatDefinition, `
    int n;
    cin >> n;
    cout << repeat("*", n) << endl;
`);

const bannerCode = shapeProgram(`${repeatDefinition}\n
void printBanner(int w, string word) {
    cout << repeat("=", w) << endl;
    cout << word << endl;
    cout << repeat("=", w) << endl;
}
`, `
    int w;
    string word;
    cin >> w >> word;
    printBanner(w, word);
`);

const dashedLineCode = shapeProgram(`${repeatDefinition}\n
void printDashedLine(int n) {
    cout << repeat("-*", n) << "-" << endl;
}
`, `
    int n;
    cin >> n;
    printDashedLine(n);
`);

const rectangleCode = shapeProgram(rectangleDefinition, `
    int w;
    int h;
    cin >> w >> h;
    printRectangle(w, h);
`);

const rectangleDemoCode = shapeProgram(rectangleDefinition, `
    printRectangle(4, 3);
`);

const squareCode = shapeProgram(`${rectangleDefinition}\n
void printSquare(int n) {
    printRectangle(n, n);
}
`, `
    int n;
    cin >> n;
    printSquare(n);
`);

const stripCode = shapeProgram(`${repeatDefinition}\n
void printStrip(int w, int h) {
    for (int row = 1; row <= h; row++) {
        cout << repeat("*", w) << endl;
    }
}
`, `
    int w;
    int h;
    cin >> w >> h;
    printStrip(w, h);
`);

const triangleCode = shapeProgram(triangleDefinition, `
    int n;
    cin >> n;
    printTriangle(n);
`);

const triangleDemoCode = shapeProgram(triangleDefinition, `
    printTriangle(4);
`);

const fullTriangleCode = shapeProgram(`${repeatDefinition}\n
void printFullTriangle(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat("*", i) << endl;
    }
}
`, `
    int n;
    cin >> n;
    printFullTriangle(n);
`);

const invertedTriangleCode = shapeProgram(`${repeatDefinition}\n
void printInvertedTriangle(int n) {
    for (int i = n; i >= 1; i--) {
        cout << repeat("*", i) << endl;
    }
}
`, `
    int n;
    cin >> n;
    printInvertedTriangle(n);
`);

const guidedPyramidCode = shapeProgram(`
void printPyramid(int n) {
    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= n - i; j++) {
            cout << " ";
        }
        for (int j = 1; j <= 2 * i - 1; j++) {
            cout << "*";
        }
        cout << endl;
    }
}
`, `
    int n;
    cin >> n;
    printPyramid(n);
`);

const pyramidCode = shapeProgram(`${repeatDefinition}\n${pyramidDefinition}`, `
    int n;
    cin >> n;
    printPyramid(n);
`);

const treeCode = shapeProgram(`${repeatDefinition}\n${pyramidDefinition}\n${treeDefinition}`, `
    int n;
    cin >> n;
    printTree(n);
`);

const frameDefinition = `
void printFrame(int w, int h) {
    for (int row = 1; row <= h; row++) {
        for (int column = 1; column <= w; column++) {
            if (row == 1 || row == h || column == 1 || column == w) {
                cout << "*";
            } else {
                cout << " ";
            }
        }
        cout << endl;
    }
}
`;

const frameCode = shapeProgram(frameDefinition, `
    int w;
    int h;
    cin >> w >> h;
    printFrame(w, h);
`);

const bugDemoCode = shapeProgram(repeatDefinition, `
    cout << repeat("*", 5) << endl;
`);

const projectDefinitions = `${repeatDefinition}\n${rectangleDefinition}\n
void printTriangle(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat("*", i) << endl;
    }
}
\n${pyramidDefinition}
`;

const projectBody = `
    int choice = 0;
    while (choice != 5) {
        cout << "1) خط  2) مستطيل  3) مثلث  4) هرم  5) خروج" << endl;
        cout << "اختر: ";
        cin >> choice;
        try {
            if (choice >= 1 && choice <= 4) {
                int size;
                cout << "الحجم (1 إلى 10): ";
                cin >> size;
                if (size < 1 || size > 10) {
                    throw "الحجم خارج المدى";
                }
                switch (choice) {
                    case 1:
                        cout << repeat("*", size) << endl;
                        break;
                    case 2:
                        printRectangle(size, 3);
                        break;
                    case 3:
                        printTriangle(size);
                        break;
                    case 4:
                        printPyramid(size);
                        break;
                }
            } else if (choice == 5) {
                cout << "إلى اللقاء!" << endl;
            } else {
                throw "اختيار غير موجود";
            }
        } catch (const char* msg) {
            cout << "تنبيه: " << msg << endl;
        }
    }
`;

const projectCode = shapeProgram(projectDefinitions, projectBody);
const projectStarter = projectCode
  .replace('        result = result + s;\n', '        // أضف s إلى result داخل الحلقة\n')
  .replace(rectangleDefinition.trim(), `
void printRectangle(int w, int h) {
    // ارسم h صفاً، وفي كل صف w نجمة
}
`.trim())
  .replace(`void printTriangle(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat("*", i) << endl;
    }
}`, `void printTriangle(int n) {
    // اطبع نجمة ثم نجمتين حتى n نجوم
}`)
  .replace(pyramidDefinition.trim(), `void printPyramid(int n) {
    // مسافات n - i ثم نجوم الصف الفردية
}`);

const diamondCode = shapeProgram(`${repeatDefinition}\n
void printDiamond(int n) {
    for (int i = 1; i <= n; i++) {
        cout << repeat(" ", n - i);
        cout << repeat("*", 2 * i - 1) << endl;
    }
    for (int i = n - 1; i >= 1; i--) {
        cout << repeat(" ", n - i);
        cout << repeat("*", 2 * i - 1) << endl;
    }
}
`, `
    int n;
    cin >> n;
    printDiamond(n);
`);

const swapBonusCode = shapeProgram(`
void swapNums(int& a, int& b) {
    int temp = a;
    a = b;
    b = temp;
}
`, `
    int first = 5;
    int second = 9;
    cout << "قبل: " << first << " " << second << endl;
    swapNums(first, second);
    cout << "بعد: " << first << " " << second << endl;
`);

export const shapeFunctionsChallenge: Challenge = advancedChallenge({
  id: 'shape-functions',
  number: 17,
  title: 'فريق الدوال',
  shortTitle: 'مصنع الأشكال',
  description: 'درّب دوالاً صغيرة على التكرار ورسم المستطيلات والمثلثات والأهرام، ثم اجمعها في مصنع أشكال يتحقق من الاختيارات والأحجام.',
  scenes: [
    // م0 — تمهيد
    explanationScene('welcome', 'فريق الدوال', [
      'الشكل الكبير ليس سحراً: هو أجزاء صغيرة تتعاون. دالة تصنع نصاً، ودالة ترسم صفاً، ودالة تجمع الصفوف.',
      'سنبدأ بمشكلة شجرة مكررة، ثم نصنع ختم repeat ونعلّم الفريق رسم أشكال بأحجام مختلفة.',
    ], 'function_flow', 'shape-functions-tree-demo'),

    // م1 — مشكلة الشجرة، بعرض تنفيذي حقيقي
    teacherScene({
      id: 'shape-functions-tree-demo', title: 'مشكلة الشجرة المكررة', code: treeDemoCode, next: 'shape-functions-repeat-intro', questionId: 'sh-cout',
      messages: ['نريد شجرتين متماثلتين. نسخ أسطر الشكل يكرر الأخطاء، لذلك نجمع الشكل في قيمة واحدة ونطبعها مرتين.', 'لاحظ أن return تعيد الشكل إلى مكان النداء، بينما cout في main هي التي تظهره.'],
    }),

    // م2 — ختم repeat
    explanationScene('shape-functions-repeat-intro', 'الختم الذي يعيد نصاً', [
      'repeat(string s, int times) تصنع نصاً جديداً: تبدأ بنتيجة فارغة، وتضيف s في كل لفة.',
      'string result = ""; تسبق الحلقة حتى لا تمسح كل لفة ما جمعته اللفات السابقة. وreturn result; تأتي بعد الحلقة حتى يكتمل النص.',
    ], 'function_flow', 'shape-functions-repeat-return', 'sh-repeat'),
    explanationScene('shape-functions-repeat-return', 'من يبني ومن يطبع؟', [
      'الحلقة تبني result، وreturn تسلمه بعد انتهاء الحلقة. لو دخلت return الحلقة لخرجت الدالة بعد أول إضافة.',
      'عند كتابة cout << repeat("*", 5) تكون الطباعة في main، أما بناء النجوم الخمس فداخل repeat.',
    ], 'function_flow', 'shape-functions-repeat', 'sh-return'),

    // م3 — مهام الختم
    ...gradedTask({
      id: 'shape-functions-repeat', title: 'المهمة: أكمل ختم repeat', next: 'shape-functions-banner', concept: 'shape-repeat',
      intro: 'الختم يستقبل نصاً وعدداً. عند times = 0 لا تنفذ الحلقة، فيبقى result فارغاً كما ينبغي.',
      task: 'أكمل repeat بحيث يبقى result خارج الحلقة، وتضيف الحلقة s إلى result، ثم return result خارج الحلقة. جرّب 5 و1 و8 و0.',
      starter: repeatCode.replace('        result = result + s;\n', '        // أضف s إلى النتيجة هنا\n'),
      reference: repeatCode,
      tests: [{ input: '5\n' }, { input: '1\n' }, { input: '8\n' }, { input: '0\n', hidden: true }],
      checks: [
        structure('function', { name: 'repeat', beforeMain: true, parameters: 2, returnsValue: true }),
        structure('variable-outside-loop', { name: 'result' }),
        structure('return-outside-loop', { functionName: 'repeat' }),
        structure('function-calls-function', { functionName: 'main', name: 'repeat', inMain: true }),
      ],
      hints: ['أنشئ result قبل for ولا تصفّره داخلها.', 'داخل الحلقة اكتب result = result + s;.', 'ضع return result; بعد قوس الحلقة.', 'النداء يأخذ النص أولاً ثم العدد: repeat("*", n).'],
    }),
    ...gradedTask({
      id: 'shape-functions-banner', title: 'المهمة: لافتة بخطين وكلمة', next: 'shape-functions-dashed', concept: 'shape-banner',
      intro: 'اللافتة خط يساوي بعرض w، ثم الكلمة اللاتينية، ثم خط مماثل. لا نكتب علامات = بأيدينا.',
      task: 'أكمل printBanner بنداء repeat("=", w) للخط الأول والأخير، واطبع word بينهما. المدخل w ثم الكلمة.',
      starter: bannerCode.replace('    cout << repeat("=", w) << endl;\n    cout << word << endl;\n    cout << repeat("=", w) << endl;', '    // اطبع خطاً ثم الكلمة ثم خطاً بالعرض نفسه'),
      reference: bannerCode,
      tests: [{ input: '8\nMoon\n' }, { input: '3\nSun\n' }, { input: '1\nA\n', hidden: true }],
      checks: [
        structure('function', { name: 'printBanner', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function-calls-function', { functionName: 'printBanner', name: 'repeat', minimum: 2 }),
      ],
      hints: ['repeat تعيد الخط الجاهز ولا تطبعه.', 'استعمل repeat("=", w) لا repeat(w, "=").', 'رتب الأسطر: خط، word، خط.', 'الكلمة تُقرأ string word وتصلح Moon وSun وA.'],
    }),
    ...gradedTask({
      id: 'shape-functions-dashed', title: 'اختياري: خط متقطع', next: 'shape-functions-rectangle-demo', optional: true, concept: 'shape-dashed',
      intro: 'درجة قصيرة قبل الانتقال: دالة جديدة تستعمل الختم نفسه بدل كتابة حلقة أخرى.',
      task: 'أكمل printDashedLine لتطبع repeat("-*", n) ثم "-" في النهاية. اختبر 3 و1 و0؛ تكون النتائج -*-*-*- و-*- و-.',
      starter: dashedLineCode.replace('    cout << repeat("-*", n) << "-" << endl;', '    // اطبع القطعة المكررة ثم الواصلة الأخيرة'),
      reference: dashedLineCode,
      tests: [{ input: '3\n' }, { input: '1\n' }, { input: '0\n', hidden: true }],
      checks: [
        structure('function', { name: 'printDashedLine', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function-calls-function', { functionName: 'printDashedLine', name: 'repeat' }),
      ],
      hints: ['لا تحتاج حلقة جديدة.', 'القطعة هي "-*" والعدد هو n.', 'اطبع repeat("-*", n) ثم "-" في النهاية.', 'عند n = 0 لا تطبع الحلقة شيئاً وتبقى الواصلة الأخيرة "-".'],
    }),

    // م4 — المستطيل، بعرض حقيقي ثم ثلاث مهام
    teacherScene({
      id: 'shape-functions-rectangle-demo', title: 'صفوف داخل صفوف', code: rectangleDemoCode, next: 'shape-functions-rectangle', questionId: 'sh-rows',
      messages: ['الحلقة الخارجية تصنع الصفوف، والداخلية تملأ الصف الواحد بالنجوم. عند printRectangle(4, 3) نحصل على ثلاثة صفوف، كل صف بأربع نجوم.'],
    }),
    ...gradedTask({
      id: 'shape-functions-rectangle', title: 'المهمة: مستطيل w في h', next: 'shape-functions-square', concept: 'shape-rectangle',
      intro: 'العرض w يخص الحلقة الداخلية، والارتفاع h يخص الخارجية. endl بعد انتهاء كل صف لا بعد كل نجمة.',
      task: 'أكمل printRectangle(w, h) لرسم h صفاً وw نجمة في كل صف. تصلح الحلقات المتداخلة أو repeat ما دام الناتج والمسافات صحيحين.',
      starter: rectangleCode.replace('            cout << "*";\n', '            // اطبع نجمة الصف الحالي\n'),
      reference: rectangleCode,
      tests: [{ input: '5\n3\n' }, { input: '2\n4\n' }, { input: '1\n1\n', hidden: true }],
      checks: [
        structure('function', { name: 'printRectangle', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function-calls-function', { functionName: 'main', name: 'printRectangle', inMain: true }),
      ],
      hints: ['الحلقة الخارجية تتوقف عند h.', 'الداخلية تتوقف عند w.', 'اطبع "*" داخل الحلقة الداخلية.', 'ضع endl بين قوس الحلقة الداخلية وقوس الخارجية.'],
    }),
    ...gradedTask({
      id: 'shape-functions-square', title: 'المهمة: مربع يستعير المستطيل', next: 'shape-functions-strip', concept: 'shape-square',
      intro: 'المربع مستطيل عرضه وارتفاعه متساويان؛ لا حاجة لنسخ الحلقات.',
      task: 'اجعل printSquare(int n) تنادي printRectangle(n, n) فقط. اختبر 3 و1 و5.',
      starter: squareCode.replace('    printRectangle(n, n);', '    // ناد printRectangle بالعرض والارتفاع نفسيهما'),
      reference: squareCode,
      tests: [{ input: '3\n' }, { input: '1\n' }, { input: '5\n', hidden: true }],
      checks: [
        structure('function', { name: 'printSquare', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function-calls-function', { functionName: 'printSquare', name: 'printRectangle' }),
      ],
      hints: ['لا تكتب for داخل printSquare.', 'المعاملان كلاهما n.', 'اكتب printRectangle(n, n);.', 'main تقرأ n ثم تنادي printSquare(n).'],
    }),
    ...gradedTask({
      id: 'shape-functions-strip', title: 'المهمة: شريط من صفوف مختومة', next: 'shape-functions-break', concept: 'shape-strip',
      intro: 'يمكن لدالة الشريط أن تستعمل repeat لصناعة كل صف، ثم تكرر الطباعة h مرة.',
      task: 'أكمل printStrip(w, h): في كل لفة اطبع repeat("*", w) ثم endl. المطلوب (5,4) و(3,3) و(2,1).',
      starter: stripCode.replace('        cout << repeat("*", w) << endl;', '        // اطبع صفاً من w نجمة'),
      reference: stripCode,
      tests: [{ input: '5\n4\n' }, { input: '3\n3\n' }, { input: '2\n1\n', hidden: true }],
      checks: [
        structure('function', { name: 'printStrip', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('for'),
      ],
      hints: ['الحلقة تعد الصفوف من 1 إلى h.', 'كل صف هو repeat("*", w).', 'ضع cout داخل حلقة الصفوف.', 'لا تنسَ endl بعد كل صف.'],
    }),

    // م5 — استراحة
    explanationScene('shape-functions-break', 'استراحة: فريق بدلاً من نسخ', [
      'خذ نفساً. صار عندنا ختم يعيد نصاً، ومستطيل يعرف الصفوف، ومربع ينادي المستطيل بدل تكرار كوده.',
      'يمكن للحل أن يستعمل repeat أو حلقات متداخلة؛ المعيار هو القاعدة الصحيحة لكل حجم، بما فيها النجمة الواحدة.',
    ], 'function_flow', 'shape-functions-triangle-demo'),

    // م6 — المثلث، بعرض حقيقي ثم ثلاث مهام
    teacherScene({
      id: 'shape-functions-triangle-demo', title: 'حد داخلي يتغير', code: triangleDemoCode, next: 'shape-functions-triangle', questionId: 'sh-row-stars',
      messages: ['في المثلث لا يبقى حد الحلقة الداخلية n. الصف i يحتاج i نجمة: 1 ثم 2 ثم 3 ثم 4.'],
    }),
    ...gradedTask({
      id: 'shape-functions-triangle', title: 'المهمة: مثلث متنامٍ', next: 'shape-functions-full-triangle', concept: 'shape-triangle',
      intro: 'كل صف يزيد نجمة على السابق. الحلقة الخارجية تعرف i، والداخلية تتوقف عند i.',
      task: 'أكمل printTriangle(n) لطبع 1 ثم 2 حتى n نجمة في الصفوف. اختبر 4 و1 و6.',
      starter: triangleCode.replace('            cout << "*";\n', '            // اطبع نجمة في الصف i\n'),
      reference: triangleCode,
      tests: [{ input: '4\n' }, { input: '1\n' }, { input: '6\n', hidden: true }],
      checks: [
        structure('function', { name: 'printTriangle', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function-calls-function', { functionName: 'main', name: 'printTriangle', inMain: true }),
      ],
      hints: ['الحلقة الخارجية i من 1 إلى n.', 'الحلقة الداخلية j من 1 إلى i لا إلى n.', 'endl بعد انتهاء نجوم الصف.', 'عند n = 1 يجب أن يظهر سطر بنجمة واحدة فقط.'],
    }),
    ...gradedTask({
      id: 'shape-functions-full-triangle', title: 'المهمة: المثلث كاملاً بالختم', next: 'shape-functions-inverted-triangle', concept: 'shape-full-triangle',
      intro: 'هذه المرة نبني الدالة كاملة، ويمكن أن نستعير repeat بدل الحلقة الداخلية.',
      task: 'اكتب printFullTriangle(n) بحيث يطبع الصف i عدداً i من النجوم. استعمل repeat أو حلقات متداخلة. اختبر 4 و1 و7.',
      starter: fullTriangleCode.replace('        cout << repeat("*", i) << endl;', '        // اطبع i نجمة ثم انتقل لسطر جديد'),
      reference: fullTriangleCode,
      tests: [{ input: '4\n' }, { input: '1\n' }, { input: '7\n', hidden: true }],
      checks: [
        structure('function', { name: 'printFullTriangle', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('for'),
      ],
      hints: ['حد الصفوف هو n.', 'عدد النجوم في الصف هو i.', 'مع repeat اكتب repeat("*", i).', 'مع حلقتين اجعل الحلقة الداخلية j <= i.'],
    }),
    ...gradedTask({
      id: 'shape-functions-inverted-triangle', title: 'المهمة: مثلث مقلوب', next: 'shape-functions-pyramid-table', concept: 'shape-inverted-triangle',
      intro: 'نقلب اتجاه الصفوف: n نجمة أولاً، ثم ننقص حتى نجمة واحدة.',
      task: 'أكمل printInvertedTriangle(n) بحلقة تبدأ i = n وتنقص، واطبع i نجمة في كل صف. اختبر 4 و1 و3.',
      starter: invertedTriangleCode.replace('        cout << repeat("*", i) << endl;', '        // اطبع نجوم الصف الحالي'),
      reference: invertedTriangleCode,
      tests: [{ input: '4\n' }, { input: '1\n' }, { input: '3\n', hidden: true }],
      checks: [
        structure('function', { name: 'printInvertedTriangle', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('for'),
      ],
      hints: ['ابدأ int i = n.', 'الشرط i >= 1 والتحديث i--.', 'عدد النجوم يتبع i الحالية.', 'عند n = 1 تنفذ الحلقة مرة واحدة.'],
    }),

    // م7 — الهرم: جدول نصي أولاً، ثم الصيغ تدريجياً
    explanationScene('shape-functions-pyramid-table', 'قبل كود الهرم: اقرأ الجدول', [
      'لنكتب الأعداد قبل أي صيغة. عند n = 4 يكون الجدول النصي: الصف i | المسافات البادئة | النجوم.',
      '1 | 3 | 1 — و2 | 2 | 3 — و3 | 1 | 5 — و4 | 0 | 7.',
      'نلاحظ أولاً أن المسافات تنقص واحدة كل صف، وأن النجوم أعداد فردية تزيد نجمتين. المسافات البادئة جزء من الناتج ولا يجوز حذفها.',
    ], 'nested_loops', 'shape-functions-pyramid-spaces'),
    explanationScene('shape-functions-pyramid-spaces', 'خطوة المسافات', [
      'من الجدول: عند i = 1 بقي 3 مسافات، وعند i = 4 بقي صفر. إذن عدد المسافات هو n - i.',
      'نطبع repeat(" ", n - i) قبل النجوم، ولا نضع مسافة زائدة بعد آخر نجمة.',
    ], 'nested_loops', 'shape-functions-pyramid-stars', 'sh-pyramid-spaces'),
    explanationScene('shape-functions-pyramid-stars', 'خطوة النجوم الفردية', [
      'أعداد الجدول 1 و3 و5 و7 تبدأ بواحد وتزيد اثنين. لذلك صيغة عدد النجوم في الصف i هي 2 * i - 1.',
      'الترتيب داخل كل صف: مسافات n - i، ثم نجوم 2 * i - 1، ثم endl. الآن صار بإمكاننا كتابة الهرم بثقة.',
    ], 'nested_loops', 'shape-functions-pyramid-guided', 'sh-pyramid-stars'),
    ...gradedTask({
      id: 'shape-functions-pyramid-guided', title: 'المهمة: هرم ناقص إلى هرم صحيح', next: 'shape-functions-pyramid', concept: 'shape-pyramid-guided',
      intro: 'الكود يحتوي حلقتين داخليتين: واحدة للمسافات وواحدة للنجوم. أكمل الجزأين من الجدول.',
      task: 'أكمل printPyramid بحلقات متداخلة: n - i مسافة بادئة ثم 2 * i - 1 نجمة في كل صف. اختبر 3 و1 و4.',
      starter: guidedPyramidCode.replace('                cout << "*";\n', '                // اطبع نجمة بعد اكتمال المسافات البادئة\n'),
      reference: guidedPyramidCode,
      tests: [{ input: '3\n' }, { input: '1\n' }, { input: '4\n', hidden: true }],
      checks: [
        structure('function', { name: 'printPyramid', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function-calls-function', { functionName: 'main', name: 'printPyramid', inMain: true }),
      ],
      hints: ['ارجع إلى جدول n = 4 قبل الكتابة.', 'حلقة المسافات تنتهي عند n - i.', 'حلقة النجوم تنتهي عند 2 * i - 1.', 'المسافات تسبق النجوم وendl يأتي بعدهما.'],
    }),
    ...gradedTask({
      id: 'shape-functions-pyramid', title: 'المهمة: الهرم كاملاً', next: 'shape-functions-tree', concept: 'shape-pyramid',
      intro: 'الآن تكتب الهرم كاملاً بنفسك. repeat اختيار مناسب، والحلقات المتداخلة السليمة مقبولة أيضاً.',
      task: 'أكمل printPyramid(n): مسافات n - i ثم نجوم 2 * i - 1 وendl لكل i من 1 إلى n. اختبر 4 و2 و1 و6.',
      starter: pyramidCode.replace('        cout << repeat(" ", n - i);\n        cout << repeat("*", 2 * i - 1) << endl;', '        // اطبع المسافات البادئة ثم النجوم ثم endl'),
      reference: pyramidCode,
      tests: [{ input: '4\n' }, { input: '2\n' }, { input: '1\n' }, { input: '6\n', hidden: true }],
      checks: [
        structure('function', { name: 'printPyramid', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('for'),
      ],
      hints: ['اكتب حلقة i من 1 إلى n.', 'المسافات أولاً: n - i.', 'النجوم ثانياً: 2 * i - 1.', 'تحقق بعينك من المسافات قبل نجمة الصف الأول.'],
    }),
    ...gradedTask({
      id: 'shape-functions-tree', title: 'المهمة: شجرة لها جذع', next: 'shape-functions-frame', concept: 'shape-tree',
      intro: 'لا نعيد كتابة الهرم. printTree تنادي printPyramid(n)، ثم تضيف سطرين للجذع.',
      task: 'أكمل printTree: ناد printPyramid(n)، ثم اطبع مرتين n - 1 مسافة وعلامة | وendl. اختبر 3 و2 و1.',
      starter: treeCode.replace('    printPyramid(n);', '    // ناد printPyramid هنا').replace('        cout << repeat(" ", n - 1) << "|" << endl;', '        // اطبع الجذع في المنتصف'),
      reference: treeCode,
      tests: [{ input: '3\n' }, { input: '2\n' }, { input: '1\n', hidden: true }],
      checks: [
        structure('function', { name: 'printTree', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function-calls-function', { functionName: 'printTree', name: 'printPyramid' }),
      ],
      hints: ['أول سطر في printTree نداء printPyramid(n);.', 'الجذع يحتاج n - 1 مسافة قبل |.', 'كرر سطر الجذع مرتين.', 'عند n = 1 لا توجد مسافة قبل الجذع.'],
    }),

    // م8 — إطار اختياري
    ...gradedTask({
      id: 'shape-functions-frame', title: 'اختياري: إطار مجوف', next: 'shape-functions-bug-demo', optional: true, concept: 'shape-frame',
      intro: 'الإطار نجوم على الحدود ومسافات في الداخل. عرضه w وارتفاعه h.',
      task: 'أكمل printFrame(w, h): اطبع * إذا كان الصف أولاً/أخيراً أو العمود أولاً/أخيراً، وإلا مسافة. اختبر (5,4) و(3,3) و(2,2).',
      starter: frameCode.replace('                cout << "*";\n', '                // اطبع نجمة الحدود\n').replace('                cout << " ";\n', '                // اطبع فراغ الداخل\n'),
      reference: frameCode,
      tests: [{ input: '5\n4\n' }, { input: '3\n3\n' }, { input: '2\n2\n', hidden: true }],
      checks: [
        structure('function', { name: 'printFrame', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('if'),
        structure('else'),
      ],
      hints: ['الصف الحدودي row == 1 أو row == h.', 'العمود الحدودي column == 1 أو column == w.', 'اجمع الشروط الأربعة بـ||.', 'في else اطبع مسافة لا نجمة.'],
    }),

    // م9 — عرض سليم ثم مطاردة SH1
    teacherScene({
      id: 'shape-functions-bug-demo', title: 'قبل المطاردة: ترتيب وسيطي الختم', code: bugDemoCode, next: 'shape-functions-bug',
      messages: ['هذا النداء سليم: repeat("*", 5) يمرر النص أولاً والعدد ثانياً. في SH1 ستجد القيمتين معكوستين، ولذلك يفشل الترجمة قبل ظهور أي نجوم.'],
    }),
    bugScene('shape-functions-bug', 'SH1', 'shape-functions-project-demo'),

    // م10 — مصنع الأشكال: عرض حقيقي ثم المشروع ثم تحدٍّ اختياري
    teacherScene({
      id: 'shape-functions-project-demo', title: 'عرض مصنع الأشكال', code: projectCode, next: 'shape-functions-project',
      messages: ['المصنع الحقيقي يعرض قائمة ويقرأ الاختيار داخل while (choice != 5). أدخل رقم العملية ثم الحجم من 1 إلى 10، وأنهِ العرض بالاختيار 5.', 'كل case ينادي دالته ثم break. الحجم الخارج عن المدى والاختيار غير الموجود يُرميان ويلتقطهما catch بدل توقف البرنامج.'],
    }),
    ...gradedTask({
      id: 'shape-functions-project', title: 'مشروع: مصنع الأشكال', next: 'shape-functions-diamond', concept: 'shape-functions-project',
      intro: 'القائمة: 1 خط، 2 مستطيل، 3 مثلث, 4 هرم، 5 خروج. كل رسم يقرأ حجماً بين 1 و10، والمستطيل ارتفاعه 3.',
      task: 'أكمل repeat وprintRectangle وprintTriangle وprintPyramid مع while (choice != 5) وswitch وbreak. ارمِ «الحجم خارج المدى» و«اختيار غير موجود» والتقطهما برسالة تنبيه. يقبل المصنع الحلقات المتداخلة السليمة سلوكياً.',
      starter: projectStarter,
      reference: projectCode,
      tests: [
        { input: '1\n5\n5\n' },
        { input: '2\n4\n5\n' },
        { input: '3\n3\n5\n' },
        { input: '4\n3\n5\n' },
        { input: '4\n1\n5\n' },
        { input: '4\n10\n5\n', hidden: true },
        { input: '1\n0\n5\n' },
        { input: '1\n11\n5\n' },
        { input: '9\n5\n' },
        { input: '4\n2\n3\n3\n5\n', hidden: true },
      ],
      checks: [
        structure('function', { name: 'repeat', beforeMain: true, parameters: 2, returnsValue: true }),
        structure('function', { name: 'printRectangle', beforeMain: true, parameters: 2, returnsValue: false }),
        structure('function', { name: 'printTriangle', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('function', { name: 'printPyramid', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('variable-outside-loop', { name: 'result' }),
        structure('return-outside-loop', { functionName: 'repeat' }),
        structure('function-calls-function', { functionName: 'main', name: 'printRectangle', inMain: true, insideLoop: true }),
        structure('function-calls-function', { functionName: 'main', name: 'printTriangle', inMain: true, insideLoop: true }),
        structure('function-calls-function', { functionName: 'main', name: 'printPyramid', inMain: true, insideLoop: true }),
        structure('while', { inMain: true }),
        structure('cin-in-loop'),
        structure('variable-outside-loop', { name: 'choice' }),
        structure('try', { inMain: true, insideLoop: true }),
        structure('catch', { inMain: true, insideLoop: true }),
        structure('throw', { inMain: true, insideLoop: true, minimum: 2 }),
        { type: 'code_contains', value: 'catch (const char*' },
        { type: 'code_contains', value: 'while (choice != 5)' },
        { type: 'code_contains', value: 'switch (choice)' },
        { type: 'code_contains', value: 'case 1:' },
        { type: 'code_contains', value: 'case 2:' },
        { type: 'code_contains', value: 'case 3:' },
        { type: 'code_contains', value: 'case 4:' },
        { type: 'code_contains', value: 'break;' },
      ],
      hints: ['أبقِ repeat وresult وreturn كما تعلمتها، ثم أكمل دوال الرسم واحدة واحدة.', 'الخط ينادي repeat، والمستطيل ينادي printRectangle(size, 3)، والمثلث والهرم يناديان دالتيهما.', 'ارمِ "الحجم خارج المدى" عند size < 1 أو size > 10، و"اختيار غير موجود" في else، والتقطهما catch (const char* msg).', 'جرّب 1 ثم 0 ثم 5، و1 ثم 11 ثم 5، و9 ثم 5؛ يجب أن يستمر المصنع بعد رسالة الخطأ.'],
    }),
    ...gradedTask({
      id: 'shape-functions-diamond', title: 'اختياري: ماسة من هرمتين', next: 'shape-functions-bonus', optional: true, concept: 'shape-diamond',
      intro: 'الماسة هرم صاعد حتى n، ثم هرم تنازلي يبدأ من n - 1 حتى لا يتكرر الصف الأوسط.',
      task: 'أكمل printDiamond(n): في الاتجاهين اطبع n - i مسافة ثم 2 * i - 1 نجمة. اختبر 3 و1 و4.',
      starter: diamondCode.replace('        cout << repeat(" ", n - i);\n        cout << repeat("*", 2 * i - 1) << endl;', '        // أكمل مسافات ونجوم الجزء الصاعد').replace('        cout << repeat(" ", n - i);\n        cout << repeat("*", 2 * i - 1) << endl;', '        // أكمل مسافات ونجوم الجزء التنازلي'),
      reference: diamondCode,
      tests: [{ input: '3\n' }, { input: '1\n' }, { input: '4\n', hidden: true }],
      checks: [
        structure('function', { name: 'printDiamond', beforeMain: true, parameters: 1, returnsValue: false }),
        structure('for', { minimum: 2 }),
      ],
      hints: ['الجزء الأول i من 1 إلى n.', 'الجزء الثاني يبدأ من n - 1 وينتهي عند 1.', 'في الاتجاهين المسافات n - i.', 'النجوم 2 * i - 1 مع الحفاظ على المسافات البادئة.'],
    }),

    // مكافأة المحطة التالية: swapNums بالمراجع
    bonusScene('shape-functions-bonus', 'المكافأة المخفية: swapNums', swapBonusCode, 'shape-functions-closing'),
    closingScene('shape-functions-closing', ['shape-repeat', 'shape-rectangle', 'shape-triangle', 'shape-pyramid', 'shape-tree', 'shape-functions-project']),
  ],
});
