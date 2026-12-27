import { useEffect, useRef, useState } from 'react';
import type { LessonPointer } from '../lesson/firstWordLesson';
import '../styles/teacher-threads.css';

const STEP_MS = 2600;
/** دون هذا العرض تكون رسالة المعلم في لوح سفلي يغطي الأهداف، فلا نرسم خيوطاً. */
const MIN_WIDTH = 900;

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
  if (window.innerWidth < MIN_WIDTH) return null;
  const block = blockFor(pointer.phrase);
  const panel = block?.closest('[data-coach-dock]')?.getBoundingClientRect();
  const to = targetRect(pointer);
  if (!block || !panel || !to || !to.width || !to.height) return null;
  const from = block.getBoundingClientRect();
  const y = from.top + Math.min(16, from.height / 2);
  // العبارة خارج الجزء الظاهر من الرسالة بعد التمرير.
  if (y < panel.top || y > panel.bottom) return null;

  // يخرج الخيط من جهة العبارة الأقرب إلى الهدف وينتهي عند طرفه المقابل.
  const toRight = to.left + to.width / 2 > from.left + from.width / 2;
  const start = { x: toRight ? from.right + 4 : from.left - 4, y };
  const end = {
    x: toRight ? to.left - 6 : to.right + 6,
    y: pointer.target === 'output' ? to.top + Math.min(24, to.height / 2)
      : pointer.target === 'editor' ? to.top + Math.min(to.height / 2, 140) : to.top + to.height / 2,
  };
  const bend = Math.max(28, Math.abs(end.x - start.x) * 0.5) * (toRight ? 1 : -1);
  const round = (value: number) => Math.round(value);
  return {
    path: `M ${round(start.x)} ${round(start.y)} C ${round(start.x + bend)} ${round(start.y)}, ${round(end.x - bend)} ${round(end.y)}, ${round(end.x)} ${round(end.y)}`,
    end: { x: round(end.x), y: round(end.y) },
    frame: { x: round(to.left) - 4, y: round(to.top) - 4, width: round(to.width) + 8, height: round(to.height) + 8 },
  };
}

/**
 * خيط مضيء من العبارة إلى الجزء الذي تقصده. خيط واحد في كل لحظة حتى لا تتشابك:
 * يتقدم مع ظهور الشرح، ثم يعيد الطالب أي خيط بالمرور على عبارته أو لمسها.
 */
export function TeacherThreads({ pointers, hidden }: { pointers: LessonPointer[]; hidden: boolean }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const shownAt = useRef(0);

  useEffect(() => {
    setIndex(0);
    setPicked(null);
    setThread(null);
    shownAt.current = 0;
  }, [pointers]);

  const active = picked ?? index;

  useEffect(() => {
    if (hidden || pointers.length === 0) {
      setThread(null);
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const current = pointers[active];
      const next = current ? measure(current) : null;
      setThread((previous) => (previous?.path === next?.path && previous?.frame.width === next?.frame.width ? previous : next));
      if (next && !shownAt.current) shownAt.current = now;
      // لا ننتقل قبل أن تظهر العبارة التالية فعلاً.
      const following = pointers[index + 1];
      if (picked === null && following && shownAt.current && now - shownAt.current >= STEP_MS && blockFor(following.phrase)) {
        shownAt.current = 0;
        setIndex(index + 1);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pointers, hidden, active, index, picked]);

  useEffect(() => {
    if (pointers.length === 0) return;
    const pick = (event: Event) => {
      const block = (event.target as Element | null)?.closest?.('[data-coach-dock] .teacher-message :is(p, li)');
      const found = block ? pointers.findIndex((pointer) => block.textContent?.includes(pointer.phrase)) : -1;
      if (found >= 0) setPicked(found);
    };
    document.addEventListener('pointerover', pick);
    document.addEventListener('click', pick);
    return () => {
      document.removeEventListener('pointerover', pick);
      document.removeEventListener('click', pick);
    };
  }, [pointers]);

  // تعليم العبارة التي يخرج منها الخيط.
  useEffect(() => {
    const block = thread && pointers[active] ? blockFor(pointers[active].phrase) : undefined;
    block?.setAttribute('data-thread-source', 'true');
    return () => block?.removeAttribute('data-thread-source');
  }, [thread, pointers, active]);

  if (!thread) return null;
  return (
    <svg className="teacher-threads" aria-hidden="true">
      {/* المفتاح يعيد رسم الخيط عند الانتقال إلى عبارة جديدة. */}
      <g key={active}>
        <rect className="teacher-thread-frame" {...thread.frame} rx="10" />
        <path className="teacher-thread-glow" d={thread.path} pathLength={1} />
        <path className="teacher-thread-line" d={thread.path} pathLength={1} />
        <path className="teacher-thread-spark" d={thread.path} pathLength={1} />
        <circle className="teacher-thread-ring" cx={thread.end.x} cy={thread.end.y} r="5" />
        <circle className="teacher-thread-dot" cx={thread.end.x} cy={thread.end.y} r="4" />
      </g>
    </svg>
  );
}
