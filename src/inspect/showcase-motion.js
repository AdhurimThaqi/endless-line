// Motion in inspect mode: the train flies in with a half turn, then turns slowly like on a
// turntable. Dragging or zooming pauses the turning; it picks up again after a short pause.
// With "reduce motion" switched on there is neither.

export const SHOWCASE = {
  introMs: 700,
  introTurn: 180, // degrees the train turns while flying in
  introScaleFrom: 0.55,
  spinDegPerSec: 14,
  resumeAfterMs: 2500, // idle time after a gesture before turning resumes
};

const easeOutCubic = (p) => 1 - (1 - p) ** 3;

/** Fly-in at `elapsedMs` after opening: extra yaw (degrees) and scale factor. */
export function introPose(elapsedMs, reducedMotion = false) {
  const p = reducedMotion ? 1 : Math.min(Math.max(elapsedMs / SHOWCASE.introMs, 0), 1);
  const e = easeOutCubic(p);
  return {
    yaw: -SHOWCASE.introTurn * (1 - e),
    scale: SHOWCASE.introScaleFrom + (1 - SHOWCASE.introScaleFrom) * e,
    done: p === 1,
  };
}

/** Turntable yaw to add for a frame of `dtMs`, `idleMs` after the last gesture. */
export function spinStep(dtMs, idleMs, reducedMotion = false) {
  if (reducedMotion || idleMs < SHOWCASE.resumeAfterMs) return 0;
  return (SHOWCASE.spinDegPerSec * Math.min(dtMs, 100)) / 1000; // a stalled frame never jumps
}
