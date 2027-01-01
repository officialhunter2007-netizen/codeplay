/** يبسّط خطأ Python الحقيقي: يبقي السطر والموضع ونوع الخطأ كما هي، ويزيل الضجيج، ويضيف معناه بالعربية. */
export interface PythonError {
  line?: number;
  /** سطر الطالب دون المسافات التي في أوله. */
  source?: string;
  caret?: { start: number; length: number };
  name: string;
  detail: string;
  /** غائب حين لا نعرف الخطأ: عندها يُسأل المعلم الذكي. */
  meaning?: string;
}

const FRAME = /^[ \t]*File "(?:[^"\n]*main\.py|<string>|<stdin>)", line (\d+).*$/gm;
const LAST = /^([A-Za-z_]*(?:Error|Exception|Interrupt|Warning)|StopIteration)(?::[ \t]*(.*))?$/gm;
const TRACE = /(?:^|\n)(?:Traceback \(most recent call last\):|[ \t]*File "[^"\n]*main\.py", line \d+)[\s\S]*$/;

/** ما طبعه البرنامج قبل أن يتوقف، دون نص الخطأ إن اختلط به. */
export const withoutTraceback = (output: string) => output.replace(TRACE, '');

function meaningOf(name: string, detail: string, source: string, code: string): string | undefined {
  const quoted = /'([^']+)'/.exec(detail)?.[1];
  if (name === 'NameError' && quoted) {
    const saved = [...code.matchAll(/^\s*([A-Za-z_]\w*)\s*=(?!=)/gm)].map((match) => match[1]!);
    const twin = saved.find((item) => item !== quoted && item.toLowerCase() === quoted.toLowerCase());
    return twin
      ? `Python لا يعرف الاسم \`${quoted}\`. الاسم الذي خزّنت فيه القيمة هو \`${twin}\`، والحرف الكبير عند Python غير الحرف الصغير.`
      : `Python لا يعرف الاسم \`${quoted}\`. تأكد من حروفه، ومن أنك خزّنت فيه قيمة في سطر قبل هذا. وإن كان كلاماً تريد عرضه فضعه بين علامتي تنصيص.`;
  }
  if (/unterminated .*string|EOL while scanning/i.test(detail)) return 'بدأ كلام بعلامة تنصيص ولم ينتهِ بها. أضف علامة التنصيص الثانية في آخر الكلام.';
  if (/'[([{]' was never closed/.test(detail)) return `فُتح القوس \`${quoted}\` ولم يُغلق. أضف قوس الإغلاق في مكانه.`;
  if (/unmatched '/.test(detail)) return `القوس \`${quoted}\` لا يقابله قوس فتح. احذفه، أو أضف قوس الفتح قبله.`;
  if (/Missing parentheses in call to 'print'/.test(detail)) return 'أمر `print` يحتاج قوسين: `(` قبل ما تعرضه، و`)` بعده.';
  if (/forgot a comma/.test(detail)) return 'بين شيئين في هذا السطر تنقص فاصلة `,`.';
  if (/expected ':'/.test(detail)) return 'في آخر هذا السطر تنقص النقطتان `:`.';
  if (/invalid decimal literal/.test(detail) && /\d\s*[xX]\s*\d/.test(source)) return 'علامة الضرب في Python هي النجمة `*`، وليست الحرف `x`.';
  if (/invalid character/.test(detail)) return 'في هذا السطر رمز لا يفهمه Python. حوّل لوحة المفاتيح إلى الإنجليزية، وامسح الرمز، واكتبه من جديد.';
  if (name === 'IndentationError' && /unexpected indent/.test(detail)) return 'في أول هذا السطر مسافة زائدة. احذفها حتى يبدأ السطر من أول المحرر.';
  if (name === 'IndentationError' && /expected an indented block/.test(detail)) return 'هذا السطر يحتاج مسافة في أوله. اضغط زر `Tab` قبل أول حرف فيه.';
  if (name === 'TypeError' && /concatenate str|unsupported operand type/.test(detail)) return 'لا يمكن الحساب بين كلام ورقم. الكلام هو ما بين علامتي التنصيص.';
  if (name === 'ZeroDivisionError') return 'لا يمكن القسمة على صفر.';
  if (name === 'ValueError' && /invalid literal for int|could not convert/.test(detail)) return 'طلب البرنامج رقماً، ووصله شيء ليس رقماً.';
  if (name === 'IndexError') return 'طلب البرنامج عنصراً بعد آخر عنصر موجود. أول عنصر رقمه `0`.';
  if (name === 'KeyError') return 'طلب البرنامج مفتاحاً غير موجود.';
  if (name === 'EOFError') return 'انتظر البرنامج أن تكتب له شيئاً، ولم يصله شيء.';
  return undefined;
}

export function parsePythonError(stderr: string, code: string): PythonError | null {
  const raw = stderr.replace(/\r/g, '');
  const last = [...raw.matchAll(LAST)].at(-1);
  if (!last) return null;
  const name = last[1]!;
  const detail = (last[2] ?? '').trim();
  const frame = [...raw.matchAll(FRAME)].at(-1);
  const line = frame ? Number(frame[1]) : undefined;
  const source = line ? code.split('\n')[line - 1]?.trim() || undefined : undefined;
  let caret: PythonError['caret'];
  if (frame && source) {
    // العلامة التي وضعها Python نفسه، إن وُجدت.
    const [, shown = '', marks = ''] = raw.slice(frame.index + frame[0].length).split('\n');
    if (/^[ \t]*[\^~]+[ \t]*$/.test(marks)) {
      const start = Math.max(0, marks.search(/[\^~]/) - shown.search(/\S/));
      caret = { start, length: Math.max(1, marks.trim().length) };
    } else {
      const word = /'([A-Za-z_]\w*)'/.exec(detail)?.[1];
      const at = word ? source.search(new RegExp(`\\b${word}\\b`)) : -1;
      if (at >= 0) caret = { start: at, length: word!.length };
    }
  }
  return { line, source, caret, name, detail: detail.replace(/ \(detected at line \d+\)|[.?]? Did you mean.*$/g, ''), meaning: meaningOf(name, detail, source ?? '', code) };
}
