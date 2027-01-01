/**
 * تسامح عمرو مع كتابة النصوص — قاعدة واحدة لكل دروس المنصة.
 *
 * الدرس درس برمجة لا حصة إملاء: ما يكتبه الطالب بين علامتي التنصيص لا يُرسَّب
 * بسبب حرف كبير أو صغير، أو حرف ناقص أو زائد، أو همزة، أو مسافة، أو علامة ترقيم.
 * ويبقى الفحص دقيقاً في كل ما هو برمجة: أسماء الأوامر والمتغيرات، والأرقام،
 * وترتيب الأسطر، وكل نص يحسبه البرنامج ولا يكتبه الطالب بيده.
 */

const WORD = /[A-Za-z\u0621-\u0652]+/g;
const LETTER = /[A-Za-z\u0621-\u064A]/;
/** تعليق (يُتجاهل) أو نص بين علامتي تنصيص. */
const LITERAL = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'/g;
const FILE_NAME = /^\S+\.[A-Za-z0-9]{1,4}$/;

const fold = (word: string) => word.toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي');

/** حرف واحد ناقص أو زائد أو مبدّل، أو حرفان متجاوران انقلبا. */
function oneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  if (a.length !== b.length) {
    const [long, short] = a.length > b.length ? [a, b] : [b, a];
    return long.slice(i + 1) === short.slice(i);
  }
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** هل `written` هي `wanted` نفسها بخطأ إملائي يُغتفر؟ */
export function sameWord(written: string, wanted: string): boolean {
  const a = fold(written);
  const b = fold(wanted);
  // الكلمات القصيرة تتغير معانيها بحرف واحد، فلا يُغتفر فيها إلا حالة الأحرف والهمزة.
  return a === b || (b.length >= 4 && a.length >= 3 && oneEdit(a, b));
}

/** أجزاء النص التي تحمل المعنى: دون ترقيم الجمل والمسافات. الفاصلة الملتصقة (`a,b`) تبقى لأنها بيانات. */
const meaning = (text: string) => text.replace(/[.:!?؟،,;]+(?=\s|$)/g, ' ').match(TOKEN) ?? [];

/** النص المطلوب الذي قصده الطالب بكلامه كله، وإن اختلف الترقيم أو المسافات أو الإملاء. */
function intended(content: string, targets: readonly string[]): string | undefined {
  if (content.includes('\\')) return undefined;
  const got = meaning(content);
  return targets.find((target) => {
    if (target === content || target.includes('\\') || target.includes('\n') || !/[A-Za-z\u0621-\u064A]{2}/.test(target)) return false;
    const want = meaning(target);
    return got.length === want.length && want.every((word, index) => got[index] === word || sameWord(got[index]!, word));
  });
}

/** الرقم الذي ينتهي به السطر بإشارته: `-19` غير `19`. */
export const endingNumber = (line: string) => /(?<![\d.])(?:(?<!\S)-)?\d+(?:\.\d+)?$/.exec(line)?.[0];

/** هل في كل سطر فيه رقم مطلوب كلامٌ (أي كلام) ثم الرقم نفسه؟ والأسطر الأخرى حرفية. */
export function sameValues(actual: string, expected: string): boolean {
  const got = lines(actual);
  const want = lines(expected);
  return got.length === want.length && want.every((line, index) => {
    const number = LETTER.test(line) ? endingNumber(line) : undefined;
    if (!number) return got[index] === line;
    return LETTER.test(got[index]!) && endingNumber(got[index]!) === number;
  });
}

/** النصوص التي كتبها الطالب بيده بين علامتي التنصيص. */
export function literalsOf(code: string): string[] {
  return [...code.matchAll(LITERAL)]
    .filter((match) => match[1] === undefined)
    .map((match) => match[2] ?? match[3] ?? '');
}

export interface Forgiven {
  code: string;
  output: string;
}

/**
 * يصحّح إملاء ما كتبه الطالب بين علامتي التنصيص ليطابق كلمات المطلوب، ثم يطبّق
 * التصحيح نفسه على الناتج. ما خارج علامتي التنصيص لا يُمس.
 */
export function forgive(code: string, output: string, targets: readonly string[]): Forgiven {
  const wanted = [...new Set(targets.flatMap((target) => target.replace(/\\./g, ' ').match(WORD) ?? []))];
  const exact = new Set(wanted);
  const fixes = new Map<string, string>();
  const fix = (word: string) => {
    if (exact.has(word)) return word;
    const match = wanted.find((target) => fold(target) === fold(word))
      ?? wanted.find((target) => sameWord(word, target));
    if (!match) return word;
    fixes.set(word, match);
    return match;
  };
  const sentences = new Map<string, string>();
  const repaired = code.replace(LITERAL, (whole, comment: string | undefined, double: string | undefined, single: string | undefined) => {
    const content = double ?? single;
    // الحرف المفرد واسم الملف قيمتان دقيقتان لا إملاء.
    if (comment !== undefined || content === undefined || content.length < 2 || FILE_NAME.test(content)) return whole;
    const quote = whole[0]!;
    const target = intended(content, targets);
    if (target && !target.includes(quote)) {
      sentences.set(content, target);
      return `${quote}${target}${quote}`;
    }
    const parts = content.split(/(\\.)/).map((part) => (part.startsWith('\\') ? part : part.replace(WORD, fix)));
    return `${quote}${parts.join('')}${quote}`;
  });
  const whole = [...sentences].reduce((text, [from, to]) => text.split(from).join(to), output);
  return { code: repaired, output: whole.replace(WORD, (word) => fixes.get(word) ?? word) };
}

const lines = (value: string) => value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd().split('\n');

/** كلمات السطر وأرقامه ورموزه، دون المسافات وعلامات الترقيم. */
const TOKEN = /\d+(?:[.,:]\d+)*|[A-Za-z\u0621-\u0652]+|[^\sA-Za-z\u0621-\u0652\d.:!?؟،,]/g;

/** سطر فيه كلام: لا تهم المسافات ولا الترقيم، ولا إملاء ما كتبه الطالب بيده. */
function sameLine(actual: string, expected: string, typed: ReadonlySet<string>): boolean {
  if (/^[ \t]*/.exec(actual)![0] !== /^[ \t]*/.exec(expected)![0]) return false;
  const got = actual.match(TOKEN) ?? [];
  const want = expected.match(TOKEN) ?? [];
  return got.length === want.length && want.every((word, index) => (
    got[index] === word || (writtenBy(got[index]!, typed) && sameWord(got[index]!, word))
  ));
}

/** هل جاءت الكلمة مما كتبه الطالب: كما هي، أو ملتصقة بغيرها، أو حرفاً مأخوذاً منها. */
function writtenBy(word: string, typed: ReadonlySet<string>): boolean {
  if (typed.has(word)) return true;
  const parts = [...typed];
  return word.length === 1
    ? parts.some((part) => part.length > 1 && part.includes(word))
    : parts.some((part) => part.length >= 3 && word.includes(part));
}

/**
 * تطابق الناتج سطراً بسطر. `code` هو كود الطالب: منه نعرف الكلمات التي كتبها بيده.
 * الأسطر التي لا حروف فيها (أرقام ورسوم) تبقى حرفية.
 */
export function sameOutput(actual: string, expected: string, code: string): boolean {
  const typed = new Set(literalsOf(code).flatMap((text) => text.replace(/\\./g, ' ').match(WORD) ?? []));
  const got = lines(actual);
  const want = lines(expected);
  return got.length === want.length && want.every((line, index) => (
    LETTER.test(line) ? sameLine(got[index]!, line, typed) : got[index] === line
  ));
}

/** النصوص المطلوبة التي يذكرها شرط النجاح نفسه. */
export function targetsOf(condition: unknown, expectedOutput?: string): string[] {
  const node = condition as {
    type?: string; value?: string; values?: string[]; pattern?: string; referenceCode?: string;
    conditions?: unknown[]; condition?: unknown; tests?: Array<{ expected?: string; values?: string[] }>;
  };
  const value = node.value === '{{expected_output}}' ? expectedOutput : node.value;
  switch (node.type) {
    case 'all':
    case 'any':
      return (node.conditions ?? []).flatMap((item) => targetsOf(item, expectedOutput));
    case 'not':
      return targetsOf(node.condition, expectedOutput);
    case 'output_equals':
    case 'output_equals_trim_end':
    case 'output_contains':
      return value ? [value] : [];
    case 'output_contains_all':
      return node.values ?? [];
    case 'output_matches_regex':
      return [(node.pattern ?? '').replace(/\\./g, ' ')];
    case 'code_contains':
      return value ? [...literalsOf(value), ...(/[()=;]/.test(value) ? [] : [value])] : [];
    case 'code_matches_regex': {
      const pattern = (node.pattern ?? '').replace(/\\s[*+?]?/g, ' ').replace(/\[(?:\\?['"]){2}\]/g, '"');
      const quoted = literalsOf(pattern).filter((text) => !/[\\[\](){}|*+^$]/.test(text));
      // الكلام العربي في نمط الكود لا يكون إلا نصاً يُطبع.
      return [...quoted, ...(pattern.match(/[\u0621-\u0652]+/g) ?? [])];
    }
    case 'mutate_and_run':
    case 'behaves_like':
      return literalsOf(node.referenceCode ?? '');
    case 'custom_tests':
      return (node.tests ?? []).flatMap((test) => [test.expected ?? '', ...(test.values ?? [])]);
    default:
      return [];
  }
}
