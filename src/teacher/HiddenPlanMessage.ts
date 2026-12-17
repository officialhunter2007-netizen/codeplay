import type { CodeRange } from '../types/scene';
import type { TeachingIssue, TeachingPlan } from './types';

function issueLine(issue: TeachingIssue): number | null {
  return issue.ranges[0]?.line ?? null;
}

function issueKey(issue: TeachingIssue): string {
  const range = issue.ranges[0];
  return `${issue.id}:${range?.line ?? 0}:${range?.from ?? 0}:${range?.to ?? 0}`;
}

function labelFor(issue: TeachingIssue): string {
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
    default: return 'موضع يحتاج مراجعة';
  }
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

export function formatFullDiagnosisMessage(plan: TeachingPlan, correctedCode: string, corrections: string[]): string {
  const count = plan.totalCount;
  const what = count === 1 ? 'خطأ صغير واحد' : count === 2 ? 'خطآن صغيران' : `${count} أخطاء صغيرة`;
  const invite = count === 1 ? 'تعال نصلحه:' : count === 2 ? 'تعال نصلحهما:' : 'تعال نصلحها:';
  const lines = corrections.map((correction) => `- ${correction}`).join('\n');
  return `الكود فيه ${what}، ${invite}\n\n${lines}\n\nالكود بعد التصحيح:\n\n\`\`\`cpp\n${correctedCode.trimEnd()}\n\`\`\`\n\n💡 تذكر: C++ دقيقة جدًا، حرف واحد خطأ يوقف البرنامج. وكل سطر ينتهي بـ ;`;
}

export function planHighlightRanges(plan: TeachingPlan): CodeRange[] {
  const batch = new Set(plan.batch);
  return plan.issues.flatMap((issue, index) => issue.ranges.map((range) => ({
    ...range,
    style: batch.has(index) ? 'glow' as const : 'soft' as const,
  })));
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
