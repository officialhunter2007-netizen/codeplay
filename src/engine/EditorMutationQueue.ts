export type MutationTask = () => void | Promise<void>;

interface PendingMutation {
  task: MutationTask;
  resolve: () => void;
  reject: (error: unknown) => void;
}

/** Serializes teacher edits and never applies them while the student is typing. */
export class EditorMutationQueue {
  private pending: PendingMutation[] = [];
  private lastStudentEdit = Number.NEGATIVE_INFINITY;
  private timer?: ReturnType<typeof setTimeout>;
  private running = false;
  private destroyed = false;

  constructor(private readonly idleMs = 800) {}

  notifyStudentEdit(): void {
    this.lastStudentEdit = Date.now();
    this.schedule();
  }

  run(task: MutationTask): Promise<void> {
    if (this.destroyed) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      this.pending.push({ task, resolve, reject });
      this.schedule();
    });
  }

  destroy(): void {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    this.pending = [];
  }

  private schedule(): void {
    if (this.destroyed || this.running || this.pending.length === 0) return;
    if (this.timer) clearTimeout(this.timer);
    const wait = Math.max(0, this.idleMs - (Date.now() - this.lastStudentEdit));
    this.timer = setTimeout(() => void this.pump(), wait);
  }

  private async pump(): Promise<void> {
    if (this.destroyed || this.running || this.pending.length === 0) return;
    const remaining = this.idleMs - (Date.now() - this.lastStudentEdit);
    if (remaining > 0) {
      this.schedule();
      return;
    }
    const next = this.pending.shift();
    if (!next) return;
    this.running = true;
    try {
      await next.task();
      next.resolve();
    } catch (error) {
      next.reject(error);
    } finally {
      this.running = false;
      if (!this.destroyed) this.schedule();
    }
  }
}
