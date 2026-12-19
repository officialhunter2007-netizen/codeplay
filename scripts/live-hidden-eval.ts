import '../server/env';
import fs from 'node:fs';
import { buildHiddenPlan, HIDDEN_FIX_SYSTEM_PROMPT, MAX_MODEL_EDITS } from '../server/hiddenFixer';
import { requestTeacherModel } from '../server/modelProfiles';
import { executeSandbox } from '../server/interactiveRunner';
import type { ExecutionResult } from '../src/types/scene';
import type { HiddenEdit } from '../server/hiddenFixer';

interface GoldenCase { id: string; group: string; code: string; expected_root: unknown; expected_stdout?: string }
const cases = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line) as GoldenCase);
const limit = Number(process.env.LIVE_HIDDEN_LIMIT ?? 20);
const offset = Number(process.env.LIVE_HIDDEN_OFFSET ?? 0);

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

function parseEdits(text: string): HiddenEdit[] | null {
  const clean = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  if (!clean) return null;
  try {
    const parsed = JSON.parse(clean) as { edits?: unknown };
    if (Array.isArray(parsed.edits)) return parsed.edits.slice(0, MAX_MODEL_EDITS) as HiddenEdit[];
    if (Array.isArray(parsed)) return parsed.slice(0, MAX_MODEL_EDITS) as HiddenEdit[];
  } catch {
    return null;
  }
  return null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface ModelEditsResult {
  edits: HiddenEdit[] | null;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  error?: string;
}

async function askForEdits(system: string, user: string, attempts = 3): Promise<ModelEditsResult> {
  let inputTokens = 0;
  let outputTokens = 0;
  let durationMs = 0;
  let error = 'model_failed';
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const model = await requestTeacherModel(system, user);
      inputTokens += model.inputTokens;
      outputTokens += model.outputTokens;
      durationMs += model.durationMs;
      if (!model.text.trim()) {
        error = 'empty_response';
        if (attempt < attempts - 1) await sleep(350);
        continue;
      }
      const edits = parseEdits(model.text);
      if (!edits) {
        error = 'invalid_json';
        if (attempt < attempts - 1) await sleep(350);
        continue;
      }
      return { edits, inputTokens, outputTokens, durationMs };
    } catch (caught) {
      error = caught instanceof Error ? caught.message : 'request_failed';
      if (attempt < attempts - 1) await sleep(error.includes('429') ? 2_000 : 400);
    }
  }
  return { edits: null, inputTokens, outputTokens, durationMs, error };
}

const rows: Array<Record<string, unknown>> = [];
let accepted = 0;
let inputTokens = 0;
let outputTokens = 0;
for (const item of cases.slice(offset, offset + limit)) {
  const started = Date.now();
  let response: Awaited<ReturnType<typeof buildHiddenPlan>> | null = null;
  let reason = '';
  let usage = { input: 0, output: 0, durationMs: 0 };
  try {
    const result = resultOf(await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 }));
    if (item.expected_root === null && result.ok) {
      response = { accepted: true, source: 'local_template', rounds: 0, reasons: [] };
      rows.push({ id: item.id, accepted: true, source: 'local_template', reasons: [], usage, rounds: 0, durationMs: Date.now() - started });
      accepted += 1;
      continue;
    }
    const expectedOutput = typeof item.expected_stdout === 'string' ? item.expected_stdout : undefined;
    const planInput = {
      code: item.code,
      result,
      ...(expectedOutput !== undefined ? {
        expectedOutput,
        checkPassed: result.ok && result.stdout.replace(/\s+$/g, '') === expectedOutput.replace(/\s+$/g, ''),
      } : {}),
    };
    const deterministic = await buildHiddenPlan(planInput);
    if (deterministic.accepted) {
      response = deterministic;
    } else {
      const model = await askForEdits(
        HIDDEN_FIX_SYSTEM_PROMPT,
        `<student_data>${JSON.stringify({ code: item.code, goal: 'compile' })}</student_data>`,
      );
      usage = { input: model.inputTokens, output: model.outputTokens, durationMs: model.durationMs };
      inputTokens += model.inputTokens;
      outputTokens += model.outputTokens;
      if (model.edits) {
        const lines = item.code.split('\n');
        const normalized = model.edits.map((edit) => {
          if (edit.from === edit.to && /cout\b/.test(edit.replacement) && /cout\b/.test(lines[edit.line - 1] ?? '')) {
            return { ...edit, from: 1, to: (lines[edit.line - 1] ?? '').length + 1 };
          }
          return edit;
        });
        response = await buildHiddenPlan(planInput, normalized);
      } else {
        reason = model.error ?? 'model_failed';
        response = deterministic;
      }
    }
    if (!response?.accepted) reason = response?.reasons.join(',') || reason || 'rejected';
  } catch (error) {
    reason = error instanceof Error ? error.message : 'request_failed';
  }
  if (response?.accepted) accepted += 1;
  rows.push({
    id: item.id,
    accepted: response?.accepted ?? false,
    source: response?.source ?? 'fallback',
    reasons: response?.accepted ? [] : response?.reasons ?? [reason],
    usage,
    rounds: response?.rounds ?? 0,
    durationMs: Date.now() - started,
  });
}
if (process.env.LIVE_HIDDEN_RETRY === '1') {
  for (const row of rows) {
    if (row.accepted) continue;
    const item = cases.find((candidate) => candidate.id === row.id)!;
    try {
      const result = resultOf(await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 }));
      const model = await askForEdits(
        HIDDEN_FIX_SYSTEM_PROMPT,
        `<student_data>${JSON.stringify({ code: item.code, goal: 'compile', previousFailure: row.reasons, hint: 'أعد المحاولة بإحداثيات to حصرية وتعديلات أصغر لا تلمس النصوص.' })}</student_data>`,
      );
      inputTokens += model.inputTokens;
      outputTokens += model.outputTokens;
      const retryExpectedOutput = typeof item.expected_stdout === 'string' ? item.expected_stdout : undefined;
      const retryInput = {
        code: item.code,
        result,
        ...(retryExpectedOutput !== undefined ? {
          expectedOutput: retryExpectedOutput,
          checkPassed: result.ok && result.stdout.replace(/\s+$/g, '') === retryExpectedOutput.replace(/\s+$/g, ''),
        } : {}),
      };
      const response = model.edits
        ? await buildHiddenPlan(retryInput, model.edits)
        : await buildHiddenPlan(retryInput);
      if (response.accepted) {
        accepted += 1;
        row.accepted = true;
        row.source = response.source;
        row.reasons = [];
        row.rounds = response.rounds;
      } else row.reasons = response.reasons;
      row.usage = {
        input: Number((row.usage as { input?: number }).input ?? 0) + model.inputTokens,
        output: Number((row.usage as { output?: number }).output ?? 0) + model.outputTokens,
        durationMs: Number((row.usage as { durationMs?: number }).durationMs ?? 0) + model.durationMs,
      };
    } catch (error) {
      row.reasons = [error instanceof Error ? error.message : 'retry_failed'];
    }
  }
}

const summary = {
  total: rows.length,
  accepted,
  ratio: rows.length ? accepted / rows.length : 0,
  inputTokens,
  outputTokens,
  failures: rows.filter((row) => !row.accepted).map((row) => ({ id: row.id, reasons: row.reasons })),
};
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/live-hidden.json', `${JSON.stringify({ summary, rows }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
