import '../server/env';
import fs from 'node:fs';
import { executeSandbox } from '../server/interactiveRunner';
import { explainWithModel } from '../server/modelExplainer';
import { modelProfiles, type TeacherModelId } from '../server/modelProfiles';
import { literalGuard } from '../src/teacher/ModelExplainer';
import { decideTeacher } from '../src/teacher/TeacherDecision';
import { sanitizeCompilerOutput } from '../src/teacher/DiagnosticsCollector';
import type { ExecutionResult } from '../src/types/scene';

interface GoldenCase { id: string; expected_root: { id: string; line: number | null } | null; code: string; expected_stdout?: string }
const cases = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as GoldenCase);
const limit = Number(process.env.MODEL_EVAL_LIMIT ?? 20);
const providers = (process.env.MODEL_EVAL_PROVIDERS ?? 'deepseek').split(',').map((value) => value.trim()).filter((value): value is TeacherModelId => value in modelProfiles);

function resultOf(sandbox: Awaited<ReturnType<typeof executeSandbox>>): ExecutionResult {
  const run = sandbox.runs[0];
  return {
    ok: sandbox.status !== 'compile_error' && sandbox.success && (run?.exitCode ?? 0) === 0,
    stdout: run?.stdout ?? '', stderr: run?.stderr ?? sandbox.compileStderr ?? '',
    compileOutput: [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n'),
    exitCode: sandbox.status === 'compile_error' ? 1 : run?.exitCode ?? null,
    timedOut: sandbox.status === 'timeout' || Boolean(run?.timedOut), signal: run?.signal ?? null, durationMs: 1,
  };
}

const summaries: Array<Record<string, unknown>> = [];
const delayMs = Number(process.env.MODEL_EVAL_DELAY_MS ?? 4000);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
for (const provider of providers) {
  const rows: Array<Record<string, unknown>> = [];
  let accepted = 0;
  let correct = 0;
  let literal = 0;
  let noHallucination = 0;
  let lengthOkay = 0;
  let fallback = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  for (const item of cases.slice(0, limit)) {
    const result = resultOf(await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 }));
    const local = decideTeacher({ code: item.code, result });
    let response = await explainWithModel({
      code: item.code, result, level: 2, fixAllowed: false,
      localCandidate: local.root ? { id: local.root.id, line: local.root.line, range: local.root.range } : undefined,
    }, undefined, modelProfiles[provider]);
    for (let retry = 0; retry < 2 && response.source === 'fallback' && response.reasons.includes('provider_unavailable'); retry += 1) {
      await sleep(12_000);
      response = await explainWithModel({
        code: item.code, result, level: 2, fixAllowed: false,
        localCandidate: local.root ? { id: local.root.id, line: local.root.line, range: local.root.range } : undefined,
      }, undefined, modelProfiles[provider]);
    }
    const isAccepted = response.source === 'model_verified';
    if (isAccepted) accepted += 1;
    if (response.source === 'fallback') fallback += 1;
    const compilerLine = sanitizeCompilerOutput(result.compileOutput).diagnostics[0]?.line ?? null;
    const lineAcceptable = item.expected_root === null || item.expected_root.line === null
      || response.root?.line === item.expected_root.line || response.root?.line === compilerLine;
    const rootCorrect = item.expected_root === null
      ? !response.root
      : isAccepted && response.root?.id === item.expected_root.id && lineAcceptable;
    if (rootCorrect) correct += 1;
    const literalOkay = literalGuard(response.message, item.code, ['int main()', 'int main() {', '#include <iostream>', 'using namespace std;', '}', ')', '<<', ';', 'cout', 'cin', 'endl', 'std', 'int']).length === 0;
    if (literalOkay) literal += 1;
    const lineOkay = !Array.from(response.message.matchAll(/السطر\s+(\d+)/g)).some((match) => Number(match[1]) < 1 || Number(match[1]) > item.code.split('\n').length);
    if (lineOkay) noHallucination += 1;
    if (response.message.length <= 220) lengthOkay += 1;
    inputTokens += response.usage.input;
    outputTokens += response.usage.output;
    rows.push({ id: item.id, source: response.source, rootCorrect, literalOkay, lineOkay, lengthOkay: response.message.length <= 220, usage: response.usage, reasons: response.reasons });
    await sleep(delayMs);
  }
  const durations = rows.map((row) => Number((row.usage as { durationMs?: number }).durationMs ?? 0)).sort((a, b) => a - b);
  summaries.push({
    provider,
    total: rows.length,
    modelVerified: accepted,
    modelVerifiedRatio: accepted / rows.length,
    rootCorrect: correct,
    rootAccuracy: correct / rows.length,
    literalPreserved: literal / rows.length,
    noHallucination: noHallucination / rows.length,
    lengthOkay: lengthOkay / rows.length,
    fallbackRatio: fallback / rows.length,
    p95Ms: durations[Math.floor(durations.length * 0.95)] ?? 0,
    inputTokens,
    outputTokens,
    rows,
  });
}
const report = { generatedAt: new Date().toISOString(), limit, summaries };
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/model-eval.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (summaries.some((summary) => Number(summary.rootAccuracy) < 0.95 || Number(summary.literalPreserved) < 1 || Number(summary.fallbackRatio) > 0.1 || Number(summary.p95Ms) > 4000)) process.exitCode = 1;
