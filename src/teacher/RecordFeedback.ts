/** ردود عمرو على الأخطاء الشائعة في درس struct؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseRecordMistake(sceneId: string, source: string, _stdin: string, compiled: boolean): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  // نحذف النصوص حتى لا تُقرأ كأنها كود.
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');
  const records = [...bare.matchAll(/\b(?:RepairTicket|StoreEmployee|Worker|EmployeeRecord|LibraryLoan)\s+([A-Za-z_]\w*)\s*;/g)].map((match) => match[1]);
  const named = records.length ? `\\b(?:${records.join('|')})` : null;

  if (sceneId === 'rc-mix') return /<<\s*(?:device2|cost2)\b/.test(bare) ? 'التقرير يخص الطلب الأول. راجع الرقم في آخر اسم كل متغير تطبعه.' : null;

  if (/\bstruct\s+\w+\s*\{[^}]*\}(?!\s*;)/.test(bare)) return 'تعريف `struct` يجب أن ينتهي بفاصلة منقوطة. راجع السطر الذي فيه `}`.';
  if (/\bstring\s+(?:number|bookingNumber|cardNumber|id)\s*;/.test(bare)) return 'هذا رقم، لذلك استخدم `int`. اسأل عن نوع القيمة التي سيحتفظ بها الحقل.';
  if (/\b\w*(?:Ticket|employee)\s+(?:RepairTicket|EmployeeRecord)\s*;/i.test(bare)) return 'في تعريف المتغير نكتب النوع أولاً، ثم اسم المتغير.';
  if (/\b(?:RepairTicket|EmployeeRecord)\s*;/.test(bare)) return 'كتبت نوع البيانات فقط، ولم تنشئ متغيراً. أضف اسماً للسجل.';
  if (sceneId === 'rc-independent' && /\bstruct\s+SecondTicket\b/i.test(bare)) return 'لا نحتاج إلى نوع جديد؛ الطلبان لهما البنية نفسها.';

  if (named) {
    if (new RegExp(`${named}\\s*=(?!=)\\s*(?:""|\\d)`).test(bare)) return 'أنت تحاول وضع قيمة في السجل كله. حدد الحقل بعد النقطة.';
    if (new RegExp(`<<\\s*${named}\\s*(?=;|<<)`).test(bare)) return 'نعرض معلومة محددة من السجل. اختر حقلها بعد النقطة، مثل `.customer`.';
    if (new RegExp(`\\bcin\\s*>>\\s*${named}\\s*;`).test(bare)) return 'هذا سجل كامل. حدد الحقل الذي تريد القراءة فيه بعد النقطة.';
  }
  if (/\.\s*(?:customer|name|device|ownerName|borrower|bookTitle)\s*=\s*\d/.test(bare)) return 'هذا الحقل للنصوص، لا للأرقام. راجع الحقل الذي اخترته.';
  if (/\bcin\s*>>\s*(?:ws\s*>>\s*)?\w+(?:\s*\[\s*\w+\s*\])?\s*\.\s*(?:customer|device|borrower|bookTitle)\b/.test(bare)) return '`cin >>` يقرأ كلمة واحدة فقط. استخدم `getline` لقراءة السطر كاملاً.';
  if (/\bcin\s*>>(?!\s*ws)[^;]*;(?:\s*cout\s*<<[^;]*;)*\s*getline\s*\(\s*cin\s*,/.test(bare)) return 'قد يقرأ `getline` نهاية السطر الباقية فيبدو الاسم فارغاً. استخدم `cin >> ws` بعد قراءة الرقم.';

  if (/\bvector\s*<\s*(?:int|double|string)\s*>\s*(?:tickets|staff|loans)\b/.test(bare)) return 'القائمة هنا ستخزن سجلات كاملة. اجعل نوع عناصرها مطابقاً لنوع السجل.';
  if (/\bpush_back\s*\(\s*\w+\s*\.\s*\w+\s*\)/.test(bare)) return 'أنت تضيف حقلاً واحداً. المطلوب تخزين السجل كله، فأرسل اسم السجل وحده.';
  if (/\b(?:tickets|loans|staff)\s*\.\s*(?:number|customer|device|estimatedCost|cardNumber|borrower|bookTitle|loanDays|id|name)\b/.test(bare)) return 'هذه قائمة فيها عدة سجلات. حدد العنصر أولاً بين قوسين مربعين.';
  if (/<=\s*\w+\s*\.\s*size\s*\(\s*\)/.test(bare)) return 'آخر فهرس أقل من عدد العناصر بواحد. اجعل الشرط `<`.';
  if (/\b(?:tickets|loans)\s*\[[^\]]*\]\s*\.\s*\w+\s*=\s*\d+\s*(?:\n\s*(?=cout|return|\})|$)/.test(bare)) return 'أكمل التعليمة بالفاصلة المنقوطة.';

  if (sceneId === 'rc-independent' && /\bfirst(?:Ticket\s*\.\s*estimatedCost\s*=\s*135|\s*\.\s*salary\s*=\s*1000)\b/.test(bare)) return 'القيمة صحيحة، لكنك استهدفت السجل الخطأ. راجع الاسم قبل النقطة.';
  if (sceneId === 'rc-element' && /\btickets\s*\[\s*[34]\s*\]/.test(bare) && !/fourthTicket/.test(bare)) return 'هذا الفهرس خارج القائمة. العدّ يبدأ من صفر.';
  if (sceneId === 'rc-report' && /\bfor\s*\([^)]*\)\s*\{[^}]*\btickets\s*\[\s*\d+\s*\]/.test(bare)) return 'بهذا تطبع السجل نفسه في كل دورة. استخدم الفهرس `i`.';
  if (!compiled && /\btickets\s*\[\s*i\s*\]/.test(bare) && !/\bfor\s*\(/.test(bare)) return 'المتغير `i` يُعرَّف داخل الحلقة. استخدمه حيث يكون متاحاً.';

  if (sceneId === 'rc-project') {
    const loop = bare.search(/\bfor\s*\(/);
    const push = bare.search(/\bpush_back\s*\(/);
    if (loop >= 0 && /\bcin\s*>>\s*currentLoan/.test(bare) && push < 0) return 'ابحث عن موضع `push_back`: يجب أن ينفَّذ مع كل عملية إدخال.';
    if (compiled && loop >= 0 && /\bfor\s*\([^)]*\)\s*\{[^{}]*\bcin\b[^{}]*\}\s*[\w.]*push_back/.test(bare)) return '`push_back` خارج الحلقة، فلا يُضاف كل سجل. ضعه في آخر الدورة.';
  }
  return null;
}
