import fs from 'node:fs';
import { compileWithBwrap } from '../server/fixVerifier';
import { candidateHiddenEdits } from '../server/hiddenFixer';
import { collectRawTeacherDiagnostics, collectTeacherDiagnostics } from '../src/teacher/TeacherDecision';
import { issuesFromDiagnostics } from '../src/teacher/TeachingPlan';
import type { Diagnostic, TeachingIssue } from '../src/teacher/types';
import type { ExecutionResult } from '../src/types/scene';

interface GoldenCase { code: string; expected_root: unknown }
interface Span { id: string; line: number }
interface Mutant { id: string; k: number; code: string; spans: Span[] }

const operations: Array<{ id: string; apply: (lines: string[], line: number, column: number) => void }> = [
  { id: 'missing_semicolon', apply: (lines, line) => { lines[line] = lines[line].replace(/;\s*$/, ''); } },
  { id: 'misspelled_std_name', apply: (lines, line) => { lines[line] = lines[line].replace(/\bcout\b/, 'cot'); } },
  { id: 'wrong_stream_direction', apply: (lines, line) => { lines[line] = lines[line].replace('<<', '>>'); } },
  { id: 'arabic_semicolon', apply: (lines, line) => { lines[line] = lines[line].replace(/;\s*$/, '؛'); } },
  { id: 'unterminated_string', apply: (lines, line) => { lines[line] = lines[line].replace(/"([^"\n]*)"/, '"$1'); } },
  { id: 'missing_closing_brace', apply: (lines) => { const index = lines.map((text) => text.trim() === '}').lastIndexOf(true); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_iostream', apply: (lines) => { const index = lines.findIndex((text) => text.includes('#include <iostream>')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_namespace_std', apply: (lines) => { const index = lines.findIndex((text) => text.includes('using namespace std;')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'invisible_char', apply: (lines, line, column) => { lines[line] = lines[line].slice(0, column) + '\u200f' + lines[line].slice(column); } },
];

function rng(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function generateMutants(total: number): Mutant[] {
  const random = rng(20261217);
  const parents = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as GoldenCase).filter((item) => item.expected_root === null);
  const perK = Math.floor(total / 5);
  const mutants: Mutant[] = [];
  let index = 0;
  for (let k = 2; k <= 6; k += 1) {
    for (let j = 0; j < perK; j += 1) {
      const parent = parents[Math.floor(random() * parents.length)];
      const lines = parent.code.split('\n');
      const spans: Span[] = [];
      const used = new Set<number>();
      for (let step = 0; step < k; step += 1) {
        let opIndex = Math.floor(random() * operations.length);
        let guard = 0;
        while (used.has(opIndex) && guard++ < 20) opIndex = Math.floor(random() * operations.length);
        if (used.has(opIndex)) continue;
        used.add(opIndex);
        const operation = operations[opIndex];
        const line = Math.floor(random() * lines.length);
        const column = Math.max(1, lines[line].indexOf('cout') + 1 || 1);
        operation.apply(lines, line, column);
        const spanLine = operation.id === 'missing_iostream' || operation.id === 'missing_namespace_std' ? 1 : line + 1;
        spans.push({ id: operation.id, line: spanLine });
      }
      mutants.push({ id: `mq_${String(++index).padStart(4, '0')}`, k, code: lines.join('\n'), spans });
    }
  }
  return mutants;
}

function legacyIssues(diagnostics: Diagnostic[], code: string): TeachingIssue[] {
  const groups = new Map<string, TeachingIssue>();
  for (const diagnostic of diagnostics) {
    const key = diagnostic.id;
    const range = diagnostic.range ?? (diagnostic.line ? { line: diagnostic.line, from: diagnostic.column ?? 1, to: (diagnostic.column ?? 0) + 1 } : undefined);
    const existing = groups.get(key);
    if (existing) {
      if (range) existing.ranges.push(range);
      continue;
    }
    groups.set(key, {
      id: diagnostic.id, group: key, cls: diagnostic.cls, ranges: range ? [range] : [],
      token: diagnostic.params?.token ?? diagnostic.params?.wrong ?? diagnostic.id, hasFix: Boolean(diagnostic.candidateFix),
    });
  }
  // Legacy collector grouped all equal IDs into one issue and did not merge lexical cascades.
  return [...groups.values()];
}

function matches(issue: TeachingIssue, span: Span): boolean {
  if (issue.id !== span.id && !(span.id === 'unterminated_string' && issue.id === 'stray_quote_inside_string')) return false;
  return issue.ranges.some((range) => Math.abs((range.line ?? 0) - span.line) <= 1);
}

async function main() {
  const total = Number(process.env.MUTATION_QUALITY_COUNT ?? 2000);
  const concurrency = Number(process.env.MUTATION_QUALITY_CONCURRENCY ?? 4);
  const mutants = generateMutants(total);
  const buckets = {
    before: Object.fromEntries([2, 3, 4, 5, 6].map((k) => [String(k), { expected: 0, covered: 0, issues: 0, matched: 0 }])),
    after: Object.fromEntries([2, 3, 4, 5, 6].map((k) => [String(k), { expected: 0, covered: 0, issues: 0, matched: 0 }])),
  };
  const cache = new Map<string, { raw: Diagnostic[]; filtered: Diagnostic[] }>();
  let cursor = 0;
  async function worker() {
    while (cursor < mutants.length) {
      const mutant = mutants[cursor++];
      let entry = cache.get(mutant.code);
      if (!entry) {
        const compiled = await compileWithBwrap(mutant.code);
        const result: ExecutionResult = {
          ok: compiled.ok, stdout: '', stderr: '',
          compileOutput: compiled.diagnostics.map((item) => `main.cpp:${item.line ?? 1}:${item.column ?? 1}: error: ${item.rawMessage ?? ''}`).join('\n'),
          exitCode: compiled.ok ? 0 : 1, timedOut: false, durationMs: 0,
        };
        entry = {
          raw: collectRawTeacherDiagnostics({ code: mutant.code, result }),
          filtered: collectTeacherDiagnostics({ code: mutant.code, result }),
        };
        cache.set(mutant.code, entry);
      }
      const before = legacyIssues(entry.raw, mutant.code);
      const allAfter = issuesFromDiagnostics(entry.filtered, mutant.code);
      const edits = candidateHiddenEdits(mutant.code, entry.filtered);
      const keptIds = new Set(edits.map((edit) => edit.errorId).filter(Boolean));
      const keptLines = new Map<string, Set<number>>();
      for (const edit of edits) {
        if (!edit.errorId) continue;
        const lines = keptLines.get(edit.errorId) ?? new Set<number>();
        lines.add(edit.line);
        keptLines.set(edit.errorId, lines);
      }
      const counts = new Map<string, number>();
      for (const issue of allAfter) counts.set(issue.id, (counts.get(issue.id) ?? 0) + 1);
      const after = allAfter.filter((issue) => keptIds.has(issue.id)
        && ((counts.get(issue.id) ?? 0) <= 1 || keptLines.get(issue.id)?.has(issue.ranges[0]?.line ?? -1) === true));
      for (const [label, issues] of [['before', before], ['after', after]] as const) {
        const bucket = buckets[label][String(mutant.k)];
        bucket.expected += mutant.spans.length;
        bucket.covered += mutant.spans.filter((span) => issues.some((issue) => matches(issue, span))).length;
        bucket.issues += issues.length;
        bucket.matched += issues.filter((issue) => mutant.spans.some((span) => matches(issue, span))).length;
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const format = (label: 'before' | 'after') => Object.fromEntries(Object.entries(buckets[label]).map(([k, b]) => [k, {
    mutants: mutants.filter((mutant) => String(mutant.k) === k).length,
    recall: b.expected ? b.covered / b.expected : 1,
    precision: b.issues ? b.matched / b.issues : 1,
    expectedSpans: b.expected,
    coveredSpans: b.covered,
    issues: b.issues,
    matchedIssues: b.matched,
  }]));
  const report = { generated: mutants.length, byK: { before: format('before'), after: format('after') } };
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/mutation-quality.json', `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

await main();
