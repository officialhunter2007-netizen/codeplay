// أرشيف الطالب: يحفظ النص الكامل لكل حدث بترتيبه وتوقيته لإعادة بناء الدرس لاحقاً.
interface ArchiveEvent { seq: number; at: number; session: string; name: string; type: string; context: unknown; data: unknown }
const QUEUE_PREFIX = 'codeplay-archive-queue:';
const ID_KEY = 'codeplay-student-id';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const session = newId();
let seq = 0;
let queue: ArchiveEvent[] = [];
let sending = false;
let getName: (() => string) | null = null;

function persist(): void {
  try { localStorage.setItem(QUEUE_PREFIX + session, JSON.stringify(queue.slice(-4000))); } catch { /* المساحة ممتلئة: تبقى في الذاكرة */ }
}
function studentId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) { id = newId(); localStorage.setItem(ID_KEY, id); }
  return id;
}
const currentName = () => { const name = getName?.() ?? ''; return name === 'صديقي' ? '' : name; };

export function archiveEvent(type: string, data: unknown): void {
  if (!getName) return;
  if ((document.activeElement as HTMLInputElement | null)?.type === 'password') return;
  const lesson = (window as { __CODEPLAY_CONTEXT__?: Record<string, unknown> }).__CODEPLAY_CONTEXT__;
  let safe: unknown;
  try { safe = JSON.parse(JSON.stringify(data ?? {}, (_k, v) => (typeof v === 'string' ? v.slice(0, 8000) : v))); } catch { safe = {}; }
  queue.push({ seq: ++seq, at: Date.now(), session, name: currentName(), type,
    context: lesson ? { challenge: lesson.challenge, scene: lesson.scene, waiting: lesson.waiting } : null, data: safe });
}

async function flush(leaving = false): Promise<void> {
  persist();
  const fallback = currentName();
  if (sending || !queue.length) return;
  const first = queue[0]!;
  const name = first.name || fallback;
  if (!name) return; // ننتظر حتى يكتب الطالب اسمه
  const batch: ArchiveEvent[] = [];
  let size = 0;
  for (const event of queue) {
    size += JSON.stringify(event).length * 2;
    if (event.session !== first.session || (event.name || fallback) !== name || (batch.length && size > (leaving ? 55_000 : 300_000))) break;
    batch.push(event);
  }
  sending = true;
  try {
    const response = await fetch('/api/student-archive', { method: 'POST', keepalive: leaving, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ studentId: studentId(), name, session: first.session, events: batch }) });
    // 400 و413 لن تنجح بإعادة المحاولة
    if (response.ok || response.status === 400 || response.status === 413) { queue.splice(0, batch.length); persist(); }
  } catch { /* بلا اتصال: نعيد المحاولة */ } finally { sending = false; }
}

export function startStudentArchive(name: () => string): void {
  getName = name;
  // لكل تبويب طابوره؛ ونتبنى ما لم يُرسل من زيارات سابقة (التكرار يزيله التقرير)
  for (const key of Object.keys(localStorage).filter((item) => item.startsWith(QUEUE_PREFIX))) {
    try { queue.push(...JSON.parse(localStorage.getItem(key) ?? '[]')); localStorage.removeItem(key); } catch { /* تالف */ }
  }
  persist();
  window.setInterval(() => void flush(), 2000);
  window.addEventListener('pagehide', () => void flush(true));
  document.addEventListener('visibilitychange', () => { archiveEvent('page.visibility', { state: document.visibilityState }); void flush(true); });
}
