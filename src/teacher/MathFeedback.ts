/** ردود عمرو على أخطاء تحدي الحساب: سبب الخطأ أولاً، ثم التلميحات المتدرجة. */
type Run = { code: string; output: string };
type Rule = [when: (run: Run) => boolean, message: string, scenes?: string[]];

const code = (pattern: RegExp) => (run: Run) => pattern.test(run.code);

const RULES: Rule[] = [
  [code(/\bcin\s*<</), 'الرمز بعد `cin` هو `>>` وليس `<<`.'],
  [code(/(?:bookPrice|books)\s+x\s+(?:bookPrice|books)|(?:penPrice|pens)\s+x\s+(?:penPrice|pens)/), 'في C++ لا نستخدم الحرف x للضرب. رمز الضرب هو `*`.'],
  [code(/bookPrice\s*\+\s*books|books\s*\+\s*bookPrice/), 'أنت جمعت سعر الدفتر مع عدد الدفاتر. المطلوب حساب سعر جميع الدفاتر، لذلك نضرب السعر في العدد.', ['lib-notebooks', 'lib-project']],
  [code(/\bint\s+\w+\s*=\s*\w+\s*[-+*]\s*\w+[ \t]*(?:\n|$)/), 'هذا السطر يحتاج إلى `;` في نهايته لإنهاء التعليمة.'],
  [code(/books\s*\+\s*pens|pens\s*\+\s*books/), 'هذا السطر يجمع عدد الدفاتر وعدد الأقلام، فيعطينا عدد القطع فقط. نحن نريد إجمالي المال، لذلك نستخدم متغيرَي التكلفة، وليس متغيرَي العدد.', ['lib-pens', 'lib-project']],
  [code(/\btotal\s*-\s*money\b/), 'عكست ترتيب الطرح. أنت تريد معرفة ما بقي من الميزانية، لذلك تطرح تكلفة المشتريات من الميزانية، وليس العكس. ترتيب العددين في الطرح يغيّر النتيجة.', ['lib-remaining', 'lib-project']],
  [code(/"Books\?"[^;]*;\s*cin\s*>>\s*(?:pens|money)\b|"Pens\?"[^;]*;\s*cin\s*>>\s*(?:books|money)\b|"Money\?"[^;]*;\s*cin\s*>>\s*(?:books|pens)\b/), 'البرنامج يستقبل القيم بالترتيب الذي كتبت به تعليمات `cin`. طلبت عدد الدفاتر أولاً، لذلك خزّن القيمة الأولى في `books`، ثم الأقلام، ثم الميزانية.', ['lib-input']],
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
