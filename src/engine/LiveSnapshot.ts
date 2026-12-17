import type { CodeRange, ExecutionResult, ProgrammingLanguage } from '../types/scene';
import { inspectCode, parseCompilerErrors, type StructuredError, type StaticFinding } from './ErrorCoach';

export interface EditorSelection {
  line: number;
  column: number;
  from: number;
  to: number;
  selectedText: string;
}

export interface CodeDiffPart {
  type: 'same' | 'added' | 'removed';
  value: string;
}

export interface LiveSnapshot {
  snapshot_id: string;
  challenge_id: string;
  scene_id: string;
  goal: string;
  code: string;
  numbered_code: string;
  context_code: string;
  cursor: EditorSelection;
  selection: { from: number; to: number; text: string };
  code_diff: CodeDiffPart[];
  last_run: ExecutionResult | null;
  structured_errors: StructuredError[];
  static_findings: StaticFinding[];
  expected_output?: string;
  idle_sec: number;
  attempts: number;
  /** Optional teacher-v2 policy fields; ignored by legacy consumers. */
  level?: 'struggling' | 'steady' | 'flying';
  fix_allowed?: boolean;
  created_at: string;
}

export interface SnapshotInput {
  challengeId: string;
  language?: ProgrammingLanguage;
  sceneId: string;
  goal: string;
  code: string;
  previousCode: string;
  cursor: EditorSelection;
  result: ExecutionResult | null;
  expectedOutput?: string;
  idleSec: number;
  attempts: number;
  now?: Date;
}

export function numberCode(code: string): string {
  return code.split('\n').map((line, index) => `${String(index + 1).padStart(3, ' ')} | ${line}`).join('\n');
}

/** A small deterministic line diff, suitable for the bounded lesson snapshot. */
export function diffCode(before: string, after: string): CodeDiffPart[] {
  if (before === after) return [{ type: 'same', value: after }];
  const a = before.split('\n');
  const b = after.split('\n');
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const raw: CodeDiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      raw.push({ type: 'same', value: a[i] }); i += 1; j += 1;
    } else if (j < b.length && (i === a.length || dp[i][j + 1] >= dp[i + 1][j])) {
      raw.push({ type: 'added', value: b[j] }); j += 1;
    } else {
      raw.push({ type: 'removed', value: a[i] }); i += 1;
    }
  }
  return raw.filter((part, index) => part.type !== 'same' || raw[index - 1]?.type !== 'same' || raw[index + 1]?.type !== 'same')
    .slice(-30)
    .map((part) => ({ ...part, value: `${part.value}\n` }));
}

function contextAroundCursor(code: string, line: number, radius = 5): string {
  const lines = code.split('\n');
  const from = Math.max(0, line - 1 - radius);
  const to = Math.min(lines.length, line + radius);
  return lines.slice(from, to).map((text, index) => `${from + index + 1} | ${text}`).join('\n');
}

function snapshotId(code: string, sceneId: string, now: Date): string {
  let hash = 2166136261;
  for (let index = 0; index < code.length; index += 1) {
    hash ^= code.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${sceneId}:${now.getTime().toString(36)}:${(hash >>> 0).toString(36)}`;
}

export function createLiveSnapshot(input: SnapshotInput): LiveSnapshot {
  const now = input.now ?? new Date();
  return {
    snapshot_id: snapshotId(input.code, input.sceneId, now),
    challenge_id: input.challengeId,
    scene_id: input.sceneId,
    goal: input.goal,
    code: input.code.slice(0, 50_000),
    numbered_code: numberCode(input.code),
    context_code: contextAroundCursor(input.code, input.cursor.line),
    cursor: input.cursor,
    selection: { from: input.cursor.from, to: input.cursor.to, text: input.cursor.selectedText },
    code_diff: diffCode(input.previousCode, input.code),
    last_run: input.result,
    structured_errors: input.language === 'python' ? [] : input.result ? parseCompilerErrors(input.result, input.code) : [],
    static_findings: input.language === 'python' ? [] : inspectCode(input.code),
    expected_output: input.expectedOutput,
    idle_sec: Math.max(0, Math.round(input.idleSec)),
    attempts: input.attempts,
    created_at: now.toISOString(),
  };
}

export function verifySnapshotAnchor(
  snapshot: LiveSnapshot,
  currentCode: string,
  anchor: string,
  preferredLine?: number,
): { valid: boolean; range?: CodeRange; reason?: 'stale_snapshot' | 'missing_anchor' } {
  if (snapshot.code !== currentCode) return { valid: false, reason: 'stale_snapshot' };
  const lines = currentCode.split('\n');
  const candidates = preferredLine && preferredLine > 0
    ? [preferredLine - 1]
    : lines.map((_, index) => index);
  for (const index of candidates) {
    const column = lines[index]?.indexOf(anchor) ?? -1;
    if (column >= 0) {
      return { valid: true, range: { line: index + 1, from: column + 1, to: column + anchor.length + 1 } };
    }
  }
  return { valid: false, reason: 'missing_anchor' };
}
