/** مؤشر المعلم في المحرر، كمؤشر زميل في VS Code: شرطة رفيعة وفوقها اسمه. */
export interface Point { x: number; y: number }

export const HAND_TIMING = { arrive: 320, leave: 400 } as const;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export class TeacherHand {
  private root: HTMLDivElement | null = null;
  private visit = 0;

  private place({ x, y }: Point) {
    if (this.root) this.root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  private mount(start: Point): HTMLDivElement {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'teacher-hand';
    root.setAttribute('data-testid', 'teacher-hand');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<span class="teacher-hand-caret"></span><span class="teacher-hand-tag">عمرو</span>';
    document.body.appendChild(root);
    this.root = root;
    this.place(start);
    return root;
  }

  /** يظهر في موضع التعديل، أو ينزلق إليه بهدوء إن كان ظاهراً. */
  async point(target: Point): Promise<void> {
    this.visit += 1;
    const root = this.mount(target);
    root.classList.remove('is-typing', 'is-leaving');
    root.classList.add('is-moving');
    this.place(target);
    await wait(HAND_TIMING.arrive);
    root.classList.remove('is-moving');
    root.classList.add('is-typing');
  }

  /** يلازم موضع الكتابة حرفاً حرفاً. */
  follow(target: Point) {
    this.place(target);
  }

  async leave(): Promise<void> {
    const root = this.root;
    if (!root) return;
    const visit = ++this.visit;
    root.classList.remove('is-typing', 'is-moving');
    root.classList.add('is-leaving');
    await wait(HAND_TIMING.leave);
    // تعديل جديد بدأ أثناء الاختفاء: يبقى المؤشر.
    if (visit === this.visit) this.destroy();
  }

  destroy() {
    this.visit += 1;
    this.root?.remove();
    this.root = null;
  }
}
