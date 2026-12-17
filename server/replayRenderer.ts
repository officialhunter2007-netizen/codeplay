import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { chromium, type Browser, type BrowserContext, type CDPSession, type Page } from 'playwright-core';

const directory = path.dirname(fileURLToPath(import.meta.url));
const rrwebScriptPath = path.resolve(directory, '../node_modules/rrweb/umd/rrweb.min.js');
const rrwebCssPath = path.resolve(directory, '../node_modules/rrweb/dist/style.css');
const replayOrigin = 'http://codeplay-replay.local';
const VIEWPORT_WIDTH = 1280;
const VIEWPORT_HEIGHT = 720;
const OUTPUT_WIDTH = 1920;
const OUTPUT_HEIGHT = 1080;
const DEVICE_SCALE_FACTOR = OUTPUT_WIDTH / VIEWPORT_WIDTH;
const FRAME_INTERVAL_MS = 100;
const FRAME_RATE = 10;
const MAX_EVENTS = 1_000_000;

export const REPLAY_VIDEO = {
  width: OUTPUT_WIDTH,
  height: OUTPUT_HEIGHT,
  fps: FRAME_RATE,
  crf: 18,
  preset: 'medium',
} as const;

export interface KeepRange {
  startMs: number;
  endMs: number;
}

export interface ReplayEvent {
  type: number;
  timestamp: number;
  data?: unknown;
  [key: string]: unknown;
}

export interface RenderReplayOptions {
  sourcePath: string;
  outputPath: string;
  frames: number[];
  assetBase: string;
  timeoutMs?: number;
}

function isReplayEvent(value: unknown): value is ReplayEvent {
  if (!value || typeof value !== 'object') return false;
  const event = value as { type?: unknown; timestamp?: unknown };
  return typeof event.type === 'number' && Number.isFinite(event.type)
    && typeof event.timestamp === 'number' && Number.isFinite(event.timestamp);
}

export async function readReplayEvents(sourcePath: string): Promise<ReplayEvent[]> {
  const events: ReplayEvent[] = [];
  const lines = createInterface({
    input: createReadStream(sourcePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      const parsed = JSON.parse(line) as unknown;
      if (!Array.isArray(parsed)) throw new Error('recording_replay_batch_invalid');
      for (const item of parsed) {
        if (!isReplayEvent(item)) throw new Error('recording_replay_event_invalid');
        events.push(item);
        if (events.length > MAX_EVENTS) throw new Error('recording_replay_too_many_events');
      }
    }
  } finally {
    lines.close();
  }
  events.sort((left, right) => left.timestamp - right.timestamp);
  return events;
}

export async function lastReplayEventTimestamp(sourcePath: string): Promise<number | null> {
  const handle = await open(sourcePath, 'r');
  try {
    const { size } = await handle.stat();
    if (!size) return null;
    const length = Math.min(size, 16 * 1024 * 1024 + 1);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, size - length);
    const text = buffer.toString('utf8').trimEnd();
    const lineStart = text.lastIndexOf('\n') + 1;
    const parsed = JSON.parse(text.slice(lineStart)) as unknown;
    if (!Array.isArray(parsed)) return null;
    let latest: number | null = null;
    for (const event of parsed) {
      if (!isReplayEvent(event)) continue;
      latest = latest === null ? event.timestamp : Math.max(latest, event.timestamp);
    }
    return latest;
  } catch {
    return null;
  } finally {
    await handle.close();
  }
}

export function replayFrameTimes(ranges: KeepRange[], frameIntervalMs = FRAME_INTERVAL_MS): number[] {
  const times: number[] = [];
  for (const range of ranges) {
    const start = Math.max(0, range.startMs);
    const end = Math.max(start, range.endMs);
    const count = Math.max(1, Math.round((end - start) / frameIntervalMs));
    for (let index = 0; index < count; index += 1) {
      const at = Math.min(end - 1, start + index * frameIntervalMs);
      if (at >= 0 && times.at(-1) !== at) times.push(at);
    }
  }
  return times;
}

export function buildReplayFfmpegArgs(output: string): string[] {
  return [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(FRAME_RATE),
    '-i', '-',
    '-vf', `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:force_original_aspect_ratio=decrease,pad=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
    '-c:v', 'libx265',
    '-preset', REPLAY_VIDEO.preset,
    '-crf', String(REPLAY_VIDEO.crf),
    '-pix_fmt', 'yuv420p',
    '-tag:v', 'hvc1',
    '-r', String(FRAME_RATE),
    '-an',
    '-movflags', '+faststart',
    output,
  ];
}

function replayHtml(): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
html, body { margin: 0; padding: 0; width: ${VIEWPORT_WIDTH}px; height: ${VIEWPORT_HEIGHT}px; overflow: hidden; background: #151515; }
#stage { position: relative; width: ${VIEWPORT_WIDTH}px; height: ${VIEWPORT_HEIGHT}px; overflow: hidden; background: #151515; }
.replayer-wrapper { position: absolute !important; overflow: hidden !important; transform-origin: top left !important; }
.replayer-wrapper iframe { border: 0 !important; display: block !important; background: #fff; }
.replayer-mouse {
  width: 30px !important;
  height: 30px !important;
  z-index: 2147483647 !important;
  transition: left 0.04s linear, top 0.04s linear !important;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M4 2L4 27L11.5 20.5L16.5 30L21 27.5L16 18.5L26 18.5Z' fill='%23ffffff' stroke='%23111111' stroke-width='2.5' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 6px rgba(99, 102, 241, 0.9));
}
.replayer-mouse::after {
  width: 28px !important;
  height: 28px !important;
  background: rgba(99, 102, 241, 0.3) !important;
  opacity: 0.8 !important;
  pointer-events: none;
}
.replayer-mouse.active::after { animation-duration: 0.24s !important; }
</style>
</head>
<body><div id="stage"></div></body>
</html>`;
}

async function configureReplayRouting(context: BrowserContext, assetBase: string): Promise<void> {
  await context.route('**/*', async (route) => {
    const requestUrl = route.request().url();
    let url: URL;
    try {
      url = new URL(requestUrl);
    } catch {
      await route.abort();
      return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      await route.continue();
      return;
    }
    if (url.origin === replayOrigin && url.pathname === '/') {
      await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: replayHtml() });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      await route.fulfill({ status: 404, body: '' });
      return;
    }
    try {
      const upstream = await fetch(`${assetBase}${url.pathname}${url.search}`);
      const body = Buffer.from(await upstream.arrayBuffer());
      await route.fulfill({
        status: upstream.status,
        contentType: upstream.headers.get('content-type') ?? 'application/octet-stream',
        body,
      });
    } catch {
      await route.abort();
    }
  });
}

function viewportFor(events: ReplayEvent[]): { width: number; height: number } {
  const meta = [...events].reverse().find((event) => event.type === 4)?.data as { width?: unknown; height?: unknown } | undefined;
  const width = typeof meta?.width === 'number' && meta.width > 0 ? meta.width : OUTPUT_WIDTH;
  const height = typeof meta?.height === 'number' && meta.height > 0 ? meta.height : OUTPUT_HEIGHT;
  return { width, height };
}

async function createReplayer(page: Page, initialEvents: ReplayEvent[], viewport: { width: number; height: number }) {
  await page.evaluate(({ events, width, height, outputWidth, outputHeight }) => {
    const rrweb = (window as unknown as {
      rrweb: {
        Replayer: new (events: unknown[], config: Record<string, unknown>) => {
          wrapper: HTMLElement;
          iframe: HTMLIFrameElement;
          applyEventsSynchronously: (events: unknown[]) => void;
          emitter: { emit: (name: string) => void };
        };
        ReplayerEvents: { Flush: string };
      };
    }).rrweb;
    const stage = document.getElementById('stage');
    if (!stage) throw new Error('replay_stage_missing');
    const replayer = new rrweb.Replayer(events, {
      root: stage,
      useVirtualDom: false,
      mouseTail: { duration: 500, lineCap: 'round', lineWidth: 2, strokeStyle: '#5b5bd6' },
      triggerFocus: false,
      showWarning: false,
      showDebug: false,
      pauseAnimation: true,
    });
    const state = window as unknown as {
      __replayer: typeof replayer;
      __rrweb: typeof rrweb;
      __setReplayViewport: (nextWidth: number, nextHeight: number) => void;
    };
    state.__replayer = replayer;
    state.__rrweb = rrweb;
    state.__setReplayViewport = (nextWidth, nextHeight) => {
      const scale = Math.min(outputWidth / nextWidth, outputHeight / nextHeight);
      const wrapper = replayer.wrapper;
      wrapper.style.width = `${nextWidth}px`;
      wrapper.style.height = `${nextHeight}px`;
      wrapper.style.left = `${(outputWidth - nextWidth * scale) / 2}px`;
      wrapper.style.top = `${(outputHeight - nextHeight * scale) / 2}px`;
      wrapper.style.transform = `scale(${scale})`;
      replayer.iframe.style.width = `${nextWidth}px`;
      replayer.iframe.style.height = `${nextHeight}px`;
    };
    state.__setReplayViewport(width, height);
    replayer.applyEventsSynchronously(events);
    replayer.emitter.emit(rrweb.ReplayerEvents.Flush);
  }, {
    events: initialEvents,
    width: viewport.width,
    height: viewport.height,
    outputWidth: VIEWPORT_WIDTH,
    outputHeight: VIEWPORT_HEIGHT,
  });
}

async function applyReplayEvents(page: Page, events: ReplayEvent[]): Promise<void> {
  await page.evaluate(async (batch) => {
    const state = window as unknown as {
      __replayer: {
        iframe: HTMLIFrameElement;
        applyEventsSynchronously: (events: unknown[]) => void;
        emitter: { emit: (name: string) => void };
      };
      __rrweb: { ReplayerEvents: { Flush: string } };
      __setReplayViewport: (width: number, height: number) => void;
    };
    for (const event of batch) {
      if (event.type !== 4) continue;
      const data = event.data as { width?: unknown; height?: unknown } | undefined;
      if (typeof data?.width === 'number' && data.width > 0 && typeof data.height === 'number' && data.height > 0) {
        state.__setReplayViewport(data.width, data.height);
      }
    }
    if (batch.length) {
      state.__replayer.applyEventsSynchronously(batch);
      state.__replayer.emitter.emit(state.__rrweb.ReplayerEvents.Flush);
    }
    const documentRef = state.__replayer.iframe.contentDocument;
    if (documentRef) {
      const pendingImages = Array.from(documentRef.images).filter((image) => !image.complete);
      if (pendingImages.length) {
        await Promise.race([
          Promise.all(pendingImages.map((image) => new Promise<void>((resolve) => {
            image.addEventListener('load', () => resolve(), { once: true });
            image.addEventListener('error', () => resolve(), { once: true });
          }))),
          new Promise<void>((resolve) => setTimeout(resolve, 1_200)),
        ]);
      }
      if (documentRef.fonts?.ready) await documentRef.fonts.ready.catch(() => undefined);
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, events);
}

async function streamFrames(
  page: Page,
  cdp: CDPSession,
  outputPath: string,
  frames: number[],
  events: ReplayEvent[],
  baseTimestamp: number,
  startIndex: number,
  timeoutMs: number,
): Promise<void> {
  const child = spawn('ffmpeg', buildReplayFfmpegArgs(outputPath), { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk: Buffer) => {
    if (stderr.length < 8_000) stderr += chunk.toString('utf8').slice(0, 8_000 - stderr.length);
  });
  const closed = new Promise<number>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
  const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
  timer.unref();

  const frameStream = async function* () {
    let eventIndex = startIndex;
    for (const frameTime of frames) {
      const batch: ReplayEvent[] = [];
      while (eventIndex < events.length && (events[eventIndex]?.timestamp ?? 0) - baseTimestamp <= frameTime) {
        const event = events[eventIndex];
        if (event) batch.push(event);
        eventIndex += 1;
      }
      await applyReplayEvents(page, batch);
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: false,
        optimizeForSpeed: true,
      });
      yield Buffer.from(shot.data, 'base64');
    }
  };

  try {
    await pipeline(Readable.from(frameStream()), child.stdin);
    const code = await closed;
    if (code !== 0) throw new Error(stderr.trim().slice(0, 500) || `ffmpeg_exit_${code}`);
  } catch (error) {
    child.kill('SIGKILL');
    await closed.catch(() => undefined);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function renderReplayVideo({
  sourcePath,
  outputPath,
  frames,
  assetBase,
  timeoutMs = 3 * 60 * 60_000,
}: RenderReplayOptions): Promise<void> {
  if (!frames.length) throw new Error('recording_replay_no_frames');
  const events = await readReplayEvents(sourcePath);
  const firstFullSnapshot = events.findIndex((event) => event.type === 2);
  if (firstFullSnapshot < 0) throw new Error('recording_replay_snapshot_missing');
  const initialEvents = events.slice(0, firstFullSnapshot + 1);
  const baseTimestamp = initialEvents[0]?.timestamp;
  if (baseTimestamp === undefined) throw new Error('recording_replay_empty');

  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    const context = await browser.newContext({
      viewport: { width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT },
      deviceScaleFactor: DEVICE_SCALE_FACTOR,
    });
    await configureReplayRouting(context, assetBase);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(`${replayOrigin}/`, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ path: rrwebCssPath });
    await page.addScriptTag({ path: rrwebScriptPath });
    await createReplayer(page, initialEvents, viewportFor(events));
    await applyReplayEvents(page, []);
    const cdp = await context.newCDPSession(page);
    await streamFrames(
      page,
      cdp,
      outputPath,
      frames,
      events,
      baseTimestamp,
      firstFullSnapshot + 1,
      timeoutMs,
    );
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
