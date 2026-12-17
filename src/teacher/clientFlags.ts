import { telemetrySessionId } from '../engine/telemetry';
import type { TeacherFlagName } from '../../server/flags';

let currentFlags: Partial<Record<TeacherFlagName, boolean>> = {};
let loaded = false;

export async function loadTeacherFlags(fetchImpl: typeof fetch = fetch): Promise<void> {
  try {
    const response = await fetchImpl('/api/flags', {
      headers: { 'x-codeplay-session': telemetrySessionId() },
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) return;
    const body = await response.json() as { flags?: Partial<Record<TeacherFlagName, boolean>> };
    currentFlags = body.flags ?? {};
    loaded = true;
  } catch {
    // Default off is the safe fallback when flags cannot be fetched.
  }
}

export function teacherFlag(name: TeacherFlagName): boolean {
  return loaded && currentFlags[name] === true;
}

export function resetTeacherFlagsForTest(): void {
  currentFlags = {};
  loaded = false;
}
