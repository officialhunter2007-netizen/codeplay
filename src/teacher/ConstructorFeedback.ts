/** ردود عمرو على الأخطاء الشائعة في درس المُنشئات؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseConstructorMistake(sceneId: string, source: string): string | null {
  const bare = source.replace(/\/\/.*$/gm, '').replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  if (/\bvoid\s+MaintenanceRequest\s*\(/.test(bare)) return 'المُنشئ ليس له نوع إرجاع. احذف `void`.';
  const other = [...bare.matchAll(/^[ \t]*(\w+)\s*\([^()]*\)\s*\{/gm)].map((match) => match[1]!)
    .find((name) => !['MaintenanceRequest', 'if', 'for', 'while', 'switch', 'main'].includes(name));
  if (other) return `اسم المُنشئ يجب أن يطابق اسم الفئة \`MaintenanceRequest\` حرفياً، لا \`${other}\`.`;
  if (/\b(?:device|status)\s*=/.test(bare) && !/\bstring\s+(?:\w+\s*,\s*)?(?:device|status)\b[^)]*;/.test(bare)) return 'المُنشئ يهيئ متغيرات لم تعرّفها. أضف `device` و`status` تحت `private`.';
  if (/\.\s*MaintenanceRequest\s*\(/.test(bare)) return 'المُنشئ لا يُستدعى بعد إنشاء الكائن. مرّر القيم في سطر الإنشاء.';
  if ((bare.match(/\bMaintenanceRequest\s*\(\s*\)\s*\{/g)?.length ?? 0) > 1) return 'مُنشئان بالمعاملات نفسها. يجب أن يختلفا في عددها أو أنواعها؛ أسماء المعاملات لا تكفي.';
  if (/\bMaintenanceRequest\s+\w+\s*\(\s*\)\s*;/.test(bare)) return 'القوسان الفارغان هنا يجعلان C++ تظنها دالة. لإنشاء الكائن دون قيم احذف `()`.';
  const params = /\bMaintenanceRequest\s*\(\s*(?:const\s+)?string\b/.test(bare);
  if (params && /\bMaintenanceRequest\s+\w+\s*\(\s*""\s*\)/.test(bare)) return 'المُنشئ يطلب معاملين، ومررت قيمة واحدة.';
  if (params && !/\bMaintenanceRequest\s*\(\s*\)/.test(bare) && /\bMaintenanceRequest\s+\w+\s*;/.test(bare)) return 'عرّفت مُنشئاً بمعاملين، فلم يعد الإنشاء دون قيم متاحاً. أضف مُنشئاً دون معاملات.';
  if (sceneId !== 'ct-default' && /\(\s*"(?:New|Open|Waiting|Completed|In Progress)"\s*,\s*"(?:Printer|Server|Laptop|Router|Monitor|Keyboard)"/.test(source)) return 'الترتيب معكوس: الجهاز أولاً ثم الحالة.';
  if (/\b(device|status)\s*=\s*\1\s*;/.test(bare)) return 'المعامل وعضو الكائن لهما الاسم نفسه، فلا يصل شيء إلى الكائن. سمِّ المعامل `d` أو `s`.';
  return null;
}
