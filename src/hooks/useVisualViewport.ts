import { useEffect, useRef, useState } from 'react';

export function useVisualViewport(onResize?: (visibleBottom: number) => void) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const callbackRef = useRef(onResize);
  callbackRef.current = onResize;

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const baseline = Math.max(window.innerHeight, viewport.height);
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--app-height', `${viewport.height}px`);
        setKeyboardOpen(viewport.height < baseline * 0.78);
        callbackRef.current?.(viewport.height);
      });
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return keyboardOpen;
}
