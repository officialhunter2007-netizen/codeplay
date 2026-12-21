import { useRef, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export type SheetState = 'collapsed' | 'peek' | 'expanded';

interface CoachSheetProps {
  state: SheetState;
  onChange: (state: SheetState) => void;
  children: ReactNode;
}

const order: SheetState[] = ['collapsed', 'peek', 'expanded'];

export function CoachSheet({ state, onChange, children }: CoachSheetProps) {
  const startY = useRef<number | null>(null);
  const move = (direction: 1 | -1) => {
    const current = order.indexOf(state);
    const next = order[Math.max(0, Math.min(order.length - 1, current + direction))];
    onChange(next);
  };
  const expanded = state === 'expanded';
  return (
    <>
      {expanded && <button type="button" className="coach-sheet-backdrop" aria-label="طي ورقة عمرو" onClick={() => onChange('peek')} />}
      <div className="coach-sheet-controls">
        <button
          type="button"
          className="coach-sheet-grip"
          aria-label={expanded ? 'طي ورقة عمرو' : 'توسيع ورقة عمرو'}
          aria-expanded={expanded}
          onPointerDown={(event) => { startY.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerUp={(event) => {
            if (startY.current === null) return;
            const delta = event.clientY - startY.current;
            startY.current = null;
            if (delta < -60) onChange('expanded');
            else if (delta > 60) onChange('collapsed');
            else if (delta < -28) move(1);
            else if (delta > 28) move(-1);
          }}
          onPointerCancel={() => { startY.current = null; }}
          onClick={(event) => {
            // Keyboard activation produces a click with detail 0; pointer clicks
            // are handled by the drag gesture above and must not toggle twice.
            if (event.detail === 0) onChange(expanded ? 'peek' : 'expanded');
          }}
        >
          <span aria-hidden="true" />
        </button>
        <button type="button" className="coach-sheet-toggle" onClick={() => onChange(expanded ? 'peek' : 'expanded')}>
          {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
          <span className="coach-sheet-toggle-label" aria-hidden="true">{expanded ? 'طي' : 'وسّع'}</span>
          <span className="sr-only">{expanded ? 'طي ورقة عمرو' : 'توسيع ورقة عمرو'}</span>
        </button>
      </div>
      {children}
    </>
  );
}
