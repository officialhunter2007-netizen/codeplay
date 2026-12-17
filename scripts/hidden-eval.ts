import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { executeSandbox } from '../server/interactiveRunner';
import { buildHiddenPlan, candidateHiddenEdits } from '../server/hiddenFixer';
import { collectTeacherDiagnostics, decideTeacher } from '../src/teacher/TeacherDecision';
import { createTeachingPlan } from '../src/teacher/TeachingPlan';
import { validateFixShape, literalsPreserved } from '../src/teacher/FixValidation';
import type { ExecutionResult } from '../src/types/scene';
import type { TeachingIssue } from '../src/teacher/types';

interface GoldenCase {
  id: string;
  group: string;
  code: string;
  expected_root: { id: string; line: number | null } | null;
  expected_stdout?: string;
}

interface MutationSpan { id: string; line: number; column: number }
interface MultiMutant { id: string; code: string; spans: MutationSpan[] }

const cases = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as GoldenCase);

function executionResult(sandbox: Awaited<ReturnType<typeof executeSandbox>>): ExecutionResult {
  const run = sandbox.runs[0];
  return {
    ok: sandbox.status !== 'compile_error' && sandbox.success && (run?.exitCode ?? 0) === 0,
    stdout: run?.stdout ?? '', stderr: run?.stderr ?? sandbox.compileStderr ?? '',
    compileOutput: [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n'),
    exitCode: sandbox.status === 'compile_error' ? 1 : run?.exitCode ?? null,
    timedOut: sandbox.status === 'timeout' || Boolean(run?.timedOut), signal: run?.signal ?? null, durationMs: 1,
  };
}

async function hiddenFor(code: string) {
  const result = executionResult(await executeSandbox({ code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 }));
  return { result, response: await buildHiddenPlan({ code, result }) };
}

function random(seed: number) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

const operations: Array<{ id: string; apply: (lines: string[], line: number, column: number) => void }> = [
  { id: 'missing_semicolon', apply: (lines, line, column) => { lines[line] = lines[line].replace(/;\s*$/, ''); } },
  { id: 'misspelled_std_name', apply: (lines, line) => { lines[line] = lines[line].replace(/\bcout\b/, 'cot'); } },
  { id: 'wrong_stream_direction', apply: (lines, line) => { lines[line] = lines[line].replace('<<', '>>'); } },
  { id: 'arabic_semicolon', apply: (lines, line, column) => { lines[line] = lines[line].replace(/;\s*$/, '؛'); } },
  { id: 'unterminated_string', apply: (lines, line) => { lines[line] = lines[line].replace(/"([^"\n]*)"/, '"$1'); } },
  { id: 'missing_closing_brace', apply: (lines) => { const index = lines.map((text) => text.trim() === '}').lastIndexOf(true); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_iostream', apply: (lines) => { const index = lines.findIndex((text) => text.includes('#include <iostream>')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_namespace_std', apply: (lines) => { const index = lines.findIndex((text) => text.includes('using namespace std;')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'invisible_char', apply: (lines, line, column) => { lines[line] = lines[line].slice(0, column) + '\u200f' + lines[line].slice(column); } },
];

function makeMultiMutants(count: number): MultiMutant[] {
  const next = random(71337);
  const parents = cases.filter((item) => item.expected_root === null);
  const output: MultiMutant[] = [];
  for (let index = 0; index < count; index += 1) {
    const parent = parents[Math.floor(next() * parents.length)];
    const lines = parent.code.split('\n');
    const k = 2 + Math.floor(next() * 5);
    const spans: MutationSpan[] = [];
    const used = new Set<number>();
    for (let step = 0; step < k; step += 1) {
      let operationIndex = Math.floor(next() * operations.length);
      let guard = 0;
      while (used.has(operationIndex) && guard++ < 20) operationIndex = Math.floor(next() * operations.length);
      if (used.has(operationIndex)) continue;
      used.add(operationIndex);
      const operation = operations[operationIndex];
      const line = Math.floor(next() * lines.length);
      const column = Math.max(1, lines[line].indexOf('cout') + 1 || 1);
      operation.apply(lines, line, column);
      spans.push({ id: operation.id, line: operation.id === 'missing_iostream' || operation.id === 'missing_namespace_std' ? 1 : line + 1, column });
    }
    output.push({ id: `hidden_mut_${index + 1}`, code: lines.join('\n'), spans });
  }
  return output;
}

function issueMatches(issue: TeachingIssue, span: MutationSpan): boolean {
  if (issue.id !== span.id && !(span.id === 'unterminated_string' && issue.id === 'stray_quote_inside_string')) return false;
  return issue.ranges.some((range) => Math.abs((range.line ?? 0) - span.line) <= 1);
}

async function main() {
  const limit = Number(process.env.HIDDEN_LIMIT ?? cases.length);
  const mutantCount = Number(process.env.HIDDEN_MUTANTS ?? 2000);
  const started = performance.now();
  const caseResults: Array<Record<string, unknown>> = [];
  let accepted = 0;
  let validClean = 0;
  let literalSafe = 0;
  let noLeak = 0;
  let planCountAccurate = 0;
  let fallbackCount = 0;
  for (const item of cases.slice(0, limit)) {
    const { response } = await hiddenFor(item.code);
    if (response.accepted) accepted += 1;
    if (item.expected_root === null && !response.plan?.issues.length) validClean += 1;
    const responseText = JSON.stringify(response);
    if (!responseText.includes('replacement') && !responseText.includes('fixedCode')) noLeak += 1;
    if (response.plan && response.plan.totalCount === response.plan.issues.length) planCountAccurate += 1;
    if (!response.accepted && response.source === 'fallback') fallbackCount += 1;
    if (response.accepted || response.plan) {
      caseResults.push({ id: item.id, accepted: response.accepted, source: response.source, issues: response.plan?.totalCount ?? 0, expected: item.expected_root?.id ?? null });
    }
  }
  const mutants = makeMultiMutants(mutantCount);
  let expectedSpans = 0;
  let coveredSpans = 0;
  let issuesTotal = 0;
  let issuesMatched = 0;
  const precisionFailures: Array<Record<string, unknown>> = [];
  for (const mutant of mutants) {
    const { response } = await hiddenFor(mutant.code);
    const issues = response.plan?.issues ?? [];
    expectedSpans += mutant.spans.length;
    coveredSpans += mutant.spans.filter((span) => issues.some((issue) => issueMatches(issue, span))).length;
    issuesTotal += issues.length;
    issuesMatched += issues.filter((issue) => mutant.spans.some((span) => issueMatches(issue, span))).length;
    if (precisionFailures.length < 100 && mutant.spans.some((span) => !issues.some((issue) => issueMatches(issue, span)))) {
      precisionFailures.push({ id: mutant.id, expected: mutant.spans, actual: issues.map((issue) => issue.id) });
    }
  }
  const first = collectTeacherDiagnostics({ code: mutants[0]?.code ?? cases[0].code });
  const stable = JSON.stringify(candidateHiddenEdits(mutants[0]?.code ?? cases[0].code, first)) === JSON.stringify(candidateHiddenEdits(mutants[0]?.code ?? cases[0].code, first));
  const literalAdversary = validateFixShape({
    code: '#include <iostream>\nint main(){ cout << "عمرو"; }',
    range: { line: 2, from: 20, to: 24 }, replacement: 'عمر',
  });
  const planOne = createTeachingPlan(Array.from({ length: 8 }, (_, index) => ({ id: `e${index}`, group: `e${index}`, cls: 'types' as const, ranges: [], token: '', hasFix: false })), 'struggling');
  const planTwo = createTeachingPlan(Array.from({ length: 8 }, (_, index) => ({ id: `e${index}`, group: `e${index}`, cls: 'types' as const, ranges: [], token: '', hasFix: false })), 'steady');
  const planFour = createTeachingPlan(Array.from({ length: 8 }, (_, index) => ({ id: `e${index}`, group: `e${index}`, cls: 'types' as const, ranges: [], token: '', hasFix: false })), 'flying');
  const summary = {
    totalCases: limit,
    compileAccepted: accepted,
    compileRatio: accepted / limit,
    validClean: { passed: validClean, total: cases.slice(0, limit).filter((item) => item.expected_root === null).length },
    noLeak: { passed: noLeak, total: limit },
    planCountAccurate,
    multiMutation: {
      generated: mutants.length,
      expectedSpans,
      coveredSpans,
      recall: expectedSpans ? coveredSpans / expectedSpans : 1,
      precision: issuesTotal ? issuesMatched / issuesTotal : 1,
      failures: precisionFailures,
    },
    literalAdversaryRejected: !literalAdversary.ok,
    stable,
    batches: { struggling: planOne.batch.length, steady: planTwo.batch.length, flying: planFour.batch.length },
    fallbackCount,
    durationMs: performance.now() - started,
    gates: {
      H1_compile_90: accepted / limit >= 0.9,
      H2_zero_edits_valid: validClean === cases.slice(0, limit).filter((item) => item.expected_root === null).length,
      H3_recall_90_precision_95: (expectedSpans ? coveredSpans / expectedSpans : 1) >= 0.9 && (issuesTotal ? issuesMatched / issuesTotal : 1) >= 0.95,
      H4_literals: !literalAdversary.ok,
      H5_no_leak: noLeak === limit,
      H6_deterministic: stable,
      H8_batches: planOne.batch.length === 1 && planTwo.batch.length === 2 && planFour.batch.length === 4,
      H10_fallback: fallbackCount > 0,
    },
  };
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/hidden-fix.json', `${JSON.stringify({ summary, caseResults }, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
  if (Object.values(summary.gates).some((value) => !value)) process.exitCode = 1;
}

await main();
