import { useEffect, useRef, useState } from 'react';
import { telemetrySessionId } from '../engine/telemetry';
import type { ReviewerUser } from '../reviewers/storageScope';
import type { eventWithTime } from 'rrweb';
import { startSessionReplay, type SessionReplayHandle } from './SessionReplay';

interface RecordingConfig {
  enabled: boolean;
  inactivityCutMs: number;
  idleFinalizeMs: number;
}

interface RecordingSession {
  id: string;
  token: string;
}

type Phase = 'checking' | 'disabled' | 'ready' | 'requesting' | 'recording' | 'finalizing' | 'finished' | 'error';

type RecordingEventType = 'active' | 'away' | 'visible' | 'hidden' | 'heartbeat';

interface RecordingEvent {
  type: RecordingEventType;
  atMs: number;
}

const REPLAY_RETRIES = 3;

export default function SessionRecorder({ user }: { user: ReviewerUser }) {
  const [phase, setPhase] = useState<Phase>('checking');

  const phaseRef = useRef<Phase>('checking');
  const configRef = useRef<RecordingConfig | null>(null);
  const sessionRef = useRef<RecordingSession | null>(null);
  const replayRef = useRef<SessionReplayHandle | null>(null);
  const replaySeqRef = useRef(0);
  const startedAtRef = useRef(0);
  const lastInteractionRef = useRef(0);
  const awayRef = useRef(false);
  const hiddenRef = useRef(false);
  const stoppingRef = useRef(false);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const hiddenFinalizeRef = useRef<number | undefined>(undefined);

  const canRecord = !user.guest;

  const setPhaseSafe = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    if (!canRecord || typeof navigator === 'undefined') {
      setPhaseSafe('disabled');
      return;
    }
    let active = true;
    void fetch('/api/recordings/config', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('recording_config_unavailable');
        return response.json() as Promise<RecordingConfig>;
      })
      .then((next) => {
        if (!active) return;
        configRef.current = next;
        setPhaseSafe(next.enabled ? 'ready' : 'disabled');
      })
      .catch(() => {
        if (active) setPhaseSafe('disabled');
      });
    return () => { active = false; };
  }, [canRecord]);

  const elapsedNow = () => Math.max(0, performance.now() - startedAtRef.current);

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    const next = queueRef.current.then(task, task);
    queueRef.current = next.catch(() => undefined);
    return next;
  };

  const authHeaders = (): Record<string, string> => {
    const session = sessionRef.current;
    return {
      'Content-Type': 'application/json',
      'x-codeplay-session': telemetrySessionId(),
      ...(session ? { 'x-codeplay-recording-token': session.token } : {}),
    };
  };

  const sendEvents = (events: RecordingEvent[]) => {
    const session = sessionRef.current;
    if (!session || !events.length) return;
    void enqueue(async () => {
      await fetch(`/api/recordings/${session.id}/events`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify({ events }),
      });
    }).catch(() => undefined);
  };

  const uploadReplayBatch = (events: eventWithTime[]): Promise<void> => {
    const session = sessionRef.current;
    if (!session || !events.length) return Promise.resolve();
    const seq = replaySeqRef.current;
    replaySeqRef.current += 1;
    return enqueue(async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < REPLAY_RETRIES; attempt += 1) {
        try {
          const response = await fetch(`/api/recordings/${session.id}/replay?seq=${seq}`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'x-codeplay-session': telemetrySessionId(),
              'x-codeplay-recording-token': session.token,
            },
            body: JSON.stringify({ events }),
          });
          if (response.ok) return;
          const body = await response.json().catch(() => ({})) as { error?: string; expected?: number };
          if (response.status === 409 && body.error === 'recording_sequence_mismatch') {
            if (body.expected === seq + 1) return;
            throw new Error('recording_sequence_mismatch');
          }
          lastError = new Error(body.error ?? `recording_upload_${response.status}`);
        } catch (error) {
          lastError = error;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 600 * (attempt + 1)));
      }
      throw lastError instanceof Error ? lastError : new Error('recording_upload_failed');
    });
  };

  const finishRecording = async (reason: string) => {
    if (stoppingRef.current) return;
    const session = sessionRef.current;
    if (!session) return;
    stoppingRef.current = true;
    setPhaseSafe('finalizing');
    if (hiddenFinalizeRef.current !== undefined) {
      window.clearTimeout(hiddenFinalizeRef.current);
      hiddenFinalizeRef.current = undefined;
    }
    const endedAtMs = elapsedNow();
    const replay = replayRef.current;
    replayRef.current = null;
    replay?.stop();
    await Promise.race([queueRef.current, new Promise((resolve) => window.setTimeout(resolve, 12_000))]);
    try {
      const response = await fetch(`/api/recordings/${session.id}/complete`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders(),
        body: JSON.stringify({ token: session.token, endedAtMs, reason }),
      });
      if (!response.ok) throw new Error('recording_complete_failed');
      setPhaseSafe('finished');
    } catch {
      setPhaseSafe('error');
    } finally {
      sessionRef.current = null;
      stoppingRef.current = false;
      awayRef.current = false;
      hiddenRef.current = false;
    }
  };

  const finishRef = useRef(finishRecording);
  finishRef.current = finishRecording;

  const markActivity = () => {
    if (phaseRef.current !== 'recording' || hiddenRef.current) return;
    const now = performance.now();
    lastInteractionRef.current = now;
    if (awayRef.current) {
      awayRef.current = false;
      sendEvents([{ type: 'active', atMs: elapsedNow() }]);
    }
  };

  useEffect(() => {
    if (phase !== 'recording') return;
    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];
    const onActivity = () => markActivity();
    for (const event of activityEvents) window.addEventListener(event, onActivity, { passive: true });
    return () => {
      for (const event of activityEvents) window.removeEventListener(event, onActivity);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const heartbeat = window.setInterval(() => {
      if (phaseRef.current !== 'recording' || hiddenRef.current || awayRef.current) return;
      sendEvents([{ type: 'heartbeat', atMs: elapsedNow() }]);
    }, 15_000);
    return () => window.clearInterval(heartbeat);
  }, [phase]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (phaseRef.current !== 'recording') return;
      const now = performance.now();
      const idleFor = now - lastInteractionRef.current;
      const settings = configRef.current;
      if (!settings || hiddenRef.current) return;
      if (!awayRef.current && idleFor >= settings.inactivityCutMs) {
        awayRef.current = true;
        sendEvents([{ type: 'away', atMs: Math.max(0, lastInteractionRef.current - startedAtRef.current) }]);
      }
      if (idleFor >= settings.idleFinalizeMs) {
        void finishRef.current('idle-10m');
      }
    }, 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (phaseRef.current !== 'recording') return;
      const settings = configRef.current;
      if (!settings) return;
      if (document.visibilityState === 'hidden') {
        hiddenRef.current = true;
        if (!awayRef.current) {
          awayRef.current = true;
          sendEvents([{ type: 'hidden', atMs: elapsedNow() }]);
        }
        if (hiddenFinalizeRef.current !== undefined) window.clearTimeout(hiddenFinalizeRef.current);
        hiddenFinalizeRef.current = window.setTimeout(() => {
          void finishRef.current('hidden-10m');
        }, settings.idleFinalizeMs);
        return;
      }
      hiddenRef.current = false;
      if (hiddenFinalizeRef.current !== undefined) {
        window.clearTimeout(hiddenFinalizeRef.current);
        hiddenFinalizeRef.current = undefined;
      }
      lastInteractionRef.current = performance.now();
      awayRef.current = false;
      sendEvents([{ type: 'visible', atMs: elapsedNow() }]);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    let unloadSent = false;
    const onPageExit = () => {
      if (unloadSent) return;
      const session = sessionRef.current;
      if (!session || phaseRef.current !== 'recording') return;
      unloadSent = true;
      const endedAtMs = elapsedNow();
      const replay = replayRef.current;
      replayRef.current = null;
      replay?.stop();
      navigator.sendBeacon(
        `/api/recordings/${session.id}/complete`,
        new Blob([JSON.stringify({ token: session.token, endedAtMs, reason: 'page-exit' })], { type: 'application/json' }),
      );
    };
    const onFinalizeRequest = () => {
      void finishRef.current('logout').finally(() => {
        window.dispatchEvent(new Event('codeplay:recording-finalized'));
      });
    };
    window.addEventListener('beforeunload', onPageExit);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('codeplay:finalize-recording', onFinalizeRequest);
    return () => {
      window.removeEventListener('beforeunload', onPageExit);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('codeplay:finalize-recording', onFinalizeRequest);
    };
  }, []);

  useEffect(() => () => {
    if (hiddenFinalizeRef.current !== undefined) window.clearTimeout(hiddenFinalizeRef.current);
    replayRef.current?.stop();
    replayRef.current = null;
  }, []);

  const startRecording = async () => {
    if (phaseRef.current !== 'ready' && phaseRef.current !== 'finished' && phaseRef.current !== 'error') return;
    setPhaseSafe('requesting');
    let session: RecordingSession | null = null;
    try {
      const startResponse = await fetch('/api/recordings/start', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'x-codeplay-session': telemetrySessionId(),
        },
        body: JSON.stringify({ format: 'rrweb', sessionId: telemetrySessionId() }),
      });
      const started = await startResponse.json().catch(() => ({})) as { id?: unknown; token?: unknown; error?: unknown };
      if (!startResponse.ok || typeof started.id !== 'string' || typeof started.token !== 'string') {
        throw new Error(typeof started.error === 'string' ? started.error : 'recording_start_failed');
      }
      session = { id: started.id, token: started.token };
      startedAtRef.current = performance.now();
      lastInteractionRef.current = startedAtRef.current;
      replaySeqRef.current = 0;
      sessionRef.current = session;
      awayRef.current = false;
      hiddenRef.current = document.visibilityState === 'hidden';
      replayRef.current = startSessionReplay({
        upload: uploadReplayBatch,
        onUploadError: () => {
          void finishRef.current('upload-failed');
        },
      });
      setPhaseSafe('recording');
    } catch (error) {
      if (session) {
        void fetch(`/api/recordings/${session.id}/complete`, {
          method: 'POST',
          credentials: 'same-origin',
          keepalive: true,
          headers: authHeaders(),
          body: JSON.stringify({ token: session.token, endedAtMs: 0, reason: 'start-failed' }),
        }).catch(() => undefined);
      }
      sessionRef.current = null;
      replayRef.current = null;
      setPhaseSafe('error');
    }
  };

  const startRef = useRef(startRecording);
  startRef.current = startRecording;

  useEffect(() => {
    if (phase === 'ready') void startRef.current();
  }, [phase]);

  return null;
}
