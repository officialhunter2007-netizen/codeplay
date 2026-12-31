/**
 * السطر الطويل: يتمدد المحرر أولاً على حساب لوحة النتيجة إلى حد معقول،
 * فإن لم يكفِ صغُر خط الكود تلقائياً، وبعد الحد الأدنى يلتف السطر.
 */

/** أقل ما يبقى للوحة النتيجة: بالبكسل، وكنسبة من مجموع اللوحتين. */
const OUTPUT_MIN_PX = 260;
const OUTPUT_MIN_SHARE = 0.28;
const MIN_FONT_PX = 12;
const MIN_FONT_SCALE = 0.82;

export function longestLine(code: string): number {
  return code.split('\n').reduce((longest, line) => {
    // تعليق الخانة العربي يظهر زراً قصيراً، فلا يُحسب طوله.
    const shown = line.replace(/(\/\/|#)(?=.*[\u0621-\u064A])[^"]*$/, ' '.repeat(16));
    return Math.max(longest, shown.trimEnd().length);
  }, 0);
}

export function editorWidth(needed: number, natural: number, output: number): number {
  const total = natural + output;
  const max = total - Math.max(OUTPUT_MIN_PX, total * OUTPUT_MIN_SHARE);
  return Math.round(Math.max(natural, Math.min(needed, max)));
}

/** حجم الخط الذي يتسع به السطر في المساحة المتاحة للنص. */
export function fontSize(base: number, room: number, textWidthAtBase: number): number {
  if (textWidthAtBase <= room || room <= 0) return base;
  const min = Math.min(base, Math.max(MIN_FONT_PX, base * MIN_FONT_SCALE));
  return Math.max(min, Math.floor((base * room / textWidthAtBase) * 4) / 4);
}

export function fitEditor(host: HTMLElement, code: string, charWidthPerPx: number): void {
  const editor = host.querySelector<HTMLElement>('.cm-editor');
  const panel = host.closest<HTMLElement>('.editor-panel');
  const workspace = panel?.parentElement;
  if (!editor) return;

  // نقيس دائماً من التخطيط الأصلي حتى لا تتراكم التعديلات.
  host.style.removeProperty('--font-code-size');
  workspace?.style.removeProperty('grid-template-columns');

  const base = parseFloat(getComputedStyle(editor).fontSize);
  if (!base || !charWidthPerPx) return;
  const gutter = editor.querySelector<HTMLElement>('.cm-gutters')?.offsetWidth ?? 40;
  const chrome = gutter + 48; // حواشي السطر وشريط التمرير
  const text = longestLine(code) * charWidthPerPx * base;

  const output = workspace?.querySelector<HTMLElement>(':scope > .output-stack');
  const teacher = workspace?.querySelector<HTMLElement>(':scope > .teacher-layer');
  const desktop = window.matchMedia?.('(min-width: 1024px)').matches;
  if (desktop && panel && workspace && output && teacher && !workspace.querySelector('.showcase.is-split')) {
    const natural = panel.offsetWidth;
    const width = editorWidth(text + chrome, natural, output.offsetWidth);
    if (width > natural) {
      workspace.style.gridTemplateColumns = `minmax(0, 1fr) ${width}px ${teacher.offsetWidth}px`;
    }
  }

  const size = fontSize(base, editor.clientWidth - chrome, text);
  if (size < base) host.style.setProperty('--font-code-size', `${size}px`);
}
