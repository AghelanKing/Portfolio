/**
 * Tiny shared signal: the time (performance.now, ms) of the latest scroll movement.
 * Written by the single Lenis / ScrollTrigger loop in SmoothScroll, read once per frame by the
 * 3D scene to blend autonomous idle motion in and out. No state, no timers, no extra loop.
 */
export const scrollActivity = { last: -1e9 };

export function markScrollActivity() {
  scrollActivity.last = performance.now();
}
