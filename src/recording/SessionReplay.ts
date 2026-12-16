import { record, type eventWithTime } from 'rrweb';

const BATCH_INTERVAL_MS = 2_000;

export interface SessionReplayHandle {
  stop: () => void;
}

interface SessionReplayOptions {
  upload: (events: eventWithTime[]) => Promise<void>;
  onUploadError: () => void;
}

export function startSessionReplay({ upload, onUploadError }: SessionReplayOptions): SessionReplayHandle {
  let pending: eventWithTime[] = [];
  let active = true;

  const flush = () => {
    if (!pending.length) return;
    const batch = pending;
    pending = [];
    void upload(batch).catch(() => {
      if (active) onUploadError();
    });
  };

  const stopRecording = record({
    emit: (event) => {
      if (active) pending.push(event);
    },
    recordCanvas: false,
    recordCrossOriginIframes: false,
    collectFonts: false,
    inlineImages: false,
    inlineStylesheet: true,
    maskInputOptions: { password: true },
    blockSelector: '[data-recording-exclude]',
    checkoutEveryNms: 5 * 60_000,
    sampling: {
      mousemove: 30,
      mouseInteraction: true,
      scroll: 50,
      input: 'all',
      media: 500,
    },
  });
  const timer = window.setInterval(flush, BATCH_INTERVAL_MS);

  return {
    stop: () => {
      if (!active) return;
      active = false;
      window.clearInterval(timer);
      try {
        stopRecording?.();
      } catch {
        // Keep the events collected before the stop request.
      }
      flush();
    },
  };
}
