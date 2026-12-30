import type { CodeRange } from '../types/scene';
import { diagnosticPositionKey, rangeToken } from './TeachingPlan';
import type { Diagnostic, TeachingIssue, TeachingPlan } from './types';

function issueLine(issue: TeachingIssue): number | null {
  return issue.ranges[0]?.line ?? null;
}

function issueKey(issue: TeachingIssue): string {
  const range = issue.ranges[0];
  return `${issue.id}:${range?.line ?? 0}:${range?.from ?? 0}:${range?.to ?? 0}`;
}

const STD_MEANING: Record<string, string> = {
  cout: 'أمر الطباعة على الشاشة',
  cin: 'أمر استقبال ما يكتبه المستخدم',
  endl: 'أمر الانتقال إلى سطر جديد',
  getline: 'الأمر الذي يقرأ سطرًا كاملًا بما فيه المسافات',
  string: 'نوع المتغير الذي يحفظ النصوص',
};

/** One concrete keyboard action that turns the typed name into the intended one. */
function spellingStep(wrong: string, right: string): string {
  if (wrong.toLowerCase() === right.toLowerCase()) return `اكتبها هكذا: \`${right}\` (انتبه للحروف الكبيرة والصغيرة).`;
  let start = 0;
  while (start < wrong.length && wrong[start] === right[start]) start += 1;
  let end = 0;
  while (end < wrong.length - start && end < right.length - start && wrong[wrong.length - 1 - end] === right[right.length - 1 - end]) end += 1;
  const removed = wrong.slice(start, wrong.length - end);
  const added = right.slice(start, right.length - end);
  const after = start > 0 ? ` بعد الحرف \`${right[start - 1]}\`` : ' في أول الكلمة';
  if (removed.length === 1 && added.length === 1) return `غيّر الحرف \`${removed}\` إلى \`${added}\` فتصبح \`${right}\`.`;
  if (!removed && added.length === 1) return `أضف الحرف \`${added}\`${after} فتصبح \`${right}\`.`;
  if (removed.length === 1 && !added) return `احذف الحرف الزائد \`${removed}\` فتصبح \`${right}\`.`;
  return `اكتبها هكذا: \`${right}\`.`;
}

function spellingReason(wrong: string, right: string): string {
  const meaning = STD_MEANING[right];
  return meaning
    ? `المترجم لا يعرف \`${wrong}\`؛ ${meaning} اسمه \`${right}\`.`
    : `المترجم لا يعرف \`${wrong}\`؛ الاسم الذي عرّفته أنت هو \`${right}\`.`;
}

function semicolonStep(lineText: string, column: number): string {
  const previous = lineText.slice(0, Math.max(0, column - 1)).trimEnd().slice(-1);
  return previous ? `اكتب \`;\` مباشرة بعد \`${previous}\`.` : 'اكتب `;` في آخر الأمر.';
}

function reminder(ids: string[]): string {
  if (ids.includes('missing_semicolon')) return '\n\n💡 تذكر: الفاصلة المنقوطة `;` هي نهاية الأمر في C++.';
  if (ids.includes('misspelled_std_name')) return '\n\n💡 تذكر: المترجم يقرأ أسماء الأوامر حرفًا بحرف.';
  return '';
}

export function labelFor(issue: Pick<TeachingIssue, 'id' | 'token'>): string {
  switch (issue.id) {
    case 'cout_not_declared': return 'كلمة Cout غير معروفة';
    case 'misspelled_std_name': return `كلمة ${issue.token || 'الأمر'} غير معروفة`;
    case 'wrong_stream_direction': return 'اتجاه السهمين معكوس';
    case 'missing_semicolon': return 'فاصلة منقوطة ناقصة';
    case 'stray_quote_inside_string': return 'علامة تنصيص في منتصف الكلمة';
    case 'unterminated_string': return 'علامة تنصيص ناقصة';
    case 'single_stream_operator': return 'سهم الطباعة يحتاج <<';
    case 'stray_stream_operator': return 'سهم زائد قبل الفاصلة المنقوطة';
    case 'stream_without_value': return 'سهم الطباعة بلا قيمة';
    case 'missing_stream_operator': return 'سهم الطباعة ناقص قبل endl';
    case 'missing_closing_brace': return 'قوس الإغلاق ناقص';
    case 'missing_opening_brace': return 'قوس البداية ناقص';
    case 'missing_closing_paren': return 'قوس الإغلاق الهلالي ناقص';
    case 'missing_opening_paren': return 'قوس البداية الهلالي ناقص';
    case 'type_mismatch': return 'نوع القيمة غير مناسب';
    case 'undeclared_variable': return 'اسم غير معرّف';
    case 'redefined_variable': return 'اسم مكرر';
    case 'missing_main': return 'نقطة بداية البرنامج ناقصة';
    case 'invalid_main': return 'تعريف main يحتاج مراجعة';
    case 'missing_iostream': return 'مكتبة الإدخال والإخراج ناقصة';
    case 'missing_namespace_std': return 'نطاق std ناقص';
    case 'invalid_include': return 'سطر التضمين غير صحيح';
    case 'stray_character': return 'رمز غير صالح في الكود';
    case 'arabic_semicolon': return 'فاصلة منقوطة عربية';
    case 'arabic_comma': return 'فاصلة عربية';
    case 'smart_quote': return 'علامة تنصيص منحنية';
    case 'invisible_char': return 'حرف غير مرئي';
    case 'tatweel': return 'علامة تطويل';
    case 'arabic_digit': return 'رقم عربي';
    case 'stray_string_literal': return 'نص مستقل زائد';
    case 'multicharacter_literal': return 'تنصيص مفرد حول أكثر من حرف';
    case 'adjacent_string_literals': return 'نصان متلاصقان';
    case 'assignment_in_condition': return 'إسناد داخل الشرط';
    case 'loop_empty_body': return 'جسم الحلقة فارغ';
    case 'missing_return': return 'return ناقص';
    case 'unclassified_error': return 'رسالة تحتاج قراءة';
    case 'additional_errors': return 'أخطاء إضافية';
    case 'logic_wrong_output': return 'الناتج لا يطابق المطلوب';
    default:
      if (issue.id.startsWith('runtime_')) return 'مشكلة أثناء التشغيل';
      return 'موضع يحتاج مراجعة';
  }
}

export interface StructuredCorrectionInput {
  line?: number | null;
  title: string;
  issueId?: string;
  before?: string;
  after?: string;
  guidance?: string;
  manual?: boolean;
}

/** Formats model-first verified steps using the same "من ... إلى ..." wording as local steps. */
export function formatStructuredCorrection(input: StructuredCorrectionInput): string {
  const title = input.title.trim() || 'موضع يحتاج مراجعة';
  const manual = input.manual === true || !input.before || !input.after || input.after === input.before;
  const head = input.line ? `السطر ${input.line} — ${title}` : title;
  const lines = [head];
  if (manual) {
    const guidance = input.guidance?.trim();
    lines.push(guidance ? `ماذا تفعل: ${guidance}` : 'ماذا تفعل: راجع الموضع المظلل وصحّحه بيدك.');
    return lines.join('\n');
  }
  lines.push(formatCorrectionChange(input.issueId, input.before!, input.after!));
  if (input.guidance?.trim()) lines.push(input.guidance.trim());
  return lines.join('\n');
}

export interface CorrectionEdit {
  line: number;
  from: number;
  to: number;
  replacement: string;
  endLine?: number;
  kind?: string;
  errorId?: string;
}

export function correctionDescription(issue: TeachingIssue): string {
  switch (issue.id) {
    case 'cout_not_declared': return 'اسم أمر الطباعة يحتاج حروفاً صغيرة';
    case 'misspelled_std_name': return issue.token ? `كلمة \`${issue.token}\` مكتوبة خطأ` : 'اسم أمر مكتوب خطأ';
    case 'wrong_stream_direction': return 'اتجاه السهمين في أمر الطباعة معكوس';
    case 'missing_semicolon': return 'فاصلة منقوطة ناقصة في نهاية السطر';
    case 'stray_quote_inside_string': return 'علامة تنصيص زائدة في منتصف الكلمة';
    case 'unterminated_string': return 'النص الذي بدأ بعلامة تنصيص لم يُغلق';
    case 'single_stream_operator': return 'سهم الطباعة يحتاج سهمين';
    case 'stray_stream_operator': return 'سهم زائد قبل الفاصلة المنقوطة';
    case 'stream_without_value': return 'سهم الطباعة بلا قيمة';
    case 'missing_stream_operator': return 'سهم الطباعة ناقص قبل endl';
    case 'missing_closing_brace': return 'قوس الإغلاق ناقص';
    case 'missing_opening_brace': return 'قوس البداية ناقص';
    case 'missing_closing_paren': return 'قوس الإغلاق الهلالي ناقص';
    case 'missing_opening_paren': return 'قوس البداية الهلالي ناقص';
    case 'type_mismatch': return 'نوع القيمة غير مناسب';
    case 'undeclared_variable': return 'اسم غير معرّف في هذا الموضع';
    case 'redefined_variable': return 'اسم مكرر في هذا الموضع';
    case 'arabic_semicolon': return 'فاصلة منقوطة عربية بدلاً من الإنجليزية';
    case 'arabic_comma': return 'فاصلة عربية في موضع الكود';
    case 'smart_quote': return 'علامة تنصيص منحنية بدلاً من الإنجليزية';
    case 'invisible_char': return 'حرف غير مرئي داخل الكود';
    case 'tatweel': return 'علامة تطويل زائدة';
    case 'arabic_digit': return 'رقم عربي بدلاً من الإنجليزي';
    case 'stray_character': return 'رمز غير صالح في هذا الموضع';
    default: return labelFor(issue);
  }
}

export function correctionInstruction(issue: TeachingIssue, edit: CorrectionEdit | undefined): string {
  switch (issue.id) {
    case 'cout_not_declared':
      return 'اكتب الاسم بحروف صغيرة دون تغيير بقية السطر.';
    case 'misspelled_std_name': {
      const right = edit?.replacement || 'cout';
      const wrong = issue.token || '';
      return wrong ? spellingStep(wrong, right) : `اكتب الاسم هكذا: \`${right}\`.`;
    }
    case 'wrong_stream_direction':
      return 'اجعل السهمين يشيران إلى `cout` دون تغيير بقية السطر.';
    case 'missing_semicolon':
      return 'أضف فاصلة منقوطة في نهاية الأمر دون تغيير بقية السطر.';
    case 'stray_quote_inside_string':
      return 'احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.';
    case 'unterminated_string':
      return 'أغلق النص بعلامة التنصيص الناقصة دون تغيير بقية السطر.';
    case 'single_stream_operator':
      return 'استبدل السهم المفرد بسهمين `<<` دون تغيير بقية السطر.';
    case 'stray_stream_operator':
      return 'احذف السهم الزائد فقط دون تغيير بقية السطر.';
    case 'stream_without_value':
      return 'أضف قيمة بعد `<<` أو احذف السهم الزائد دون تغيير بقية السطر.';
    case 'missing_stream_operator':
      return 'أضف `<<` قبل `endl` دون تغيير بقية السطر.';
    case 'missing_closing_brace':
      return 'أضف قوس الإغلاق في نهاية الدالة دون تغيير بقية الكود.';
    case 'missing_opening_brace':
      return 'أضف قوس البداية بعد تعريف الدالة دون تغيير بقية الكود.';
    case 'missing_closing_paren':
      return 'أضف القوس الهلالي الناقص دون تغيير بقية السطر.';
    case 'missing_opening_paren':
      return 'أضف القوس الهلالي الناقص دون تغيير بقية السطر.';
    case 'arabic_semicolon':
      return 'استبدل الفاصلة المنقوطة العربية بفاصلة منقوطة إنجليزية `;` دون تغيير بقية السطر.';
    case 'arabic_comma':
      return 'استبدل الفاصلة العربية بالفاصلة الإنجليزية المناسبة دون تغيير بقية السطر.';
    case 'smart_quote':
      return 'استبدل علامات التنصيص المنحنية بعلامات تنصيص إنجليزية مستقيمة.';
    case 'invisible_char':
      return 'احذف الحرف غير المرئي من الكود دون تغيير بقية السطر.';
    case 'tatweel':
      return 'احذف علامة التطويل الزائدة دون تغيير بقية السطر.';
    case 'arabic_digit':
      return 'استبدل الرقم العربي بالرقم الإنجليزي المقابل دون تغيير بقية السطر.';
    default:
      if (issue.id === 'undeclared_variable') {
        const name = issue.token ? `\`${issue.token}\`` : 'هذا الاسم';
        return `المترجم لا يعرف ${name}. تأكد من إملائه، أو عرّفه قبل هذا السطر.`;
      }
      return `قارن الموضع المظلل بمثال الدرس: ${labelFor(issue)}.`;
  }
}

function codeSpan(value: string): string {
  const visible = value.length > 160 ? `${value.slice(0, 157)}…` : value;
  const safe = visible.replace(/`/g, 'ˋ');
  return safe ? `\`${safe}\`` : '—';
}

const masculineChangeIssues = new Set([
  'cout_not_declared',
  'wrong_stream_direction',
  'unterminated_string',
  'single_stream_operator',
  'stray_stream_operator',
  'stream_without_value',
  'missing_stream_operator',
  'missing_closing_brace',
  'missing_opening_brace',
  'missing_closing_paren',
  'missing_opening_paren',
  'type_mismatch',
  'undeclared_variable',
  'redefined_variable',
  'missing_return',
  'invalid_main',
  'missing_namespace_std',
  'invisible_char',
  'arabic_digit',
  'stray_character',
]);

function correctionVerb(issueId: string | undefined): string {
  return issueId && masculineChangeIssues.has(issueId) ? 'اجعله' : 'اجعلها';
}

function formatCorrectionChange(issueId: string | undefined, before: string, after: string): string {
  if (issueId === 'missing_closing_brace') return 'أضف `}` في نهاية الكود.';
  if (issueId === 'missing_opening_brace') return 'أضف `{` بعد تعريف الدالة.';
  if (!before && after) return `أضف ${codeSpan(after.trim())} في الموضع المضاء.`;
  if (before && !after) return `احذف ${codeSpan(before)} من الموضع المضاء.`;
  return `${correctionVerb(issueId)} من ${codeSpan(before)} إلى ${codeSpan(after)}.`;
}

export function lineWithEdits(code: string, line: number, edits: CorrectionEdit[]): string {
  const lines = code.split('\n');
  let text = lines[line - 1] ?? '';
  const ordered = edits
    .filter((edit) => edit.line === line && (edit.endLine ?? edit.line) === line)
    .slice()
    .sort((left, right) => right.from - left.from || right.to - left.to);
  for (const edit of ordered) {
    const start = Math.max(0, edit.from - 1);
    const end = Math.max(start, edit.to - 1);
    if (start > text.length || end > text.length) continue;
    text = `${text.slice(0, start)}${edit.replacement}${text.slice(end)}`;
  }
  return text;
}

function joinArabicList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} و${items[1]}`;
  return `${items.slice(0, -1).join('، ')} و${items.at(-1)}`;
}

export function formatCombinedLineCorrection(input: {
  line: number;
  titles: string[];
  before: string;
  after: string;
  guidance?: string[];
}): string {
  const titles = Array.from(new Set(input.titles.map((title) => title.trim()).filter(Boolean)));
  const head = titles.length <= 1
    ? `السطر ${input.line} — ${titles[0] ?? 'موضع يحتاج مراجعة'}`
    : `السطر ${input.line} — ${titles.length === 2 ? 'خطآن' : `${titles.length} أخطاء`}: ${joinArabicList(titles)}`;
  const change = `اجعله من ${codeSpan(input.before)} إلى ${codeSpan(input.after)}.`;
  const guidance = Array.from(new Set((input.guidance ?? []).map((item) => item.trim()).filter(Boolean)));
  return [head, change, ...guidance].join('\n');
}

function lineSnippetForEdit(lineText: string, edit: CorrectionEdit): { before: string; after: string } | null {
  if (edit.endLine !== undefined && edit.endLine !== edit.line) return null;
  const start = Math.max(0, edit.from - 1);
  const end = Math.max(start, edit.to - 1);
  if (start > lineText.length || end > lineText.length) return null;
  const before = lineText.slice(start, end);
  const after = edit.replacement;
  if (before && after && before.length <= 60 && after.length <= 60) {
    return { before, after };
  }
  return {
    before: lineText.trim(),
    after: `${lineText.slice(0, start)}${edit.replacement}${lineText.slice(end)}`.trim(),
  };
}

function correctionChange(
  issue: TeachingIssue,
  edit: CorrectionEdit | undefined,
  originalCode: string,
): { line: number; before: string; after: string } | null {
  if (!edit) return null;
  const lines = originalCode.split('\n');
  const issueLine = issue.ranges[0]?.line ?? edit.line;
  if (edit.line === issueLine) {
    const snippet = lineSnippetForEdit(lines[issueLine - 1] ?? '', edit);
    if (snippet && snippet.before !== snippet.after) return { line: issueLine, ...snippet };
    return null;
  }
  const snippet = lineSnippetForEdit(lines[edit.line - 1] ?? '', edit);
  if (snippet && snippet.before !== snippet.after) return { line: edit.line, ...snippet };
  return null;
}

export function describeIssueCorrection(
  issue: TeachingIssue,
  edit: CorrectionEdit | undefined,
  originalCode: string,
): string {
  const line = issue.ranges[0]?.line ?? edit?.line ?? 1;
  const head = `السطر ${line} — ${correctionDescription(issue)}`;
  const change = correctionChange(issue, edit, originalCode);
  if (!change) {
    return [
      head,
      `ماذا تفعل: ${correctionInstruction(issue, edit)}`,
    ].join('\n');
  }
  return [
    head,
    formatCorrectionChange(issue.id, change.before, change.after),
    correctionInstruction(issue, edit),
  ].join('\n');
}

function fixedLabel(issue: TeachingIssue): string {
  switch (issue.id) {
    case 'cout_not_declared': return 'كلمة Cout';
    case 'misspelled_std_name': return `كلمة ${issue.token || 'الأمر'}`;
    case 'wrong_stream_direction': return 'اتجاه السهمين';
    case 'missing_semicolon': return 'الفاصلة المنقوطة';
    case 'stray_quote_inside_string': return 'علامة التنصيص';
    case 'unterminated_string': return 'علامة التنصيص';
    default: return 'الخطأ';
  }
}

function describe(issue: TeachingIssue): string {
  const line = issueLine(issue);
  return line ? `في السطر ${line} ${labelFor(issue)}` : labelFor(issue);
}

function diagnosisCount(count: number): { what: string; invite: string } {
  if (count === 1) return { what: 'خطأ صغير واحد', invite: 'تعال نصلحه:' };
  if (count === 2) return { what: 'خطآن صغيران', invite: 'تعال نصلحهما:' };
  if (count <= 10) return { what: `${count} أخطاء صغيرة`, invite: 'تعال نصلحها:' };
  return { what: `${count} خطأً صغيراً`, invite: 'تعال نصلحها:' };
}

export function formatFullDiagnosisMessage(plan: TeachingPlan, _correctedCode: string, corrections: string[]): string {
  const { what, invite } = diagnosisCount(plan.totalCount);
  const lines = corrections.map((correction) => {
    const trimmed = correction.replace(/^\s*-\s*/, '').trimEnd();
    const [first, ...rest] = trimmed.split('\n');
    return [`- ${first}`, ...rest.map((line) => `  ${line.trimStart()}`)].join('\n');
  }).join('\n');
  return `الكود فيه ${what}، ${invite}\n\n${lines}${reminder(plan.issues.map((issue) => issue.id))}`;
}

export function planHighlightRanges(plan: TeachingPlan): CodeRange[] {
  const batch = new Set(plan.batch);
  return plan.issues.flatMap((issue, index) => issue.ranges.map((range) => ({
    ...range,
    style: batch.has(index) ? 'glow' as const : 'soft' as const,
  })));
}

function uniqueDiagnosticsForDisplay(diagnostics: Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const key = diagnosticPositionKey(diagnostic);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Fail-closed display: lists every detected/remaining diagnostic, never only the root. */
export function formatDiagnosticsMessage(diagnostics: Diagnostic[], code = ''): string {
  const unique = uniqueDiagnosticsForDisplay(diagnostics);
  if (!unique.length) return 'قارن الناتج بشرط المهمة الحالية قبل التعديل.';
  const ordered = [...unique].sort((left, right) => {
    const leftLine = left.line ?? left.range?.line ?? Number.MAX_SAFE_INTEGER;
    const rightLine = right.line ?? right.range?.line ?? Number.MAX_SAFE_INTEGER;
    return leftLine - rightLine
      || (left.range?.from ?? left.column ?? 0) - (right.range?.from ?? right.column ?? 0)
      || left.id.localeCompare(right.id);
  });
  const linesForCode = code.split('\n');
  const manualItems: string[] = [];
  const byLine = new Map<number, Array<{ issue: TeachingIssue; edit: CorrectionEdit | undefined }>>();
  for (const diagnostic of ordered) {
    const range = diagnostic.range ?? (diagnostic.line
      ? { line: diagnostic.line, from: diagnostic.column ?? 1, to: (diagnostic.column ?? 1) + 1 }
      : undefined);
    const token = diagnostic.params?.wrong ?? diagnostic.params?.token ?? rangeToken(code, range) ?? '';
    const issue: TeachingIssue = {
      id: diagnostic.id,
      group: diagnosticPositionKey(diagnostic),
      cls: diagnostic.cls,
      ranges: range ? [range] : [],
      token,
      hasFix: Boolean(diagnostic.candidateFix),
    };
    const manual = diagnostic.cls === 'runtime' || diagnostic.cls === 'logic'
      || diagnostic.line === null || diagnostic.line === undefined || !range;
    if (manual) {
      manualItems.push(`- ${diagnostic.params?.message
        ?? (diagnostic.id === 'additional_errors' ? diagnostic.rawMessage : undefined)
        ?? labelFor(issue)}`);
      continue;
    }
    const at = (replacement: string): CorrectionEdit => ({ line: range.line, from: range.from, to: range.to, replacement, errorId: diagnostic.id });
    const edit = diagnostic.candidateFix ? {
      ...diagnostic.candidateFix.range,
      replacement: diagnostic.candidateFix.replacement,
      errorId: diagnostic.id,
    } : diagnostic.params?.right ? at(diagnostic.params.right)
      : diagnostic.id === 'missing_semicolon' ? { ...at(';'), to: range.from }
        : undefined;
    byLine.set(range.line, [...(byLine.get(range.line) ?? []), { issue, edit }]);
  }
  const items = [...byLine].map(([line, entries]) => {
    const text = linesForCode[line - 1] ?? '';
    const titles = entries.map(({ issue }) => correctionDescription(issue));
    const head = entries.length === 1
      ? `- السطر ${line} — ${titles[0]}`
      : `- السطر ${line} — ${entries.length === 2 ? 'خطآن' : `${entries.length} أخطاء`}: ${joinArabicList(titles)}`;
    const body = entries.flatMap(({ issue, edit }) => {
      const wrong = issue.token;
      const right = edit?.replacement;
      if (right && (issue.id === 'misspelled_std_name' || (issue.id === 'undeclared_variable' && wrong))) {
        return [spellingReason(wrong, right), spellingStep(wrong, right)];
      }
      if (issue.id === 'missing_semicolon' && edit) return [semicolonStep(text, edit.from)];
      const snippet = edit && edit.line === line ? lineSnippetForEdit(text, edit) : null;
      if (snippet && snippet.before !== snippet.after) {
        return [formatCorrectionChange(issue.id, snippet.before, snippet.after), correctionInstruction(issue, edit)];
      }
      return [`ماذا تفعل: ${correctionInstruction(issue, edit)}`];
    });
    // Show the finished line only when every mistake on it has a concrete edit.
    const edits = entries.flatMap(({ edit }) => (edit ? [edit] : []));
    const teachesByName = entries.some(({ issue }) => ['misspelled_std_name', 'undeclared_variable', 'missing_semicolon'].includes(issue.id));
    const fixed = teachesByName && edits.length === entries.length ? lineWithEdits(code, line, edits).trim() : '';
    if (fixed && fixed !== text.trim()) body.push(`السطر بعد الإصلاح: ${codeSpan(fixed)}`);
    return [head, ...body.map((item) => `  ${item}`)].join('\n');
  });
  const { what, invite } = diagnosisCount(ordered.length);
  const list = [...items, ...manualItems].join('\n');
  return `الكود فيه ${what}، ${invite}\n\n${list}${reminder(ordered.map((item) => item.id))}`;
}

function countNoun(count: number, form: 'found' | 'remaining' | 'existing'): string {
  if (count === 1) {
    if (form === 'remaining') return 'بقي موضع واحد';
    if (form === 'existing') return 'ما زال موضع واحد يحتاج';
    return 'وجدت موضعاً واحداً يحتاج';
  }
  if (count === 2) {
    if (form === 'remaining') return 'بقي موضعان';
    if (form === 'existing') return 'ما زال موضعان يحتاجان';
    return 'وجدت موضعين يحتاجان';
  }
  if (count <= 10) {
    if (form === 'remaining') return `بقي ${count} مواضع`;
    if (form === 'existing') return `ما زالت ${count} مواضع تحتاج`;
    return `وجدت ${count} مواضع تحتاج`;
  }
  if (form === 'remaining') return `بقي ${count} موضعاً`;
  if (form === 'existing') return `ما زالت ${count} موضعاً تحتاج`;
  return `وجدت ${count} موضعاً تحتاج`;
}

function fixVerb(count: number): string {
  return count === 1 ? 'أصلحه' : count === 2 ? 'أصلحهما' : 'أصلحها';
}

export function formatHiddenPlanMessage(plan: TeachingPlan, previousIssues?: TeachingIssue[]): string {
  const currentKeys = new Set(plan.issues.map(issueKey));
  const fixed = previousIssues?.filter((issue) => !currentKeys.has(issueKey(issue))) ?? [];
  const batchIssues = plan.batch.map((index) => plan.issues[index]).filter((issue): issue is TeachingIssue => Boolean(issue));
  const chosen = (batchIssues.length ? batchIssues : plan.issues.slice(0, 2))
    .slice()
    .sort((left, right) => (issueLine(left) ?? Number.MAX_SAFE_INTEGER) - (issueLine(right) ?? Number.MAX_SAFE_INTEGER));

  let prefix = '';
  if (previousIssues?.length) {
    if (plan.totalCount === 0) return 'أصلحت كل المواضع بنفسك. هذا هو الإصرار.';
    if (fixed.length) {
      const issue = fixed[0];
      const line = issueLine(issue);
      prefix = `أصلحت ${fixedLabel(issue)}${line ? ` في السطر ${line}` : ''}. ${countNoun(plan.totalCount, 'remaining')}؛ `;
    } else {
      prefix = `${countNoun(plan.totalCount, 'existing')} مراجعة؛ `;
    }
  } else {
    prefix = `قرأت كودك كله؛ ${countNoun(plan.totalCount, 'found')} مراجعة. `;
  }

  let batchText: string;
  if (chosen.length === 1) batchText = `لنبدأ بموضع واحد: ${describe(chosen[0])}.`;
  else if (chosen.length === 2) batchText = `لنبدأ بموضعين: ${describe(chosen[0])}؛ و${describe(chosen[1])}.`;
  else batchText = `لنبدأ بهذه المواضع: ${chosen.map(describe).join('؛ ')}.`;

  return `${prefix}${batchText} ${fixVerb(chosen.length)} ثم شغّل.`;
}
