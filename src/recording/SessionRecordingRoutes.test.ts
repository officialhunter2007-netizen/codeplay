import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const password = 'recording-test-password';
const oldPassword = process.env.CODEPLAY_ALHAM_PASSWORD;
const oldEnabled = process.env.CODEPLAY_RECORDINGS;
const oldDirectory = process.env.SESSION_RECORDING_DIR;
let directory = '';
let app: FastifyInstance;
let cookie = '';

describe('session recording routes', () => {
  beforeAll(async () => {
    vi.resetModules();
    directory = await mkdtemp(path.join(os.tmpdir(), 'codeplay-recording-'));
    process.env.CODEPLAY_ALHAM_PASSWORD = password;
    process.env.CODEPLAY_RECORDINGS = 'true';
    process.env.SESSION_RECORDING_DIR = directory;
    const { registerReviewerAccess } = await import('../../server/reviewers');
    const { registerSessionRecordings } = await import('../../server/recordings');
    app = Fastify({ logger: false });
    await app.register(rateLimit, { global: false });
    await registerReviewerAccess(app);
    await registerSessionRecordings(app);
    await app.ready();
    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { password },
    });
    const setCookie = login.headers['set-cookie'];
    cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie ?? '').split(';')[0] ?? '';
  });

  afterAll(async () => {
    await app.close();
    await rm(directory, { recursive: true, force: true });
    if (oldPassword === undefined) delete process.env.CODEPLAY_ALHAM_PASSWORD;
    else process.env.CODEPLAY_ALHAM_PASSWORD = oldPassword;
    if (oldEnabled === undefined) delete process.env.CODEPLAY_RECORDINGS;
    else process.env.CODEPLAY_RECORDINGS = oldEnabled;
    if (oldDirectory === undefined) delete process.env.SESSION_RECORDING_DIR;
    else process.env.SESSION_RECORDING_DIR = oldDirectory;
  });

  it('requires a reviewer and reports the enabled recording policy', async () => {
    const anonymous = await app.inject({ method: 'GET', url: '/api/recordings/config' });
    expect(anonymous.statusCode).toBe(401);
    const response = await app.inject({ method: 'GET', url: '/api/recordings/config', headers: { cookie } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ enabled: true, inactivityCutMs: 10_000, idleFinalizeMs: 600_000 });
  });

  it('accepts ordered chunks once and persists a token-free sidecar', async () => {
    const started = await app.inject({
      method: 'POST',
      url: '/api/recordings/start',
      headers: { cookie },
      payload: { mimeType: 'video/webm;codecs=vp9', sessionId: 'recording-session' },
    });
    expect(started.statusCode).toBe(201);
    const body = started.json() as { id: string; token: string };
    expect(body.id).toMatch(/^rec-/);
    expect(body.token.length).toBeGreaterThan(20);

    const headers = {
      cookie,
      'content-type': 'video/webm',
      'x-codeplay-recording-token': body.token,
    };
    const first = await app.inject({
      method: 'POST', url: `/api/recordings/${body.id}/chunks?seq=0`, headers, payload: Buffer.from('first'),
    });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ ok: true, nextSeq: 1 });

    const duplicate = await app.inject({
      method: 'POST', url: `/api/recordings/${body.id}/chunks?seq=0`, headers, payload: Buffer.from('duplicate'),
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ error: 'recording_sequence_mismatch', expected: 1 });

    const events = await app.inject({
      method: 'POST',
      url: `/api/recordings/${body.id}/events`,
      headers: { ...headers, 'content-type': 'application/json' },
      payload: { events: [{ type: 'hidden', atMs: 2_000 }, { type: 'visible', atMs: 12_000 }] },
    });
    expect(events.statusCode).toBe(200);

    const sidecar = await readFile(path.join(directory, '.parts', `${body.id}.json`), 'utf8');
    expect(sidecar).toContain('"status": "recording"');
    expect(sidecar).toContain('"kind": "hidden"');
    expect(sidecar).not.toContain(body.token);
    expect(sidecar).not.toContain('tokenHash');
    expect(await readdir(directory)).not.toContain(`${body.id}.webm`);
    expect(await readdir(path.join(directory, '.parts'))).toContain(`${body.id}.webm`);
  });

  it('stores ordered rrweb batches separately from legacy video chunks', async () => {
    const started = await app.inject({
      method: 'POST',
      url: '/api/recordings/start',
      headers: { cookie },
      payload: { format: 'rrweb', sessionId: 'replay-session' },
    });
    expect(started.statusCode).toBe(201);
    const body = started.json() as { id: string; token: string; format: string };
    expect(body.format).toBe('replay');

    const headers = {
      cookie,
      'content-type': 'application/json',
      'x-codeplay-recording-token': body.token,
    };
    const batch = [
      { type: 4, timestamp: 1_000, data: { href: 'http://localhost/', width: 1280, height: 720 } },
      { type: 2, timestamp: 1_001, data: { node: {} } },
    ];
    const first = await app.inject({
      method: 'POST',
      url: `/api/recordings/${body.id}/replay?seq=0`,
      headers,
      payload: { events: batch },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ ok: true, nextSeq: 1 });

    const duplicate = await app.inject({
      method: 'POST',
      url: `/api/recordings/${body.id}/replay?seq=0`,
      headers,
      payload: { events: batch },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ error: 'recording_sequence_mismatch', expected: 1 });

    const malformed = await app.inject({
      method: 'POST',
      url: `/api/recordings/${body.id}/replay?seq=1`,
      headers,
      payload: { events: [{ nope: true }] },
    });
    expect(malformed.statusCode).toBe(400);

    const wrongChunks = await app.inject({
      method: 'POST',
      url: `/api/recordings/${body.id}/chunks?seq=0`,
      headers: { cookie, 'content-type': 'video/webm', 'x-codeplay-recording-token': body.token },
      payload: Buffer.from('video'),
    });
    expect(wrongChunks.statusCode).toBe(409);
    expect(wrongChunks.json()).toMatchObject({ error: 'recording_format_mismatch' });

    const stored = await readFile(path.join(directory, '.parts', `${body.id}.rrweb.jsonl`), 'utf8');
    expect(stored.trim().split('\n')).toHaveLength(1);
    expect(JSON.parse(stored)).toEqual(batch);
    const sidecar = JSON.parse(await readFile(path.join(directory, '.parts', `${body.id}.json`), 'utf8')) as {
      format: string;
    };
    expect(sidecar.format).toBe('replay');
  });
});
