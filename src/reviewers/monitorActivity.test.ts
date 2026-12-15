import { describe, expect, it } from 'vitest';
import { engagementSlice } from './monitorActivity';

describe('reviewer engagement accounting', () => {
  it('counts an interval as work only when the reviewer interacted during it', () => {
    expect(engagementSlice(15, false, true)).toEqual({ activeSeconds: 15, idleWindowSeconds: 0, hiddenSeconds: 0 });
    expect(engagementSlice(15, false, false)).toEqual({ activeSeconds: 0, idleWindowSeconds: 15, hiddenSeconds: 0 });
    expect(engagementSlice(60, false, false)).toEqual({ activeSeconds: 0, idleWindowSeconds: 60, hiddenSeconds: 0 });
  });

  it('never counts hidden or suspended time as reviewer work', () => {
    expect(engagementSlice(240, true, true)).toEqual({ activeSeconds: 0, idleWindowSeconds: 0, hiddenSeconds: 240 });
    expect(engagementSlice(0, false, true)).toEqual({ activeSeconds: 0, idleWindowSeconds: 0, hiddenSeconds: 0 });
  });
});
