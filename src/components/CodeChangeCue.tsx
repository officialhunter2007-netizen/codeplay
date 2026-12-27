import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import '../styles/code-change-cue.css';

export interface CodeChange {
  phase: 'before' | 'after';
  /** أرقام الأسطر المتغيرة، تبدأ من 1. */
  from: number;
  to: number;
}

export const CHANGE_WARNING_MS = 1600;
export const CHANGE_SETTLE_MS = 3600;

/** أول سطر وآخر سطر يختلفان بين نسختين، في النسخة القديمة وفي الجديدة. */
export function changedLines(before: string, after: string) {
  const a = before.split('\n');
  const b = after.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const span = (length: number) => ({ from: start + 1, to: Math.max(start + 1, length - end) });
  return { before: span(a.length), after: span(b.length) };
}

/** يلفت نظر الطالب قبل أن يبدّل المعلم الكود وبعده. */
export function CodeChangeCue({ change }: { change: CodeChange | null }) {
  const [box, setBox] = useState<{ host: Element; top: number; height: number } | null>(null);

  useEffect(() => {
    if (!change) {
      setBox(null);
      return;
    }
    // ننتظر إطاراً حتى يرسم المحرر الكود الجديد.
    const frame = requestAnimationFrame(() => {
      const host = document.querySelector('.editor-canvas');
      const lines = host?.querySelectorAll('.cm-line');
      const first = lines?.[change.from - 1]?.getBoundingClientRect();
      const last = lines?.[Math.min(change.to, lines.length) - 1]?.getBoundingClientRect();
      if (!host || !first || !last) return;
      setBox({ host, top: first.top - host.getBoundingClientRect().top, height: last.bottom - first.top });
    });
    return () => cancelAnimationFrame(frame);
  }, [change]);

  if (!change || !box) return null;
  return createPortal(
    <div className={`code-change-cue is-${change.phase}`} key={change.phase}>
      <div className="code-change-band" style={{ top: box.top, height: box.height }} />
      <div className="code-change-note" role="status">
        {change.phase === 'before' ? 'انتبه، سيغيّر عمرو الكود' : 'هذا هو الجديد'}
      </div>
    </div>,
    box.host,
  );
}
