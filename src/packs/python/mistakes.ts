/**
 * تشخيص دقيق لمحاولة الطالب في درس الفاتورة: يقارن ما ظهر بالمطلوب حرفاً حرفاً،
 * ويقول أين الخطأ بالتحديد. ما لا يُعرف سببه بيقين (certain = false) يذهب إلى المعلم الذكي.
 */
import { endingNumber as lastNumber, forgive, sameOutput, sameValues } from '../../engine/leniency';
import type { CheckCondition, HighlightAnchor } from '../../types/scene';

export interface Attempt {
  code: string;
  /** الكود كما تركه عمرو قبل أن يعدله الطالب. */
  starter: string;
  stdout: string;
  stderr: string;
  ran: boolean;
  check?: CheckCondition;
  hints: readonly string[];
  attempt: number;
}

export interface Diagnosis {
  message: string;
  certain: boolean;
  highlights: HighlightAnchor[];
  expected?: string;
}

const RUN = 'اضغط **تشغيل**.';

/** اسم بحروف إنجليزية، وليس كلمة `Welcome` التي بدأ بها المحرر. يُستعمل مع العلم `i`. */
export const ENGLISH_NAME = String.raw`^\s*(?!welcome\s*$)[a-z][a-z .'-]*\s*$`;

/** سبب رفض الاسم في المهمة الأولى. */
function nameCause(written: string): string {
  if (/[\u0600-\u06FF]/.test(written)) return 'ظهر اسمك بالحروف العربية، وهنا نريده **بالحروف الإنجليزية**.\n\nمثلاً: أحمد يُكتب `Ahmed`.';
  if (/^\s*welcome\s*$/i.test(written)) return 'ما زالت كلمة `Welcome` هي التي تظهر، دون تغيير.\n\nامسحها، واكتب مكانها اسمك بالإنجليزية.';
  return 'المطلوب أن يظهر **اسمك** بحروف إنجليزية، مثل `Ahmed`.\n\nاكتبه بين علامتي التنصيص.';
}

export function expectedOutput(check?: CheckCondition): string | undefined {
  if (!check) return undefined;
  if (check.type === 'output_equals_trim_end') return check.value;
  if (check.type === 'all') return check.conditions.map(expectedOutput).find((value) => value !== undefined);
  return undefined;
}

const freeLabels = (check?: CheckCondition): boolean => check?.type === 'all'
  ? check.conditions.some(freeLabels)
  : check?.type === 'output_equals_trim_end' && Boolean(check.freeLabels);

/** مهمة كلامها حر: لا يُذكر للطالب إلا الأرقام، ووجود كلام قبلها. */
function valueCause(actual: string, expected: string): string {
  const got = actual.split('\n');
  const want = expected.split('\n').map((line) => lastNumber(line)!);
  if (!actual) return 'لم يظهر شيء. أضف سطر `print`.';
  if (got.every((line, index) => lastNumber(line) === want[index]) && got.length === want.length) {
    return 'الأرقام صحيحة. بقي أن تكتب قبل كل رقم كلاماً من اختيارك بين علامتي تنصيص، ثم فاصلة `,`.';
  }
  if (got.length !== want.length) return `المطلوب عدد الأسطر الظاهرة: \`${want.length}\`. وعندك الآن: \`${got.length}\`.`;
  const row = got.findIndex((line, index) => lastNumber(line) !== want[index]);
  return `في السطر الظاهر رقم \`${row + 1}\`، المطلوب أن ينتهي بالرقم \`${want[row]}\`.`;
}

const block = (value: string) => `\`\`\`\n${value}\n\`\`\``;
/** الناتج الحالي ظاهر في لوحة «النتيجة»، فلا نعيده هنا: السبب أولاً ثم المطلوب. */
const wantedBlock = (expected: string, free = false) => `${free ? 'المطلوب مثل هذا، والكلام من اختيارك:' : 'المطلوب أن يظهر:'}\n\n${block(expected)}`;

/** موضع الكلمة داخل نص بين علامتي تنصيص، أي حيث يصلحها الطالب. */
function inString(code: string, word: string): { line: number } | null {
  const lines = code.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const strings = lines[index].match(/"[^"]*"|'[^']*'/g) ?? [];
    if (strings.some((item) => item.slice(1, -1).split(/\s+/).includes(word))) return { line: index + 1 };
  }
  return null;
}

/** يصف الفرق بين كلمة مكتوبة وكلمة مطلوبة بجملة واحدة واضحة. */
function wordDifference(actual: string, wanted: string): string {
  const write = `\`${actual}\` اجعلها \`${wanted}\``;
  if (actual.toLowerCase() === wanted.toLowerCase()) {
    const at = [...wanted].findIndex((letter, index) => letter !== actual[index]);
    const size = wanted[at] === wanted[at].toUpperCase() ? 'كبيراً' : 'صغيراً';
    const single = [...wanted].filter((letter, index) => letter !== actual[index]).length === 1;
    return single ? `${write}: الحرف \`${wanted[at]}\` يُكتب ${size}.` : `${write}: انتبه إلى الحروف الكبيرة والصغيرة.`;
  }
  const [short, long] = actual.length < wanted.length ? [actual, wanted] : [wanted, actual];
  if (long.length - short.length === 1) {
    const at = [...long].findIndex((letter, index) => letter !== short[index]);
    if (long.slice(0, at) + long.slice(at + 1) === short) {
      const place = at === long.length - 1 ? 'في آخرها' : at === 0 ? 'في أولها' : 'في وسطها';
      const sign = /[A-Za-z]/.test(long[at]) ? 'الحرف' : 'الرمز';
      return actual === short
        ? `${write}: ينقصها ${sign} \`${long[at]}\` ${place}.`
        : `${write}: فيها ${sign === 'الحرف' ? 'حرف' : 'رمز'} زائد \`${long[at]}\` ${place}.`;
    }
  }
  return `${write}.`;
}

/** سبب مؤكد يخص مهمة بعينها، يُقرأ من كود الطالب لا من ترتيب المحاولات. */
function taskCause(code: string, actual: string, expected = ''): string | undefined {
  const source = code.replace(/#.*$/gm, '');
  // مهمة الضرب: `4 * 2`.
  if (expected === '8') {
    if (/["']/.test(source)) return 'وضعت الحساب بين علامتي تنصيص، فعرضه الكمبيوتر ككلام ولم يحسبه.\n\nاحذف العلامتين.';
    return 'اجعل الكمبيوتر يحسب: اكتب داخل القوسين `4 * 2`.';
  }
  // المصيدة: العدد الجديد كُتب، لكن الحساب لم يُعد بعده.
  if (expected === '30' && /cups\s*=\s*6/.test(source) && !/cups\s*=\s*6[\s\S]*total\s*=/.test(source)) return 'غيّرت العدد إلى `6`، وهذا صحيح.\n\nبقي أن يضرب الكمبيوتر **من جديد**: أضف `total = price * cups` تحت سطر `cups = 6`، وفوق سطر `print`.';
  if (!expected.startsWith('Total: ') || !expected.includes('Change: ')) return undefined;
  const [total, change] = expected.split('\n').map((line) => line.replace(/^\D+/, ''));
  const lines = actual.split('\n');
  if (actual === expected) return 'الأرقام الظاهرة صحيحة، لكنك كتبت بعضها بيدك.\n\nاجعل الكمبيوتر يحسب `total` و`change` من أسماء المتغيرات، ثم اعرضهما.';
  const shows = (value: string) => lines.some((line) => lastNumber(line) === value);
  if (!shows(total)) {
    return lines.length > 1 || /^total/i.test(actual)
      ? `سطر \`Total\` غير صحيح، والمطلوب \`${total}\`.\n\nالمجموع: ثمن القهوة (السعر ضرب العدد) **زائد** ثمن الكيك (السعر ضرب العدد).`
      : 'لم يظهر سطر `Total`.\n\nأضف سطر `print` يعرض الكلام `Total:` ثم المتغير `total`.';
  }
  if (lines.length < 2) return 'سطر `Total` صحيح.\n\nبقي سطر `print` آخر يعرض الكلام `Change:` ثم المتغير `change`.';
  if (!shows(change)) return 'سطر `Total` صحيح، والخطأ في الباقي فقط.\n\nالباقي هو المبلغ المدفوع `paid` **ناقص** المجموع `total`، بهذا الترتيب.';
  return undefined;
}

function outputDifference(attempt: Attempt, actual: string, expected: string): Diagnosis {
  const { code, starter, hints } = attempt;
  const free = freeLabels(attempt.check);
  const hint = hints[Math.min(attempt.attempt - 1, hints.length - 1)] ?? '';
  const result = (message: string, highlights: HighlightAnchor[] = []): Diagnosis => ({ message, certain: true, highlights, expected });
  const finish = (...parts: string[]) => parts.filter(Boolean).join('\n\n');

  if (!code.trim()) {
    return result(finish('المحرر فارغ، فلم يظهر شيء. اكتب المطلوب في المحرر أولاً.', hint, wantedBlock(expected, free), `بعد الكتابة ${RUN}`));
  }

  if (code.trim() === starter.trim()) {
    return result(finish('شغّلت الكود كما هو، دون تغيير. نفّذ المهمة أولاً.', hint, wantedBlock(expected, free), `بعد التعديل ${RUN}`));
  }

  const cause = taskCause(code, actual, expected);
  if (cause) return result(finish(cause, wantedBlock(expected, free), RUN));
  if (free) return result(finish(valueCause(actual, expected), wantedBlock(expected, free), RUN));

  const got = actual.split('\n');
  const want = expected.split('\n');
  if (got.length > 1 && got.length === want.length && [...got].sort().join('\n') === [...want].sort().join('\n')) {
    return result(finish('الأسطر كلها صحيحة، لكن **ترتيبها** مختلف.', 'الكمبيوتر ينفذ من الأعلى إلى الأسفل. رتّب أسطر `print` بترتيب المطلوب.', wantedBlock(expected, free), RUN));
  }

  if (got.length === want.length) {
    const fixes: string[] = [];
    const highlights: HighlightAnchor[] = [];
    let explained = true;
    for (let row = 0; row < want.length; row += 1) {
      if (got[row] === want[row]) continue;
      const a = got[row].trim().split(/\s+/);
      const w = want[row].trim().split(/\s+/);
      if (a.join(' ') === w.join(' ')) { explained = false; break; }
      if (a.length !== w.length) { explained = false; break; }
      for (let index = 0; index < w.length; index += 1) {
        // الترقيم وحده ليس خطأ، فلا يُطلب تعديله.
        if (a[index].replace(/[.:!?؟،,]/g, '') === w[index].replace(/[.:!?؟،,]/g, '')) continue;
        // التعليمة بتغيير كلمة لا تصح إلا إذا كانت الكلمة مكتوبة في نص داخل الكود.
        const at = inString(code, a[index]);
        if (!at) { explained = false; break; }
        fixes.push(`في السطر \`${at.line}\`: ${wordDifference(a[index], w[index])}`);
        highlights.push({ anchor: a[index], line: at.line, style: 'error' });
      }
    }
    if (explained && fixes.length) {
      const title = fixes.length === 1 ? 'بقي **تعديل واحد** فقط:' : fixes.length === 2 ? 'بقي **تعديلان** فقط:' : 'بقيت هذه التعديلات:';
      return result(finish(`قريب جداً! ${title}`, fixes.map((fix, index) => `${index + 1}. ${fix}`).join('\n'), `عدّل داخل علامتي التنصيص فقط، ثم ${RUN}`, wantedBlock(expected, free)), highlights);
    }
  }

  if (got.length === 1 && want.length === 1) {
    const a = actual.trim().split(/\s+/);
    const w = expected.split(/\s+/);
    const lacking = w.filter((word) => !a.includes(word));
    const surplus = a.filter((word) => !w.includes(word));
    const names = (words: string[]) => words.map((word) => `\`${word}\``).join(' و');
    if (lacking.length && !surplus.length && inString(code, a[0])) {
      return result(finish(`البرنامج عمل. ينقص من كلامك: ${names(lacking)}.`, `أضف الناقص داخل علامتي التنصيص في مكانه، ثم ${RUN}`, wantedBlock(expected, free)));
    }
    if (surplus.length && !lacking.length && inString(code, surplus[0])) {
      return result(finish(`البرنامج عمل. في كلامك زيادة: ${names(surplus)}.`, `احذف الزائد من داخل علامتي التنصيص، ثم ${RUN}`, wantedBlock(expected, free)));
    }
  }

  const missing = want.filter((line) => !got.includes(line));
  const extra = got.filter((line) => line && !want.includes(line));
  const what = got.length < want.length && !extra.length ? `ينقص من النتيجة:\n\n${block(missing.join('\n'))}`
    : got.length > want.length && !missing.length ? 'ظهرت أسطر **أكثر** من المطلوب. احذف الزائد.'
    : actual.replace(/\s+/g, '') === expected.replace(/\s+/g, '') ? 'الحروف صحيحة، والفرق في **المسافات** فقط.'
    : '';
  return result(finish('البرنامج عمل، لكن النتيجة لا تطابق المطلوب.', what, hint, wantedBlock(expected, free), RUN));
}

function errorDiagnosis(attempt: Attempt): Diagnosis {
  const { code, stderr } = attempt;
  const line = Number([...stderr.matchAll(/line (\d+)/g)].at(-1)?.[1]) || undefined;
  const where = line ? ` في السطر \`${line}\`` : '';
  const known = (message: string): Diagnosis => ({
    message: `${message}\n\nأصلحه، ثم ${RUN}`,
    certain: true,
    highlights: line && code.split('\n')[line - 1]?.trim() ? [{ anchor: code.split('\n')[line - 1].trim(), line, style: 'error' }] : [],
  });
  if (/\d\s*[x×X]\s*\d/.test(code)) return known(`علامة الضرب${where} هي النجمة \`*\` وليست حرف \`x\`.`);
  if (/[“”«»‘’]/.test(code)) return known(`علامة التنصيص${where} مكتوبة بشكل لا يفهمه الكمبيوتر.\n\nحوّل لوحة المفاتيح إلى الإنجليزية، وامسح العلامة، واكتب \`"\` من جديد.`);
  const bare = code.replace(/"[^"\n]*"|'[^'\n]*'/g, '""').replace(/#.*$/gm, '');
  if (/["']/.test(bare.replace(/""/g, ''))) return known(`توجد${where} علامة تنصيص واحدة بلا الثانية.\n\nالكلام يحتاج علامة قبله وعلامة بعده.`);
  if (bare.split('(').length !== bare.split(')').length) return known(`يوجد${where} قوس ناقص أو زائد.\n\nكل قوس فتح يحتاج إلى قوس إغلاق.`);
  if (/\b(Print|PRINT)\b/.test(bare)) return known(`كلمة \`print\`${where} تُكتب كلها بحروف صغيرة.`);
  if (/[\u0621-\u064A]/.test(bare)) return known(`توجد${where} حروف عربية خارج علامتي التنصيص.\n\nامسحها، وحوّل لوحة المفاتيح إلى الإنجليزية.`);
  if (/IndentationError/.test(stderr)) return known(`توجد${where} مسافة زائدة في أول السطر.\n\nامسحها حتى يبدأ السطر من البداية.`);
  const name = /name '([^']+)' is not defined/.exec(stderr)?.[1];
  const twin = name && [...bare.matchAll(/^\s*([A-Za-z_]\w*)\s*=/gm)].map((match) => match[1]).find((item) => item !== name && item.toLowerCase() === name.toLowerCase());
  if (twin) return known(`خزنت الرقم باسم \`${twin}\`، ثم كتبت${where} \`${name}\`.\n\nالحرف الكبير غير الصغير عند الكمبيوتر. اجعلها \`${twin}\`.`);
  if (name) return known(`الكمبيوتر${where} لا يعرف الكلمة \`${name}\`.\n\nتأكد من حروفها، ومن أنك خزنت فيها رقماً في سطر **قبل** استعمالها.\n\nوإن أردت عرضها ككلام، فضعها بين علامتي تنصيص.`);
  return { message: `توقف البرنامج بسبب خطأ${where}.\n\nقارن هذا السطر بالمطلوب حرفاً حرفاً، أو اضغط **لم أفهم**.`, certain: false, highlights: [] };
}

export function diagnoseLesson(attempt: Attempt): Diagnosis {
  const expected = expectedOutput(attempt.check);
  if (!attempt.ran) return { ...errorDiagnosis(attempt), expected };
  // مخرجات Python على Windows تستعمل CRLF؛ وحّد الأسطر قبل مقارنتها بالمطلوب.
  const written = attempt.stdout.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  // لا يُحاسَب الطالب على إملاء ما بين علامتي التنصيص، فلا يُذكر له حتى لو وُجد خطأ آخر.
  const actual = expected === undefined ? written
    : freeLabels(attempt.check) && sameValues(written, expected) ? expected
    : sameOutput(written, expected, attempt.code) ? expected : forgive(attempt.code, written, [expected]).output;
  if (expected !== undefined && actual !== expected) return outputDifference(attempt, actual, expected);
  if (JSON.stringify(attempt.check ?? '').includes(JSON.stringify(ENGLISH_NAME))) {
    return { message: `${nameCause(written)}\n\nثم ${RUN}`, certain: true, highlights: [], expected };
  }
  const cause = taskCause(attempt.code, actual, expected);
  if (cause) return { message: `${cause}\n\nثم ${RUN}`, certain: true, highlights: [], expected };
  const hint = attempt.hints[Math.min(attempt.attempt - 1, attempt.hints.length - 1)] ?? '';
  return {
    message: `البرنامج عمل، لكن طريقة كتابة الكود ليست المطلوبة في هذه المهمة.\n\n${hint}\n\nثم ${RUN}`,
    certain: false,
    highlights: [],
    expected,
  };
}
