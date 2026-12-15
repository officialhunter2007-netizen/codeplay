import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { logSessionEvent, sessionIdFromRequest } from './sessionLog';

const directory = path.dirname(fileURLToPath(import.meta.url));
const artifactRoot = path.resolve(directory, '../logs/artifacts');
const MAX_SESSION_ARTIFACT_BYTES = Number(process.env.SNAPSHOT_SESSION_MAX_BYTES ?? 250 * 1024 * 1024);
const MAX_GLOBAL_ARTIFACT_BYTES = Number(process.env.SNAPSHOT_GLOBAL_MAX_BYTES ?? 2 * 1024 * 1024 * 1024);
const artifactBytes = new Map<string, number>();
const artifactSkipped = new Set<string>();
let totalArtifactBytes = 0;

function safeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, number));
}

function sanitizeHtml(html: string): string {
  const cleaned = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(?:object|embed|link|base)\b[^>]*>/gi, '')
    .replace(/<\/(?:object|embed|link|base)>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:href|src|action|formaction|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]+)/gi, '');
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self' data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">`;
  return /<head[^>]*>/i.test(cleaned)
    ? cleaned.replace(/<head([^>]*)>/i, `<head$1>${csp}`)
    : `${csp}${cleaned}`;
}

async function renderScreenshot(html: string, meta: Record<string, unknown>, pngPath: string): Promise<void> {
  const { chromium } = await import('@playwright/test');
  const width = safeNumber(meta.width, 320, 3840, 1366);
  const height = safeNumber(meta.height, 240, 2160, 768);
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', (route) => route.abort());
    await page.setContent(sanitizeHtml(html), { waitUntil: 'domcontentloaded', timeout: 8_000 });
    const positions = Array.isArray(meta.scrollPositions) ? meta.scrollPositions : [];
    for (const item of positions.slice(0, 20)) {
      const record = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      const selector = typeof record.selector === 'string' ? record.selector : '';
      if (!selector) continue;
      await page.evaluate(({ selector, top, left }) => {
        const element = document.querySelector(selector);
        if (element) {
          element.scrollTop = Number(top) || 0;
          element.scrollLeft = Number(left) || 0;
        }
      }, { selector, top: record.top, left: record.left });
    }
    await page.screenshot({ path: pngPath, type: 'png' });
  } finally {
    await browser.close();
  }
}

export async function registerSnapshot(app: FastifyInstance): Promise<void> {
  app.post('/api/snapshot', { bodyLimit: 5 * 1024 * 1024, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (request, reply) => {
    const body = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {};
    const session = sessionIdFromRequest(request, body);
    const html = typeof body.html === 'string' ? body.html : '';
    const meta = body.meta && typeof body.meta === 'object' ? body.meta as Record<string, unknown> : {};
    if (!html || html.length > 5 * 1024 * 1024) return reply.code(400).send({ error: 'invalid_snapshot' });
    const safeHtml = sanitizeHtml(html);
    const used = artifactBytes.get(session) ?? 0;
    const htmlBytes = Buffer.byteLength(safeHtml, 'utf8');
    if (used + htmlBytes > MAX_SESSION_ARTIFACT_BYTES || totalArtifactBytes + htmlBytes > MAX_GLOBAL_ARTIFACT_BYTES) {
      if (!artifactSkipped.has(session)) {
        artifactSkipped.add(session);
        logSessionEvent(session, 'snapshot.skipped', { reason: 'artifact_quota', used, total: totalArtifactBytes, limit: MAX_SESSION_ARTIFACT_BYTES });
      }
      return reply.code(429).send({ error: 'snapshot_quota' });
    }
    artifactBytes.set(session, used + htmlBytes);
    totalArtifactBytes += htmlBytes;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const folder = path.join(artifactRoot, session);
    await mkdir(folder, { recursive: true });
    const htmlPath = path.join(folder, `${stamp}.html`);
    const pngPath = path.join(folder, `${stamp}.png`);
    await writeFile(htmlPath, safeHtml, 'utf8');
    let png: string | null = null;
    try {
      await renderScreenshot(html, meta, pngPath);
      png = pngPath;
    } catch (error) {
      logSessionEvent(session, 'snapshot.error', {
        message: error instanceof Error ? error.message : String(error),
        html: htmlPath,
      });
    }
    logSessionEvent(session, 'snapshot.capture', { html: htmlPath, png, meta });
    return reply.send({ ok: true, captured: Boolean(png) });
  });
}
