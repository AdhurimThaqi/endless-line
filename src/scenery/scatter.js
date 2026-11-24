// Where the trees go: seeded rejection sampling on the ticket, clear of the track. Pure maths.

import { createRandom } from './random.js';

export const SCENERY = {
  bounds: { minX: -0.5, maxX: 0.5, minZ: -0.275, maxZ: 0.275 }, // the ticket card
  treeClearance: 0.06, // from the track's centre line (ballast, embankment, train)
  hillClearance: 0.08,
  treeSpacing: 0.03,
  treeCount: 90,
  seed: 1902,
};

/** Plan (XZ) distance from (x, z) to a closed polyline of [x, y, z] points. */
export function distanceToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const [ax, , az] = points[i];
    const [bx, , bz] = points[(i + 1) % points.length];
    const dx = bx - ax;
    const dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / lengthSq)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

/**
 * @param {{ points: number[][], seed: number, count: number,
 *           bounds: { minX: number, maxX: number, minZ: number, maxZ: number },
 *           clearance: number, spacing: number }} options
 * @returns {{ x: number, z: number, scale: number, turn: number }[]}
 */
export function scatterTrees({ points, seed, count, bounds, clearance, spacing }) {
  const random = createRandom(seed);
  const trees = [];
  const attempts = count * 60;
  for (let i = 0; i < attempts && trees.length < count; i += 1) {
    const x = bounds.minX + random() * (bounds.maxX - bounds.minX);
    const z = bounds.minZ + random() * (bounds.maxZ - bounds.minZ);
    const scale = 0.7 + random() * 0.6;
    const turn = random() * 2 * Math.PI;
    if (distanceToPolyline(x, z, points) < clearance) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < spacing)) continue;
    trees.push({ x, z, scale, turn });
  }
  return trees;
}
