import { useEffect, useRef, useState } from 'react';
import { createEmblemScene } from './emblemScene';
import '../styles/portal-theme.css';

/** شعار جامعة مجسّم يُسحب ليدور. إن تعذّر WebGL ظهرت الصورة كما هي. */
export default function Emblem3D({ src, alt }: { src: string; alt: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    const image = new Image();
    image.onload = () => {
      try {
        dispose = createEmblemScene(host.current!, image, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        setFlat(true);
      }
    };
    image.src = src;
    return () => {
      image.onload = null;
      dispose?.();
    };
  }, [src]);

  return (
    <div ref={host} className="emblem" role="img" aria-label={alt}>
      {flat && <img src={src} alt="" />}
    </div>
  );
}
