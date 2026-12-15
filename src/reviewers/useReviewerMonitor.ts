import { useEffect } from 'react';
import { logEvent } from '../engine/telemetry';
import { engagementSlice } from './monitorActivity';
import type { ReviewerUser } from './storageScope';

interface SceneContext {
  scene?: string;
  challenge?: string;
}

function monitorContext(): { page: string; scene: string; challenge: string } {
  const context = (window as Window & { __CODEPLAY_CONTEXT__?: SceneContext }).__CODEPLAY_CONTEXT__ ?? {};
  const page = window.location.hash.replace(/^#/, '') || 'home';
  return {
    page,
    scene: typeof context.scene === 'string' ? context.scene.slice(0, 80) : '',
    challenge: typeof context.challenge === 'string' ? context.challenge.slice(0, 80) : '',
  };
}

/**
 * Produces a timestamped activity timeline for QA reviewers. It records
 * engagement signals, not screen pixels or raw learner code.
 */
export function useReviewerMonitor(user: ReviewerUser | null): void {
  useEffect(() => {
    if (!user || user.guest || user.role !== 'reviewer') return;
    let lastActivity = Date.now();
    let lastTick = Date.now();
    let interactedSinceTick = false;
    const markActivity = () => {
      lastActivity = Date.now();
      interactedSinceTick = true;
    };

    const context = monitorContext();
    logEvent('reviewer.session_start', {
      reviewer: user.id,
      page: context.page,
      scene: context.scene,
      challenge: context.challenge,
      visible: document.visibilityState === 'visible',
      focused: document.hasFocus(),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });

    const emitHeartbeat = (forceHidden?: boolean) => {
      const now = Date.now();
      const hidden = forceHidden ?? (document.visibilityState === 'hidden' || !document.hasFocus());
      const elapsed = Math.max(0, Math.min(hidden ? 3_600 : 300, Math.round((now - lastTick) / 1_000)));
      lastTick = now;
      if (elapsed <= 0) return;
      const interacted = interactedSinceTick;
      interactedSinceTick = false;
      const current = monitorContext();
      const idleFor = Math.round((now - lastActivity) / 1_000);
      const slice = engagementSlice(elapsed, hidden, interacted);
      logEvent('reviewer.heartbeat', {
        reviewer: user.id,
        page: current.page,
        scene: current.scene,
        challenge: current.challenge,
        visible: !hidden,
        focused: document.hasFocus(),
        idleSeconds: Math.min(86_400, idleFor),
        idleWindowSeconds: slice.idleWindowSeconds,
        activeSeconds: slice.activeSeconds,
        hiddenSeconds: slice.hiddenSeconds,
      });
    };

    const onVisibility = () => {
      // Close the interval that ended now under its previous state, then start
      // a new interval. Returning from a suspended tab no longer loses time.
      emitHeartbeat(document.visibilityState === 'hidden' ? false : true);
      if (document.visibilityState === 'visible') lastActivity = Date.now();
      lastTick = Date.now();
    };
    const onFocus = () => { emitHeartbeat(true); lastActivity = Date.now(); lastTick = Date.now(); };
    const onBlur = () => { emitHeartbeat(false); lastTick = Date.now(); };

    const heartbeat = window.setInterval(() => emitHeartbeat(), 15_000);

    document.addEventListener('pointerdown', markActivity, { passive: true });
    document.addEventListener('pointermove', markActivity, { passive: true });
    document.addEventListener('keydown', markActivity);
    document.addEventListener('scroll', markActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('pointerdown', markActivity);
      document.removeEventListener('pointermove', markActivity);
      document.removeEventListener('keydown', markActivity);
      document.removeEventListener('scroll', markActivity);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      emitHeartbeat();
    };
  }, [user]);
}
