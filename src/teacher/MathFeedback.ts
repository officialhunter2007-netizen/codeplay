/** ردود عمرو على أخطاء تحدي الحساب: سبب الخطأ أولاً، ثم التلميحات المتدرجة. */
type Run = { code: string; output: string };
type Rule = [when: (run: Run) => boolean, message: string, scenes?: string[]];

const code = (pattern: RegExp) => (run: Run) => pattern.test(run.code);
const direct = (value: string) => (run: Run) => new RegExp(`<<\\s*${value}\\s*(?:<<|;)|=\\s*${value}\\s*;`).test(run.code);

const RULES: Rule[] = [
  [code(/<<\s*"notebookPrice"/), 'وضعت اسم المتغير بين علامتي اقتباس، فسيعرض الكمبيوتر حروف الاسم لا القيمة التي داخله.', ['welcome']],
  [code(/\bcout\s*<<\s*25\b/), 'ظهر الرقم، لكنك لم تغيّر المتغير. نريد أن يأتي الرقم من القيمة المخزنة داخله.', ['welcome']],
  [code(/\bcin\s*<</), 'الرمز بعد `cin` هو `>>` وليس `<<`.'],
  [code(/\bcout\s*>>/), 'تريد استقبال قيمة لا عرضها. استخدم `cin` للاستقبال.'],
  [code(/[\w)]\s+x\s+[\w(]/), 'في C++ رمز الضرب هو `*` وليس الحرف `x`.'],
  [code(/"\s*\d+\s*[-+*/%]\s*\d+\s*"|=\s*"\d+(?:\.\d+)?"/), 'أصبحت الأعداد نصاً بسبب علامتي الاقتباس. نريد من الكمبيوتر إجراء عملية حسابية عليها.'],
  [(run) => (run.code.match(/\(/g)?.length ?? 0) !== (run.code.match(/\)/g)?.length ?? 0), 'يجب أن يتطابق عدد أقواس الفتح وأقواس الإغلاق.'],
  [code(/%\s*\d+\.\d|\d\.\d*\s*%/), 'عامل الباقي `%` يعمل مع الأعداد الصحيحة فقط.'],
  [code(/\b20\s+8\b/), 'ينقصك رمز العملية بين العددين.', ['m-add']],
  [code(/20\s*\*\s*8|8\s*\*\s*20/), 'هذا رمز الضرب، والمطلوب جمع السعرين.', ['m-add']],
  [direct('28'), 'الناتج صحيح، لكنك لم تجعل الكمبيوتر يحسبه. اكتب العملية.', ['m-add']],
  [code(/paid\s*-\s*money/), 'ابدأ بالمبلغ الأصلي ثم اطرح منه المبلغ المدفوع.', ['m-subtract']],
  [code(/money\s*\+\s*paid/), 'أنت تجمع المبلغين، والمطلوب ما بقي بعد الدفع.', ['m-subtract']],
  [direct('28'), 'دع الكمبيوتر يحسب الفرق بدلاً من كتابته بيدك.', ['m-subtract']],
  [code(/price\s*\+\s*quantity|quantity\s*\+\s*price/i), 'أنت تجمع السعر والكمية. ثمن عدة قطع يُحسب بالضرب.', ['m-multiply', 'm-tickets']],
  [code(/quantity\s*\*\s*quantity/), 'نضرب سعر القطعة في عدد القطع، لا العدد في نفسه.', ['m-multiply']],
  [code(/total\s*=\s*(?:20\s*\*\s*\d+|\d+\s*\*\s*20|\d+)\s*;/), 'جعلت الكمية ثابتة في الكود. استخدم الكمية التي أدخلها المستخدم.', ['m-tickets']],
  [(run) => !/\bcin\s*>>\s*quantity/.test(run.code), 'لم يصل العدد إلى المتغير. يجب استقباله بـ `cin` قبل الحساب.', ['m-input', 'm-tickets']],
  [code(/\(\s*8\s*\*\s*3\s*\)/), 'وضعت الأقواس حول الضرب، ونريد أن يحدث **الجمع** أولاً.', ['m-parens']],
  [code(/(?:70|90)\s*\/\s*4(?![\d.])|\bint\s+total\b[\s\S]*total\s*\/\s*people/), 'القسمة بين عددين صحيحين حُسبت أولاً، وتغيير نوع ما يستقبل النتيجة لا يعيد الكسر.', ['m-double']],
  [code(/remaining\s*=\s*stickers\s*\//), 'القسمة تعطي عدد المجموعات الكاملة. الباقي تحسبه `%`.', ['m-remainder']],
  [code(/hours\s*=\s*totalMinutes\s*%/), '`%` تعطي ما يتبقى، لا عدد الساعات الكاملة.', ['m-time']],
  [code(/minutes\s*=\s*totalMinutes\s*\/|int\s+minutes\s*=\s*\w+\s*\/\s*60/), 'نريد الدقائق **المتبقية** بعد الساعات، لذلك نستخدم `%`.', ['m-time']],
  [code(/totalMinutes\s*[/%]\s*100/), 'الساعة 60 دقيقة لا 100.', ['m-time']],
  [code(/discount\s*=\s*-\s*\d/), 'غيّرت البيانات لتصل إلى الناتج، والمشكلة في العملية نفسها.', ['m-logic']],
  [code(/finalTotal\s*=\s*\d+\s*;/), 'هذا الرقم صحيح لحالة واحدة فقط. استخدم المتغيرين والطرح.', ['m-logic', 'm-discount']],
  [(run) => !/finalTotal\s*=/.test(run.code), 'المطلوب إصلاح المعادلة لا حذفها.', ['m-logic']],
  [code(/subtotal\s*\+\s*discount|discount\s*\+\s*subtotal/), 'الخصم يقلل المبلغ، لذلك يجب طرحه.', ['m-logic', 'm-discount']],
  [(run) => /\bcoffeeCount\b/.test(run.code) && (run.code.match(/cin\s*>>\s*coffeeCount/g)?.length ?? 0) > 1, 'كل قيمة تحتاج إلى متغيرها: استخدم `cakeCount` للثانية.', ['m-cafe']],
  [code(/cin\s*>>\s*cakeCount[\s\S]*cin\s*>>\s*coffeeCount/), 'البرنامج يسأل عن القهوة أولاً ثم الكيك. حافظ على الترتيب.', ['m-cafe']],
  [(run) => !/cin\s*>>\s*discount/.test(run.code), 'لم تحفظ في `discount` القيمة التي يدخلها المستخدم.', ['m-discount']],
  [code(/coffeeCount\s*\+\s*20|cakeCount\s*\+\s*35/), 'أنت تضيف السعر إلى العدد. نحتاج إلى ضرب العدد في سعر الوحدة.', ['m-subtotal']],
  [code(/coffeeTotal\s*\+\s*cakeCount/), 'جمعت تكلفة القهوة مع **عدد** الكيك، والمطلوب تكلفته.', ['m-subtotal']],
  [code(/subtotal\s*=\s*\d+\s*;/), 'هذا الناتج خاص ببيانات معينة. احسبه من الكميات المدخلة.', ['m-subtotal']],
  [direct('52'), 'كتبت الناتج بيدك. اكتب العملية التي تحسبه.', ['m-verify']],
  [code(/int\s+tens\s*=\s*number\s*%\s*10\s*;/), 'هذا يستخرج الآحاد. احذف الآحاد أولاً بالقسمة على 10.', ['m-bonus']],
  [code(/int\s+tens\s*=\s*number\s*\/\s*10\s*%/), 'الأقواس توضّح الترتيب: `(number / 10) % 10`.', ['m-bonus']],
];

export function diagnoseMathMistake(args: {
  sceneId: string; source: string; output: string; compiled: boolean; attempt: number; hints: readonly string[];
}): string | null {
  const { sceneId, source, output, compiled, attempt, hints } = args;
  const run = { code: source.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''), output };
  const rule = RULES.find(([when, , scenes]) => (!scenes || scenes.includes(sceneId)) && when(run));
  const reveal = hints[hints.length - 1];
  if (rule) return attempt >= 3 && reveal ? `${rule[1]}\n\n${reveal}` : rule[1];
  // خطأ ترجمة لا نعرفه: تبقى رسالة المترجم التي تحدد السطر.
  if (!compiled && attempt < 3) return null;
  return hints[Math.min(Math.max(attempt, 1), hints.length) - 1] ?? null;
}
