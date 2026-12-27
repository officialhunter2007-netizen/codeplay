import { useRef, type CSSProperties, type PointerEvent } from 'react';
import '../styles/portal-theme.css';

const LAYERS = 14;

/** شعار مجسّم: طبقات متراصة تصنع السماكة، ولمعة تمرّ على الوجه، ويميل مع المؤشر. */
export default function Emblem3D({ src, alt }: { src: string; alt: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    const box = stage.current!.getBoundingClientRect();
    stage.current!.style.setProperty('--tilt-y', `${((event.clientX - box.left) / box.width - 0.5) * 36}deg`);
    stage.current!.style.setProperty('--tilt-x', `${(0.5 - (event.clientY - box.top) / box.height) * 24}deg`);
  };
  const rest = () => {
    stage.current!.style.removeProperty('--tilt-x');
    stage.current!.style.removeProperty('--tilt-y');
  };

  return (
    <div ref={stage} className="emblem" onPointerMove={tilt} onPointerLeave={rest}>
      <span className="emblem__ring" aria-hidden="true" />
      <span className="emblem__ring emblem__ring--inner" aria-hidden="true" />
      <div className="emblem__tilt">
        <div className="emblem__body">
          {Array.from({ length: LAYERS }, (_, index) => (
            <img key={index} className="emblem__side" src={src} alt="" aria-hidden="true" style={{ '--depth': LAYERS - index } as CSSProperties} draggable={false} />
          ))}
          <img className="emblem__face" src={src} alt={alt} draggable={false} />
          <span className="emblem__shine" aria-hidden="true" style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }} />
        </div>
      </div>
      <span className="emblem__floor" aria-hidden="true" />
    </div>
  );
}
