import { evaluateCheck, type EngineCheckCondition } from '../engine/checks';
import type { CheckContext, CodeRange } from '../types/scene';

export interface LogicFailureContext {
  summary: string;
  failedCriteria: string[];
  actualOutput: string;
  expectedOutput?: string;
  outputLineCount: number;
  requiredOutputLines?: number;
  coutLinesMissingNewline: number[];
}

export interface LogicDiagnosis {
  message: string;
  highlights: CodeRange[];
  highlightOutput: boolean;
  context: LogicFailureContext;
}

function cleanOutput(value: string): string {
  return value.replace(/\r/g, '').trimEnd();
}

function lineCountOf(output: string): number {
  const clean = cleanOutput(output);
  return clean.length ? clean.split('\n').length : 0;
}

function arabicNumberList(numbers: number[]): string {
  return Array.from(new Set(numbers)).join(' و');
}

function requiredLinesPhrase(count: number): string {
  return count === 2 ? 'سطرين' : `${count} أسطر`;
}

function actualLinesPhrase(count: number): string {
  return count === 1 ? 'في سطر واحد' : `في ${count} أسطر`;
}

function outputPreview(output: string): string {
  const lines = cleanOutput(output).split('\n').filter((line, index, all) => line.length > 0 || index < all.length - 1);
  const preview = lines.map((line) => {
    const safe = line.replace(/`/g, "'").slice(0, 90);
    return `\`${safe}\``;
  }).join(' ثم ');
  return preview || '`""`';
}

function conditionDescription(condition: EngineCheckCondition, context: CheckContext): string | null {
  const type = (condition as { type?: string }).type;
  switch (condition.type) {
    case 'output_lines_at_least':
      return `يجب أن يظهر الناتج في ${requiredLinesPhrase(condition.count)} على الأقل، لكنه ظهر ${actualLinesPhrase(lineCountOf(context.output))}`;
    case 'output_equals':
    case 'output_equals_trim_end': {
      const expected = condition.value === '{{expected_output}}' ? context.expectedOutput : condition.value;
      return expected
        ? `يجب أن يكون الناتج مطابقاً لـ \`${expected.replace(/`/g, "'").slice(0, 90)}\``
        : 'يجب أن يكون الناتج مطابقاً للمطلوب';
    }
    case 'output_contains':
      return `يجب أن يحتوي الناتج على \`${condition.value.slice(0, 80)}\``;
    case 'output_contains_all':
      return `يجب أن يحتوي الناتج على كل القيم المطلوبة (${condition.values.length})`;
    case 'output_matches_regex':
      // النمط البرمجي شرط داخلي، ولا يُعرض على الطالب أبداً.
      return 'ناتج البرنامج لم يصبح بالشكل المطلوب بعد';
    case 'code_contains':
      return `يجب أن يحتوي الكود على \`${condition.value.slice(0, 80)}\``;
    case 'code_not_contains':
      return `يجب ألا يحتوي الكود على \`${condition.value.slice(0, 80)}\``;
    case 'code_matches_regex':
      return 'الكود لا يحتوي التعليمة المطلوبة بعد';
    case 'input_matches_regex':
      return 'ما أدخلته ليس بالشكل المطلوب بعد';
    case 'ran_without_error':
      return 'يجب أن يعمل البرنامج دون أخطاء';
    case 'code_changed':
      return 'يجب أن يغيّر الطالب الكود قبل التشغيل';
    case 'input_count':
      return `يجب إدخال ${condition.count} قيمة`;
    case 'custom_tests':
    case 'behaves_like':
    case 'mutate_and_run':
      return 'يجب أن يجتاز البرنامج كل حالات الاختبار';
    case 'not':
      if (condition.condition.type === 'output_equals' || condition.condition.type === 'output_equals_trim_end') {
        return `يجب ألا يبقى الناتج \`${condition.condition.value.replace(/`/g, "'").slice(0, 90)}\``;
      }
      return null;
    default:
      return 'شرط المهمة لم يتحقق بعد';
  }
}

function collectFailedConditions(
  condition: EngineCheckCondition,
  context: CheckContext,
  output: EngineCheckCondition[],
): void {
  if (condition.type === 'all') {
    for (const child of condition.conditions) collectFailedConditions(child as EngineCheckCondition, context, output);
    return;
  }
  if (condition.type === 'any') {
    if (evaluateCheck(condition, context)) return;
    for (const child of condition.conditions) {
      output.push(child as EngineCheckCondition);
    }
    return;
  }
  if (condition.type === 'not') {
    if (!evaluateCheck(condition, context)) output.push(condition);
    return;
  }
  if (!evaluateCheck(condition, context)) output.push(condition);
}

function coutLinesWithoutNewline(code: string): Array<{ line: number; text: string }> {
  const lines = code.split('\n');
  const entries: Array<{ line: number; text: string }> = [];
  lines.forEach((raw, index) => {
    const source = raw.split('//')[0];
    if (!/\b(?:std::)?cout\b/.test(source)) return;
    if (/(?:<<\s*(?:std::)?endl\b|\\n)/.test(source)) return;
    entries.push({ line: index + 1, text: raw });
  });
  return entries;
}

function insertionBeforeSemicolon(entry: { line: number; text: string }): CodeRange {
  const semicolon = entry.text.lastIndexOf(';');
  const from = semicolon >= 0 ? semicolon + 1 : entry.text.length + 1;
  return { line: entry.line, from, to: from, style: 'error' };
}

export function diagnoseLogicFailure(args: {
  code: string;
  initialCode: string;
  output: string;
  check: EngineCheckCondition;
  context: CheckContext;
  expectedOutput?: string;
  hint?: string;
}): LogicDiagnosis | null {
  const { code, output, check, context } = args;
  const failed: EngineCheckCondition[] = [];
  collectFailedConditions(check, context, failed);
  if (!failed.length) return null;

  const failedCriteria = failed
    .map((condition) => conditionDescription(condition, context))
    .filter((item): item is string => Boolean(item));
  const criteria = failedCriteria.length ? failedCriteria : ['شرط المهمة لم يتحقق'];
  const actual = cleanOutput(output);
  const outputLines = lineCountOf(output);
  const linesAtLeast = failed.find((condition) => condition.type === 'output_lines_at_least');
  const requiredLines = linesAtLeast && linesAtLeast.type === 'output_lines_at_least' ? linesAtLeast.count : undefined;
  const expectedEquals = failed.find((condition) => condition.type === 'output_equals' || condition.type === 'output_equals_trim_end');
  const expectedValue = expectedEquals && (expectedEquals.type === 'output_equals' || expectedEquals.type === 'output_equals_trim_end')
    ? (expectedEquals.value === '{{expected_output}}' ? args.expectedOutput : expectedEquals.value)
    : args.expectedOutput;

  const missingNewline = coutLinesWithoutNewline(code);
  const missingLines = missingNewline.map((entry) => entry.line);
  const lastCoutLine = missingNewline.at(-1)?.line ?? null;
  const usableNewlineLines = missingNewline.filter((entry) => entry.line !== lastCoutLine || missingNewline.length === 1);
  const primaryLine = usableNewlineLines[0]?.line ?? missingLines[0] ?? null;

  let message = '';
  let highlights: CodeRange[] = [];
  let highlightOutput = false;

  if (linesAtLeast && linesAtLeast.type === 'output_lines_at_least') {
    const required = linesAtLeast.count;
    if (outputLines === 0) {
      message = 'البرنامج عمل فعلًا، لكنه لم يطبع أي ناتج.\n\n'
        + `المطلوب أن يظهر الناتج في ${requiredLinesPhrase(required)} على الأقل. `
        + 'تأكد أن هناك أوامر `cout` فعلية داخل `main` ثم شغّل.';
    } else if (missingNewline.length >= 2 && outputLines < required) {
      const allList = arabicNumberList(missingLines);
      const target = primaryLine ?? missingLines[0];
      const actualShown = outputLines === 1
        ? `البرنامج عمل فعلًا، لكن الناتج ظهر كله في سطر واحد: ${outputPreview(output)}.`
        : `البرنامج عمل فعلًا، لكن الناتج ظهر ${actualLinesPhrase(outputLines)} فقط: ${outputPreview(output)}.`;
      message = [
        actualShown,
        '',
        `السبب أن أوامر الطباعة في الأسطر ${allList} لا تنتهي بـ \`<< endl\`، لذلك التصقت الجمل معاً.`,
        `المطلوب أن يظهر الناتج في ${requiredLinesPhrase(required)} على الأقل. أضف \`<< endl\` قبل الفاصلة المنقوطة في نهاية السطر ${target}`
          + `${missingNewline.length > 2 && target !== null ? ' (أو في نهاية أي سطر يأتي قبل السطر الأخير)' : ''}`
          + '، ثم شغّل.',
      ].join('\n');
      highlights = missingNewline.map(insertionBeforeSemicolon);
    } else if (missingNewline.length === 1 && outputLines < required) {
      const target = missingNewline[0].line;
      message = [
        `البرنامج عمل فعلًا، لكن الناتج ظهر ${actualLinesPhrase(outputLines)} فقط: ${outputPreview(output)}.`,
        '',
        `أضف \`<< endl\` قبل الفاصلة المنقوطة في نهاية السطر ${target}، ثم أضف سطر \`cout\` جديداً يطبع جملة ثانية (المطلوب ${requiredLinesPhrase(required)} على الأقل)، وبعدها شغّل.`,
      ].join('\n');
      highlights = [insertionBeforeSemicolon(missingNewline[0])];
    } else {
      message = [
        `البرنامج عمل فعلًا، لكن الناتج ظهر ${actualLinesPhrase(outputLines)} فقط: ${outputPreview(output)}.`,
        '',
        `المطلوب أن يظهر الناتج في ${requiredLinesPhrase(required)} على الأقل. راجع أوامر الطباعة وأضف \`<< endl\` حيث يلزم ثم شغّل.`,
      ].join('\n');
    }
  } else if ((expectedEquals?.type === 'output_equals' || expectedEquals?.type === 'output_equals_trim_end') && expectedValue !== undefined) {
    const expectedTrim = expectedValue.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd();
    const actualLines = actual.split('\n');
    const expectedLines = expectedTrim.split('\n');
    const mismatchIndex = actualLines.findIndex((line, index) => line !== expectedLines[index]);
    const lineNumber = mismatchIndex >= 0 ? mismatchIndex + 1 : Math.min(actualLines.length, expectedLines.length) + 1;
    const actualLine = actualLines[mismatchIndex] ?? '';
    const expectedLine = expectedLines[mismatchIndex] ?? '';
    const safe = (value: string) => value.replace(/`/g, "'").slice(0, 100);
    const caseOnly = actualLine !== expectedLine && actualLine.toLowerCase() === expectedLine.toLowerCase();
    message = caseOnly
      ? [
        'اقتربت جداً! الفرق الوحيد في الأحرف الكبيرة والصغيرة.',
        '',
        `ظهر: \`${safe(actualLine)}\``,
        `والمطلوب: \`${safe(expectedLine)}\``,
        'عدّل الأحرف لتطابق المطلوب ثم شغّل.',
      ].join('\n')
      : actual === expectedTrim
      ? 'البرنامج عمل فعلًا، لكن الناتج ما زال مطابقاً للمطلوب شكلياً؛ أعد التشغيل بعد أي تعديل جديد.'
      : [
        expectedLines.length > 1
          ? `البرنامج عمل فعلًا، لكن الناتج اختلف عن المطلوب في السطر ${lineNumber}.`
          : 'البرنامج عمل فعلًا، لكن الناتج اختلف عن المطلوب.',
        '',
        `ظهر: \`${safe(actualLine)}\``,
        `والمطلوب: \`${safe(expectedLine)}\``,
        'قارن بين السطرين، ثم عدّل النص داخل أمر الطباعة وأعد التشغيل.',
      ].join('\n');
    highlightOutput = true;
    const firstCout = code.split('\n').findIndex((line) => /\b(?:std::)?cout\b/.test(line));
    if (firstCout >= 0) highlights = [{ line: firstCout + 1, from: 1, to: 1, style: 'soft' }];
  } else {
    message = [
      'البرنامج عمل فعلًا، لكن المطلوب لم يكتمل بعد:',
      '',
      ...Array.from(new Set(criteria)).slice(0, 4).map((item) => `- ${item}`),
      '',
      args.hint ?? 'راجع المطلوب في هذه الخطوة ثم شغّل.',
    ].join('\n');
  }

  const summaryLine = message.split('\n')[0].slice(0, 400);
  return {
    message,
    highlights,
    highlightOutput,
    context: {
      summary: summaryLine,
      failedCriteria: criteria.slice(0, 8),
      actualOutput: actual.slice(0, 2000),
      ...(expectedValue !== undefined ? { expectedOutput: expectedValue.slice(0, 2000) } : {}),
      outputLineCount: outputLines,
      ...(requiredLines !== undefined ? { requiredOutputLines: requiredLines } : {}),
      coutLinesMissingNewline: missingLines.slice(0, 50),
    },
  };
}
