// The point the steam comes out of: the top of the 1902 engine's black chimney.
// Read from the model's own vertices, so the smoke follows the model if it is re-exported.

/** Measured from steam.glb (model units), used if the model has no smoke box. */
export const CHIMNEY_FALLBACK = { x: 0, y: 0.335, z: 0.393, radius: 0.029 };

/**
 * Centre and radius of the highest ring of vertices.
 * @param {ArrayLike<number>} positions flat x, y, z list (model units)
 * @param {number} band vertices this close to the top count as the top
 * @returns {{ x: number, y: number, z: number, radius: number } | null}
 */
export function findChimneyTop(positions, band = 0.008) {
  if (positions.length < 3) return null;
  let maxY = -Infinity;
  for (let i = 1; i < positions.length; i += 3) maxY = Math.max(maxY, positions[i]);

  const top = [];
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 1] > maxY - band) top.push([positions[i], positions[i + 2]]);
  }
  const x = top.reduce((sum, p) => sum + p[0], 0) / top.length;
  const z = top.reduce((sum, p) => sum + p[1], 0) / top.length;
  const radius = Math.max(...top.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  return { x, y: maxY, z, radius };
}
