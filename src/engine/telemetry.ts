import { archiveEvent } from '../recording/studentArchive';
import { scopedStorageKey } from '../reviewers/storageScope';

const SESSION_KEY = 'codeplay-session-id';
const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_.-]{0,79}$/;
const SAFE_TEXT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:/|+-]{0,119}$/;
const MAX_BATCH = 40;
const MAX_QUEUE = 200;
const MAX_EVENT_BYTES = 16 * 1024;
const MAX_SNAPSHOT_BYTES = 512 * 1024;
const SNAPSHOT_INTERVAL_MS = 60_000;
const EVENT_SNAPSHOT_THROTTLE_MS = 15_000;
const MIN_SNAPSHOT_INTERVAL_MS = 5_000;

interface LogEvent { type: string; data: unknown; at: number }

type DiagnosticsWindow = Window & {
  __CODEPLAY_CONTEXT__?: unknown;
  __CODEPLAY_DIAGNOSTIC_SNAPSHOTS__?: boolean;
};

let sessionIdValue = '';
let queue: LogEvent[] = [];
let flushTimer: number | undefined;
let installed = false;
let flushing = false;
let lastSnapshotAt = 0;
let snapshotPending = false;

const SAFE_KEYS = new Set([
  'action', 'activeElement', 'activeWarmup', 'alt', 'anchor', 'attempts', 'automatic', 'bug', 'bugHuntLevel',
  'bugId', 'bug_id', 'button', 'bytes', 'captured', 'capturedAt', 'challenge', 'codeFingerprint', 'codeLength', 'column',
  'compileOutputLength', 'concept', 'conceptCount', 'conceptMastery', 'concepts', 'consecutiveFirstTry', 'context', 'correct',
  'count', 'ctrl', 'data', 'deleted', 'devicePixelRatio', 'disabled', 'duration', 'durationMs', 'element',
  'emotion', 'error', 'errorId', 'errorStats', 'error_id', 'error_ids', 'errors', 'event', 'exitCode', 'failures', 'firstTrySuccess',
  'source', 'attempt_number', 'concept_streak', 'position_streak', 'level', 'unclassified_count',
  'compiler_error_count', 'remaining_hint', 'fix_offered', 'fix_accepted', 'fix_declined_count', 'recovered_after',
  'from', 'height', 'hintUsed', 'hints', 'hintsUsed', 'hit', 'htmlLength', 'id', 'inserted', 'insertedLength',
  'interests', 'key', 'keyCode', 'kind', 'language', 'lastWarmup', 'learningCard', 'length', 'level', 'limit',
  'line', 'max', 'meta', 'metaKey', 'misconception', 'misconceptionId', 'misconceptionStats', 'misconception_id',
  'misconceptions', 'mistake', 'mode', 'ok', 'online', 'option', 'optionId', 'optionsCount', 'originalLength',
  'persisted', 'pointerType', 'predictionAccuracy', 'questionId', 'questionLength', 'queuedEvents', 'reason',
  'recentChallenges', 'recurringErrors', 'repeat', 'restored', 'role', 'scene', 'sceneIndex', 'sceneTotal',
  'scrollLeft', 'scrollPositions', 'scrollTop', 'scrollX', 'scrollY', 'seconds', 'selector', 'shift', 'snapshotReason',
  'sound', 'source', 'spokenLength', 'spotlight', 'stage', 'stars', 'state', 'stderrLength', 'stdinLength',
  'stdoutLength', 'step', 'strengths', 'studentCard', 'successesWithoutHint', 'supportMode', 'tag', 'target',
  'tasksObserved', 'textLength', 'theme', 'timedOut', 'timezone', 'to', 'top', 'total', 'trigger', 'type',
  'used', 'usedHint', 'valueLength', 'viewport', 'waiting', 'width', 'windowX', 'windowY', 'x', 'y',
  'activeSeconds', 'category', 'focused', 'hiddenSeconds', 'idleSeconds', 'idleWindowSeconds',
  'meaningfulActions', 'messageLength', 'page', 'reviewer', 'sessionStartedAt', 'visible',
  'accepted', 'errorCount', 'editCount', 'rounds', 'fallbackReason', 'usageInput', 'usageOutput',
  'usageDurationMs', 'truncatedErrors', 'modelErrors', 'rejectedFixes', 'diagnosisSource',
]);

const CONTAINER_KEYS = new Set([
  'activeElement', 'activeWarmup', 'context', 'data', 'element', 'lastWarmup', 'meta', 'persisted',
  'studentCard', 'target', 'viewport',
]);

const LENGTH_KEYS: Record<string, string> = {
  clipboard: 'textLength',
  code: 'codeLength',
  compileoutput: 'compileOutputLength',
  html: 'htmlLength',
  original: 'originalLength',
  question: 'questionLength',
  spoken: 'spokenLength',
  stderr: 'stderrLength',
  stdin: 'stdinLength',
  stdout: 'stdoutLength',
  text: 'textLength',
  value: 'valueLength',
};

const DROP_KEYS = new Set([
  'allowedtools', 'beats', 'changes', 'className', 'clipboard', 'code_diff', 'completions', 'diagnostics',
  'explanation', 'filename', 'fix', 'label', 'lines', 'memory', 'message', 'name', 'output', 'placeholder',
  'preferredname', 'question', 'recentsayings', 'result', 'session', 'sessions', 'snapshot', 'stack', 'studentname',
  'suggested_fix', 'suggestedfix', 'teachingplan', 'title', 'url', 'useragent',
]);

function normalizedKey(key: string): string {
  return key.replace(/[^A-Za-z0-9_]/g, '').toLowerCase();
}

function isSensitiveCodeKey(key: string): boolean {
  const normalized = normalizedKey(key).replace(/_/g, '');
  return normalized === 'code' || normalized.endsWith('code') || normalized === 'stdin'
    || normalized === 'stdout' || normalized === 'stderr' || normalized === 'compileoutput'
    || normalized === 'expectedoutput' || normalized === 'output';
}

function safeNumber(value: number): number | undefined {
  return Number.isFinite(value) ? value : undefined;
}

function safeText(value: string): string | undefined {
  const text = value.trim();
  return SAFE_TEXT_PATTERN.test(text) ? text : undefined;
}

function redactValue(value: unknown, key: string, depth: number): unknown {
  if (value === null) return null;
  if (typeof value === 'number') return safeNumber(value);
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (key === 'codeFingerprint' && /^[A-Za-z0-9_-]{8,64}$/.test(value)) return value;
    return safeText(value);
  }
  if (depth >= 7 || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    return value.slice(0, 40).map((item) => redactValue(item, key, depth + 1)).filter((item) => item !== undefined);
  }
  const output: Record<string, unknown> = {};
  const entries = Object.entries(value as Record<string, unknown>).slice(0, 60);
  for (const [childKey, child] of entries) {
    const normalized = normalizedKey(childKey);
    if (normalized === 'changes' && Array.isArray(child)) {
      output.changes = child.slice(0, 40).map((change) => {
        const item = change && typeof change === 'object' ? change as Record<string, unknown> : {};
        return {
          from: safeNumber(Number(item.from)) ?? 0,
          to: safeNumber(Number(item.to)) ?? 0,
          insertedLength: typeof item.inserted === 'string' ? item.inserted.length : 0,
        };
      });
      continue;
    }
    if (normalized === 'conceptmastery' && child && typeof child === 'object' && !Array.isArray(child)) {
      output[childKey] = Object.fromEntries(Object.entries(child as Record<string, unknown>).slice(0, 60)
        .filter(([id, score]) => safeText(id) && typeof score === 'number' && [0, 1, 2].includes(score))
        .map(([id, score]) => [id, score]));
      continue;
    }
    if (LENGTH_KEYS[normalized] && typeof child === 'string') {
      output[LENGTH_KEYS[normalized]] = child.length;
      continue;
    }
    if (isSensitiveCodeKey(childKey) || DROP_KEYS.has(normalized) || !SAFE_KEYS.has(childKey)) continue;
    if (typeof child === 'object' && child !== null && !CONTAINER_KEYS.has(childKey)
      && !['errors', 'error_ids', 'scrollPositions', 'recentChallenges', 'concepts', 'strengths', 'recurringErrors', 'misconceptions', 'interests', 'predictionAccuracy', 'errorStats', 'misconceptionStats'].includes(childKey)) {
      continue;
    }
    const redacted = redactValue(child, childKey, depth + 1);
    if (redacted !== undefined) output[childKey] = redacted;
  }
  return output;
}

const SAFE_NAVIGATION_KEYS = new Set([
  'Enter', 'Tab', 'Escape', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift', 'Control', 'Alt', 'Meta',
  'CapsLock', 'NumLock', 'ScrollLock', 'Pause', 'ContextMenu',
]);

/** Redacts before queueing, so sensitive values never wait in the telemetry buffer. */
export function redactTelemetryEvent(type: string, data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const redacted = redactValue(data, 'data', 0) as Record<string, unknown>;
  if (type === 'ui.key') {
    const key = (data as Record<string, unknown>).key;
    // Character keys and KeyboardEvent.code can reconstruct names, code, or stdin.
    redacted.key = typeof key === 'string' && SAFE_NAVIGATION_KEYS.has(key) ? key : 'character';
    delete redacted.keyCode;
    delete redacted.codeLength;
  }
  if (type.startsWith('runtime.')) {
    delete redacted.reason;
    delete redacted.error;
  }
  return redacted;
}

export function normalizeTelemetryEventType(type: unknown): string {
  return typeof type === 'string' && EVENT_TYPE_PATTERN.test(type) ? type : 'client.event';
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function telemetrySessionId(): string {
  if (sessionIdValue) return sessionIdValue;
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored && SESSION_ID_PATTERN.test(stored)) sessionIdValue = stored;
    else {
      sessionIdValue = makeId();
      window.sessionStorage.setItem(SESSION_KEY, sessionIdValue);
    }
  } catch {
    sessionIdValue = makeId();
  }
  return sessionIdValue;
}

function telemetryOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Prevents a browser tab from merging two authenticated reviewers into one audit session. */
export function resetTelemetrySession(): void {
  if (typeof window === 'undefined') return;
  if (flushTimer !== undefined) {
    window.clearTimeout(flushTimer);
    flushTimer = undefined;
  }
  queue = [];
  sessionIdValue = '';
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage is optional; a fresh in-memory ID is still generated.
  }
}

export function telemetrySessionState(): { sessionId: string; queuedEvents: number; flushing: boolean; online: boolean; snapshotsEnabled: boolean } {
  return {
    sessionId: telemetrySessionId(),
    queuedEvents: queue.length,
    flushing,
    online: telemetryOnline(),
    snapshotsEnabled: diagnosticSnapshotsEnabled(),
  };
}

function payload(events: LogEvent[]): string {
  return JSON.stringify({
    sessionId: telemetrySessionId(),
    events: events.map((event) => ({
      type: normalizeTelemetryEventType(event.type),
      at: event.at,
      data: redactTelemetryEvent(event.type, event.data),
    })),
  });
}

async function send(events: LogEvent[], beacon = false): Promise<boolean> {
  if (!events.length || !telemetryOnline()) return false;
  const body = payload(events);
  try {
    if (beacon && typeof navigator.sendBeacon === 'function') {
      return navigator.sendBeacon('/api/log', new Blob([body], { type: 'application/json' }));
    }
    const response = await fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body,
    });
    return response.ok;
  } catch {
    return false;
  }
}

function scheduleFlush(delay = 1_000): void {
  if (flushTimer !== undefined || flushing || !queue.length || !telemetryOnline()) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = undefined;
    flushTelemetry();
  }, delay);
}

export function flushTelemetry(beacon = false): void {
  if (typeof window === 'undefined') return;
  if (flushTimer !== undefined) {
    window.clearTimeout(flushTimer);
    flushTimer = undefined;
  }
  if (flushing || !queue.length || !telemetryOnline()) return;
  flushing = true;
  const batch = queue.slice(0, MAX_BATCH);
  queue = queue.slice(batch.length);
  void send(batch, beacon).then((delivered) => {
    if (!delivered) queue = [...batch, ...queue].slice(-MAX_QUEUE);
  }).finally(() => {
    flushing = false;
    scheduleFlush();
  });
}

export function logEvent(type: string, data: unknown = {}): void {
  if (typeof window === 'undefined') return;
  const safeType = normalizeTelemetryEventType(type);
  archiveEvent(safeType, data);
  const event = { type: safeType, at: Date.now(), data: redactTelemetryEvent(safeType, data) };
  if (JSON.stringify(event).length > MAX_EVENT_BYTES) {
    queue.push({ type: 'telemetry.skipped', at: Date.now(), data: { reason: 'event_too_large', event: safeType } });
  } else {
    queue.push(event);
  }
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  if (queue.length >= MAX_BATCH) {
    flushTelemetry();
    return;
  }
  scheduleFlush(500);
}

function describeElement(target: EventTarget | null): Record<string, unknown> | null {
  const element = target instanceof Element
    ? target.closest('button, a, input, textarea, select, [contenteditable="true"], .cm-line, .cm-content, [role="button"], [data-learning-card], [data-coach-dock], [data-teacher-anchor]') as HTMLElement | null
    : null;
  if (!element) return null;
  const valueLength = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
    ? element.value.length
    : element.isContentEditable ? (element.textContent ?? '').length : undefined;
  return {
    tag: element.tagName.toLowerCase(),
    id: element.id || undefined,
    role: element.getAttribute('role') ?? undefined,
    spotlight: element.getAttribute('data-spotlight') ?? undefined,
    learningCard: element.getAttribute('data-learning-card') ?? undefined,
    disabled: 'disabled' in element ? Boolean((element as HTMLButtonElement).disabled) : undefined,
    valueLength,
  };
}

function describeScrollTarget(target: EventTarget | null): Record<string, unknown> {
  const element = target instanceof HTMLElement ? target : null;
  return {
    target: element ? { tag: element.tagName.toLowerCase(), id: element.id || undefined } : null,
    windowX: window.scrollX,
    windowY: window.scrollY,
    scrollTop: element?.scrollTop,
    scrollLeft: element?.scrollLeft,
  };
}

function snapshotStyles(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      chunks.push(Array.from(sheet.cssRules).map((rule) => rule.cssText).join('\n'));
    } catch {
      // ورقة الأنماط الخارجية لا تُقرأ؛ لا تُرسل بياناتها.
    }
  }
  return chunks.join('\n').slice(0, 256 * 1024);
}

export function diagnosticSnapshotsEnabled(): boolean {
  if (typeof window === 'undefined' || import.meta.env.PROD) return false;
  const hostname = window.location.hostname;
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  const explicit = (window as DiagnosticsWindow).__CODEPLAY_DIAGNOSTIC_SNAPSHOTS__ === true
    || import.meta.env.VITE_DIAGNOSTIC_SNAPSHOTS === 'true';
  return local && explicit;
}

function sanitizeSnapshotClone(clone: HTMLElement): void {
  clone.querySelectorAll('script, iframe, object, embed, link[rel="stylesheet"], link[rel="preload"], textarea, select').forEach((node) => node.remove());
  clone.querySelectorAll<HTMLElement>('*').forEach((element) => {
    ['value', 'aria-label', 'title', 'placeholder', 'alt', 'contenteditable'].forEach((attribute) => element.removeAttribute(attribute));
  });
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement?.tagName !== 'STYLE') textNodes.push(node);
  }
  textNodes.forEach((node) => { node.textContent = ''; });
}

export function requestVisualSnapshot(reason = 'manual', throttleMs = 0): void {
  if (typeof window === 'undefined' || document.hidden || !diagnosticSnapshotsEnabled()) return;
  if (snapshotPending) return;
  const now = Date.now();
  const minimumInterval = Math.max(MIN_SNAPSHOT_INTERVAL_MS, throttleMs);
  if (lastSnapshotAt && now - lastSnapshotAt < minimumInterval) return;
  lastSnapshotAt = now;
  snapshotPending = true;
  try {
    const css = snapshotStyles();
    const clone = document.documentElement.cloneNode(true) as HTMLElement;
    sanitizeSnapshotClone(clone);
    const base = document.createElement('base');
    base.href = `${location.origin}/`;
    const style = document.createElement('style');
    style.setAttribute('data-codeplay-snapshot-style', 'true');
    style.textContent = css;
    const head = clone.querySelector('head');
    if (head) head.append(base, style);
    const html = `<!doctype html>\n${clone.outerHTML}`;
    if (BufferByteLength(html) > MAX_SNAPSHOT_BYTES) {
      snapshotPending = false;
      logEvent('snapshot.skipped', { reason: 'too_large', snapshotReason: reason, bytes: html.length });
      return;
    }
    const rawContext = (window as DiagnosticsWindow).__CODEPLAY_CONTEXT__ ?? {};
    const scrollPositions = Array.from(document.querySelectorAll<HTMLElement>('[data-snapshot-scroll], .cm-scroller, .output-body, .teacher-dialogue'))
      .map((element) => ({
        selector: element.matches('.cm-scroller') ? '.cm-scroller'
          : element.matches('.output-body') ? '.output-body'
            : element.matches('.teacher-dialogue') ? '.teacher-dialogue'
              : element.getAttribute('data-snapshot-scroll') ?? '',
        top: element.scrollTop,
        left: element.scrollLeft,
      }))
      .filter((item) => item.selector);
    const meta = {
      reason,
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      activeElement: describeElement(document.activeElement),
      context: redactTelemetryEvent('snapshot.context', rawContext),
      scrollPositions,
      capturedAt: new Date().toISOString(),
    };
    logEvent('snapshot.request', { reason, meta, bytes: html.length });
    void fetch('/api/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-codeplay-session': telemetrySessionId() },
      body: JSON.stringify({ html, meta }),
    }).catch(() => undefined).finally(() => { snapshotPending = false; });
  } catch {
    snapshotPending = false;
    logEvent('snapshot.error', { reason: 'capture_failed' });
  }
}

function BufferByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function later(interval: number, callback: () => void): () => void {
  let timer: number | undefined;
  let last = 0;
  return () => {
    const now = Date.now();
    if (timer !== undefined) return;
    if (now - last >= interval) {
      last = now;
      callback();
      return;
    }
    timer = window.setTimeout(() => {
      timer = undefined;
      last = Date.now();
      callback();
    }, interval - (now - last));
  };
}

export function installTelemetry(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  let persisted: unknown = null;
  try {
    const raw = localStorage.getItem(scopedStorageKey('codeplay-progress-v1'));
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Record<string, unknown> };
      const state = parsed.state ?? {};
      persisted = {
        conceptCount: Array.isArray(state.concepts) ? state.concepts.length : 0,
        stars: state.totalStars,
        theme: state.theme,
        sound: state.sound,
      };
    }
  } catch {
    persisted = null;
  }
  logEvent('session.start', {
    language: navigator.language,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    persisted,
  });

  const snapshotSoon = () => requestVisualSnapshot('event', EVENT_SNAPSHOT_THROTTLE_MS);
  const snapshotNow = (reason: string) => requestVisualSnapshot(reason, EVENT_SNAPSHOT_THROTTLE_MS);

  document.addEventListener('click', (event) => {
    const element = describeElement(event.target);
    if (element) logEvent('ui.click', { element, x: (event as MouseEvent).clientX, y: (event as MouseEvent).clientY });
    snapshotSoon();
  }, true);

  document.addEventListener('dblclick', (event) => {
    logEvent('ui.dblclick', { element: describeElement(event.target), x: (event as MouseEvent).clientX, y: (event as MouseEvent).clientY });
    snapshotSoon();
  }, true);

  document.addEventListener('pointerdown', (event) => {
    const element = describeElement(event.target);
    if (element) logEvent('ui.pointerdown', { element, x: event.clientX, y: event.clientY, button: event.button, pointerType: event.pointerType });
  }, true);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Alt' && !event.repeat) {
      logEvent('snapshot.alt', { scene: (window as DiagnosticsWindow).__CODEPLAY_CONTEXT__ && redactTelemetryEvent('snapshot.context', (window as DiagnosticsWindow).__CODEPLAY_CONTEXT__).scene });
      snapshotNow('alt');
      return;
    }
    logEvent('ui.key', {
      key: event.key,
      code: event.code,
      repeat: event.repeat,
      ctrl: event.ctrlKey,
      meta: event.metaKey,
      shift: event.shiftKey,
      alt: event.altKey,
      element: describeElement(event.target),
    });
    snapshotSoon();
  }, true);

  document.addEventListener('input', (event) => {
    logEvent('ui.input', { element: describeElement(event.target) });
    snapshotSoon();
  }, true);

  document.addEventListener('change', (event) => {
    logEvent('ui.change', { element: describeElement(event.target) });
  }, true);

  document.addEventListener('focusin', (event) => {
    logEvent('ui.focusin', { element: describeElement(event.target) });
  }, true);

  document.addEventListener('focusout', (event) => {
    logEvent('ui.focusout', { element: describeElement(event.target) });
  }, true);

  document.addEventListener('copy', () => {
    logEvent('ui.copy', { element: describeElement(document.activeElement), textLength: String(window.getSelection() ?? '').length });
    snapshotSoon();
  }, true);

  document.addEventListener('cut', () => {
    logEvent('ui.cut', { element: describeElement(document.activeElement), textLength: String(window.getSelection() ?? '').length });
    snapshotSoon();
  }, true);

  document.addEventListener('paste', (event) => {
    const clipboardLength = (event as ClipboardEvent).clipboardData?.getData('text').length ?? 0;
    logEvent('ui.paste', { element: describeElement(event.target), textLength: clipboardLength });
    snapshotSoon();
  }, true);

  let lastScrollLog = 0;
  window.addEventListener('scroll', (event) => {
    const now = Date.now();
    if (now - lastScrollLog < 200) return;
    lastScrollLog = now;
    const target = event.target instanceof HTMLElement && event.target !== document.documentElement
      ? event.target
      : document.scrollingElement;
    logEvent('ui.scroll', describeScrollTarget(target));
    requestVisualSnapshot('scroll', EVENT_SNAPSHOT_THROTTLE_MS);
  }, true);

  const logSelection = later(350, () => {
    const selection = window.getSelection();
    logEvent('ui.selection', {
      textLength: String(selection ?? '').length,
      anchor: selection?.anchorNode ? describeElement(selection.anchorNode.parentElement) : null,
    });
  });
  document.addEventListener('selectionchange', logSelection);

  const logResize = later(350, () => {
    logEvent('ui.resize', { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio });
    snapshotSoon();
  });
  window.addEventListener('resize', logResize);

  document.addEventListener('visibilitychange', () => {
    logEvent('session.visibility', { state: document.visibilityState });
    if (document.visibilityState === 'visible') snapshotNow('visible');
  });

  window.addEventListener('hashchange', () => {
    logEvent('ui.navigate', { event: 'hashchange' });
    snapshotSoon();
  });
  window.addEventListener('popstate', () => {
    logEvent('ui.navigate', { event: 'popstate' });
    snapshotSoon();
  });

  window.addEventListener('online', () => {
    logEvent('session.online', {});
    flushTelemetry();
  });
  window.addEventListener('offline', () => logEvent('session.offline', {}));

  window.addEventListener('pagehide', () => {
    logEvent('session.pagehide', {});
    flushTelemetry(true);
  });
  window.addEventListener('error', (event) => {
    logEvent('runtime.error', { line: event.lineno, column: event.colno });
  });
  window.addEventListener('unhandledrejection', () => {
    logEvent('runtime.unhandled_rejection', {});
  });

  window.setInterval(() => {
    if (document.visibilityState === 'visible') requestVisualSnapshot('interval', SNAPSHOT_INTERVAL_MS);
  }, SNAPSHOT_INTERVAL_MS);
}
