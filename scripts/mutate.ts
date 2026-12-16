import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { decideTeacher } from '../src/teacher/TeacherDecision';
import { compileWithBwrap } from '../server/fixVerifier';
import { candidateHiddenEdits } from '../server/hiddenFixer';
import { applyCodeFix } from '../src/teacher/FixValidation';
import type { ExecutionResult } from '../src/types/scene';

interface GoldenCase { code: string; group: string; expected_root: unknown }
interface Mutation { id: string; operation: string; code: string; parent: string }

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function generateMutations(count = 3000, seed = 20261216): Mutation[] {
  const random = rng(seed);
  const parents = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as GoldenCase).filter((item) => item.expected_root === null).map((item) => item.code);
  const operations = ['delete', 'insert', 'duplicate', 'swap', 'include', 'namespace', 'cout_typo', 'stream', 'arabic', 'invisible'];
  const punctuation = ['"', ';', '<', '>', '(', ')', '{', '}', "'"];
  const arabic = ['؛', '،', '”', '“', '٣'];
  const mutations: Mutation[] = [];
  for (let index = 0; index < count; index += 1) {
    const parentIndex = Math.floor(random() * parents.length);
    const parent = parents[parentIndex];
    const operation = operations[Math.floor(random() * operations.length)];
    const lines = parent.split('\n');
    const lineIndex = Math.floor(random() * lines.length);
    const line = lines[lineIndex];
    const column = Math.floor(random() * Math.max(1, line.length));
    let code = parent;
    if (operation === 'include') code = lines.filter((line) => !line.includes('#include <iostream>')).join('\n');
    else if (operation === 'namespace') code = lines.filter((line) => !line.includes('using namespace std;')).join('\n');
    else if (operation === 'cout_typo') {
      const replacements = ['cot', 'Cout', 'cuot'];
      const replacement = replacements[Math.floor(random() * replacements.length)];
      code = parent.replace(/\bcout\b/, replacement);
    } else if (operation === 'stream') {
      code = parent.replace('<<', random() > 0.5 ? '>>' : '<');
    } else if (operation === 'delete') {
      lines[lineIndex] = line.slice(0, column) + line.slice(column + 1);
      code = lines.join('\n');
    } else if (operation === 'insert') {
      const character = operation === 'insert' && random() > 0.65 ? arabic[Math.floor(random() * arabic.length)] : punctuation[Math.floor(random() * punctuation.length)];
      lines[lineIndex] = line.slice(0, column) + character + line.slice(column);
      code = lines.join('\n');
    } else if (operation === 'duplicate') {
      lines[lineIndex] = line.slice(0, column) + (line[column] ?? ';') + line.slice(column);
      code = lines.join('\n');
    } else if (operation === 'swap') {
      const other = Math.min(line.length - 1, column + 1);
      lines[lineIndex] = line.slice(0, column) + line[other] + line[column] + line.slice(other + 1);
      code = lines.join('\n');
    } else if (operation === 'arabic') {
      const character = arabic[Math.floor(random() * arabic.length)];
      lines[lineIndex] = line.slice(0, column) + character + line.slice(column);
      code = lines.join('\n');
    } else if (operation === 'invisible') {
      lines[lineIndex] = line.slice(0, column) + (random() > 0.5 ? '\u200f' : '\u200e') + line.slice(column);
      code = lines.join('\n');
    }
    mutations.push({ id: `mut_${String(index + 1).padStart(4, '0')}`, operation, code, parent: `valid_${parentIndex + 1}` });
  }
  return mutations;
}

async function compileResult(code: string): Promise<{ result: ExecutionResult; diagnostics: Awaited<ReturnType<typeof compileWithBwrap>>['diagnostics'] }> {
  const compiled = await compileWithBwrap(code);
  const compileOutput = compiled.diagnostics.map((item) => `main.cpp:${item.line ?? 1}:${item.column ?? 1}: error: ${item.rawMessage ?? ''}`).join('\n');
  return {
    result: { ok: compiled.ok, stdout: '', stderr: '', compileOutput, exitCode: compiled.ok ? 0 : 1, timedOut: false, durationMs: 1 },
    diagnostics: compiled.diagnostics,
  };
}

async function main() {
  const count = Number(process.env.MUTATION_COUNT ?? 3000);
  const concurrency = Math.max(1, Number(process.env.MUTATION_CONCURRENCY ?? 4));
  const mutations = generateMutations(count);
  const results: Array<Record<string, unknown>> = [];
  let correct = 0;
  let failedCompiles = 0;
  let unclassified = 0;
  let fixChecked = 0;
  let fixPassed = 0;
  let cascadeChecked = 0;
  let cascadePassed = 0;
  const fixFailures: Array<Record<string, unknown>> = [];
  const started = performance.now();
  let cursor = 0;
  async function worker() {
    while (cursor < mutations.length) {
      const mutation = mutations[cursor++];
      const compiled = await compileResult(mutation.code);
      const decision = decideTeacher({ code: mutation.code, result: compiled.result });
      const compilerLine = compiled.diagnostics[0]?.line ?? null;
      const insertionAwareRoot = decision.root && ['missing_iostream', 'missing_namespace_std', 'missing_closing_brace', 'missing_main', 'invisible_char'].includes(decision.root.id)
        && (compilerLine === null || (decision.root.line ?? 0) <= compilerLine);
      const intentionalStaticRoot = (decision.root?.id === 'invisible_char' && mutation.operation === 'invisible')
        || (decision.root?.id === 'missing_main' && mutation.operation === 'delete');
      const rootCorrect = compiled.result.ok
        ? decision.root === null || intentionalStaticRoot
        : decision.root !== null && (insertionAwareRoot || compilerLine === null || Math.abs((decision.root.line ?? compilerLine) - compilerLine) <= 1);
      if (!compiled.result.ok) failedCompiles += 1;
      if (rootCorrect) correct += 1;
      if (decision.root?.id === 'unclassified_error') unclassified += 1;
      if (decision.root?.candidateFix && decision.root.confidence === 'high') {
        fixChecked += 1;
        const edits = candidateHiddenEdits(mutation.code, [decision.root]);
        let fixed = mutation.code;
        for (const edit of edits) fixed = applyCodeFix(fixed, { line: edit.line, from: edit.from, to: edit.to }, edit.replacement) ?? fixed;
        const after = await compileResult(fixed);
        const beforeCount = compiled.diagnostics.length;
        const rootRemaining = after.diagnostics.some((item) => item.id === decision.root!.id && item.line === decision.root!.line);
        if (!rootRemaining && after.diagnostics.length <= beforeCount) fixPassed += 1;
        else if (fixFailures.length < 100) fixFailures.push({ id: mutation.id, operation: mutation.operation, root: decision.root.id, before: beforeCount, after: after.diagnostics.map((item) => `${item.id}@${item.line}`) });
        cascadeChecked += 1;
        if (after.diagnostics.length <= beforeCount) cascadePassed += 1;
      }
      if (results.length < 100 && (!rootCorrect || decision.root?.id === 'unclassified_error')) {
        results.push({ id: mutation.id, operation: mutation.operation, root: decision.root?.id ?? null, line: decision.root?.line ?? null, compilerLine });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const summary = {
    seed: 20261216,
    generated: mutations.length,
    failedCompiles,
    rootCorrect: correct,
    rootAccuracy: correct / mutations.length,
    unclassified,
    unclassifiedRatio: unclassified / mutations.length,
    fixOracle: { checked: fixChecked, passed: fixPassed, ratio: fixChecked ? fixPassed / fixChecked : 1 },
    cascadeOracle: { checked: cascadeChecked, passed: cascadePassed, ratio: cascadeChecked ? cascadePassed / cascadeChecked : 1 },
    durationMs: performance.now() - started,
    failures: results,
    fixFailures,
  };
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/mutation.json', `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
  if (summary.rootAccuracy < 0.95 || summary.unclassifiedRatio > 0.03 || summary.fixOracle.ratio < 0.95) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
