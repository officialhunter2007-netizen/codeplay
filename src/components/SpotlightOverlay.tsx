import { useEffect, useId, useState } from 'react';
import type { SpotlightTarget } from '../types/scene';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

function sameRect(previous: Rect | null, next: Rect | null): boolean {
  return previous === next || Boolean(previous && next
    && previous.x === next.x
    && previous.y === next.y
    && previous.width === next.width
    && previous.height === next.height);
}

const measuredElementSelector = '[data-spotlight], [data-teacher-anchor="true"], .cm-teacher-highlight, [data-coach-dock], [data-coach-message]';
const unavailableElementSelector = '[hidden], [aria-hidden="true"], [data-hidden="true"], [data-compact="true"], .hidden, .is-hidden, .is-collapsed, .compact, .is-compact';

function isValidRect(rect: Rect): boolean {
  return [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)
    && rect.width > 0 && rect.height > 0;
}

function constrainToViewport(rect: Rect, margin: number): Rect | null {
  const left = Math.max(margin, rect.x);
  const top = Math.max(margin, rect.y);
  const right = Math.min(window.innerWidth - margin, rect.x + rect.width);
  const bottom = Math.min(window.innerHeight - margin, rect.y + rect.height);
  const constrained = { x: left, y: top, width: right - left, height: bottom - top };
  return isValidRect(constrained) ? constrained : null;
}

function isMeasurableElement(element: Element): boolean {
  if (!element.isConnected || element.closest(unavailableElementSelector)) return false;
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden'
    && style.visibility !== 'collapse' && style.opacity !== '0';
}

function selectElement(selector: string): Element | null {
  const elements = Array.from(document.querySelectorAll(selector));
  for (const element of elements) {
    if (!isMeasurableElement(element)) continue;
    const bounds = element.getBoundingClientRect();
    if ([bounds.left, bounds.top, bounds.width, bounds.height].every(Number.isFinite)
      && bounds.width > 0 && bounds.height > 0) return element;
  }
  return null;
}

function measureElement(element: Element | null, padding = 0, constrain = false): Rect | null {
  if (!element || !isMeasurableElement(element)) return null;
  const bounds = element.getBoundingClientRect();
  if (![bounds.left, bounds.top, bounds.width, bounds.height].every(Number.isFinite)
    || bounds.width <= 0 || bounds.height <= 0
    || bounds.left + bounds.width <= 0 || bounds.top + bounds.height <= 0
    || bounds.left >= window.innerWidth || bounds.top >= window.innerHeight) return null;
  const rect = {
    x: bounds.left - padding,
    y: bounds.top - padding,
    width: bounds.width + padding * 2,
    height: bounds.height + padding * 2,
  };
  if (!isValidRect(rect)) return null;
  return constrain ? constrainToViewport(rect, 6) : rect;
}

function pointOnRectEdge(rect: Rect, from: Point): Point {
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const delta = { x: from.x - center.x, y: from.y - center.y };
  if (delta.x === 0 && delta.y === 0) return center;
  const horizontalScale = delta.x === 0 ? Number.POSITIVE_INFINITY : rect.width / (2 * Math.abs(delta.x));
  const verticalScale = delta.y === 0 ? Number.POSITIVE_INFINITY : rect.height / (2 * Math.abs(delta.y));
  const scale = Math.min(horizontalScale, verticalScale);
  return { x: center.x + delta.x * scale, y: center.y + delta.y * scale };
}

export default function SpotlightOverlay({ target, mode = 'explain' }: { target: SpotlightTarget | null; mode?: 'explain' | 'act' }) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [anchorRect, setAnchorRect] = useState<Rect | null>(null);
  const [coachRect, setCoachRect] = useState<Rect | null>(null);
  const [coachMessageRect, setCoachMessageRect] = useState<Rect | null>(null);
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const maskId = useId().replace(/:/g, '');

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(media.matches);
    updatePreference();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', updatePreference);
      return () => media.removeEventListener('change', updatePreference);
    }
    media.addListener(updatePreference);
    return () => media.removeListener(updatePreference);
  }, []);

  useEffect(() => {
    let active = true;
    let frame: number | null = null;
    const observedElements = new Set<Element>();
    const resizeObserver = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => scheduleUpdate())
      : null;
    const mutationObserver = typeof MutationObserver === 'function'
      ? new MutationObserver((mutations) => {
          const relevant = mutations.some((mutation) => {
            if (mutation.type === 'attributes') {
              if (mutation.attributeName?.startsWith('data-')) return true;
              const element = mutation.target as Element;
              return element.matches(measuredElementSelector) || element.matches(unavailableElementSelector);
            }
            const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
            return nodes.some((node) => node instanceof Element
              && (node.matches(measuredElementSelector) || Boolean(node.querySelector(measuredElementSelector))));
          });
          if (relevant) scheduleUpdate();
        })
      : null;

    const syncObservedElements = (elements: Array<Element | null>) => {
      if (!resizeObserver) return;
      const nextElements = new Set(elements.filter((element): element is Element => Boolean(element)));
      for (const element of observedElements) {
        if (!nextElements.has(element)) {
          resizeObserver.unobserve(element);
          observedElements.delete(element);
        }
      }
      for (const element of nextElements) {
        if (!observedElements.has(element)) {
          resizeObserver.observe(element);
          observedElements.add(element);
        }
      }
    };

    const update = () => {
      if (!active) return;
      const targetElement = target ? selectElement(`[data-spotlight="${target}"]`) : null;
      const anchorElement = selectElement('[data-teacher-anchor="true"]');
      const coachDockElement = selectElement('[data-coach-dock]');
      const coachMessageElement = selectElement('[data-coach-message]');
      syncObservedElements([targetElement, anchorElement, coachDockElement, coachMessageElement]);

      const nextRect = measureElement(targetElement, target === 'editor' ? 5 : 8, true);
      const nextAnchorRect = measureElement(anchorElement);
      const nextCoachRect = measureElement(coachDockElement, 4);
      const constrainedCoachRect = nextCoachRect ? constrainToViewport(nextCoachRect, 4) : null;
      const nextCoachMessageRect = measureElement(coachMessageElement);
      setRect((previous) => sameRect(previous, nextRect) ? previous : nextRect);
      setAnchorRect((previous) => sameRect(previous, nextAnchorRect) ? previous : nextAnchorRect);
      setCoachRect((previous) => sameRect(previous, constrainedCoachRect) ? previous : constrainedCoachRect);
      setCoachMessageRect((previous) => sameRect(previous, nextCoachMessageRect) ? previous : nextCoachMessageRect);
    };

    function scheduleUpdate() {
      if (!active || frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        update();
      });
    }

    scheduleUpdate();
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, true);
    mutationObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'data-hidden', 'data-compact', 'data-coach-message', 'data-spotlight', 'data-teacher-anchor'],
      childList: true,
      subtree: true,
    });
    return () => {
      active = false;
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, true);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      observedElements.clear();
    };
  }, [target]);

  const spotlightRect = target ? rect : null;
  const usesTeacherAnchor = Boolean(anchorRect && (!target || target === 'editor'));
  const pointerTargetRect = usesTeacherAnchor ? anchorRect : spotlightRect;
  const connectorCoachRect = coachMessageRect ?? (spotlightRect ? coachRect : null);
  const canDrawPointer = Boolean(pointerTargetRect && connectorCoachRect);
  if (!spotlightRect && !canDrawPointer) return null;

  let curve: string | null = null;
  let pointerEnd: Point | null = null;
  if (pointerTargetRect && connectorCoachRect) {
    const targetCenterX = pointerTargetRect.x + pointerTargetRect.width / 2;
    const targetEndY = pointerTargetRect.y + pointerTargetRect.height / 2;
    const start = [
      { x: connectorCoachRect.x, y: Math.min(connectorCoachRect.y + connectorCoachRect.height - 12, Math.max(connectorCoachRect.y + 12, targetEndY)) },
      { x: connectorCoachRect.x + connectorCoachRect.width, y: Math.min(connectorCoachRect.y + connectorCoachRect.height - 12, Math.max(connectorCoachRect.y + 12, targetEndY)) },
      { x: Math.min(connectorCoachRect.x + connectorCoachRect.width - 12, Math.max(connectorCoachRect.x + 12, targetCenterX)), y: connectorCoachRect.y },
      { x: Math.min(connectorCoachRect.x + connectorCoachRect.width - 12, Math.max(connectorCoachRect.x + 12, targetCenterX)), y: connectorCoachRect.y + connectorCoachRect.height },
    ].sort((a, b) => (a.x - targetCenterX) ** 2 + (a.y - targetEndY) ** 2 - ((b.x - targetCenterX) ** 2 + (b.y - targetEndY) ** 2))[0];
    pointerEnd = usesTeacherAnchor ? pointOnRectEdge(pointerTargetRect, start) : { x: targetCenterX, y: targetEndY };
    const bend = Math.max(25, Math.min(window.innerWidth - 25, start.x + (pointerEnd.x - start.x) * 0.45));
    curve = `M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${pointerEnd.y}, ${pointerEnd.x} ${pointerEnd.y}`;
  }

  const radius = target === 'editor' ? 15 : 12;
  return (
    <div className={`spotlight-overlay is-${mode}`} aria-hidden="true" style={{ pointerEvents: 'none' }}>
      <svg width="100%" height="100%" preserveAspectRatio="none" style={{ pointerEvents: 'none' }}>
        <defs>
          {spotlightRect && (
            <mask id={maskId}>
              <rect width="100%" height="100%" fill="white" />
              <rect x={spotlightRect.x} y={spotlightRect.y} width={spotlightRect.width} height={spotlightRect.height} rx={radius} fill="black" />
              {coachRect && <rect data-spotlight-coach-window="true" x={coachRect.x} y={coachRect.y} width={coachRect.width} height={coachRect.height} rx="14" fill="black" />}
            </mask>
          )}
          <linearGradient id={`${maskId}-line`} x1="0" y1="1" x2="1" y2="0">
            <stop style={{ stopColor: 'var(--info)' }} stopOpacity=".2" />
            <stop offset="1" style={{ stopColor: 'var(--highlight)' }} stopOpacity=".9" />
          </linearGradient>
        </defs>
        {mode === 'explain' && spotlightRect && <rect width="100%" height="100%" style={{ fill: 'var(--overlay)' }} mask={`url(#${maskId})`} />}
        {spotlightRect && <rect className="spotlight-frame" x={spotlightRect.x} y={spotlightRect.y} width={spotlightRect.width} height={spotlightRect.height} rx={radius} fill="none" style={{ stroke: 'var(--highlight)', animation: reducedMotion ? 'none' : undefined }} strokeWidth="2.5" />}
        {curve && <path className="spotlight-pointer" data-teacher-connector={usesTeacherAnchor ? 'true' : undefined} d={curve} fill="none" stroke={`url(#${maskId}-line)`} strokeWidth="2" strokeLinecap="round" strokeDasharray="5 8" style={{ pointerEvents: 'none', animation: reducedMotion ? 'none' : undefined }} />}
      </svg>
    </div>
  );
}
