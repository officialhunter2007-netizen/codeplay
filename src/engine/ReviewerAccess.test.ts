import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  authenticateByPassword,
  authenticateReviewer,
  buildReviewOverview,
  registerReviewerAccess,
  resetReviewerSessionsForTests,
} from '../../server/reviewers';
import {
  bindActiveReviewer,
  clearActiveReviewer,
  clearMyProgress,
  scopedStorageKey,
} from '../reviewers/storageScope';

const oldAlham = process.env.CODEPLAY_ALHAM_PASSWORD;
const oldAdmin = process.env.CODEPLAY_ADMIN_PASSWORD;

beforeEach(() => {
  process.env.CODEPLAY_ALHAM_PASSWORD = 'test-alham';
  process.env.CODEPLAY_ADMIN_PASSWORD = 'test-admin';
  resetReviewerSessionsForTests();
});

afterEach(() => {
  if (oldAlham === undefined) delete process.env.CODEPLAY_ALHAM_PASSWORD;
  else process.env.CODEPLAY_ALHAM_PASSWORD = oldAlham;
  if (oldAdmin === undefined) delete process.env.CODEPLAY_ADMIN_PASSWORD;
  else process.env.CODEPLAY_ADMIN_PASSWORD = oldAdmin;
  resetReviewerSessionsForTests();
  clearActiveReviewer();
});

function cookieFrom(response: { headers: Record<string, unknown> }): string {
  const header = response.headers['set-cookie'];
  const value = Array.isArray(header) ? header[0] : header;
  if (typeof value !== 'string') throw new Error('missing session cookie');
  return value.split(';')[0]!;
}

describe('reviewer access', () => {
  it('authenticates known reviewers and rejects bad passwords', () => {
    expect(authenticateReviewer('alham', 'test-alham')).toMatchObject({ id: 'alham', role: 'reviewer' });
    expect(authenticateReviewer('alham', 'wrong')).toBeNull();
    expect(authenticateReviewer('unknown', 'test-alham')).toBeNull();
    expect(authenticateByPassword('test-alham')).toMatchObject({ id: 'alham', role: 'reviewer' });
    expect(authenticateByPassword('test-admin')).toMatchObject({ id: 'admin', role: 'admin' });
    expect(authenticateByPassword('wrong')).toBeNull();
    expect(authenticateByPassword('')).toBeNull();
  });

  it('issues an HttpOnly reviewer cookie and removes it on logout', async () => {
    const app = Fastify({ logger: false });
    await app.register(rateLimit, { global: false });
    await registerReviewerAccess(app);
    await app.ready();
    try {
      const bad = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { reviewerId: 'alham', password: 'wrong' } });
      expect(bad.statusCode).toBe(401);
      const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { reviewerId: 'alham', password: 'test-alham' } });
      expect(login.statusCode).toBe(200);
      const rawCookie = login.headers['set-cookie'];
      expect(String(rawCookie)).toContain('HttpOnly');
      const cookie = cookieFrom(login);
      const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
      expect(me.json().user).toMatchObject({ id: 'alham', name: 'الهام عبد الناصر', role: 'reviewer' });
      const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
      expect(logout.statusCode).toBe(200);
      const after = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
      expect(after.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('reserves reviewer overview for the founder session', async () => {
    const app = Fastify({ logger: false });
    await app.register(rateLimit, { global: false });
    await registerReviewerAccess(app);
    await app.ready();
    try {
      const reviewerLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { reviewerId: 'alham', password: 'test-alham' } });
      const reviewerCookie = cookieFrom(reviewerLogin);
      const forbidden = await app.inject({ method: 'GET', url: '/api/admin/overview', headers: { cookie: reviewerCookie } });
      expect(forbidden.statusCode).toBe(403);

      const adminLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { reviewerId: 'admin', password: 'test-admin' } });
      const adminCookie = cookieFrom(adminLogin);
      const overview = await app.inject({ method: 'GET', url: '/api/admin/overview?refresh=1', headers: { cookie: adminCookie } });
      expect(overview.statusCode).toBe(200);
      const body = overview.json() as { reviewers: Array<{ id: string; name: string; sessions: unknown[] }>; feedback: unknown[] };
      expect(body.reviewers.map((item) => item.id)).toEqual(['alham', 'azzam', 'amr']);
      expect(body.reviewers.every((item) => Array.isArray(item.sessions))).toBe(true);
      expect(Array.isArray(body.feedback)).toBe(true);
    } finally {
      await app.close();
    }
  }, 15_000);

  it('summarizes real activity, idle time, short productive sessions and an empty open page', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'codeplay-review-overview-'));
    const feedbackFile = path.join(directory, 'feedback.jsonl');
    const messagesFile = path.join(directory, 'reviewer-messages.jsonl');
    const timestamp = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 10, 0, seconds)).toISOString();
    try {
      await writeFile(path.join(directory, 'session-amr.jsonl'), [
        { ts: timestamp(0), session: 'session-amr', type: 'reviewer.session_start', data: { reviewer: 'amr', page: 'home' } },
        { ts: timestamp(15), session: 'session-amr', type: 'reviewer.heartbeat', data: { reviewer: 'amr', activeSeconds: 15, idleWindowSeconds: 0, hiddenSeconds: 0 } },
        { ts: timestamp(30), session: 'session-amr', type: 'editor.student_edit', data: { reviewer: 'amr', scene: 'welcome' } },
        { ts: timestamp(45), session: 'session-amr', type: 'run.result', data: { reviewer: 'amr', ok: true } },
        { ts: timestamp(60), session: 'session-amr', type: 'run.result', data: { reviewer: 'amr', ok: false } },
        { ts: timestamp(75), session: 'session-amr', type: 'student.question', data: { reviewer: 'amr' } },
        { ts: timestamp(90), session: 'session-amr', type: 'scene.enter', data: { reviewer: 'amr', scene: 'try-catch-project' } },
        { ts: timestamp(105), session: 'session-amr', type: 'reviewer.heartbeat', data: { reviewer: 'amr', activeSeconds: 15, idleWindowSeconds: 0, hiddenSeconds: 0 } },
        { ts: timestamp(120), session: 'session-amr', type: 'reviewer.heartbeat', data: { reviewer: 'amr', activeSeconds: 0, idleWindowSeconds: 45, hiddenSeconds: 0 } },
        { ts: timestamp(135), session: 'session-amr', type: 'reviewer.heartbeat', data: { reviewer: 'amr', activeSeconds: 0, idleWindowSeconds: 0, hiddenSeconds: 60 } },
      ].map((event) => JSON.stringify(event)).join('\n') + '\n');
      await writeFile(path.join(directory, 'session-azzam.jsonl'), [
        { ts: timestamp(0), session: 'session-azzam', type: 'reviewer.session_start', data: { reviewer: 'azzam', page: 'home' } },
        { ts: timestamp(15), session: 'session-azzam', type: 'reviewer.heartbeat', data: { reviewer: 'azzam', activeSeconds: 15, idleWindowSeconds: 0, hiddenSeconds: 0 } },
      ].map((event) => JSON.stringify(event)).join('\n') + '\n');
      await writeFile(feedbackFile, `${JSON.stringify({
        ts: timestamp(140), reviewer: 'amr', reviewerName: 'عمرو خالد', category: 'أداء',
        message: 'ملاحظة اختبار', page: 'lesson', scene: 'welcome', session: 'session-amr',
      })}\n`);
      await writeFile(messagesFile, `${JSON.stringify({
        ts: timestamp(141), reviewer: 'amr', reviewerName: 'عمرو خالد',
        message: 'لماذا لم تظهر رسالة الشبكة؟', page: 'lesson', scene: 'welcome', session: 'session-amr',
      })}\n`);

      const overview = await buildReviewOverview({ logDirectory: directory, feedbackFile, messagesFile, useCache: false });
      const amr = overview.reviewers.find((reviewer) => reviewer.id === 'amr')!;
      const azzam = overview.reviewers.find((reviewer) => reviewer.id === 'azzam')!;
      expect(amr).toMatchObject({
        sessionsCount: 1, activeSeconds: 30, idleSeconds: 45, hiddenSeconds: 60,
        codeChanges: 1, runs: 2, successes: 1, questions: 1, feedbackCount: 1, messagesCount: 1,
      });
      expect(amr.status).not.toBe('فتح الصفحة فقط');
      expect(amr.sessions[0]?.segments).toEqual(['active', 'active', 'idle', 'hidden']);
      expect(azzam.status).toBe('فتح الصفحة فقط');
      expect(overview.feedback).toHaveLength(1);
      expect(overview.feedback[0]?.message).toBe('ملاحظة اختبار');
      expect(overview.messages).toHaveLength(1);
      expect(overview.messages[0]?.message).toBe('لماذا لم تظهر رسالة الشبكة؟');
      expect(overview.totals.messages).toBe(1);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }, 15_000);

  it('splits an accidentally shared log file by reviewer and ignores founder events', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'codeplay-review-split-'));
    const feedbackFile = path.join(directory, 'feedback.jsonl');
    const messagesFile = path.join(directory, 'reviewer-messages.jsonl');
    const ts = (second: number) => new Date(Date.UTC(2026, 0, 1, 11, 0, second)).toISOString();
    try {
      await writeFile(path.join(directory, 'mixed.jsonl'), [
        { ts: ts(0), session: 'mixed', type: 'reviewer.session_start', data: { reviewer: 'amr' } },
        { ts: ts(10), session: 'mixed', type: 'reviewer.heartbeat', data: { reviewer: 'amr', activeSeconds: 10, idleWindowSeconds: 0, hiddenSeconds: 0 } },
        { ts: ts(11), session: 'mixed', type: 'reviewer.session_start', data: { reviewer: 'admin' } },
        { ts: ts(12), session: 'mixed', type: 'reviewer.heartbeat', data: { reviewer: 'admin', activeSeconds: 99, idleWindowSeconds: 0, hiddenSeconds: 0 } },
        { ts: ts(20), session: 'mixed', type: 'reviewer.session_start', data: { reviewer: 'azzam' } },
        { ts: ts(21), session: 'mixed', type: 'reviewer.heartbeat', data: { reviewer: 'azzam', activeSeconds: 0, idleWindowSeconds: 0, hiddenSeconds: 10 } },
      ].map((event) => JSON.stringify(event)).join('\n') + '\n');
      const overview = await buildReviewOverview({ logDirectory: directory, feedbackFile, messagesFile, useCache: false });
      const amr = overview.reviewers.find((reviewer) => reviewer.id === 'amr')!;
      const azzam = overview.reviewers.find((reviewer) => reviewer.id === 'azzam')!;
      expect(amr.activeSeconds).toBe(10);
      expect(amr.sessions).toHaveLength(1);
      expect(azzam.hiddenSeconds).toBe(10);
      expect(azzam.sessions[0]?.id).toBe('mixed#2');
      expect(overview.reviewers.some((reviewer) => reviewer.activeSeconds >= 99)).toBe(false);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }, 15_000);

  it('scopes storage and deletes only the current reviewer progress', () => {
    window.localStorage.setItem('codeplay-progress-v1::azzam', '{"state":{}}');
    bindActiveReviewer('alham');
    expect(scopedStorageKey('codeplay-progress-v1')).toBe('codeplay-progress-v1::alham');
    window.localStorage.setItem('codeplay-progress-v1::alham', '{"state":{}}');
    window.sessionStorage.setItem('codeplay-active-challenge::alham', 'try-catch');
    window.sessionStorage.setItem('codeplay-coach-history-v2:welcome::alham', '["مرحبا"]');
    clearMyProgress();
    expect(window.localStorage.getItem('codeplay-progress-v1::alham')).toBeNull();
    expect(window.sessionStorage.getItem('codeplay-active-challenge::alham')).toBeNull();
    expect(window.sessionStorage.getItem('codeplay-coach-history-v2:welcome::alham')).toBeNull();
    expect(window.localStorage.getItem('codeplay-progress-v1::azzam')).not.toBeNull();
  });
});
