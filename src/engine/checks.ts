import type { CheckCondition, CheckContext, CodeRange, ExecutionResult } from '../types/scene';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';
import { codeRangeToOffsets } from './ranges';

const normalize = (value: string) => value.replace(/\r/g, '').replace(/\s+/g, ' ').trim();
const comparableOutput = (value: string) => value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd();

/** يقارن حرفياً، إلا إذا حددت الحالة قيماً: عندها يكفي ظهورها كلها كاملةً. */
export function outputMeetsTest(actual: string, expected: string, values?: readonly string[]): boolean {
  if (!values?.length) return comparableOutput(actual) === comparableOutput(expected);
  return values.every((value) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(actual);
  });
}

export interface CodeReplacement {
  from: string;
  to: string;
}

export interface MutateAndRunCondition {
  type: 'mutate_and_run';
  referenceCode: string;
  tests: Array<{
    input: string;
    hidden?: boolean;
    replacements?: CodeReplacement[];
  }>;
}

export type EngineCheckCondition = CheckCondition | MutateAndRunCondition | CodeStructureCondition;

export interface BehavioralRunKey {
  code: string;
  generation: number;
  conditionKey: string;
  challengeId: string;
  sceneId: string;
}

export interface BehavioralRunIdentity {
  code: string;
  generation: number;
  condition: unknown;
  challengeId: string;
  sceneId: string;
}

export interface BehavioralTestResults {
  customTestResults: boolean[];
  referenceOutputs: string[];
}

/** Applies each mutation once, in order; a missing anchor closes the test as failed. */
export function applyCodeReplacements(code: string, replacements: readonly CodeReplacement[] = []): string | null {
  let next = code;
  for (const replacement of replacements) {
    if (!replacement.from) return null;
    if (next.includes(replacement.from)) {
      next = next.replace(replacement.from, replacement.to);
      continue;
    }
    const escaped = replacement.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
    const flexibleWhitespace = new RegExp(escaped.replace(/([:;,])/g, '\\s*$1'));
    if (!flexibleWhitespace.test(next)) return null;
    next = next.replace(flexibleWhitespace, replacement.to);
  }
  return next;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => [key, stableValue(child)]));
  }
  return value;
}

export function behavioralConditionKey(condition: unknown): string {
  try {
    return JSON.stringify(stableValue(condition)) ?? '';
  } catch {
    return '';
  }
}

/** Rejects behavioral evidence after an ABA edit, scene change, or a new run. */
export function isCurrentBehavioralRun<T extends BehavioralRunKey>(
  run: T | null | undefined,
  identity: BehavioralRunIdentity,
): run is T {
  const conditionKey = behavioralConditionKey(identity.condition);
  return Boolean(run && conditionKey
    && run.code === identity.code
    && run.generation === identity.generation
    && run.conditionKey === conditionKey
    && run.challengeId === identity.challengeId
    && run.sceneId === identity.sceneId);
}

/**
 * Executes both mutated programs with identical stdin. `hidden` affects display
 * only; it never skips execution or weakens the aggregate result.
 */
export async function runMutateAndRunTests(
  code: string,
  condition: MutateAndRunCondition,
  execute: (code: string, stdin: string) => Promise<ExecutionResult>,
): Promise<BehavioralTestResults> {
  const customTestResults: boolean[] = [];
  const referenceOutputs: string[] = [];

  for (const test of condition.tests) {
    const studentCode = applyCodeReplacements(code, test.replacements);
    const referenceCode = applyCodeReplacements(condition.referenceCode, test.replacements);
    if (studentCode === null || referenceCode === null) {
      customTestResults.push(false);
      referenceOutputs.push('');
      continue;
    }

    let student: ExecutionResult | undefined;
    let reference: ExecutionResult | undefined;
    try {
      student = await execute(studentCode, test.input);
    } catch {
      student = undefined;
    }
    try {
      reference = await execute(referenceCode, test.input);
    } catch {
      reference = undefined;
    }

    const studentOutput = student?.fullStdout ?? student?.stdout ?? '';
    const referenceOutput = reference?.fullStdout ?? reference?.stdout ?? '';
    customTestResults.push(Boolean(
      student?.ok && reference?.ok && !student.timedOut && !reference.timedOut
      && comparableOutput(studentOutput) === comparableOutput(referenceOutput),
    ));
    referenceOutputs.push(referenceOutput);
  }

  return { customTestResults, referenceOutputs };
}

function behavioralTestsPass(
  tests: readonly unknown[],
  context: CheckContext,
  requireReference: boolean,
): boolean {
  if (!tests.length || (context.result && !context.result.ok)) return false;
  return tests.every((_, index) => {
    if (context.customTestResults?.[index] !== true) return false;
    return !requireReference || context.referenceOutputs?.[index] !== undefined;
  });
}

function evaluateBehavioralEvidence(
  condition: Extract<EngineCheckCondition, { type: 'custom_tests' | 'behaves_like' | 'mutate_and_run' }>,
  context: CheckContext,
  requireReference: boolean,
): boolean {
  const evidence = context.behavioralResultsByCondition?.[behavioralConditionKey(condition)];
  const scoped = evidence
    ? { ...context, customTestResults: evidence.customTestResults, referenceOutputs: evidence.referenceOutputs }
    : context;
  // If an evidence map exists, a missing condition key must fail closed rather
  // than borrow another reference's successful results.
  if (!evidence && context.behavioralResultsByCondition) return false;
  return behavioralTestsPass(condition.tests, scoped, requireReference);
}

export function evaluateCheck(condition: EngineCheckCondition, context: CheckContext): boolean {
  const { code, initialCode, output, result } = context;
  const conditionType = (condition as { type?: string }).type;
  if (conditionType === 'code_structure') {
    return evaluateCodeStructure(condition as CodeStructureCondition, code);
  }
  if (conditionType === 'mutate_and_run') {
    return evaluateBehavioralEvidence(condition as MutateAndRunCondition, context, true);
  }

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
        return new RegExp(condition.pattern, condition.flags)
          .test(condition.stripComments ? code.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '') : code);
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
    case 'input_matches_regex':
      return new RegExp(condition.pattern, condition.flags).test(context.input ?? '');
    case 'input_count':
      return context.inputCount === condition.count;
    case 'output_lines_at_least': {
      const clean = output.replace(/\r/g, '').trimEnd();
      return clean.length > 0 && clean.split('\n').length >= condition.count;
    }
    case 'output_equals_trim_end': {
      const trimLineEnds = (value: string) => value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trimEnd();
      const actual = trimLineEnds(output);
      const expected = trimLineEnds(condition.value === '{{expected_output}}' ? context.expectedOutput ?? condition.value : condition.value);
      return condition.ignoreCase ? actual.toLowerCase() === expected.toLowerCase() : actual === expected;
    }
    case 'custom_tests':
      return evaluateBehavioralEvidence(condition, context, false);
    case 'behaves_like':
      return evaluateBehavioralEvidence(condition, context, true);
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
