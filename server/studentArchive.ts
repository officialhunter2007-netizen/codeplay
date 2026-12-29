import { appendFile, mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';

const ID = /^[a-z0-9]{8,40}$/;

export async function registerStudentArchive(app: FastifyInstance): Promise<void> {
  const root = path.resolve(process.env.STUDENT_ARCHIVE_DIR?.trim() || 'student-data');
  app.post('/api/student-archive', { bodyLimit: 1024 * 1024, config: { rateLimit: { max: 1200, timeWindow: '1 minute' } } }, async (request, reply) => {
    const body = (request.body ?? {}) as { studentId?: string; name?: string; session?: string; events?: unknown[] };
    const name = String(body.name ?? '').replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').trim().slice(0, 40);
    if (!name || !ID.test(body.studentId ?? '') || !ID.test(body.session ?? '') || !Array.isArray(body.events) || !body.events.length) {
      return reply.code(400).send({ error: 'invalid' });
    }
    const folder = path.join(root, `${name}__${body.studentId}`);
    await mkdir(folder, { recursive: true });
    const file = path.join(folder, `${body.session}.jsonl`);
    const size = await stat(file).then((info) => info.size, () => 0);
    if (size > 50 * 1024 * 1024) return reply.code(413).send({ error: 'full' });
    await appendFile(file, body.events.map((event) => JSON.stringify(event)).join('\n') + '\n');
    await writeFile(path.join(folder, 'profile.json'), JSON.stringify({ name, studentId: body.studentId, lastSeen: new Date().toISOString() }));
    return { ok: true };
  });
}
