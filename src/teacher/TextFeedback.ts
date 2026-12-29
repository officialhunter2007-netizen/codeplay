/** ردود عمرو على الأخطاء الشائعة في درس النصوص؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseTextMistake(sceneId: string, source: string): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  // نحذف محتوى النصوص حتى لا يُقرأ كأنه كود.
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  if (/\bstring\s+\w+\s*=\s*\d/.test(bare)) return 'عرّفت المتغير نصاً، لكنك لم تكتب القيمة نصاً. ضعها بين علامتي اقتباس مزدوجتين.';
  if (sceneId === 'tx-phone') {
    if (/\bint\s+(?:productCode|phoneNumber|invoiceNumber|postalCode)\b/.test(bare)) return 'هذه ليست كمية نحسب بها. نحتاج إلى أصفارها الأولى، فاستخدم `string`.';
    if (/\bstring\s+(?:productCount|pieces|price|weight)\b/.test(bare)) return 'يمكن حفظها نصاً، لكنها قيمة نحسب بها. اختر النوع بحسب وظيفة البيانات لا شكلها.';
  }
  if (/\.\s*length\b(?!\s*\()/.test(bare)) return '`length` دالة، فلا يكفي اسمها. استدعها بالقوسين `()`.';
  if (/\.\s*length\s*\(\s*\)\s*(?:==|!=)\s*""/.test(bare)) return 'طول النص عدد، فقارنه بعدد دون علامتي اقتباس.';
  if (/\[\s*\d+\s*\]\s*=(?!=)\s*""/.test(bare)) return "الموقع يحمل **حرفاً** واحداً. استخدم الاقتباس المفرد، مثل `'E'`.";
  if (/\bgetline\s*\(\s*(?!cin\b)\w+\s*,\s*cin\b/.test(bare)) return 'الترتيب مهم: مصدر الإدخال `cin` أولاً، ثم المتغير.';

  if (sceneId === 'tx-index') {
    if (/\bcode\s*\[\s*7\s*\]/.test(bare)) return 'النص سبعة أحرف، فمواقعه من 0 إلى 6. لا يوجد حرف في الموقع 7.';
    if (/\bcode\s*\[\s*1\s*\]/.test(bare)) return 'تذكّر أن الحرف الأول في الموقع صفر، ولا تتجاهل الشرطة عند العدّ.';
  }
  if (sceneId === 'tx-substr') {
    if (/substr\s*\(\s*\d+\s*,\s*8\s*\)/.test(bare)) return 'الرقم الثاني هو **عدد** الأحرف، وليس موقع النهاية.';
    if (/orderCode\s*\.\s*substr\s*\(\s*10\b|parcelCode\s*\.\s*substr\s*\(\s*4\b|shopCode\s*\.\s*substr\s*\(\s*6\b/.test(bare)) return 'بدأت من الحرف الثاني، ففقدت أول رقم. راجع المواقع من صفر.';
  }
  if (sceneId === 'tx-find') {
    if (/==\s*string\s*::\s*npos/.test(bare)) return 'اخترت الحالة المعاكسة: المساواة مع `string::npos` تعني أن الكلمة **غير** موجودة.';
    if (/find\s*\(\s*"(?:Damaged|Delayed|Broken)"/.test(code)) return 'البحث يميز بين الأحرف الكبيرة والصغيرة. اكتب الكلمة بأحرف صغيرة.';
    if (/find\s*\([^)]*\)/.test(bare) && !/npos/.test(bare)) return 'قارن نتيجة `find` مع `string::npos` لتعرف هل وُجدت الكلمة.';
  }
  if (sceneId === 'tx-update' && /productCode\s*\[\s*1\s*\]\s*=(?!=)/.test(bare)) return 'الموقع 1 ليس الحرف الأول. راجع المواقع قبل التعديل.';
  if (sceneId === 'tx-append') {
    if (/deliveryNote\s*=(?!=)\s*""/.test(bare) && !/\+=/.test(bare)) return 'هذا **يستبدل** الملاحظة القديمة. نريد الإضافة، فاستخدم `+=`.';
    if (/\+=\s*[A-Za-z]/.test(bare)) return 'النص الذي تضيفه يجب أن يكون بين علامتي اقتباس مزدوجتين.';
    if (/\+=\s*"(?:-|Keep|Call|Ring)/.test(code)) return 'الإضافة لا تنشئ مسافات وحدها. ابدأ النص المضاف بـ ` - `.';
  }
  if (sceneId === 'tx-project') {
    if (/deliveryNote\s*=(?!=)\s*""/.test(bare)) return 'بهذا تختفي تعليمات العميل. أضف التنبيه بـ `+=` ولا تستبدلها.';
    if (/find\s*\(\s*"Fragile"/.test(code)) return '`fragile` و`Fragile` ليستا متطابقتين في البحث.';
    if (/substr\s*\(\s*4\s*,/.test(bare)) return 'اكتب مواقع الأحرف من صفر: `P` و`K` والشرطة، ثم أول رقم من السنة في الموقع 3.';
  }
  return null;
}
