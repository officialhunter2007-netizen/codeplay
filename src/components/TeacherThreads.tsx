import { useEffect, useMemo, useRef, useState } from 'react';
import type { LessonPointer } from '../lesson/firstWordLesson';
import '../styles/teacher-threads.css';

/** مهلة بعد انتهاء الكلام، ثم مدة كل خيط، ثم فاصل قبل التالي. */
const START_MS = 900;
const HOLD_MS = 5000;
const GAP_MS = 900;
/** انتظار قصير قبل الاستجابة للمؤشر حتى لا يظهر خيط مع كل حركة عابرة. */
const HOVER_MS = 350;
const LINGER_MS = 1500;
/** دون هذا العرض تكون رسالة المعلم في لوح سفلي، فيُرسم الخيط صاعداً من الهامش. */
const NARROW = 900;
const EDGE = 8;

interface Thread {
  path: string;
  end: { x: number; y: number };
  frame: { x: number; y: number; width: number; height: number };
}

const blocks = () => Array.from(document.querySelectorAll<HTMLElement>('[data-coach-dock] .teacher-message :is(p, li)'));
const blockFor = (phrase: string) => blocks().find((block) => block.textContent?.includes(phrase));

function targetRect(pointer: LessonPointer): DOMRect | null {
  if (pointer.target === 'code') {
    const line = document.querySelectorAll('.editor-canvas .cm-line')[(pointer.line ?? 1) - 1];
    if (!line) return null;
    const range = document.createRange();
    range.selectNodeContents(line);
    const text = range.getBoundingClientRect();
    if (!text.width) return line.getBoundingClientRect();
    // نبدأ من أول حرف لا من المسافات البادئة.
    const indent = (line.textContent?.length ?? 0) - (line.textContent?.trimStart().length ?? 0);
    const shift = (text.width / Math.max(1, line.textContent?.length ?? 1)) * indent;
    return new DOMRect(text.left + shift, text.top, text.width - shift, text.height);
  }
  const selector = pointer.target === 'editor' ? '.editor-canvas' : `[data-spotlight="${pointer.target}"]`;
  return document.querySelector(selector)?.getBoundingClientRect() ?? null;
}

function measure(pointer: LessonPointer): Thread | null {
  const narrow = window.innerWidth < NARROW;
  // الهاتف عرضاً: المساحة ضيقة والخيط يقطع الكود.
  if (window.innerHeight <= 480) return null;
  const block = blockFor(pointer.phrase);
  const dock = block?.closest('[data-coach-dock]');
  // في الهاتف نعتمد الجزء القابل للتمرير من الرسالة، لا اللوح كله.
  const panel = ((narrow && block?.closest('.coach-conversation')) || dock)?.getBoundingClientRect();
  let to = targetRect(pointer);
  if (!block || !dock || !panel || !to || !to.width || !to.height) return null;
  // حدود النص نفسه لا الفقرة كلها، فيبدأ الخيط ملاصقاً للعبارة.
  const words = document.createRange();
  words.selectNodeContents(block);
  const box = words.getBoundingClientRect();
  const from = box.width ? box : block.getBoundingClientRect();
  const y = from.top + Math.min(16, from.height / 2);
  // العبارة خارج الجزء الظاهر من الرسالة بعد التمرير.
  if (y < panel.top || y > panel.bottom) return null;

  if (narrow) {
    // لا خيط إلى هدف يغطيه لوح المعلم أو مُرِّر خارج المحرر.
    if (to.top >= dock.getBoundingClientRect().top - 4) return null;
    if (pointer.target === 'code') {
      const view = document.querySelector('.editor-canvas')?.getBoundingClientRect();
      if (!view || to.top < view.top - 2 || to.bottom > view.bottom + 2) return null;
    }
    const left = Math.max(EDGE, to.left);
    const right = Math.min(window.innerWidth - EDGE - 6, to.right);
    to = new DOMRect(left, to.top, right - left, to.height);
  }

  // على الشاشة العريضة يخرج من جهة العبارة الأقرب إلى الهدف، وفي الهاتف من الهامش الأيمن.
  const toRight = narrow || to.left + to.width / 2 > from.left + from.width / 2;
  const start = { x: toRight ? from.right + 4 : from.left - 4, y };
  const end = {
    x: narrow ? to.right + 6 : toRight ? to.left - 6 : to.right + 6,
    y: pointer.target === 'output' ? to.top + Math.min(24, to.height / 2)
      : pointer.target === 'editor' ? to.top + Math.min(to.height / 2, 140) : to.top + to.height / 2,
  };
  const bend = Math.max(28, Math.abs(end.x - start.x) * 0.5) * (toRight ? 1 : -1);
  const round = (value: number) => Math.round(value);
  // في الهاتف يصعد الخيط في الهامش ثم يدخل أفقياً إلى هدفه، فلا يقطع كوداً ولا نصاً.
  const gutter = window.innerWidth - 4;
  const turn = Math.max(0, Math.min(8, gutter - start.x, gutter - end.x, (start.y - end.y) / 2));
  const path = narrow
    ? `M ${round(start.x)} ${round(start.y)} Q ${gutter} ${round(start.y)} ${gutter} ${round(start.y - turn)} V ${round(end.y + turn)} Q ${gutter} ${round(end.y)} ${round(gutter - turn)} ${round(end.y)} H ${round(end.x)}`
    : `M ${round(start.x)} ${round(start.y)} C ${round(start.x + bend)} ${round(start.y)}, ${round(end.x - bend)} ${round(end.y)}, ${round(end.x)} ${round(end.y)}`;
  return {
    path,
    end: { x: round(end.x), y: round(end.y) },
    frame: { x: round(to.left) - 4, y: round(to.top) - 4, width: round(to.width) + 8, height: round(to.height) + 8 },
  };
}

/**
 * خيط من العبارة إلى الجزء الذي تقصده. خيط واحد في كل لحظة حتى لا تتشابك:
 * يمر على العبارات مرة واحدة بهدوء بعد انتهاء الكلام ثم يختفي،
 * ويعيده الطالب بالمرور على العبارة أو لمسها.
 */
export function TeacherThreads({ pointers: incoming, hidden }: { pointers: LessonPointer[]; hidden: boolean }) {
  // المحتوى نفسه لا يعيد العرض من أوله.
  const key = JSON.stringify(incoming);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pointers = useMemo(() => incoming, [key]);
  const [auto, setAuto] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [thread, setThread] = useState<(Thread & { id: number }) | null>(null);
  const [visible, setVisible] = useState(false);
  const shown = useRef(0);
  const active = hidden ? null : picked ?? auto;

  useEffect(() => {
    shown.current = 0;
    setAuto(null);
    setPicked(null);
    setVisible(false);
    setThread(null);
  }, [pointers]);

  // العرض التلقائي: كل عبارة مرة واحدة.
  useEffect(() => {
    if (hidden || picked !== null) {
      setAuto(null);
      return;
    }
    let timer = 0;
    const next = (delay: number) => {
      timer = window.setTimeout(() => {
        const index = shown.current;
        const pointer = pointers[index];
        if (!pointer) return;
        if (!blockFor(pointer.phrase)) {
          next(GAP_MS);
          return;
        }
        setAuto(index);
        timer = window.setTimeout(() => {
          setAuto(null);
          shown.current = index + 1;
          next(GAP_MS);
        }, HOLD_MS);
      }, delay);
    };
    next(START_MS);
    return () => window.clearTimeout(timer);
  }, [pointers, hidden, picked]);

  // متابعة موضع الخيط الحالي. عند الاختفاء يبقى شكله حتى يكتمل التلاشي.
  useEffect(() => {
    const current = active === null ? undefined : pointers[active];
    if (active === null || !current) {
      setVisible(false);
      return;
    }
    let frame = 0;
    let lostAt = 0;
    let drawn = false;
    const tick = (now: number) => {
      const next = measure(current);
      if (next) {
        lostAt = 0;
        setThread((previous) => (previous?.id === active && previous.path === next.path && previous.frame.width === next.frame.width
          ? previous : { ...next, id: active }));
        // الظهور بعد رسم الإطار الأول حتى يعمل التدرّج.
        if (drawn) setVisible(true);
        drawn = true;
      } else {
        // تعذّر قياس عابر لا يخفي الخيط حتى لا يومض.
        lostAt ||= now;
        if (now - lostAt > 400) setVisible(false);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pointers, active]);

  useEffect(() => {
    if (pointers.length === 0) return;
    let intent = 0;
    let linger = 0;
    const find = (event: Event) => {
      const block = (event.target as Element | null)?.closest?.('[data-coach-dock] .teacher-message :is(p, li)');
      return block ? pointers.findIndex((pointer) => block.textContent?.includes(pointer.phrase)) : -1;
    };
    const release = (delay: number) => {
      window.clearTimeout(linger);
      linger = window.setTimeout(() => setPicked(null), delay);
    };
    const over = (event: Event) => {
      const found = find(event);
      window.clearTimeout(intent);
      if (found < 0) return;
      window.clearTimeout(linger);
      intent = window.setTimeout(() => setPicked(found), HOVER_MS);
    };
    const out = (event: Event) => {
      if (find(event) < 0) return;
      window.clearTimeout(intent);
      release(LINGER_MS);
    };
    const click = (event: Event) => {
      const found = find(event);
      if (found < 0) return;
      window.clearTimeout(intent);
      setPicked(found);
      release(HOLD_MS);
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('click', click);
    return () => {
      window.clearTimeout(intent);
      window.clearTimeout(linger);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('click', click);
    };
  }, [pointers]);

  // تعليم العبارة التي يخرج منها الخيط.
  useEffect(() => {
    const block = visible && active !== null && pointers[active] ? blockFor(pointers[active].phrase) : undefined;
    block?.setAttribute('data-thread-source', 'true');
    return () => block?.removeAttribute('data-thread-source');
  }, [visible, pointers, active]);

  if (!thread) return null;
  return (
    <svg className={`teacher-threads${visible ? ' is-visible' : ''}`} aria-hidden="true">
      {/* المفتاح يعيد رسم الخيط عند الانتقال إلى عبارة جديدة. */}
      <g key={thread.id}>
        <rect className="teacher-thread-frame" {...thread.frame} rx="10" />
        <path className="teacher-thread-line" d={thread.path} pathLength={1} />
        <circle className="teacher-thread-dot" cx={thread.end.x} cy={thread.end.y} r="3" />
      </g>
    </svg>
  );
}
