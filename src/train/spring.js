// Critically damped spring: the fastest motion towards a target that never overshoots.
// It always continues from its current value and speed, so an animation can be reversed
// half-way without a jump; that is what keeps fast slider dragging smooth.

// (1 + k) e^(−k) = 0.01 at k ≈ 6.64: the spring is within 1 % of its target after `duration`.
const SETTLE = 6.64;
const MAX_DT = 0.1; // seconds; a long frame (background tab) never makes it jump

/**
 * One exact step of the spring (no integration error, stable for any dt).
 * @param {{ value: number, velocity: number }} s
 * @param {number} target
 * @param {number} duration seconds to get within 1 % of the target
 * @param {number} dt seconds
 * @returns {{ value: number, velocity: number }}
 */
export function stepSpring(s, target, duration, dt) {
  const t = Math.min(Math.max(dt, 0), MAX_DT);
  const omega = SETTLE / duration;
  const c1 = s.value - target;
  const c2 = s.velocity + omega * c1;
  const decay = Math.exp(-omega * t);
  return {
    value: target + (c1 + c2 * t) * decay,
    velocity: (c2 - omega * (c1 + c2 * t)) * decay,
  };
}
