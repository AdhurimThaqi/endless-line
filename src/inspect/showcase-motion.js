// Motion in inspect mode, as pure timing curves (the 3D side is in inspect-view.js):
//
//   open   the train lifts off the track and flies to the middle of the screen in a small arc,
//          turning into its side view, while the studio backdrop fades in over the island; the
//          turntable grows in under it as it lands.
//   stay   it turns slowly like on a turntable. Dragging or zooming pauses the turning; it picks
//          up again after a short pause.
//   era    a new train pops onto the turntable.
//   close  the turntable folds away, the train flies back to where it is on the track now and
//          the backdrop fades out.
//
// With "reduce motion" switched on, everything is instant and nothing turns.

export const SHOWCASE = {
  flyInMs: 750,
  flyOutMs: 600,
  swapMs: 420,
  arcLift: 0.12, // height of the flight's arc, × the showcase distance
  spinDegPerSec: 14,
  resumeAfterMs: 2500, // idle time after a gesture before turning resumes
};

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export const easeInOutCubic = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const easeInCubic = (p) => p ** 3;
// Slight overshoot at the end, like something settling into place.
const easeOutBack = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2);

/**
 * Progress of a flight `elapsedMs` after it started.
 * @returns {{ p: number, t: number, done: boolean }} p linear 0…1, t eased (for the path)
 */
export function flight(elapsedMs, durationMs, reducedMotion = false) {
  const p = reducedMotion || durationMs <= 0 ? 1 : clamp01(elapsedMs / durationMs);
  return { p, t: easeInOutCubic(p), done: p === 1 };
}

/** Extra height of the flight path at eased progress t (0 at both ends), × the showcase distance. */
export function arc(t) {
  return SHOWCASE.arcLift * Math.sin(Math.PI * t);
}

/** Backdrop opacity during a flight: covers the island early when opening, uncovers it late when closing. */
export function backdropOpacity(p, direction) {
  return direction === 'in' ? clamp01(p / 0.45) : 1 - clamp01((p - 0.35) / 0.65);
}

/** Turntable size during a flight: grows in as the train lands, folds away before it leaves. */
export function podiumScale(p, direction) {
  return direction === 'in' ? easeOutBack(clamp01((p - 0.55) / 0.45)) : 1 - easeInCubic(clamp01(p / 0.4));
}

/** Size of a newly swapped-in train, `elapsedMs` after the swap. */
export function swapPop(elapsedMs, reducedMotion = false) {
  if (reducedMotion) return 1;
  return Math.max(0.001, easeOutBack(clamp01(elapsedMs / SHOWCASE.swapMs)));
}

/** Turntable yaw to add for a frame of `dtMs`, `idleMs` after the last gesture. */
export function spinStep(dtMs, idleMs, reducedMotion = false) {
  if (reducedMotion || idleMs < SHOWCASE.resumeAfterMs) return 0;
  return (SHOWCASE.spinDegPerSec * Math.min(dtMs, 100)) / 1000; // a stalled frame never jumps
}
