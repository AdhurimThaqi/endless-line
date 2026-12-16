// When sounds play: from the movement in the scene, never from timers (src/audio/sound.js).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * How near something on the island is, and where it sits left/right.
 * footDistance: its distance (island units) to the point of the island under the camera;
 * range: the smallest and largest such distance along the track this frame, so `near` runs from
 * 0 (the track's far end) to 1 (its nearest point) whatever the view: low in the 3D view or
 * straight down onto the ticket in AR.
 * side: its camera-space x divided by the island's half width (-1 left … 1 right).
 */
export function placeInMix(footDistance, { min, max }, side) {
  // AR, demo day 16.12.2026: while the island is still tiny (it grows out of the ticket) the
  // numbers can be NaN. Then the middle of the mix, never NaN (Web Audio throws on it).
  const raw = (max - footDistance) / Math.max(1e-6, max - min);
  const near = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0.5;
  const pan = Number.isFinite(side) ? clamp(side * 0.8, -0.8, 0.8) : 0;
  return { near, gain: 0.35 + 0.65 * near, pan };
}

/**
 * Fires once as something comes towards the viewer (near rises through `enter`), and is armed
 * again only after it has gone away (near below `leave`): one sound per approach.
 */
export function createApproachTrigger({ enter = 0.75, leave = 0.35 } = {}) {
  let armed = true;
  let fresh = true;
  return {
    update(near) {
      if (fresh) {
        // First look: something already near (a new era, a car out of a tunnel) is not "coming".
        fresh = false;
        armed = near < enter;
        return false;
      }
      if (armed && near >= enter) {
        armed = false;
        return true;
      }
      if (!armed && near <= leave) armed = true;
      return false;
    },
    reset() {
      armed = true;
      fresh = true;
    },
  };
}

/**
 * Fires when the train passes a place on the island (distance falls below `radius`), on the
 * first pass and then every `every`-th: the whistle is occasional, not every lap.
 */
export function createPassTrigger({ radius, every = 2 }) {
  let inside = false;
  let passes = 0;
  return {
    update(distance) {
      if (!inside && distance < radius) {
        inside = true;
        passes += 1;
        return (passes - 1) % every === 0;
      }
      if (inside && distance > radius * 1.6) inside = false;
      return false;
    },
    reset() {
      inside = false;
      passes = 0;
    },
  };
}
