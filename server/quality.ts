import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { sessionLogDirectory } from './sessionLog';

export interface QualityEvent {
  type: string;
  data?: Record<string, unknown>;
}

export function summarizeQualityEvents(events: QualityEvent[]) {
  const sources: Record<string, number> = {};
  const diagnosisSources: Record<string, number> = {};
  const errors: Record<string, number> = {};
  let runs = 0;
  let failedRuns = 0;
  let unclassified = 0;
  let teacherMessages = 0;
  let recovered = 0;
  let fixOffered = 0;
  let fixAccepted = 0;
  let fixDeclined = 0;
  for (const event of events) {
    const data = event.data ?? {};
    if (event.type === 'teacher.message') {
      teacherMessages += 1;
      const source = typeof data.source === 'string' ? data.source : 'scene_script';
      sources[source] = (sources[source] ?? 0) + 1;
    }
    if (event.type === 'teacher.hidden_plan') {
      const source = typeof data.source === 'string' ? data.source : 'unknown';
      diagnosisSources[source] = (diagnosisSources[source] ?? 0) + 1;
    }
    if (event.type === 'run.result') {
      runs += 1;
      if (data.ok === false) failedRuns += 1;
      const list = Array.isArray(data.errors) ? data.errors : [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const id = typeof (item as Record<string, unknown>).id === 'string' ? String((item as Record<string, unknown>).id) : 'unknown';
        errors[id] = (errors[id] ?? 0) + 1;
        if (id === 'unclassified_error') unclassified += 1;
      }
    }
    if (event.type === 'recovered_after_failures' || (event.type === 'learning.event' && data.event === 'recovered_after_failures')) recovered += 1;
    if (event.type === 'teacher.fix_offer') fixOffered += 1;
    if (event.type === 'teacher.fix_accepted') fixAccepted += 1;
    if (event.type === 'teacher.fix_declined') fixDeclined += 1;
  }
  return {
    runs,
    failedRuns,
    unclassified,
    unclassified_ratio: runs ? unclassified / runs : 0,
    sources,
    diagnosisSources,
    errors,
    teacherMessages,
    recovered_after_failures: recovered,
    fixOffered,
    fixAccepted,
    fixDeclined,
    fixRejectionRate: fixOffered ? fixDeclined / fixOffered : 0,
  };
}

export async function qualityMetricsFromLogs(directory = sessionLogDirectory) {
  const events: QualityEvent[] = [];
  let files: string[] = [];
  try { files = await readdir(directory); } catch { files = []; }
  for (const file of files.filter((name) => name.endsWith('.jsonl'))) {
    try {
      const content = await readFile(path.join(directory, file), 'utf8');
      for (const line of content.split('\n')) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line) as QualityEvent;
          if (event && typeof event.type === 'string') events.push(event);
        } catch { /* Ignore malformed historical rows without exposing them. */ }
      }
    } catch { /* Ignore unreadable files. */ }
  }
  return summarizeQualityEvents(events);
}

export async function registerQuality(app: FastifyInstance): Promise<void> {
  app.get('/api/quality', async () => qualityMetricsFromLogs());
}
