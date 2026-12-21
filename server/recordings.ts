import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { appendFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { reviewerFromRequest, type ReviewerUser } from './reviewers';
import { REPLAY_VIDEO, lastReplayEventTimestamp, renderReplayVideo, replayFrameTimes } from './replayRenderer';

const directory = path.dirname(fileURLToPath(import.meta.url));
const configuredDirectory = process.env.SESSION_RECORDING_DIR?.trim();

export const recordingDirectory = configuredDirectory
  ? path.resolve(configuredDirectory)
  : path.resolve(directory, '../recordings');
const partsDirectory = path.join(recordingDirectory, '.parts');

export const RECORDING_INACTIVITY_CUT_MS = 10_000;
export const RECORDING_IDLE_FINALIZE_MS = 10 * 60_000;
const MAX_DURATION_MS = 6 * 60 * 60_000;
const MAX_SOURCE_BYTES = 4 * 1024 * 1024 * 1024;
const MAX_CHUNK_BYTES = 16 * 1024 * 1024;
const MAX_AUDIO_BYTES = 200 * 1024 * 1024;
const MAX_REPLAY_BATCH_BYTES = 16 * 1024 * 1024;
const RECORDING_ID_PATTERN = /^rec-[A-Za-z0-9-]{8,100}$/;
const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

type RecordingStatus = 'recording' | 'finalizing' | 'ready' | 'failed';
type RecordingFormat = 'video' | 'replay';
type CutKind = 'idle' | 'hidden';

interface KeepRange {
  startMs: number;
  endMs: number;
}

interface RecordingCut {
  kind: CutKind;
  startMs: number;
  endMs: number;
}

interface RecordingAudioSegment {
  name: string;
  startMs: number;
  mimeType: string;
  bytes: number;
  chunks: number;
}

interface RecordingState {
  id: string;
  reviewer: ReviewerUser;
  sessionId: string;
  tokenHash: Buffer;
  status: RecordingStatus;
  startedAt: number;
  lastSeenAt: number;
  lastEventAtMs: number;
  format: RecordingFormat;
  mimeType: string;
  sourceName: string;
  sourceBytes: number;
  nextSeq: number;
  activeSinceMs: number | null;
  gapStartMs: number | null;
  gapKind: CutKind | null;
  hiddenSince: number | null;
  ranges: KeepRange[];
  cuts: RecordingCut[];
  writeQueue: Promise<void>;
  audioName?: string;
  audioBytes?: number;
  audioSeq?: number;
  audioStartMs?: number;
  audioMime?: string;
  audioSegments?: RecordingAudioSegment[];
}

const activeRecordings = new Map<string, RecordingState>();
let conversionQueue: Promise<void> = Promise.resolve();
let watchdog: NodeJS.Timeout | undefined;

export interface RecordingEventInput {
  type: 'active' | 'away' | 'visible' | 'hidden' | 'heartbeat';
  atMs: number;
}

export function recordingsEnabled(environment: NodeJS.ProcessEnv = process.env): boolean {
  return environment.CODEPLAY_RECORDINGS === 'true';
}

function clampMs(value: number, maximum = MAX_DURATION_MS): number {
  return Math.max(0, Math.min(maximum, Math.round(value)));
}

function recordingId(): string {
  return `rec-${Date.now().toString(36)}-${randomUUID().replaceAll('-', '').slice(0, 20)}`;
}

function tokenHash(token: string): Buffer {
  return createHash('sha256').update(`codeplay-recording\0${token}`).digest();
}

function tokenMatches(token: unknown, expected: Buffer): boolean {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return false;
  const actual = tokenHash(token);
  return timingSafeEqual(actual, expected);
}

function headerValue(request: FastifyRequest, name: string): string {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] ?? '' : typeof value === 'string' ? value : '';
}

function authenticatedReviewer(request: FastifyRequest, reply: FastifyReply): ReviewerUser | null {
  const reviewer = reviewerFromRequest(request);
  if (!reviewer || reviewer.guest) {
    void reply.code(401).header('cache-control', 'no-store').send({ error: 'auth_required' });
    return null;
  }
  return reviewer;
}

function findRecording(request: FastifyRequest, reply: FastifyReply, bodyToken?: unknown): RecordingState | null {
  const id = (request.params as { id?: string }).id ?? '';
  if (!RECORDING_ID_PATTERN.test(id)) {
    void reply.code(404).send({ error: 'recording_not_found' });
    return null;
  }
  const recording = activeRecordings.get(id);
  const reviewer = reviewerFromRequest(request);
  if (!recording || !reviewer || recording.reviewer.id !== reviewer.id) {
    void reply.code(404).send({ error: 'recording_not_found' });
    return null;
  }
  const token = bodyToken ?? headerValue(request, 'x-codeplay-recording-token');
  if (!tokenMatches(token, recording.tokenHash)) {
    void reply.code(403).send({ error: 'recording_token_invalid' });
    return null;
  }
  return recording;
}

function findRecordingForCompletion(request: FastifyRequest, reply: FastifyReply, bodyToken: unknown): RecordingState | null {
  const id = (request.params as { id?: string }).id ?? '';
  if (!RECORDING_ID_PATTERN.test(id)) {
    void reply.code(404).send({ error: 'recording_not_found' });
    return null;
  }
  const recording = activeRecordings.get(id);
  if (!recording) {
    void reply.code(404).send({ error: 'recording_not_found' });
    return null;
  }
  if (!tokenMatches(bodyToken, recording.tokenHash)) {
    void reply.code(403).send({ error: 'recording_token_invalid' });
    return null;
  }
  return recording;
}

function metadata(recording: RecordingState) {
  return {
    id: recording.id,
    status: recording.status,
    reviewer: { id: recording.reviewer.id, name: recording.reviewer.name },
    session: recording.sessionId,
    format: recording.format,
    startedAt: new Date(recording.startedAt).toISOString(),
    lastSeenAt: new Date(recording.lastSeenAt).toISOString(),
    source: recording.sourceName,
    sourceBytes: recording.sourceBytes,
    chunks: recording.nextSeq,
    activeSinceMs: recording.activeSinceMs,
    lastEventAtMs: recording.lastEventAtMs,
    ranges: recording.ranges,
    cuts: recording.cuts,
    ...((recording.audioSegments?.length || recording.audioName) ? {
      audio: {
        source: recording.audioName ?? recording.audioSegments?.[0]?.name ?? '',
        bytes: recording.audioBytes ?? 0,
        chunks: recording.audioSeq ?? 0,
        startMs: recording.audioStartMs ?? recording.audioSegments?.[0]?.startMs ?? 0,
        mimeType: recording.audioMime ?? recording.audioSegments?.[0]?.mimeType ?? 'audio/webm',
        ...(recording.audioSegments?.length ? {
          segments: recording.audioSegments.filter((segment): segment is RecordingAudioSegment => Boolean(segment)).map((segment) => ({
            source: segment.name,
            startMs: segment.startMs,
            mimeType: segment.mimeType,
            bytes: segment.bytes,
            chunks: segment.chunks,
          })),
        } : {}),
      },
    } : {}),
  };
}

async function persist(recording: RecordingState): Promise<void> {
  await mkdir(partsDirectory, { recursive: true });
  const target = path.join(partsDirectory, `${recording.id}.json`);
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${JSON.stringify(metadata(recording), null, 2)}\n`, 'utf8');
  await rename(temporary, target);
}

function pushRange(recording: RecordingState, startMs: number, endMs: number): void {
  const start = clampMs(startMs);
  const end = clampMs(endMs);
  if (end - start < 80) return;
  const previous = recording.ranges.at(-1);
  if (previous && start <= previous.endMs + 250) {
    previous.endMs = Math.max(previous.endMs, end);
    return;
  }
  recording.ranges.push({ startMs: start, endMs: end });
}

function closeActiveRange(recording: RecordingState, atMs: number, kind: CutKind): void {
  if (recording.activeSinceMs !== null) {
    pushRange(recording, recording.activeSinceMs, atMs);
    recording.activeSinceMs = null;
    recording.gapStartMs = clampMs(atMs);
    recording.gapKind = kind;
  }
}

function openActiveRange(recording: RecordingState, atMs: number): void {
  if (recording.activeSinceMs !== null) return;
  if (recording.gapStartMs !== null && recording.gapKind) {
    const end = clampMs(atMs);
    if (end - recording.gapStartMs >= 80) {
      recording.cuts.push({ kind: recording.gapKind, startMs: recording.gapStartMs, endMs: end });
    }
  }
  recording.gapStartMs = null;
  recording.gapKind = null;
  recording.activeSinceMs = clampMs(atMs);
}

type TimelineState = Pick<RecordingState, 'activeSinceMs' | 'gapStartMs' | 'gapKind' | 'ranges' | 'cuts'>;

export function applyRecordingEvents(recording: TimelineState, events: RecordingEventInput[]): void {
  for (const event of events) {
    const atMs = clampMs(event.atMs);
    if (event.type === 'away' || event.type === 'hidden') {
      closeActiveRange(recording as RecordingState, atMs, event.type === 'hidden' ? 'hidden' : 'idle');
    } else if (event.type === 'active' || event.type === 'visible') {
      openActiveRange(recording as RecordingState, atMs);
    }
  }
}

function finalRanges(recording: RecordingState, endedAtMs: number): KeepRange[] {
  const end = clampMs(endedAtMs);
  if (recording.activeSinceMs !== null) {
    pushRange(recording, recording.activeSinceMs, end);
    recording.activeSinceMs = null;
  } else if (recording.gapStartMs !== null && recording.gapKind) {
    if (end - recording.gapStartMs >= 80) {
      recording.cuts.push({ kind: recording.gapKind, startMs: recording.gapStartMs, endMs: end });
    }
  }
  recording.gapStartMs = null;
  recording.gapKind = null;
  if (!recording.ranges.length) {
    pushRange(recording, 0, Math.min(Math.max(end, 1_000), 30_000));
  }
  return recording.ranges;
}

function seconds(value: number): string {
  return (value / 1_000).toFixed(3);
}

export function buildFfmpegArgs(input: string, output: string, ranges: KeepRange[]): string[] {
  const safeRanges = ranges.length ? ranges : [{ startMs: 0, endMs: 1_000 }];
  const trims = safeRanges.map((range, index) =>
    `[0:v]trim=start=${seconds(range.startMs)}:end=${seconds(range.endMs)},setpts=PTS-STARTPTS[v${index}]`,
  );
  const labels = safeRanges.map((_, index) => `[v${index}]`).join('');
  const joined = safeRanges.length === 1
    ? `${labels}fps=5,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1[out]`
    : `${labels}concat=n=${safeRanges.length}:v=1:a=0[joined];[joined]fps=5,scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1[out]`;
  return [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    '-i', input,
    '-filter_complex', `${trims.join(';')};${joined}`,
    '-map', '[out]',
    '-c:v', 'libx265',
    '-preset', 'slow',
    '-crf', '30',
    '-pix_fmt', 'yuv420p',
    '-tag:v', 'hvc1',
    '-r', '5',
    '-an',
    '-movflags', '+faststart',
    output,
  ];
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 8_000) stderr += chunk.toString('utf8').slice(0, 8_000 - stderr.length);
    });
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('recording_conversion_timeout'));
    }, 2 * 60 * 60_000);
    timeout.unref();
    child.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim().slice(0, 500) || `ffmpeg_exit_${code}`));
    });
  });
}

function finalBaseName(recording: RecordingState): string {
  const stamp = new Date(recording.startedAt).toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `${stamp}-${recording.reviewer.id}-${recording.id.slice(-8)}`;
}

function replayAssetBase(): string {
  const configured = process.env.CODEPLAY_REPLAY_ASSET_BASE?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const host = process.env.HOST && process.env.HOST !== '0.0.0.0' ? process.env.HOST : '127.0.0.1';
  return `http://${host}:${process.env.PORT ?? '3001'}`;
}

async function convertRecording(recording: RecordingState, endedAtMs: number): Promise<void> {
  const ranges = finalRanges(recording, endedAtMs);
  const base = finalBaseName(recording);
  const finalVideo = path.join(recordingDirectory, `${base}.mp4`);
  const temporaryVideo = path.join(partsDirectory, `${base}.processing.mp4`);
  const finalMetadata = path.join(recordingDirectory, `${base}.json`);
  const sourcePath = path.join(partsDirectory, recording.sourceName);
  const frameCount = recording.format === 'replay' ? replayFrameTimes(ranges).length : undefined;
  try {
    if (recording.format === 'replay') {
      await renderReplayVideo({
        sourcePath,
        outputPath: temporaryVideo,
        frames: replayFrameTimes(ranges),
        assetBase: replayAssetBase(),
      });
    } else {
      await runFfmpeg(buildFfmpegArgs(sourcePath, temporaryVideo, ranges));
    }
    let audioIncluded = false;
    const audioSegments: RecordingAudioSegment[] = recording.audioSegments?.length
      ? recording.audioSegments.filter((segment): segment is RecordingAudioSegment => Boolean(segment))
      : recording.audioName
        ? [{ name: recording.audioName, startMs: recording.audioStartMs ?? 0, mimeType: recording.audioMime ?? 'audio/webm', bytes: recording.audioBytes ?? 0, chunks: recording.audioSeq ?? 0 }]
        : [];
    const usableSegments: RecordingAudioSegment[] = [];
    for (const segment of audioSegments) {
      const segmentStat = await stat(path.join(partsDirectory, segment.name)).catch(() => null);
      if (segmentStat?.isFile() && segmentStat.size > 0) usableSegments.push(segment);
    }
    if (usableSegments.length) {
      const muxed = path.join(partsDirectory, `${base}.muxed.mp4`);
      try {
        const inputs: string[] = ['-hide_banner', '-loglevel', 'error', '-y', '-i', temporaryVideo];
        const filters: string[] = [];
        for (const segment of usableSegments) {
          inputs.push('-i', path.join(partsDirectory, segment.name));
        }
        usableSegments.forEach((segment, index) => {
          const offsetMs = Math.max(0, Math.round(segment.startMs));
          filters.push(`[${index + 1}:a]adelay=${offsetMs}:all=1[a${index}]`);
        });
        if (usableSegments.length === 1) {
          filters.push('[a0]apad[aud]');
        } else {
          filters.push(`${usableSegments.map((_, index) => `[a${index}]`).join('')}amix=inputs=${usableSegments.length}:duration=longest:dropout_transition=0:normalize=0,apad[aud]`);
        }
        await runFfmpeg([
          ...inputs,
          '-filter_complex', filters.join(';'),
          '-map', '0:v:0', '-map', '[aud]',
          '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest',
          '-movflags', '+faststart', muxed,
        ]);
        await rm(temporaryVideo, { force: true });
        await rename(muxed, temporaryVideo);
        audioIncluded = true;
      } catch {
        await rm(muxed, { force: true }).catch(() => undefined);
      }
    }
    const converted = await stat(temporaryVideo);
    if (!converted.size) throw new Error('recording_conversion_empty');
    await rename(temporaryVideo, finalVideo);
    const keptMs = ranges.reduce((total, range) => total + range.endMs - range.startMs, 0);
    const document = {
      ...metadata(recording),
      status: 'ready',
      endedAt: new Date().toISOString(),
      keptMs,
      ...(frameCount === undefined ? {} : { frames: frameCount }),
      video: {
        file: path.basename(finalVideo),
        format: 'mp4',
        codec: 'hevc',
        width: recording.format === 'replay' ? REPLAY_VIDEO.width : 1280,
        height: recording.format === 'replay' ? REPLAY_VIDEO.height : 720,
        fps: recording.format === 'replay' ? REPLAY_VIDEO.fps : 5,
        crf: recording.format === 'replay' ? REPLAY_VIDEO.crf : 30,
        preset: recording.format === 'replay' ? REPLAY_VIDEO.preset : 'slow',
        audio: audioIncluded,
        ...(audioIncluded ? { audioOffsetMs: Math.max(0, recording.audioStartMs ?? 0), audioBytes: recording.audioBytes ?? 0 } : {}),
        bytes: converted.size,
      },
    };
    await writeFile(finalMetadata, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    await rm(sourcePath, { force: true });
    for (const segment of (recording.audioSegments ?? (recording.audioName ? [{ name: recording.audioName }] : [])).filter((item): item is RecordingAudioSegment => Boolean(item))) {
      await rm(path.join(partsDirectory, segment.name), { force: true }).catch(() => undefined);
    }
    await rm(path.join(partsDirectory, `${recording.id}.json`), { force: true });
    recording.status = 'ready';
  } catch (error) {
    await rm(temporaryVideo, { force: true }).catch(() => undefined);
    recording.status = 'failed';
    await writeFile(path.join(partsDirectory, `${recording.id}.failed.json`), `${JSON.stringify({
      ...metadata(recording),
      status: 'failed',
      error: error instanceof Error ? error.message.slice(0, 500) : 'recording_conversion_failed',
    }, null, 2)}\n`, 'utf8').catch(() => undefined);
  } finally {
    activeRecordings.delete(recording.id);
  }
}

function enqueueConversion(recording: RecordingState, endedAtMs: number): void {
  recording.status = 'finalizing';
  conversionQueue = conversionQueue
    .then(() => convertRecording(recording, endedAtMs))
    .catch(() => undefined);
}

async function finalizeStaleRecordings(now = Date.now()): Promise<void> {
  for (const recording of activeRecordings.values()) {
    if (recording.status !== 'recording') continue;
    const hiddenTooLong = recording.hiddenSince !== null && now - recording.hiddenSince >= RECORDING_IDLE_FINALIZE_MS;
    if (!hiddenTooLong && now - recording.lastSeenAt < RECORDING_IDLE_FINALIZE_MS) continue;
    const endedAtMs = Math.max(recording.lastEventAtMs, recording.ranges.at(-1)?.endMs ?? 0);
    recording.status = 'finalizing';
    await persist(recording).catch(() => undefined);
    enqueueConversion(recording, endedAtMs);
  }
}

async function recoverInterruptedRecordings(): Promise<void> {
  let files: string[] = [];
  try {
    files = await readdir(partsDirectory);
  } catch {
    return;
  }
  for (const file of files) {
    if (!file.endsWith('.json') || file.endsWith('.failed.json')) continue;
    try {
      const parsed = JSON.parse(await readFile(path.join(partsDirectory, file), 'utf8')) as {
        id?: unknown; status?: unknown; startedAt?: unknown; reviewer?: { id?: unknown; name?: unknown };
        session?: unknown; source?: unknown; sourceBytes?: unknown; chunks?: unknown; ranges?: unknown; cuts?: unknown;
        activeSinceMs?: unknown; lastEventAtMs?: unknown; audio?: unknown;
      };
      if (parsed.status !== 'recording' || typeof parsed.id !== 'string' || !RECORDING_ID_PATTERN.test(parsed.id)
        || typeof parsed.source !== 'string' || path.basename(parsed.source) !== parsed.source
        || typeof parsed.startedAt !== 'string' || !parsed.reviewer || typeof parsed.reviewer.id !== 'string'
        || !parsed.reviewer.id || typeof parsed.reviewer.name !== 'string') continue;
      const source = path.join(partsDirectory, parsed.source);
      const sourceStat = await stat(source).catch(() => null);
      if (!sourceStat?.isFile()) continue;
      const startedAt = Date.parse(parsed.startedAt);
      if (!Number.isFinite(startedAt)) continue;
      const format: RecordingFormat = parsed.source.endsWith('.rrweb.jsonl') ? 'replay' : 'video';
      let lastEventAtMs = typeof parsed.lastEventAtMs === 'number' && Number.isFinite(parsed.lastEventAtMs)
        ? clampMs(parsed.lastEventAtMs)
        : Array.isArray(parsed.ranges)
          ? Math.max(0, ...parsed.ranges.flatMap((range) => {
            if (!range || typeof range !== 'object') return [];
            const item = range as { endMs?: unknown };
            return typeof item.endMs === 'number' && Number.isFinite(item.endMs) ? [clampMs(item.endMs)] : [];
          }))
          : 0;
      if (format === 'replay') {
        const lastTimestamp = await lastReplayEventTimestamp(source);
        if (lastTimestamp !== null) lastEventAtMs = Math.max(lastEventAtMs, clampMs(lastTimestamp - startedAt));
      }
      const recording: RecordingState = {
        id: parsed.id,
        reviewer: { id: parsed.reviewer.id.slice(0, 80), name: parsed.reviewer.name.slice(0, 120), role: 'reviewer' },
        sessionId: typeof parsed.session === 'string' && SESSION_ID_PATTERN.test(parsed.session) ? parsed.session : 'recovered',
        tokenHash: randomBytes(32),
        status: 'recording',
        startedAt,
        lastSeenAt: startedAt,
        lastEventAtMs,
        format,
        mimeType: '',
        sourceName: parsed.source,
        sourceBytes: sourceStat.size,
        nextSeq: typeof parsed.chunks === 'number' ? Math.max(0, parsed.chunks) : 0,
        activeSinceMs: typeof parsed.activeSinceMs === 'number' && Number.isFinite(parsed.activeSinceMs)
          ? clampMs(parsed.activeSinceMs)
          : null,
        gapStartMs: null,
        gapKind: null,
        hiddenSince: null,
        ranges: Array.isArray(parsed.ranges) ? parsed.ranges.flatMap((range) => {
          if (!range || typeof range !== 'object') return [];
          const item = range as { startMs?: unknown; endMs?: unknown };
          return typeof item.startMs === 'number' && typeof item.endMs === 'number'
            ? [{ startMs: clampMs(item.startMs), endMs: clampMs(item.endMs) }]
            : [];
        }) : [],
        cuts: [],
        writeQueue: Promise.resolve(),
        ...(parsed.audio && typeof parsed.audio === 'object' ? (() => {
          const audio = parsed.audio as { source?: unknown; bytes?: unknown; chunks?: unknown; startMs?: unknown; mimeType?: unknown; segments?: unknown };
          const segments: RecordingAudioSegment[] = Array.isArray(audio.segments)
            ? audio.segments.flatMap((item) => {
              if (!item || typeof item !== 'object') return [];
              const raw = item as { source?: unknown; startMs?: unknown; mimeType?: unknown; bytes?: unknown; chunks?: unknown };
              if (typeof raw.source !== 'string') return [];
              return [{
                name: path.basename(raw.source),
                startMs: typeof raw.startMs === 'number' && Number.isFinite(raw.startMs) ? clampMs(raw.startMs) : 0,
                mimeType: typeof raw.mimeType === 'string' ? raw.mimeType : 'audio/webm',
                bytes: typeof raw.bytes === 'number' && Number.isFinite(raw.bytes) ? raw.bytes : 0,
                chunks: typeof raw.chunks === 'number' && Number.isFinite(raw.chunks) ? raw.chunks : 0,
              }];
            })
            : typeof audio.source === 'string'
              ? [{
                name: path.basename(audio.source),
                startMs: typeof audio.startMs === 'number' && Number.isFinite(audio.startMs) ? clampMs(audio.startMs) : 0,
                mimeType: typeof audio.mimeType === 'string' ? audio.mimeType : 'audio/webm',
                bytes: typeof audio.bytes === 'number' && Number.isFinite(audio.bytes) ? audio.bytes : 0,
                chunks: typeof audio.chunks === 'number' && Number.isFinite(audio.chunks) ? audio.chunks : 0,
              }]
              : [];
          if (!segments.length) return {};
          const first = segments[0];
          return {
            audioSegments: segments,
            audioName: first.name,
            audioBytes: typeof audio.bytes === 'number' && Number.isFinite(audio.bytes) ? audio.bytes : segments.reduce((sum, segment) => sum + segment.bytes, 0),
            audioSeq: typeof audio.chunks === 'number' && Number.isFinite(audio.chunks) ? audio.chunks : segments.reduce((sum, segment) => sum + segment.chunks, 0),
            audioStartMs: first.startMs,
            audioMime: first.mimeType,
          };
        })() : {}),
      };
      enqueueConversion(recording, recording.lastEventAtMs);
    } catch {
      // A malformed sidecar is left untouched for manual recovery.
    }
  }
}

export async function registerSessionRecordings(app: FastifyInstance): Promise<void> {
  const enabled = recordingsEnabled();
  app.get('/api/recordings/config', async (request, reply) => {
    if (!authenticatedReviewer(request, reply)) return reply;
    return reply.header('cache-control', 'no-store').send({
      enabled,
      inactivityCutMs: RECORDING_INACTIVITY_CUT_MS,
      idleFinalizeMs: RECORDING_IDLE_FINALIZE_MS,
    });
  });
  if (!enabled) return;

  app.addContentTypeParser(
    ['video/webm', 'video/mp4'],
    { parseAs: 'buffer', bodyLimit: MAX_CHUNK_BYTES },
    (_request, body, done) => done(null, body),
  );

  const eventsSchema = {
    type: 'object',
    additionalProperties: false,
    required: ['events'],
    properties: {
      events: {
        type: 'array', maxItems: 100,
        items: {
          type: 'object', additionalProperties: false, required: ['type', 'atMs'],
          properties: {
            type: { type: 'string', enum: ['active', 'away', 'visible', 'hidden', 'heartbeat'] },
            atMs: { type: 'number', minimum: 0, maximum: MAX_DURATION_MS },
          },
        },
      },
      token: { type: 'string', maxLength: 200 },
    },
  } as const;

  const startSchema = {
    type: 'object', additionalProperties: false,
    properties: {
      format: { type: 'string', enum: ['rrweb'] },
      mimeType: { type: 'string', maxLength: 120 },
      sessionId: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$', maxLength: 80 },
    },
  } as const;

  const completeSchema = {
    type: 'object', additionalProperties: false, required: ['token', 'endedAtMs'],
    properties: {
      token: { type: 'string', maxLength: 200 },
      endedAtMs: { type: 'number', minimum: 0, maximum: MAX_DURATION_MS },
      reason: { type: 'string', maxLength: 80 },
    },
  } as const;

  app.post('/api/recordings/start', {
    config: { rateLimit: { max: 8, timeWindow: '1 minute' } },
    schema: { body: startSchema },
  }, async (request, reply) => {
    const reviewer = authenticatedReviewer(request, reply);
    if (!reviewer) return reply;
    if (activeRecordings.size >= 100) return reply.code(429).send({ error: 'recording_capacity_full' });
    const body = request.body as { format?: string; mimeType?: string; sessionId?: string };
    const format = body.format === 'rrweb'
      ? 'replay'
      : typeof body.mimeType === 'string' && /^video\/(?:webm|mp4)(?:;[A-Za-z0-9=._,:-]+)?$/.test(body.mimeType)
        ? 'video'
        : null;
    if (!format) return reply.code(415).send({ error: 'recording_format_unsupported' });
    const id = recordingId();
    const token = randomBytes(32).toString('base64url');
    const extension = format === 'replay' ? 'rrweb.jsonl' : body.mimeType?.startsWith('video/mp4') ? 'mp4' : 'webm';
    const recording: RecordingState = {
      id,
      reviewer,
      sessionId: body.sessionId ?? 'unknown',
      tokenHash: tokenHash(token),
      status: 'recording',
      startedAt: Date.now(),
      lastSeenAt: Date.now(),
      lastEventAtMs: 0,
      format,
      mimeType: format === 'replay' ? 'application/vnd.codeplay.rrweb+jsonl' : (body.mimeType?.split(';')[0] ?? 'video/webm'),
      sourceName: `${id}.${extension}`,
      sourceBytes: 0,
      nextSeq: 0,
      activeSinceMs: 0,
      gapStartMs: null,
      gapKind: null,
      hiddenSince: null,
      ranges: [],
      cuts: [],
      writeQueue: Promise.resolve(),
    };
    await mkdir(partsDirectory, { recursive: true });
    await writeFile(path.join(partsDirectory, recording.sourceName), Buffer.alloc(0));
    activeRecordings.set(id, recording);
    await persist(recording);
    return reply.code(201).header('cache-control', 'no-store').send({ id, token, format });
  });

  app.post('/api/recordings/:id/chunks', {
    bodyLimit: MAX_CHUNK_BYTES,
    config: { rateLimit: { max: 360, timeWindow: '1 minute' } },
    schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['seq'],
        properties: { seq: { type: 'integer', minimum: 0, maximum: 100_000 } },
      },
    },
  }, async (request, reply) => {
    const recording = findRecording(request, reply);
    if (!recording) return reply;
    if (recording.status !== 'recording') return reply.code(409).send({ error: 'recording_not_active' });
    if (recording.format !== 'video') return reply.code(409).send({ error: 'recording_format_mismatch' });
    const seq = Number((request.query as { seq: string }).seq);
    if (seq !== recording.nextSeq) {
      return reply.code(409).send({ error: 'recording_sequence_mismatch', expected: recording.nextSeq });
    }
    const body = request.body;
    if (!Buffer.isBuffer(body) || !body.length) return reply.code(400).send({ error: 'recording_chunk_empty' });
    if (recording.sourceBytes + body.length > MAX_SOURCE_BYTES) {
      return reply.code(413).send({ error: 'recording_too_large' });
    }
    const target = path.join(partsDirectory, recording.sourceName);
    recording.writeQueue = recording.writeQueue.then(() => appendFile(target, body));
    await recording.writeQueue;
    recording.sourceBytes += body.length;
    recording.nextSeq += 1;
    recording.lastSeenAt = Date.now();
    return reply.header('cache-control', 'no-store').send({ ok: true, nextSeq: recording.nextSeq });
  });

  app.post('/api/recordings/:id/replay', {
    bodyLimit: MAX_REPLAY_BATCH_BYTES,
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['seq'],
        properties: { seq: { type: 'integer', minimum: 0, maximum: 1_000_000 } },
      },
    },
  }, async (request, reply) => {
    const recording = findRecording(request, reply);
    if (!recording) return reply;
    if (recording.status !== 'recording') return reply.code(409).send({ error: 'recording_not_active' });
    if (recording.format !== 'replay') return reply.code(409).send({ error: 'recording_format_mismatch' });
    const seq = Number((request.query as { seq: string }).seq);
    if (seq !== recording.nextSeq) {
      return reply.code(409).send({ error: 'recording_sequence_mismatch', expected: recording.nextSeq });
    }
    const events = (request.body as { events?: unknown } | undefined)?.events;
    if (!Array.isArray(events) || !events.length || events.length > 10_000) {
      return reply.code(400).send({ error: 'recording_replay_batch_invalid' });
    }
    for (const event of events) {
      if (!event || typeof event !== 'object') {
        return reply.code(400).send({ error: 'recording_replay_event_invalid' });
      }
      const item = event as { type?: unknown; timestamp?: unknown };
      if (typeof item.type !== 'number' || !Number.isFinite(item.type)
        || typeof item.timestamp !== 'number' || !Number.isFinite(item.timestamp)) {
        return reply.code(400).send({ error: 'recording_replay_event_invalid' });
      }
    }
    const serialized = `${JSON.stringify(events)}\n`;
    const bytes = Buffer.byteLength(serialized);
    if (recording.sourceBytes + bytes > MAX_SOURCE_BYTES) {
      return reply.code(413).send({ error: 'recording_too_large' });
    }
    const target = path.join(partsDirectory, recording.sourceName);
    recording.writeQueue = recording.writeQueue.then(() => appendFile(target, serialized, 'utf8'));
    await recording.writeQueue;
    recording.sourceBytes += bytes;
    recording.nextSeq += 1;
    recording.lastSeenAt = Date.now();
    if (recording.nextSeq % 5 === 0) await persist(recording).catch(() => undefined);
    return reply.header('cache-control', 'no-store').send({ ok: true, nextSeq: recording.nextSeq });
  });

  app.post('/api/recordings/:id/events', {
    config: { rateLimit: { max: 240, timeWindow: '1 minute' } },
    schema: { body: eventsSchema },
  }, async (request, reply) => {
    const recording = findRecording(request, reply);
    if (!recording) return reply;
    if (recording.status !== 'recording') return reply.header('cache-control', 'no-store').send({ ok: true, ignored: true });
    const body = request.body as { events: RecordingEventInput[] };
    applyRecordingEvents(recording, body.events);
    recording.lastSeenAt = Date.now();
    recording.lastEventAtMs = Math.max(recording.lastEventAtMs, ...body.events.map((event) => clampMs(event.atMs)));
    for (const event of body.events) {
      if (event.type === 'hidden' && recording.hiddenSince === null) recording.hiddenSince = Date.now();
      if (event.type === 'visible') recording.hiddenSince = null;
    }
    await persist(recording).catch(() => undefined);
    return reply.header('cache-control', 'no-store').send({ ok: true });
  });

  app.post('/api/recordings/:id/audio', {
    bodyLimit: 4 * 1024 * 1024,
    config: { rateLimit: { max: 180, timeWindow: '1 minute' } },
    schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['seq'],
        properties: { seq: { type: 'integer', minimum: 0, maximum: 100_000 } },
      },
      body: {
        type: 'object', additionalProperties: false, required: ['data'],
        properties: {
          data: { type: 'string', maxLength: 3_500_000 },
          mimeType: { type: 'string', maxLength: 80 },
          startMs: { type: 'number', minimum: 0, maximum: MAX_DURATION_MS },
          segment: { type: 'integer', minimum: 0, maximum: 200 },
        },
      },
    },
  }, async (request, reply) => {
    const recording = findRecording(request, reply);
    if (!recording) return reply;
    if (recording.status !== 'recording') return reply.code(409).send({ error: 'recording_not_active' });
    const seq = Number((request.query as { seq: string }).seq);
    const expected = recording.audioSeq ?? 0;
    if (seq !== expected) return reply.code(409).send({ error: 'recording_audio_sequence_mismatch', expected });
    const body = request.body as { data: string; mimeType?: string; startMs?: number; segment?: number };
    const chunk = Buffer.from(body.data, 'base64');
    if (!chunk.length) return reply.code(400).send({ error: 'recording_audio_empty' });
    if ((recording.audioBytes ?? 0) + chunk.length > MAX_AUDIO_BYTES) return reply.code(413).send({ error: 'recording_audio_too_large' });
    const segmentIndex = typeof body.segment === 'number' && Number.isFinite(body.segment) ? Math.max(0, Math.min(200, Math.round(body.segment))) : 0;
    const segmentStartMs = typeof body.startMs === 'number' && Number.isFinite(body.startMs) ? clampMs(body.startMs) : 0;
    const segmentMime = typeof body.mimeType === 'string' && /^audio\/[A-Za-z0-9.+-]+(?:;[A-Za-z0-9=._,:-]+)?$/.test(body.mimeType) ? body.mimeType : 'audio/webm';
    if (!recording.audioSegments) recording.audioSegments = [];
    let segment = recording.audioSegments[segmentIndex];
    if (!segment) {
      segment = {
        name: `${recording.id}.audio.${segmentIndex}.webm`,
        startMs: segmentStartMs,
        mimeType: segmentMime,
        bytes: 0,
        chunks: 0,
      };
      const existing = await stat(path.join(partsDirectory, segment.name)).catch(() => null);
      if (!existing) {
        await mkdir(partsDirectory, { recursive: true });
        await writeFile(path.join(partsDirectory, segment.name), Buffer.alloc(0));
      }
      recording.audioSegments[segmentIndex] = segment;
    }
    if (!recording.audioName) {
      recording.audioName = segment.name;
      recording.audioMime = segment.mimeType;
      recording.audioStartMs = segment.startMs;
    }
    recording.writeQueue = recording.writeQueue.then(() => appendFile(path.join(partsDirectory, segment!.name), chunk));
    await recording.writeQueue;
    segment.bytes += chunk.length;
    segment.chunks += 1;
    recording.audioBytes = (recording.audioBytes ?? 0) + chunk.length;
    recording.audioSeq = expected + 1;
    recording.lastSeenAt = Date.now();
    if (recording.audioSeq % 5 === 0) await persist(recording).catch(() => undefined);
    return reply.header('cache-control', 'no-store').send({ ok: true, nextSeq: recording.audioSeq, segment: segmentIndex });
  });

  app.post('/api/recordings/:id/complete', {
    config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
    schema: { body: completeSchema },
  }, async (request, reply) => {
    const body = request.body as { token: string; endedAtMs: number; reason?: string };
    const recording = findRecordingForCompletion(request, reply, body.token);
    if (!recording) return reply;
    if (recording.status !== 'recording') {
      return reply.header('cache-control', 'no-store').send({ ok: true, status: recording.status });
    }
    const endedAtMs = Math.max(clampMs(body.endedAtMs), recording.lastEventAtMs, recording.ranges.at(-1)?.endMs ?? 0);
    finalRanges(recording, endedAtMs);
    recording.lastSeenAt = Date.now();
    recording.status = 'finalizing';
    await persist(recording);
    enqueueConversion(recording, endedAtMs);
    return reply.code(202).header('cache-control', 'no-store').send({ ok: true, status: 'processing' });
  });

  watchdog = setInterval(() => {
    void finalizeStaleRecordings();
  }, 30_000);
  watchdog.unref();
  app.addHook('onClose', async () => {
    if (watchdog) clearInterval(watchdog);
  });
  void recoverInterruptedRecordings();
}
