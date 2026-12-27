/** رمز المسار الجامعي على مفترق الطرق: قبعة تخرج مجسّمة، دون شعار أي جامعة. */
export default function GraduationCap3D() {
  return (
    <div className="cap" aria-hidden="true">
      <span className="emblem__ring" />
      <span className="emblem__ring emblem__ring--inner" />
      <svg viewBox="0 0 240 200">
        <path className="cap__base" d="M62 96v46c0 16 26 30 58 30s58-14 58-30V96l-58 28z" />
        <path className="cap__edge" d="M8 72v12l112 54 112-54V72l-112 54z" />
        <path className="cap__top" d="M120 18 232 72 120 126 8 72z" />
        <g className="cap__tassel">
          <path className="cap__cord" d="M120 72 196 98v54" />
          <path className="cap__gold" d="M188 148h16l6 30h-28z" />
        </g>
        <ellipse className="cap__gold" cx="120" cy="72" rx="12" ry="6" />
      </svg>
    </div>
  );
}
