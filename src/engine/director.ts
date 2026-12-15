import type { LiveSnapshot } from './LiveSnapshot';
import type { StudentCard } from './StudentObserver';
import { answerCodeQuestion, answerConceptQuestion } from './ErrorCoach';
import { logEvent, telemetrySessionId } from './telemetry';

export interface DirectorAction { type: string; [key: string]: unknown }
export interface DirectorRequest {
  trigger: 'scene' | 'run' | 'edit' | 'idle' | 'help' | 'question' | 'success' | 'unknown_error' | 'exhausted_help' | 'early_run';
  snapshot: LiveSnapshot;
  student: StudentCard & { preferredName?: string };
  memory?: string[];
  recentSayings?: string[];
  allowedTools?: string[];
  teachingPlan?: string;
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
  const timeout = window.setTimeout(() => controller.abort(), 20_000);
  let accumulated = '';
  const actions: DirectorAction[] = [];
  let logged = false;
  logEvent('teacher.director.request', request);
  const logResponse = (mode: string) => {
    if (logged) return;
    logged = true;
    logEvent('teacher.director.response', { mode, text: accumulated, actions });
  };
  try {
    const response = await fetch('/api/director', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'x-codeplay-session': telemetrySessionId() },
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
        } else if (eventName === 'tool' && data.action) {
          actions.push(data.action);
          callbacks.onTool?.(data.action);
        } else if (eventName === 'done') {
          logResponse(data.mode ?? 'fallback');
          callbacks.onDone?.(data.mode ?? 'fallback');
        }
      }
    }
  } catch {
    const localAnswer = answerCodeQuestion(
      request.question ?? 'اشرح الخطأ الحالي',
      request.snapshot.code,
      request.snapshot.last_run,
    );
    const conceptAnswer = !localAnswer && request.question ? answerConceptQuestion(request.question) : null;
    if (localAnswer) {
      accumulated = localAnswer.message;
      callbacks.onText(localAnswer.message, localAnswer.emotion ?? 'empathetic');
      if (localAnswer.highlight) {
        const action = { type: 'highlight_range', range: localAnswer.highlight } as DirectorAction;
        actions.push(action);
        callbacks.onTool?.(action);
      }
    } else if (conceptAnswer) {
      accumulated = conceptAnswer.message;
      callbacks.onText(conceptAnswer.message, conceptAnswer.emotion ?? 'encouraging');
    } else {
      const error = request.snapshot.structured_errors[0];
      accumulated = request.question
        ? 'تعذر الاتصال بالمعلم الآن. سؤالك محفوظ، ويمكنك قراءة الشرح ثم المحاولة بعد قليل.'
        : error
          ? `لنراجع السطر ${error.highlight.line}: ${error.explanation}`
          : request.trigger === 'idle' ? 'هل تريد تلميحاً صغيراً أم ما زلت تفكر؟' : 'سنكمل بخطوة صغيرة: راجع الجزء المضاء ثم شغّل الكود.';
      callbacks.onText(accumulated, 'encouraging');
    }
    logResponse('fallback');
    callbacks.onDone?.('fallback');
  } finally {
    window.clearTimeout(timeout);
  }
}
