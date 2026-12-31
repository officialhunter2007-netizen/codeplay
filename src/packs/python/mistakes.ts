/** دعم فوري دافئ لأخطاء المبتدئ الشائعة في الدرس الأول. */
export function lessonMistake(code: string, output: string, ran: boolean, attempt: number, hints: readonly string[]): string {
  const hint = hints[Math.min(attempt - 1, hints.length - 1)] ?? '';
  const help = attempt >= 3 ? '\n\nإن بقيت متعثراً فاضغط **لم أفهم**، وسأشرح لك من جديد.' : '';
  return `${cause(code, output, ran)}\n\n${hint}${help}`;
}

function cause(code: string, output: string, ran: boolean): string {
  if (ran) return 'البرنامج عمل، وهذا جيد. لكن النتيجة أو طريقة الكتابة تختلف قليلاً عن المطلوب.';
  if (/[“”«»‘’]/.test(code)) return 'لا بأس. علامة التنصيص مكتوبة بشكل لا يفهمه الكمبيوتر.\n\nحوّل لوحة المفاتيح إلى الإنجليزية، وامسح العلامة، واكتب `"` من جديد.';
  const bare = code.replace(/"[^"\n]*"|'[^'\n]*'/g, '""').replace(/#.*$/gm, '');
  if (/["']/.test(bare.replace(/""/g, ''))) return 'لا بأس. توجد علامة تنصيص واحدة بلا الثانية.\n\nضع `"` قبل الكلام و `"` بعده.';
  if (bare.split('(').length !== bare.split(')').length) return 'لا بأس. يوجد قوس ناقص.\n\nكل `(` يحتاج إلى `)` يغلقه.';
  if (/\b(Print|PRINT)\b/.test(bare)) return 'لا بأس. `print` تُكتب كلها بحروف صغيرة، فغيّر `P` إلى `p`.';
  if (/[\u0621-\u064A]/.test(bare)) return 'لا بأس. توجد حروف عربية خارج علامتي التنصيص.\n\nامسحها، وحوّل لوحة المفاتيح إلى الإنجليزية.';
  if (/IndentationError/.test(output)) return 'لا بأس. توجد مسافة زائدة في أول أحد الأسطر.\n\nامسحها حتى يبدأ السطر من البداية.';
  const name = /name '([^']+)' is not defined/.exec(output)?.[1];
  if (name) return `لا بأس. الكمبيوتر لا يعرف الكلمة \`${name}\`.\n\nتأكد من حروفها، ومن أنك خزنت فيها رقماً في سطر **قبل** استعمالها.\n\nوإن أردت عرضها ككلام، فضعها بين علامتي تنصيص.`;
  return 'لا بأس، الخطأ جزء من التعلم. قارن سطرك بالمطلوب حرفاً حرفاً.';
}
