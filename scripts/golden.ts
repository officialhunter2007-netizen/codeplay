import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { decideTeacher } from '../src/teacher/TeacherDecision';
import { literalGuard } from '../src/teacher/ModelExplainer';
import { parseCompilerErrors, inspectCode, reviewWholeCode } from '../src/engine/ErrorCoach';
import { executeSandbox } from '../server/interactiveRunner';
import type { ExecutionResult } from '../src/types/scene';
import type { Diagnostic } from '../src/teacher/types';

interface GoldenCase {
  id: string;
  group: string;
  language: 'cpp' | 'python';
  code: string;
  expected_root: { id: string; line: number | null } | null;
  acceptable_root_ids: string[];
  expected_literals: string[];
  forbidden_phrases: string[];
  levels?: Record<string, { must_not_contain_code_fix?: boolean; must_reference_line?: number | null }>;
  tags: string[];
  expected_stdout?: string;
  simulate?: string;
}

interface CaseResult {
  id: string;
  group: string;
  expected: string | null;
  root: string | null;
  line: number | null;
  expectedLine: number | null;
  correct: boolean;
  phantom: boolean;
  unclassified: boolean;
  forbidden: boolean;
  literal: boolean;
  level: boolean;
  source: string;
  durationMs: number;
  resultOk: boolean;
}

const args = process.argv.slice(2);
const gate = args.includes('--gate');
const cases = fs.readFileSync(path.resolve('golden/cases.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as GoldenCase);

function toExecutionResult(sandbox: Awaited<ReturnType<typeof executeSandbox>>, elapsed: number): ExecutionResult {
  const run = sandbox.runs[0];
  const compileOutput = [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n');
  const failedCompile = sandbox.status === 'compile_error';
  const timedOut = sandbox.status === 'timeout' || Boolean(run?.timedOut);
  return {
    ok: !failedCompile && !timedOut && sandbox.success && (run?.exitCode ?? 0) === 0,
    stdout: run?.stdout ?? '',
    stderr: run?.stderr ?? sandbox.compileStderr ?? '',
    compileOutput,
    exitCode: failedCompile ? 1 : run?.exitCode ?? null,
    timedOut,
    signal: run?.signal ?? null,
    durationMs: elapsed,
  };
}

async function execute(code: string, simulate?: string): Promise<ExecutionResult> {
  if (simulate === 'waiting_input') {
    return { ok: false, stdout: '', stderr: '', compileOutput: '', exitCode: null, timedOut: true, durationMs: 30000 };
  }
  const started = performance.now();
  const sandbox = await executeSandbox({ code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 });
  return toExecutionResult(sandbox, performance.now() - started);
}

function legacyRoot(code: string, result: ExecutionResult): Diagnostic | null {
  const parsed = parseCompilerErrors(result, code)[0];
  if (parsed) return { id: parsed.error_id, language: 'cpp', origin: 'compiler', line: parsed.highlight.line, confidence: 'high', cls: 'types' };
  const finding = inspectCode(code)[0];
  if (finding) return { id: finding.id, language: 'cpp', origin: 'lexer', line: finding.line, confidence: 'high', cls: 'lexical' };
  return null;
}

function sameRoot(expected: GoldenCase['expected_root'], root: Diagnostic | null): boolean {
  if (!expected) return root === null;
  if (!root) return false;
  if (expected.id !== root.id) return false;
  if (expected.line !== null && root.line !== expected.line) return false;
  return true;
}

async function evaluate(item: GoldenCase): Promise<CaseResult> {
  const started = performance.now();
  const result = await execute(item.code, item.simulate);
  const checkPassed = item.expected_stdout !== undefined
    ? result.stdout.replace(/\s+$/g, '') === item.expected_stdout.replace(/\s+$/g, '')
    : item.expected_root && result.ok ? false : undefined;
  const decision = gate ? decideTeacher({
    code: item.code,
    result,
    checkPassed,
    expectedOutput: item.expected_stdout,
    useLexerV2: true,
    useArabicGuard: true,
    useRuntimeClassifier: true,
    useProgressMessage: true,
  }) : null;
  const root = gate ? decision!.root : legacyRoot(item.code, result);
  const message = gate ? decision!.message : reviewWholeCode(item.code, result);
  const expectedLine = item.expected_root?.line ?? null;
  const forbidden = item.forbidden_phrases.some((phrase) => message.includes(phrase));
  const literal = literalGuard(message, item.code).length === 0;
  const phantom = root?.line === 1 && expectedLine !== 1;
  const level = !gate || Object.entries(item.levels ?? {}).every(([levelText, rule]) => {
    const level = Number(levelText) as 1 | 2 | 3;
    const message = decideTeacher({ code: item.code, result, checkPassed, expectedOutput: item.expected_stdout, positionStreak: level, conceptStreak: level }).message;
    if (rule.must_not_contain_code_fix && /```|اكتب\s+(?:#include|cout|int)\b/.test(message)) return false;
    if (rule.must_reference_line && root?.line && !message.includes(String(rule.must_reference_line))) return false;
    return true;
  });
  return {
    id: item.id,
    group: item.group,
    expected: item.expected_root?.id ?? null,
    root: root?.id ?? null,
    line: root?.line ?? null,
    expectedLine,
    correct: sameRoot(item.expected_root, root),
    phantom,
    unclassified: root?.id === 'unclassified_error',
    forbidden,
    literal,
    level,
    source: decision?.source ?? 'legacy',
    durationMs: performance.now() - started,
    resultOk: result.ok,
  };
}

const results: CaseResult[] = [];
for (const item of cases) results.push(await evaluate(item));

const summary = {
  mode: gate ? 'teacher-v2' : 'baseline',
  total: results.length,
  correct: results.filter((result) => result.correct).length,
  rootAccuracy: results.filter((result) => result.correct).length / results.length,
  unclassified: results.filter((result) => result.unclassified).length,
  unclassifiedRatio: results.filter((result) => result.unclassified).length / results.length,
  phantomLine1: results.filter((result) => result.phantom).length,
  forbidden: results.filter((result) => result.forbidden).length,
  literalFailures: results.filter((result) => !result.literal).length,
  levelFailures: results.filter((result) => !result.level).length,
  p95Ms: [...results.map((result) => result.durationMs)].sort((a, b) => a - b)[Math.floor(results.length * 0.95)] ?? 0,
  groups: Object.fromEntries([...new Set(results.map((result) => result.group))].map((group) => [group, {
    total: results.filter((result) => result.group === group).length,
    correct: results.filter((result) => result.group === group && result.correct).length,
  }])),
  failures: results.filter((result) => !result.correct || result.phantom || result.forbidden || !result.literal || !result.level).map((result) => result.id),
};
const output = { generatedAt: new Date().toISOString(), summary, results };
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(gate ? 'reports/teacher-v2.json' : 'reports/baseline.json', `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
if (gate && (summary.rootAccuracy < 0.97 || summary.unclassifiedRatio > 0.03 || summary.phantomLine1 > 0 || summary.forbidden > 0 || summary.literalFailures > 0 || summary.levelFailures > 0)) process.exitCode = 1;
