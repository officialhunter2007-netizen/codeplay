/** ردود عمرو على الأخطاء الشائعة في درس الملفات؛ تظهر في فقاعة المعلم نفسها. */
export function diagnoseSavingMistake(sceneId: string, source: string): string | null {
  const code = source.replace(/\/\/.*$/gm, '');
  const bare = code.replace(/"(?:\\.|[^"\\\n])*"/g, '""');

  // خطأ في كتابة اسم النوع.
  const typo = bare.match(/\b(ofstrem|ofsteam|ofstram|ofsream|ifstrem|ifsteam|ifstram|ifsream)\b/i)?.[1];
  if (typo) return `\`${typo}\` خطأ إملائي. الاسم الصحيح \`${typo.startsWith('i') ? 'ifstream' : 'ofstream'}\`.`;

  const writers = [...bare.matchAll(/\bofstream\s+(\w+)/g)].map((match) => match[1]!);
  const readers = [...bare.matchAll(/\bifstream\s+(\w+)/g)].map((match) => match[1]!);
  const uses = (name: string, operator: string) => new RegExp(`\\b${name}\\s*${operator}`).test(bare);

  // خطأ في اختيار أداة العملية.
  if (writers.some((name) => uses(name, '>>'))) return 'هذا الملف مفتوح **للكتابة** بـ `ofstream`. للقراءة منه نحتاج `ifstream`، وللكتابة فيه `<<`.';
  if (readers.some((name) => uses(name, '<<'))) return 'هذا الملف مفتوح **للقراءة** بـ `ifstream`. القراءة بـ `>>`، والكتابة تحتاج `ofstream`.';

  // خطأ في وجهة الكتابة.
  if (sceneId === 'fi-write' && writers.length && /cout\s*<<\s*total/.test(bare) && !writers.some((name) => uses(name, '<<'))) {
    return 'فتحت الملف، لكن `cout` ما زال يرسل النتيجة إلى **الشاشة**. أرسلها إلى متغير الملف.';
  }
  if (sceneId === 'fi-read' && readers.some((name) => new RegExp(`cout\\s*<<[^;]*\\b${name}\\b`).test(bare))) {
    return '`report` طريقك إلى الملف وليس الرقم. اعرض المتغير `total`.';
  }
  if (/\b(?:ofstream|ifstream)\s+\w+\s*\(\s*\w+\s*\.\s*txt\s*\)/.test(bare)) return 'اسم الملف نص، فضعه بين علامتي اقتباس مزدوجتين.';
  if ((writers.length || readers.length) && !/#include\s*<fstream>/.test(code)) return 'تعاملك مع الملفات يحتاج السطر `#include <fstream>` في الأعلى.';
  if (/return\s+1\s*;/.test(bare)) return 'المنصة تعدّ `return 1` تشغيلاً فاشلاً. أنهِ البرنامج هنا بـ `return 0;`.';
  return null;
}
