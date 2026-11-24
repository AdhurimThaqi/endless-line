// Inspect mode limits and gestures: pure maths, unit-tested.

export const INSPECT = {
  minZoom: 0.6,
  maxZoom: 2.5,
  maxPitch: 60, // degrees, up and down
  fill: 0.7, // share of the screen width the train fills at zoom 1
  tapMovePx: 8, // a pointer that moves less than this …
  tapMs: 300, // … and is released within this is a tap, not a drag
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function clampZoom(zoom) {
  return clamp(zoom, INSPECT.minZoom, INSPECT.maxZoom);
}

export function clampPitch(degrees) {
  return clamp(degrees, -INSPECT.maxPitch, INSPECT.maxPitch);
}

/** New zoom after two fingers moved from `startDist` to `dist` apart (zoom = at the start). */
export function pinchZoom(zoom, startDist, dist) {
  return clampZoom((zoom * dist) / startDist);
}

/**
 * Distance from the camera at which an object `width` wide fills `fill` of the screen width.
 * @param {number} fovDeg vertical field of view
 * @param {number} aspect screen width / height
 */
export function fitDistance(width, fovDeg, aspect, fill = INSPECT.fill) {
  const halfWidthAtOne = Math.tan(((fovDeg / 2) * Math.PI) / 180) * aspect;
  return width / 2 / (fill * halfWidthAtOne);
}

/** @param {{ x: number, y: number, t: number }} down  @param {{ x: number, y: number, t: number }} up */
export function isTap(down, up) {
  return Math.hypot(up.x - down.x, up.y - down.y) < INSPECT.tapMovePx && up.t - down.t < INSPECT.tapMs;
}
