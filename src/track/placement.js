// Where a vehicle sits on the ∞ track: centred between its two bogies, facing along the
// chord between them, standing on the rail tops. Pure maths, shared by every car.

import { RAIL_TOP } from './track-geometry.js';

/**
 * @param {{ pointAt: (u: number) => number[] }} curve
 * @param {number} u     centre of the vehicle, as a share of the loop (any real number, wraps)
 * @param {number} reach half the bogie distance, as a share of the loop
 * @param {number} [top] height of the rail top over the track's centre line (railTop(scale))
 * @returns {{ position: number[], forward: number[], side: number[], up: number[] }}
 *   Model axes: forward = +Z (front), side = +X (the train's left), up = +Y.
 */
export function placeOnCurve(curve, u, reach, top = RAIL_TOP) {
  const front = curve.pointAt(u + reach);
  const rear = curve.pointAt(u - reach);
  const forward = normalize([front[0] - rear[0], front[1] - rear[1], front[2] - rear[2]]);
  const side = normalize([forward[2], 0, -forward[0]]);
  const up = normalize([
    forward[1] * side[2] - forward[2] * side[1],
    forward[2] * side[0] - forward[0] * side[2],
    forward[0] * side[1] - forward[1] * side[0],
  ]);
  const position = [(front[0] + rear[0]) / 2, (front[1] + rear[1]) / 2 + top, (front[2] + rear[2]) / 2];
  return { position, forward, side, up };
}

/** A distance along the track as a share of the loop. */
export function arcToU(curve, distance) {
  return distance / curve.length;
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
