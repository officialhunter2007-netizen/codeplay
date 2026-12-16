import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startSessionReplay } from './SessionReplay';

const rrweb = vi.hoisted(() => ({
  record: vi.fn(),
}));

vi.mock('rrweb', () => ({
  record: rrweb.record,
}));

describe('SessionReplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    rrweb.record.mockReset();
    rrweb.record.mockReturnValue(vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('records DOM mutations in batches without rasterizing the page', async () => {
    const upload = vi.fn(async () => undefined);
    const onUploadError = vi.fn();
    const handle = startSessionReplay({ upload, onUploadError });
    const options = rrweb.record.mock.calls[0]?.[0] as {
      emit: (event: { type: number; timestamp: number }) => void;
      recordCanvas: boolean;
      maskInputOptions: Record<string, boolean>;
      sampling: Record<string, unknown>;
    };

    expect(options.recordCanvas).toBe(false);
    expect(options.maskInputOptions).toEqual({ password: true });
    expect(options.sampling).toMatchObject({ mousemove: 30, scroll: 50, input: 'all' });
    expect(upload).not.toHaveBeenCalled();

    options.emit({ type: 2, timestamp: 1_000 });
    options.emit({ type: 3, timestamp: 1_050 });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenLastCalledWith([
      { type: 2, timestamp: 1_000 },
      { type: 3, timestamp: 1_050 },
    ]);

    options.emit({ type: 3, timestamp: 3_100 });
    handle.stop();
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenLastCalledWith([{ type: 3, timestamp: 3_100 }]);
    expect(onUploadError).not.toHaveBeenCalled();
  });
});
