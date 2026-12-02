// The overhead line (catenary) along the ∞, as pure maths: where the masts stand and where
// the contact wire runs. Shown from 1919, when the electric trains arrive (src/scenery/era-scenery.js).
//
// Masts stand beside the track on the outside of each loop, from the ground up, with an arm
// reaching over the track to the wire. None near the crossing, where the two tracks meet.
// Sizes scale with the train (ticket units; train scale 0.12 → wire 0.048 above the rails).

export const CATENARY = {
  spacing: 0.1, // distance between masts along the track
  crossingGap: 0.06, // no masts within this share of the loop around both passes of the crossing
  wireHeight: 0.4, // wire over the rail top, × train scale (the tallest train, the Krokodil, is 0.38 high)
  mastOffset: 0.16, // mast's distance from the track centre, × train scale
  wireStep: 0.01, // wire polyline spacing along the track
};

/** Distance of u from the nearest pass of the crossing (u = 0 and u = 0.5), as a share of the loop. */
function fromCrossing(u) {
  const a = ((u % 0.5) + 0.5) % 0.5;
  return Math.min(a, 0.5 - a);
}

/**
 * @param {{ length: number, frameAt: (u: number) => { point: number[], side: number[] }, options: { halfLength: number } }} curve
 * @param {{ trainScale: number, railTop: number }} size
 * @returns {{ u: number, base: number[], top: number[], arm: number[] }[]}
 *   base on the ground beside the track, top at wire height, arm = the wire point above the track centre
 */
export function mastSpots(curve, { trainScale, railTop }) {
  const count = Math.floor(curve.length / CATENARY.spacing);
  const lobeCentre = curve.options.halfLength * 0.6;
  const spots = [];
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.5) / count;
    if (fromCrossing(u) < CATENARY.crossingGap) continue;
    const { point, side } = curve.frameAt(u);
    // Outside of the loop: away from the centre of the lobe this point is on.
    const cx = Math.sign(point[0]) * lobeCentre;
    const outward = side[0] * (point[0] - cx) + side[2] * point[2] >= 0 ? 1 : -1;
    const offset = CATENARY.mastOffset * trainScale * outward;
    const wireY = point[1] + railTop + CATENARY.wireHeight * trainScale;
    const x = point[0] + side[0] * offset;
    const z = point[2] + side[2] * offset;
    spots.push({ u, base: [x, 0, z], top: [x, wireY, z], arm: [point[0], wireY, point[2]] });
  }
  return spots;
}

/** The contact wire: a closed polyline above the track centre. */
export function wirePoints(curve, { trainScale, railTop }) {
  const count = Math.ceil(curve.length / CATENARY.wireStep);
  const lift = railTop + CATENARY.wireHeight * trainScale;
  return Array.from({ length: count }, (_, i) => {
    const p = curve.frameAt(i / count).point;
    return [p[0], p[1] + lift, p[2]];
  });
}
