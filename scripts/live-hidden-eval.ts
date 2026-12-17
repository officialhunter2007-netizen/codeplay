import '../server/env';
import fs from 'node:fs';
import { buildHiddenPlan } from '../server/hiddenFixer';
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
    const prompt = `حلّل كود C++ التالي واقترح أقل تعديلات لجعله يترجم. أعد JSON فقط بالشكل {"edits":[{"line":5,"from":1,"to":1,"replacement":"...","errorId":"..."}],"ambiguities":[]}. كل المواضع 1-based. لا تغيّر أي نص عربي داخل علامات التنصيص، ولا تضف شرحاً خارج JSON.`;
    const model = await requestTeacherModel(prompt, `<student_data>${JSON.stringify({ code: item.code, goal: 'compile' })}</student_data>`);
    usage = { input: model.inputTokens, output: model.outputTokens, durationMs: model.durationMs };
    inputTokens += model.inputTokens;
    outputTokens += model.outputTokens;
    const parsed = JSON.parse(model.text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()) as { edits?: HiddenEdit[] };
    if (!Array.isArray(parsed.edits)) reason = 'no_edits';
    else {
      const lines = item.code.split('\n');
      const normalized = parsed.edits.slice(0, 8).map((edit) => {
        if (edit.from === edit.to && /cout\b/.test(edit.replacement) && /cout\b/.test(lines[edit.line - 1] ?? '')) {
          return { ...edit, from: 1, to: (lines[edit.line - 1] ?? '').length + 1 };
        }
        return edit;
      });
      response = await buildHiddenPlan({ code: item.code, result }, normalized);
    }
    if (!response?.accepted) reason = response?.reasons.join(',') || 'rejected';
  } catch (error) {
    reason = error instanceof Error ? error.message : 'request_failed';
  }
  if (response?.accepted) accepted += 1;
  rows.push({ id: item.id, accepted: response?.accepted ?? false, source: response?.source ?? 'fallback', reasons: response?.reasons ?? [reason], usage, rounds: response?.rounds ?? 0, durationMs: Date.now() - started });
}
if (process.env.LIVE_HIDDEN_RETRY === '1') {
  for (const row of rows) {
    if (row.accepted) continue;
    const item = cases.find((candidate) => candidate.id === row.id)!;
    try {
      const result = resultOf(await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 }));
      const prompt = `راجع الكود واقترح إصلاحاً أدنى. أعد JSON فقط {"edits":[{"line":N,"from":A,"to":B,"replacement":"...","errorId":"..."}],"ambiguities":[]}. from/to مواضع 1-based وB حصري. لا تدرج سطراً قبل نفسه: إن كان التعديل على كلمة فحدد نطاقها، وإن كان على السطر كله فاجعل from=1 وto=طول السطر+1. لا تحذف تعريفات أو أوامر أخرى من السطر، ولا تغيّر أي نص عربي داخل التنصيص.`;
      const model = await requestTeacherModel(prompt, `<student_data>${JSON.stringify({ code: item.code, goal: 'compile', previousFailure: row.reasons })}</student_data>`);
      inputTokens += model.inputTokens;
      outputTokens += model.outputTokens;
      const parsed = JSON.parse(model.text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()) as { edits?: HiddenEdit[] };
      const response = await buildHiddenPlan({ code: item.code, result }, parsed.edits?.slice(0, 8));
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
