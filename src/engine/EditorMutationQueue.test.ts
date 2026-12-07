import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorMutationQueue } from './EditorMutationQueue';

describe('EditorMutationQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
  });
  afterEach(() => vi.useRealTimers());

  it('does not overwrite student code while typing', async () => {
    const queue = new EditorMutationQueue(800);
    const apply = vi.fn();
    queue.notifyStudentEdit();
    const pending = queue.run(apply);
    await vi.advanceTimersByTimeAsync(500);
    queue.notifyStudentEdit();
    await vi.advanceTimersByTimeAsync(799);
    expect(apply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(apply).toHaveBeenCalledOnce();
    queue.destroy();
  });

  it('applies immediately after an idle period and preserves order', async () => {
    vi.useRealTimers();
    const queue = new EditorMutationQueue(20);
    const calls: number[] = [];
    await queue.run(() => { calls.push(1); });
    queue.notifyStudentEdit();
    const second = queue.run(() => { calls.push(2); });
    const third = queue.run(() => { calls.push(3); });
    await new Promise((resolve) => setTimeout(resolve, 45));
    await Promise.all([second, third]);
    expect(calls).toEqual([1, 2, 3]);
    queue.destroy();
  });

  it('allows new edits to win during a long teacher typewriter', async () => {
    const queue = new EditorMutationQueue(800);
    let resolveTeacher: () => void = () => {};
    const first = queue.run(() => new Promise<void>((resolve) => { resolveTeacher = resolve; }));
    await vi.advanceTimersByTimeAsync(0);
    const second = vi.fn();
    queue.notifyStudentEdit();
    const pending = queue.run(second);
    resolveTeacher();
    await first;
    await vi.advanceTimersByTimeAsync(800);
    await pending;
    expect(second).toHaveBeenCalledOnce();
    queue.destroy();
  });
});
