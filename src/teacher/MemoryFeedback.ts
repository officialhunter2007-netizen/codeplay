/** ردود عمرو على الأخطاء الشائعة في درس الذاكرة الديناميكية؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseMemoryMistake(sceneId: string, source: string): string | null {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

  if (/\bint\s+[A-Za-z_]\w*\s*=\s*new\b|\bdouble\s+[A-Za-z_]\w*\s*=\s*new\b/.test(code)) {
    return '`new int[count]` يعيد عنوان مساحة، وليس عدداً واحداً. احفظه في مؤشر: `int* quantities = new int[count];`.';
  }
  if (sceneId === 'mem-new' && /\bquantities\s*=\s*new\s+int\s*\[\s*\d+\s*\]/.test(code)) {
    return 'هذا السطر يحجز عدداً ثابتاً دائماً، وليس العدد الموجود في `count`.';
  }
  if (/\bnew\s+\w+\s*\[/.test(code) && /\bdelete\s+(?!\[)[A-Za-z_]\w*\s*;/.test(code)) {
    return 'حجزت باستخدام `new[]`، فيجب أن يكون التحرير باستخدام `delete[]`.';
  }
  const sized = code.match(/\bnew\s+\w+\s*\[\s*([A-Za-z_]\w*|\d+)\s*\]/)?.[1];
  if (sized && (new RegExp(`(?<!new\\s+\\w+\\s*)\\[\\s*${sized}\\s*\\]\\s*=`).test(code)
    || new RegExp(`<=\\s*${sized}\\b\\s*;`).test(code))) {
    return `آخر فهرس صالح يساوي الحجم ناقص واحد. راجع كيف تصل إلى العنصر رقم \`${sized}\` أو شرط الحلقة.`;
  }
  if (sceneId === 'mem-leak' && /=\s*nullptr/.test(code) && !/delete\s*\[\s*\]/.test(code)) {
    return '`nullptr` يغير قيمة المؤشر فقط، ولا يحرر المساحة المحجوزة.';
  }
  return null;
}
