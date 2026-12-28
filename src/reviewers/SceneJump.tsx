interface SceneJumpProps {
  labels: string[];
  onJump: (index: number) => void;
}

/** قائمة للمدققين فقط: الانتقال إلى أي مشهد في الدرس. */
export default function SceneJump({ labels, onJump }: SceneJumpProps) {
  return (
    <select
      aria-label="تخطي إلى مشهد"
      value=""
      onChange={(event) => { if (event.target.value) onJump(Number(event.target.value)); }}
      style={{ maxInlineSize: '11rem', padding: '0.35rem 0.5rem', borderRadius: 8, background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)' }}
    >
      <option value="">تخطي إلى مشهد…</option>
      {labels.map((label, index) => <option key={label + index} value={index}>{label}</option>)}
    </select>
  );
}
