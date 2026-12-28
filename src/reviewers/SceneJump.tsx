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
      style={{ maxInlineSize: '11rem', padding: '0.35rem 0.5rem', borderRadius: 8, background: '#111a2e', color: '#e8eefc', border: '1px solid #33415f' }}
    >
      <option value="">تخطي إلى مشهد…</option>
      {labels.map((label, index) => <option key={label + index} value={index}>{label}</option>)}
    </select>
  );
}
