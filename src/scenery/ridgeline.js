// A mountain ridgeline for the backdrop: seeded value noise, soft at both ends. Pure maths.

import { createRandom } from './random.js';

const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth 1D value noise: random values on a grid, eased in between. */
function valueNoise(random, cells) {
  const values = Array.from({ length: cells + 1 }, random);
  return (x) => {
    const p = x * cells;
    const i = Math.min(cells - 1, Math.floor(p));
    const f = smootherstep(p - i);
    return values[i] + (values[i + 1] - values[i]) * f;
  };
}

/**
 * @param {{ seed: number, width: number, height: number, segments: number, roughness: number }} options
 *   width is kept for callers that size the strip; the profile itself is in shares of it.
 * @returns {number[]} segments + 1 heights in [0, height]
 */
export function ridgeline({ seed, height, segments, roughness }) {
  const random = createRandom(seed);
  const octaves = [
    { noise: valueNoise(random, 4), amplitude: 1 },
    { noise: valueNoise(random, 9), amplitude: roughness },
    { noise: valueNoise(random, 21), amplitude: roughness * roughness },
  ];
  const raw = Array.from({ length: segments + 1 }, (_, i) => {
    const x = i / segments;
    return octaves.reduce((sum, { noise, amplitude }) => sum + noise(x) * amplitude, 0);
  });
  const min = Math.min(...raw);
  const span = Math.max(...raw) - min || 1;
  const shaped = raw.map((value, i) => {
    const x = i / segments;
    const edge = Math.min(x, 1 - x) / 0.2; // 0 at the ends → 1 after the first/last 20 %
    const envelope = 0.35 + 0.65 * smootherstep(Math.min(1, edge));
    return ((value - min) / span) * envelope;
  });
  const peak = Math.max(...shaped) || 1;
  return shaped.map((value) => (value / peak) * height);
}
