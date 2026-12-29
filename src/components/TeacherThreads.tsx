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
/** دون هذا العرض تكون رسالة المعلم في لوح سفلي. */
const NARROW = 900;

interface Mark {
  kind: 'line' | 'ring';
  x: number; y: number; width: number; height: number;
}

const blocks = () => Array.from(document.querySelectorAll<HTMLElement>('[data-coach-dock] .teacher-message :is(p, li)'));
const blockFor = (phrase: string) => blocks().find((block) => block.textContent?.includes(phrase));

function targetRect(pointer: LessonPointer): DOMRect | null {
  if (pointer.target === 'code') {
    const line = document.querySelectorAll('.editor-canvas .cm-line')[(pointer.line ?? 1) - 1];
    const view = document.querySelector('.editor-canvas .cm-scroller')?.getBoundingClientRect();
    if (!line || !view) return null;
    const box = line.getBoundingClientRect();
    // سطر مُرِّر خارج المحرر لا يُعلَّم.
    if (box.top < view.top - 2 || box.bottom > view.bottom + 2) return null;
    const left = Math.max(box.left, view.left);
    return new DOMRect(left, box.top, Math.min(box.right, view.right) - left, box.height);
  }
  const selector = pointer.target === 'editor' ? '.editor-canvas' : `[data-spotlight="${pointer.target}"]`;
  return document.querySelector(selector)?.getBoundingClientRect() ?? null;
}

function measure(pointer: LessonPointer): Mark | null {
  const block = blockFor(pointer.phrase);
  const dock = block?.closest('[data-coach-dock]');
  const to = targetRect(pointer);
  if (!block || !dock || !to || !to.width || !to.height) return null;
  // في الهاتف لا تعليم لما يغطيه لوح المعلم.
  if (window.innerWidth < NARROW && to.top >= dock.getBoundingClientRect().top - 4) return null;
  const spread = pointer.target === 'code' ? 0 : 3;
  return {
    kind: pointer.target === 'code' ? 'line' : 'ring',
    x: Math.round(to.left) - spread, y: Math.round(to.top) - spread,
    width: Math.round(to.width) + spread * 2, height: Math.round(to.height) + spread * 2,
  };
}

/**
 * يضيء الجزء الذي تقصده العبارة ويسطّر العبارة نفسها، دون خطوط تقطع الكود.
 * علامة واحدة في كل لحظة: تمر على العبارات مرة واحدة بهدوء بعد انتهاء الكلام ثم يختفي،
 * ويعيده الطالب بالمرور على العبارة أو لمسها.
 */
export function TeacherThreads({ pointers: incoming, hidden }: { pointers: LessonPointer[]; hidden: boolean }) {
  // المحتوى نفسه لا يعيد العرض من أوله.
  const key = JSON.stringify(incoming);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pointers = useMemo(() => incoming, [key]);
  const [auto, setAuto] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [thread, setThread] = useState<(Mark & { id: number }) | null>(null);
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
        setThread((previous) => (previous?.id === active && previous.x === next.x && previous.y === next.y
          && previous.width === next.width && previous.height === next.height ? previous : { ...next, id: active }));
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
      {/* المفتاح يعيد الظهور المتدرّج عند الانتقال إلى عبارة جديدة. */}
      <g key={thread.id} className={`teacher-mark-${thread.kind}`}>
        <rect className="teacher-thread-frame" x={thread.x} y={thread.y} width={thread.width} height={thread.height} rx={thread.kind === 'line' ? 4 : 12} />
        {thread.kind === 'line' && <rect className="teacher-thread-bar" x={thread.x} y={thread.y} width="3" height={thread.height} rx="1.5" />}
      </g>
    </svg>
  );
}
