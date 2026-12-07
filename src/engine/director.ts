import type { LiveSnapshot } from './LiveSnapshot';
import type { StudentCard } from './StudentObserver';

export interface DirectorAction { type: string; [key: string]: unknown }
export interface DirectorRequest {
  trigger: 'scene' | 'run' | 'edit' | 'idle' | 'help' | 'question' | 'success' | 'unknown_error' | 'exhausted_help';
  snapshot: LiveSnapshot;
  student: StudentCard & { preferredName?: string };
  memory?: string[];
  recentSayings?: string[];
  allowedTools?: string[];
  question?: string;
  explanation?: boolean;
}

export interface DirectorCallbacks {
  onText: (delta: string, emotion?: string) => void;
  onTool?: (action: DirectorAction) => void;
  onDone?: (mode: 'mock' | 'live' | 'fallback' | 'cache') => void;
}

export async function streamDirector(request: DirectorRequest, callbacks: DirectorCallbacks): Promise<void> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4_000);
  let accumulated = '';
  try {
    const response = await fetch('/api/director', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(request), signal: controller.signal,
    });
    if (!response.ok || !response.body) throw new Error('director_unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';
      for (const event of events) {
        const eventName = event.match(/^event: (.+)$/m)?.[1];
        const dataLine = event.match(/^data: (.+)$/m)?.[1];
        if (!dataLine) continue;
        const data = JSON.parse(dataLine) as { delta?: string; emotion?: string; action?: DirectorAction; mode?: 'mock' | 'live' | 'fallback' | 'cache' };
        if (eventName === 'message' && data.delta) {
          accumulated += data.delta;
          callbacks.onText(accumulated, data.emotion);
        } else if (eventName === 'tool' && data.action) callbacks.onTool?.(data.action);
        else if (eventName === 'done') callbacks.onDone?.(data.mode ?? 'fallback');
      }
    }
  } catch {
    const error = request.snapshot.structured_errors[0];
    const fallback = request.question
      ? 'الاتصال غير متاح الآن، لكن يمكننا المتابعة. اختر الجزء المضاء وجرّب خطوة صغيرة ثم شغّل.'
      : error
        ? `لنراجع السطر ${error.line}: ${error.explanation}`
        : request.trigger === 'idle' ? 'هل تريد تلميحاً صغيراً أم ما زلت تفكر؟' : 'سنكمل بخطوة صغيرة: راجع الجزء المضاء ثم شغّل الكود.';
    callbacks.onText(fallback, 'encouraging');
    callbacks.onDone?.('fallback');
  } finally {
    window.clearTimeout(timeout);
  }
}
