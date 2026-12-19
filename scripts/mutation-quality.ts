import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { compileWithBwrap } from '../server/fixVerifier';
import { candidateHiddenEdits } from '../server/hiddenFixer';
import { lexCpp, maskCppNonCode } from '../src/teacher/Lexer';
import { collectRawTeacherDiagnostics, collectTeacherDiagnostics } from '../src/teacher/TeacherDecision';
import { issuesFromDiagnostics } from '../src/teacher/TeachingPlan';
import type { Diagnostic, TeachingIssue } from '../src/teacher/types';
import type { ExecutionResult } from '../src/types/scene';

interface GoldenCase { code: string; expected_root: unknown }
interface Span { id: string; line: number }
interface Mutant { id: string; k: number; code: string; spans: Span[] }
interface Line { text: string }
interface SpanCandidate {
  id: string;
  changed: boolean;
  valid: boolean;
  anchor?: Line;
  fixedLine?: number;
}

const operations: Array<{ id: string; apply: (lines: Line[], line: number, column: number) => void }> = [
  { id: 'missing_semicolon', apply: (lines, line) => { lines[line].text = lines[line].text.replace(/;\s*$/, ''); } },
  { id: 'misspelled_std_name', apply: (lines, line) => { lines[line].text = lines[line].text.replace(/\bcout\b/, 'cot'); } },
  { id: 'wrong_stream_direction', apply: (lines, line) => { lines[line].text = lines[line].text.replace('<<', '>>'); } },
  { id: 'arabic_semicolon', apply: (lines, line) => { lines[line].text = lines[line].text.replace(/;\s*$/, '؛'); } },
  { id: 'unterminated_string', apply: (lines, line) => { lines[line].text = lines[line].text.replace(/"([^"\n]*)"/, '"$1'); } },
  { id: 'missing_closing_brace', apply: (lines) => { const index = lines.map((item) => item.text.trim() === '}').lastIndexOf(true); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_iostream', apply: (lines) => { const index = lines.findIndex((item) => item.text.includes('#include <iostream>')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'missing_namespace_std', apply: (lines) => { const index = lines.findIndex((item) => item.text.includes('using namespace std;')); if (index >= 0) lines.splice(index, 1); } },
  { id: 'invisible_char', apply: (lines, line, column) => { lines[line].text = lines[line].text.slice(0, column) + '\u200f' + lines[line].text.slice(column); } },
];

function rng(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function offsetAt(lines: Line[], line: number, column: number): number {
  let offset = 0;
  for (let index = 0; index < line; index += 1) offset += lines[index].text.length + 1;
  return offset + Math.max(0, column);
}

function insideNonCode(code: string, offset: number, disallowed: Array<'comment' | 'string' | 'char' | 'raw_string'>): boolean {
  return lexCpp(code).some((token) => token.start <= offset && offset < token.end
    && disallowed.includes(token.kind as 'comment' | 'string' | 'char' | 'raw_string'));
}

/** A fixture span is valid only when the operation really changed code at that span into a defect. */
function validateOperation(
  operation: string,
  lines: Line[],
  line: number,
  column: number,
  codeBefore: string,
): { valid: boolean; anchor?: Line; eof?: boolean; fixedLine?: number } {
  if (operation === 'missing_closing_brace') return { valid: true };
  if (operation === 'missing_iostream' || operation === 'missing_namespace_std') return { valid: true, fixedLine: 1 };
  const text = lines[line].text;
  if (operation === 'missing_semicolon' || operation === 'arabic_semicolon') {
    const semicolon = text.lastIndexOf(';');
    if (semicolon < 0 || !/;\s*$/.test(text)) return { valid: false };
    if (insideNonCode(codeBefore, offsetAt(lines, line, semicolon), ['comment', 'string', 'char', 'raw_string'])) return { valid: false };
    return { valid: true, anchor: lines[line] };
  }
  if (operation === 'misspelled_std_name') {
    const match = /\bcout\b/.exec(text);
    if (!match || match.index === undefined) return { valid: false };
    if (insideNonCode(codeBefore, offsetAt(lines, line, match.index), ['comment', 'string', 'char', 'raw_string'])) return { valid: false };
    return { valid: true, anchor: lines[line] };
  }
  if (operation === 'wrong_stream_direction') {
    const position = text.indexOf('<<');
    if (position < 0) return { valid: false };
    if (insideNonCode(codeBefore, offsetAt(lines, line, position), ['comment', 'string', 'char', 'raw_string'])) return { valid: false };
    return { valid: true, anchor: lines[line] };
  }
  if (operation === 'unterminated_string') {
    const match = /"([^"\n]*)"/.exec(text);
    if (!match || match.index === undefined) return { valid: false };
    const close = match.index + match[0].length - 1;
    let backslashes = 0;
    for (let index = close - 1; index >= 0 && text[index] === '\\'; index -= 1) backslashes += 1;
    if (backslashes % 2 === 1) return { valid: false };
    if (insideNonCode(codeBefore, offsetAt(lines, line, match.index), ['comment', 'raw_string'])) return { valid: false };
    return { valid: true, anchor: lines[line] };
  }
  if (operation === 'invisible_char') return { valid: true, anchor: lines[line] };
  return { valid: true, anchor: lines[line] };
}

function missingBraceLine(code: string): number {
  const masked = maskCppNonCode(code);
  const stack: number[] = [];
  for (let index = 0; index < masked.length; index += 1) {
    if (masked[index] === '{') stack.push(index);
    else if (masked[index] === '}' && stack.length) stack.pop();
  }
  if (!stack.length) return Math.max(1, code.split('\n').length);
  return masked.slice(0, stack[stack.length - 1]).split('\n').length;
}

function defectApplicable(operation: string, code: string): boolean {
  if (operation === 'missing_iostream') return /\b(?:cout|cin|endl|cerr|clog)\b/.test(code);
  if (operation === 'missing_namespace_std') {
    return /(?<!std::)\b(?:cout|cin|endl|cerr|clog|string|ofstream|ifstream|fstream|vector|map|set|pair|ostringstream|istringstream|stringstream)\b/.test(code);
  }
  return true;
}

export function generateMutants(total: number): { mutants: Mutant[]; invalidFixtureSpans: number; totalSpans: number } {
  const random = rng(20261217);
  const parents = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as GoldenCase).filter((item) => item.expected_root === null);
  const perK = Math.floor(total / 5);
  const mutants: Mutant[] = [];
  let invalidFixtureSpans = 0;
  let totalSpans = 0;
  let index = 0;
  for (let k = 2; k <= 6; k += 1) {
    for (let j = 0; j < perK; j += 1) {
      const parent = parents[Math.floor(random() * parents.length)];
      const lines: Line[] = parent.code.split('\n').map((text) => ({ text }));
      const candidates: SpanCandidate[] = [];
      const used = new Set<number>();
      for (let step = 0; step < k; step += 1) {
        let opIndex = Math.floor(random() * operations.length);
        let guard = 0;
        while (used.has(opIndex) && guard++ < 20) opIndex = Math.floor(random() * operations.length);
        if (used.has(opIndex)) continue;
        used.add(opIndex);
        const operation = operations[opIndex];
        const line = Math.floor(random() * lines.length);
        const column = Math.max(1, lines[line].text.indexOf('cout') + 1 || 1);
        const codeBefore = lines.map((item) => item.text).join('\n');
        const validation = validateOperation(operation.id, lines, line, column, codeBefore);
        operation.apply(lines, line, column);
        const codeAfter = lines.map((item) => item.text).join('\n');
        candidates.push({
          id: operation.id,
          changed: codeBefore !== codeAfter,
          valid: validation.valid,
          ...(validation.anchor ? { anchor: validation.anchor } : {}),
          ...(validation.fixedLine !== undefined ? { fixedLine: validation.fixedLine } : {}),
        });
      }
      const code = lines.map((item) => item.text).join('\n');
      const spans: Span[] = [];
      for (const candidate of candidates) {
        totalSpans += 1;
        if (!candidate.changed || !candidate.valid || !defectApplicable(candidate.id, code)) {
          invalidFixtureSpans += 1;
          continue;
        }
        if (candidate.id === 'missing_closing_brace') {
          spans.push({ id: candidate.id, line: missingBraceLine(code) });
          continue;
        }
        if (candidate.fixedLine !== undefined) {
          spans.push({ id: candidate.id, line: candidate.fixedLine });
          continue;
        }
        const anchorIndex = candidate.anchor ? lines.indexOf(candidate.anchor) : -1;
        if (anchorIndex < 0) {
          invalidFixtureSpans += 1;
          continue;
        }
        spans.push({ id: candidate.id, line: anchorIndex + 1 });
      }
      mutants.push({ id: `mq_${String(++index).padStart(4, '0')}`, k, code, spans });
    }
  }
  return { mutants, invalidFixtureSpans, totalSpans };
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
  const { mutants, invalidFixtureSpans, totalSpans } = generateMutants(total);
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
      const editLines = new Map<string, number[]>();
      for (const edit of edits) {
        if (!edit.errorId) continue;
        const lines = editLines.get(edit.errorId) ?? [];
        lines.push(edit.line);
        editLines.set(edit.errorId, lines);
      }
      const counts = new Map<string, number>();
      for (const issue of allAfter) counts.set(issue.id, (counts.get(issue.id) ?? 0) + 1);
      const after = allAfter.filter((issue) => {
        const lines = editLines.get(issue.id);
        if (!lines) return false;
        if ((counts.get(issue.id) ?? 0) <= 1) return true;
        return issue.ranges.some((range) => lines.some((line) => Math.abs((range.line ?? 0) - line) <= 1));
      });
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
  const report = {
    generated: mutants.length,
    spans: { total: totalSpans, valid: totalSpans - invalidFixtureSpans, invalidFixture: invalidFixtureSpans },
    byK: { before: format('before'), after: format('after') },
  };
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/mutation-quality.json', `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
