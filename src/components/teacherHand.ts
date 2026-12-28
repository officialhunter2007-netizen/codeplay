/** يد المعلم: تنطلق من صورته إلى موضع التعديل، تنقر، تلازم الكتابة، ثم تعود. */
import teacherPortrait from '../assets/teacher-avatar.jpeg';

export interface Point { x: number; y: number }

export const HAND_TIMING = { travel: 850, tap: 260, leave: 520 } as const;

const HAND_SVG = `<svg viewBox="0 0 48 62" width="48" height="62" aria-hidden="true">
<path class="teacher-hand-skin" d="M14 7a4 4 0 0 1 8 0v19c1-3 7-3 8 1c2-2 7-1.500 7.500 2.500c2.500-1.500 6.500 0 6.500 4.500v8c0 7-4 11-5 13H19c-2-5-7-11-13-18c-3-4 1.500-7.500 5-4.500l3 3z"/>
<path class="teacher-hand-crease" d="M22 26v8M30 27v7M37.500 29.500V35"/>
<rect class="teacher-hand-cuff" x="17" y="53" width="24" height="8" rx="3"/>
</svg>`;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** مركز صورة المعلم الظاهرة، وإلا فركن المحرر السفلي. */
function homePoint(editor: DOMRect): Point {
  for (const avatar of document.querySelectorAll('.ramez-avatar')) {
    const box = avatar.getBoundingClientRect();
    if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth) {
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }
  }
  return { x: editor.right - 48, y: editor.bottom - 48 };
}

export class TeacherHand {
  private root: HTMLDivElement | null = null;
  private position: Point = { x: 0, y: 0 };
  private flight = 0;

  private place({ x, y }: Point) {
    this.position = { x, y };
    if (this.root) this.root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  private mount(start: Point): HTMLDivElement {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'teacher-hand';
    root.setAttribute('data-testid', 'teacher-hand');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `<span class="teacher-hand-ripple"></span><span class="teacher-hand-body">${HAND_SVG}<span class="teacher-hand-tag"><img alt="" src="${teacherPortrait}">عمرو</span></span>`;
    document.body.appendChild(root);
    this.root = root;
    this.place(start);
    return root;
  }

  /** حركة على قوس خفيف مع تسارع وتباطؤ، كحركة يد حقيقية. */
  private fly(to: Point, duration: number): Promise<void> {
    const from = this.position;
    const flight = ++this.flight;
    const lift = Math.min(90, Math.hypot(to.x - from.x, to.y - from.y) * 0.22);
    const middle = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - lift };
    const started = performance.now();
    const frame = () => {
      if (flight !== this.flight) return;
      const t = ease(Math.min(1, (performance.now() - started) / duration));
      const u = 1 - t;
      this.place({
        x: u * u * from.x + 2 * u * t * middle.x + t * t * to.x,
        y: u * u * from.y + 2 * u * t * middle.y + t * t * to.y,
      });
      if (t < 1) window.requestAnimationFrame(frame);
    };
    window.requestAnimationFrame(frame);
    return wait(duration).then(() => {
      if (flight === this.flight) this.place(to);
    });
  }

  /** يصل إلى الموضع ثم ينقر عليه. */
  async point(target: Point, editor: DOMRect): Promise<void> {
    const root = this.mount(homePoint(editor));
    root.classList.remove('is-typing', 'is-leaving');
    await this.fly(target, HAND_TIMING.travel);
    root.classList.add('is-tapping');
    await wait(HAND_TIMING.tap);
    root.classList.remove('is-tapping');
    root.classList.add('is-typing');
  }

  /** يلازم موضع الكتابة حرفاً حرفاً. */
  follow(target: Point) {
    if (!this.root) return;
    this.flight += 1;
    this.place(target);
  }

  async leave(editor: DOMRect): Promise<void> {
    const root = this.root;
    if (!root) return;
    root.classList.remove('is-typing', 'is-tapping');
    root.classList.add('is-leaving');
    await this.fly(homePoint(editor), HAND_TIMING.leave);
    // تعديل جديد بدأ أثناء العودة: تبقى اليد.
    if (root.classList.contains('is-leaving')) this.destroy();
  }

  destroy() {
    this.flight += 1;
    this.root?.remove();
    this.root = null;
  }
}
