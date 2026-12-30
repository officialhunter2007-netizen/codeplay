/** رد عمرو على محاولة لم تنجح في تحدي enum: الخطأ الشائع أولاً، ثم تلميح متدرج. لا يعرض أنماط الفحص. */
export function diagnoseEnumMistake(
  source: string,
  hints: readonly string[],
  attempts: number,
  compiled: boolean,
): string | null {
  const code = source.replace(/\/\/.*$/gm, '').replace(/"[^"\n]*"/g, '""').replace(/\r/g, '');
  const bodies = [...code.matchAll(/\benum\b[^{;]*\{([^}]*)\}/g)].map((match) => match[1]!);
  if (!compiled) {
    if (/\benum\b[^{;]*\{[^}]*\}(?!\s*;)/.test(code)) return 'ضع `;` بعد القوس `}` الذي يغلق التعداد.';
    if (bodies.some((body) => /\w[ \t]*\n\s*\w/.test(body))) return 'افصل بين قيم التعداد بفاصلة `,`.';
    const outside = code.replace(/\benum\b[^{;]*\{[^}]*\}/g, '');
    if (/\benum\s+class\b/.test(code) && /(?<!::)\b(Low|High|Paid|Delivered|Completed|InProgress|Cancelled)\b/.test(outside)) {
      return 'قيمة `enum class` لا تُكتب وحدها. اكتب اسم التعداد ثم `::` ثم القيمة.';
    }
    // أي خطأ ترجمة آخر يبقى له شرح المترجم.
    return null;
  }
  if (/\bint\s+\w+\s*=\s*(New|Assigned|Closed|Pending|InProgress|Completed)\b/.test(code)) {
    return 'استخدم اسم التعداد نوعاً للمتغير بدل `int`.';
  }
  if (/(^|[;{}])\s*\w+\s*==\s*[\w:]+\s*;/m.test(code)) return '`==` تقارن فقط. لتغيير الحالة استخدم `=`.';
  return hints[Math.min(Math.max(attempts, 1), hints.length) - 1] ?? 'راجع المطلوب، ثم قارنه بالكود.';
}
