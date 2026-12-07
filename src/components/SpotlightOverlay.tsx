import { useEffect, useId, useState } from 'react';
import type { SpotlightTarget } from '../types/scene';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function SpotlightOverlay({ target, mode = 'explain' }: { target: SpotlightTarget | null; mode?: 'explain' | 'act' }) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [coachRect, setCoachRect] = useState<Rect | null>(null);
  const maskId = useId().replace(/:/g, '');

  useEffect(() => {
    if (!target) {
      setRect(null);
      setCoachRect(null);
      return;
    }
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = document.querySelector(`[data-spotlight="${target}"]`);
        if (!element) {
          setRect(null);
          return;
        }
        const bounds = element.getBoundingClientRect();
        const padding = target === 'editor' ? 5 : 8;
        setRect({
          x: Math.max(6, bounds.left - padding),
          y: Math.max(6, bounds.top - padding),
          width: Math.min(window.innerWidth - 12, bounds.width + padding * 2),
          height: Math.min(window.innerHeight - 12, bounds.height + padding * 2),
        });
        const coach = document.querySelector('[data-coach-dock]');
        const coachBounds = coach?.getBoundingClientRect();
        setCoachRect(coachBounds && coachBounds.width > 0 && coachBounds.height > 0 ? {
          x: Math.max(4, coachBounds.left - 4),
          y: Math.max(4, coachBounds.top - 4),
          width: Math.min(window.innerWidth - 8, coachBounds.width + 8),
          height: Math.min(window.innerHeight - 8, coachBounds.height + 8),
        } : null);
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const observer = new ResizeObserver(update);
    const element = document.querySelector(`[data-spotlight="${target}"]`);
    const coachElement = document.querySelector('[data-coach-dock]');
    if (element) observer.observe(element);
    if (coachElement) observer.observe(coachElement);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      observer.disconnect();
    };
  }, [target]);

  if (!target || !rect) return null;
  const radius = target === 'editor' ? 15 : 12;
  const targetCenterX = rect.x + rect.width / 2;
  const targetEndY = rect.y + rect.height / 2;
  const coach = document.querySelector('[data-coach-dock]')?.getBoundingClientRect();
  const start = coach ? [
    { x: coach.left, y: Math.min(coach.bottom - 12, Math.max(coach.top + 12, targetEndY)) },
    { x: coach.right, y: Math.min(coach.bottom - 12, Math.max(coach.top + 12, targetEndY)) },
    { x: Math.min(coach.right - 12, Math.max(coach.left + 12, targetCenterX)), y: coach.top },
    { x: Math.min(coach.right - 12, Math.max(coach.left + 12, targetCenterX)), y: coach.bottom },
  ].sort((a, b) => (a.x - targetCenterX) ** 2 + (a.y - targetEndY) ** 2 - ((b.x - targetCenterX) ** 2 + (b.y - targetEndY) ** 2))[0]
    : { x: 95, y: window.innerHeight - 92 };
  const bend = Math.max(25, Math.min(window.innerWidth - 25, start.x + (targetCenterX - start.x) * 0.45));
  const curve = `M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${targetEndY}, ${targetCenterX} ${targetEndY}`;

  return (
    <div className={`spotlight-overlay is-${mode}`} aria-hidden="true">
      <svg width="100%" height="100%" preserveAspectRatio="none">
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} rx={radius} fill="black" />
            {coachRect && <rect data-spotlight-coach-window="true" x={coachRect.x} y={coachRect.y} width={coachRect.width} height={coachRect.height} rx="14" fill="black" />}
          </mask>
          <linearGradient id={`${maskId}-line`} x1="0" y1="1" x2="1" y2="0">
            <stop style={{ stopColor: 'var(--info)' }} stopOpacity=".2" />
            <stop offset="1" style={{ stopColor: 'var(--highlight)' }} stopOpacity=".9" />
          </linearGradient>
        </defs>
        {mode === 'explain' && <rect width="100%" height="100%" style={{ fill: 'var(--overlay)' }} mask={`url(#${maskId})`} />}
        <rect className="spotlight-frame" x={rect.x} y={rect.y} width={rect.width} height={rect.height} rx={radius} fill="none" style={{ stroke: 'var(--highlight)' }} strokeWidth="2.5" />
        <path className="spotlight-pointer" d={curve} fill="none" stroke={`url(#${maskId}-line)`} strokeWidth="2" strokeLinecap="round" strokeDasharray="5 8" />
        <circle cx={targetCenterX} cy={targetEndY} r="4" style={{ fill: 'var(--highlight)' }} />
      </svg>
    </div>
  );
}
