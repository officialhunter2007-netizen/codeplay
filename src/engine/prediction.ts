import type { ExecutionResult } from '../types/scene';
import { telemetrySessionId } from './telemetry';

export interface PredictionOption { id: string; label: string }
export interface PredictionSession { id: string; options: PredictionOption[]; concept: string }

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'تعذّر إكمال بطاقة التوقع.');
  return data;
}

export async function startPrediction(
  code: string,
  stdin: string,
  concept: string,
  distractors?: string[],
): Promise<PredictionSession> {
  const response = await fetch('/api/predict/start', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
    body: JSON.stringify({ code, stdin, concept, distractors }),
  });
  const data = await parseResponse<{ id: string; options: PredictionOption[] }>(response);
  if (!data.id || !Array.isArray(data.options) || data.options.length < 3) throw new Error('بطاقة التوقع غير مكتملة.');
  return { ...data, concept };
}

export async function revealPrediction(id: string, optionId?: string): Promise<{ result: ExecutionResult; hit: boolean | null; skipped: boolean }> {
  const response = await fetch('/api/predict/reveal', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
    body: JSON.stringify({ id, optionId }),
  });
  return parseResponse(response);
}
