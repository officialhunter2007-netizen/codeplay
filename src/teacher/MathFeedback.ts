/** ردود عمرو على أخطاء تحدي الحساب: سبب الخطأ أولاً، ثم التلميحات المتدرجة. */
type Run = { code: string; output: string };
type Rule = [when: (run: Run) => boolean, message: string, scenes?: string[]];

const code = (pattern: RegExp) => (run: Run) => pattern.test(run.code);

const RULES: Rule[] = [
  [code(/\bcin\s*<</), 'الرمز بعد `cin` هو `>>` وليس `<<`.'],
  [code(/notebook(?:Price|Count)\s+x\s+notebook(?:Price|Count)|pen(?:Price|Count)\s+x\s+pen(?:Price|Count)/), 'في C++ لا نستخدم الحرف x للضرب. رمز الضرب هو `*`.'],
  [code(/notebookPrice\s*\+\s*notebookCount|notebookCount\s*\+\s*notebookPrice/), 'أنت جمعت سعر الدفتر مع عدد الدفاتر. المطلوب حساب سعر جميع الدفاتر، لذلك نضرب السعر في العدد.', ['lib-notebooks', 'lib-project']],
  [code(/\bint\s+\w+\s*=\s*\w+\s*[-+*]\s*\w+[ \t]*(?:\n|$)/), 'هذا السطر يحتاج إلى `;` في نهايته لإنهاء التعليمة.'],
  [code(/notebookCount\s*\+\s*penCount|penCount\s*\+\s*notebookCount/), 'هذا السطر يجمع عدد الدفاتر وعدد الأقلام، فيعطينا عدد القطع فقط. نحن نريد إجمالي المال، لذلك نستخدم متغيرَي التكلفة، وليس متغيرَي العدد.', ['lib-pens', 'lib-project']],
  [code(/\btotal\s*-\s*budget\b/), 'عكست ترتيب الطرح. أنت تريد معرفة ما بقي من الميزانية، لذلك تطرح تكلفة المشتريات من الميزانية، وليس العكس. ترتيب العددين في الطرح يغيّر النتيجة.', ['lib-remaining', 'lib-project']],
  [code(/"Notebook count:"[^;]*;\s*cin\s*>>\s*(?:penCount|budget)\b|"Pen count:"[^;]*;\s*cin\s*>>\s*(?:notebookCount|budget)\b|"Budget:"[^;]*;\s*cin\s*>>\s*(?:notebookCount|penCount)\b/), 'البرنامج يستقبل القيم بالترتيب الذي كتبت به تعليمات `cin`. طلبت عدد الدفاتر أولاً، لذلك خزّن القيمة الأولى في `notebookCount`، ثم الأقلام، ثم الميزانية.', ['lib-input']],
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
