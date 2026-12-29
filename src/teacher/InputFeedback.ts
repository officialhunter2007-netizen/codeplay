/** ردود عمرو المخصصة لأخطاء درس الإدخال؛ تظهر في فقاعة المعلم نفسها. */
const NUMERIC_LINES: Record<string, number[]> = {
  'in-age': [0], 'in-next-year': [0], 'in-decimal': [0], 'in-two-values': [0, 1], 'in-sum': [0, 1],
  'in-empty-line': [0], 'in-fix-ws': [0], 'i-card-project': [1, 2],
};
const VARS = '(name|fullName|city|age|average)';

export function diagnoseInputMistake(sceneId: string, source: string, stdin: string, compiled: boolean): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  if (/\bcin\s*<</.test(code)) return 'راجع الرمز المستخدم بعد `cin`. هل تستخدم رمز العرض أم الاستقبال؟';
  if (/\bcout\s*>>/.test(code)) return 'أنت تستخدم أمر العرض، لكن المطلوب استقبال قيمة. ما الأمر المسؤول عن القراءة؟';

  const used = code.match(new RegExp(`(?:>>|<<|getline\\s*\\(\\s*cin\\s*,)\\s*${VARS}\\b(?=\\s*(?:;|\\)|<<))`, 'g')) ?? [];
  for (const match of used) {
    const variable = match.match(new RegExp(`${VARS}$`))![1];
    if (!new RegExp(`\\b(?:string|int|double)\\s+${variable}\\b`).test(code)) {
      return 'أين ستُحفظ القيمة التي تدخلها؟ أنشئ المتغير أولاً.';
    }
  }
  if (new RegExp(`<<\\s*"(?:Welcome )?${VARS}(?: \\+ 1)?"`).test(code)) {
    return 'أنت تطبع اسم المتغير كنص، لا القيمة الموجودة داخله.';
  }
  if (/\bint\s+average\b/.test(code)) return 'هذا المتغير يحتاج إلى نوع بيانات يدعم الجزء العشري.';
  if (!compiled) return null;

  const read = code.search(/\bcin\s*>>|\bgetline\s*\(/);
  const shown = code.search(new RegExp(`<<\\s*${VARS}\\b`));
  if (shown >= 0 && read >= 0 && shown < read) return 'راجع ترتيب التنفيذ. هل استقبلت القيمة قبل استخدامها؟';
  if (read < 0 && shown >= 0) return 'أنت تستخدم أمر العرض، لكن المطلوب استقبال قيمة. ما الأمر المسؤول عن القراءة؟';
  if (['in-write-getline', 'i-card-project'].includes(sceneId) && /\bcin\s*>>\s*(?:name|fullName)\b/.test(code)) {
    return 'راجع طريقة القراءة. هل تريد قراءة كلمة أم سطر كامل؟';
  }
  const lines = stdin.split('\n');
  const badNumber = (NUMERIC_LINES[sceneId] ?? []).some((index) => {
    const value = lines[index]?.trim();
    return Boolean(value) && !Number.isFinite(Number(value));
  });
  return badNumber ? 'هذه الخانة تنتظر عدداً. أدخل قيمة رقمية مثل 14.' : null;
}

/** يشرح للمبتدئ أي مدخلات فشل معها برنامجه، بدلاً من «بعض الشروط لم تتحقق». */
export function describeInputTestFailure(
  tests: ReadonlyArray<{ input: string; hidden?: boolean }>,
  expected: readonly string[],
  passed: readonly boolean[],
): string {
  const failed = tests.findIndex((_, index) => passed[index] !== true);
  if (failed < 0) {
    return 'الناتج صحيح، لكن المطلوب في هذه الخطوة طريقة معينة. اقرأ المهمة مرة أخرى، واستعمل التعليمة المذكورة فيها.';
  }
  if (tests[failed].hidden) {
    return 'برنامجك ينجح مع المثال الأول، لكنه يفشل مع قيم أخرى. هل كتبت قيمة ثابتة بدلاً من استعمال المتغير؟';
  }
  const inline = (text: string) => text.trim().split('\n').map((line) => `\`${line}\``).join(' ثم ');
  return [
    `جرّبنا برنامجك بهذه المدخلات: ${inline(tests[failed].input)}.`,
    `وكان المطلوب أن يظهر: ${inline(expected[failed] ?? '')}.`,
    'شغّل بالقيم نفسها وقارن سطراً بسطر.',
  ].join('\n');
}
