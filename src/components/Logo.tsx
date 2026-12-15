import { appConfig } from '../config';

export default function Logo({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <div className={`brand-logo ${inverse ? 'is-inverse' : ''}`} role="img" aria-label={appConfig.name}>
      <span className="brand-mark" aria-hidden="true">
        <span>&lt;</span><i /><span>/&gt;</span>
      </span>
      {!compact && <span className="brand-word" dir="ltr">{appConfig.name}<b>.</b></span>}
    </div>
  );
}
