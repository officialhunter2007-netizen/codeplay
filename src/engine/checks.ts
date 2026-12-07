import type { CheckCondition, CheckContext, CodeRange } from '../types/scene';
import { codeRangeToOffsets } from './ranges';

const normalize = (value: string) => value.replace(/\r/g, '').replace(/\s+/g, ' ').trim();

export function evaluateCheck(condition: CheckCondition, context: CheckContext): boolean {
  const { code, initialCode, output, result } = context;

  switch (condition.type) {
    case 'output_equals':
      return condition.ignoreWhitespace === false
        ? output.trimEnd() === condition.value.trimEnd()
        : normalize(output) === normalize(condition.value);
    case 'output_contains':
      return output.includes(condition.value);
    case 'output_contains_all':
      return condition.values.every((value) => output.includes(value));
    case 'output_matches_regex':
      try {
        return new RegExp(condition.pattern, condition.flags).test(output);
      } catch {
        return false;
      }
    case 'code_contains':
      return code.includes(condition.value);
    case 'code_not_contains':
      return !code.includes(condition.value);
    case 'code_matches_regex':
      try {
        return new RegExp(condition.pattern, condition.flags).test(code);
      } catch {
        return false;
      }
    case 'ran_without_error':
      return result?.ok === true;
    case 'has_compile_error':
      return Boolean(result && !result.ok && (result.compileOutput.trim() || result.error));
    case 'code_changed':
      return code !== initialCode;
    case 'code_changed_in_range':
      return changedInRange(condition.range, context);
    case 'input_count':
      return context.inputCount === condition.count;
    case 'output_lines_at_least': {
      const clean = output.replace(/\r/g, '').trimEnd();
      return clean.length > 0 && clean.split('\n').length >= condition.count;
    }
    case 'output_equals_trim_end': {
      const trimLineEnds = (value: string) => value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd();
      return trimLineEnds(output) === trimLineEnds(condition.value === '{{expected_output}}' ? context.expectedOutput ?? condition.value : condition.value);
    }
    case 'custom_tests':
      return condition.tests.every((_, index) => context.customTestResults?.[index] === true);
    case 'behaves_like':
      return condition.tests.every((test, index) => {
        const reference = context.referenceOutputs?.[index];
        const actual = context.customTestResults?.[index];
        return reference !== undefined && actual === true;
      });
    case 'all':
      return condition.conditions.every((item) => evaluateCheck(item, context));
    case 'any':
      return condition.conditions.some((item) => evaluateCheck(item, context));
    case 'not':
      return !evaluateCheck(condition.condition, context);
    default:
      return false;
  }
}

function changedInRange(range: CodeRange | undefined, context: CheckContext): boolean {
  if (!range) return context.code !== context.initialCode;
  const current = codeRangeToOffsets(context.code, range);
  const initial = codeRangeToOffsets(context.initialCode, range);
  if (!current || !initial) return false;
  return (
    context.code.slice(current.from, current.to) !==
    context.initialCode.slice(initial.from, initial.to)
  );
}
