export class WorkQueue {
  private active = 0;
  private readonly waiting: Array<() => void> = [];
  private completed = 0;

  constructor(private readonly concurrency = 2, private readonly maxWaiting = 20) {}

  get stats() {
    return { active: this.active, waiting: this.waiting.length, completed: this.completed };
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.active >= this.concurrency) {
      if (this.waiting.length >= this.maxWaiting) throw new Error('queue_full');
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.active += 1;
    try {
      return await work();
    } finally {
      this.active -= 1;
      this.completed += 1;
      this.waiting.shift()?.();
    }
  }
}
