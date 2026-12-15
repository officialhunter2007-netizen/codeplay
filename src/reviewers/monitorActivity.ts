export interface EngagementSlice {
  activeSeconds: number;
  idleWindowSeconds: number;
  hiddenSeconds: number;
}

/**
 * A tracked interval counts as work only when the reviewer interacted with the
 * interface during that interval. Hidden time and untouched intervals never
 * inflate the active-work duration.
 */
export function engagementSlice(elapsedSeconds: number, hidden: boolean, interacted: boolean): EngagementSlice {
  const elapsed = Math.max(0, elapsedSeconds);
  if (hidden) return { activeSeconds: 0, idleWindowSeconds: 0, hiddenSeconds: elapsed };
  return interacted
    ? { activeSeconds: elapsed, idleWindowSeconds: 0, hiddenSeconds: 0 }
    : { activeSeconds: 0, idleWindowSeconds: elapsed, hiddenSeconds: 0 };
}
