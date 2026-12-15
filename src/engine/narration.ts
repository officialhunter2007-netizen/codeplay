import type { ExecutionResult } from '../types/scene';
import { logEvent, telemetrySessionId } from './telemetry';

export interface NarrationBeat {
  id: string;
  text: string;
  kind?: string;
  emotion?: string;
}
export interface NarrationContext {
  teachingPlan: string;
  challengeTitle?: string;
  sceneTitle?: string;
  phase?: string;
  studentName?: string;
  code?: string;
  output?: string;
  lastRunOk?: boolean;
  last_run?: ExecutionResult | null;
  errors?: unknown[];
  recentSayings?: string[];
  teacherNotes?: string[];
  capabilities?: string;
  teacher_action?: 'next' | 'run';
  action_id?: string;
}

export interface NarrationResult {
  mode: 'live' | 'mock' | 'fallback';
  lines: Map<string, string>;
}

/** يجعل النموذج صاحب الصياغة النهائية لكل كلام المعلم. */
export async function requestNarration(
  beats: NarrationBeat[],
  context: NarrationContext,
  timeoutMs = 9_000,
): Promise<NarrationResult> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  const fallback = () => new Map(beats.map((beat) => [beat.id, beat.text]));
  logEvent('teacher.narration.request', { beats, context });
  try {
    const response = await fetch('/api/narrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify({ beats, context }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`narrate_${response.status}`);
    const data = (await response.json()) as { mode?: string; lines?: Array<{ id?: string; text?: string }> };
    const lines = new Map<string, string>();
    for (const line of data.lines ?? []) {
      if (typeof line.id === 'string' && typeof line.text === 'string' && line.text.trim()) lines.set(line.id, line.text.trim());
    }
    if (!lines.size) throw new Error('empty_narration');
    const result: NarrationResult = {
      mode: data.mode === 'live' || data.mode === 'mock' ? data.mode : 'fallback',
      lines,
    };
    logEvent('teacher.narration.response', { mode: result.mode, lines: [...lines].map(([id, text]) => ({ id, text })) });
    return result;
  } catch (error) {
    logEvent('teacher.narration.error', { message: error instanceof Error ? error.message : String(error) });
    return { mode: 'fallback', lines: fallback() };
  } finally {
    window.clearTimeout(timeout);
  }
}
