// The ∞ track as pure math (no three.js), so it can be unit-tested.
//
// Laid out the way real railway track is designed, from its curvature:
//   straight through the crossing → transition curve (curvature eases in) → circular arc
//   around the lobe → transition → straight back through the crossing → the mirrored lobe.
// So the curvature never jumps (no visible kinks, no sudden turn of the train), and the
// tightest radius is the arc's radius, as wide as the ticket allows.
//
// Ground plane: x right, z towards the viewer, y up. The track crosses itself once, at the
// origin. The branch through u = 0 climbs over the other one on a bridge: level across the
// crossing, then an even gradient with rounded ends down to the ground. The other branch
// (through u = 0.5) stays on the ground.
//
// Everything outside works with u ∈ [0, 1): the share of the track's length. Positions are
// sampled by 3D arc length, so a constant step in u is a constant speed along the rails.

const DEG = Math.PI / 180;

export const DEFAULT_TRACK = {
  halfLength: 0.4, // x extent of the centre line; the ticket is 1.0 wide
  crossingAngle: 50, // angle of the straights to the x axis, in degrees (crossing ≈ 2× this)
  transition: 0.7, // length of each transition curve, as a multiple of the arc radius
  bridgeHeight: 0.11, // rail height over the crossing; room for an arch over the tallest train at scale 0.2
  flatTop: 0.07, // level length on each side of the crossing
  rampLength: 0.85, // length of each ramp (along the track)
  samples: 4096, // resolution of the polyline and the arc-length table
};

/** 0 → 1 with zero 1st and 2nd derivative at both ends. */
function smootherstep(x) {
  const c = Math.min(1, Math.max(0, x));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

/** ∫₀ˣ smootherstep. */
function smootherstepIntegral(x) {
  const c = Math.min(1, Math.max(0, x));
  return c ** 4 * (c * (c - 3) + 2.5);
}

/**
 * Ramp height 0 → 1 over x ∈ [0, 1]: an even gradient, with the gradient itself faded in and
 * out over `blend` at both ends (so the train tips smoothly onto and off the slope).
 */
function ramp(x, blend = 0.3) {
  const c = Math.min(1, Math.max(0, x));
  const total = 1 - blend; // area under the gradient profile
  let area;
  if (c < blend) area = blend * smootherstepIntegral(c / blend);
  else if (c > 1 - blend) area = total - blend * smootherstepIntegral((1 - c) / blend);
  else area = blend / 2 + (c - blend);
  return area / total;
}

/**
 * One quarter of the ∞ in plan, from the crossing out to the tip of the right lobe, with an
 * arc radius of 1. Returns the points and the straight's length that makes it end on the x axis.
 */
function quarter(alpha, transition, steps) {
  const turn = alpha + Math.PI / 2; // heading goes from +alpha down to -90°
  const lc = transition; // transition length (radius 1 → curvature 1 at its end)
  const arc = turn - lc / 2; // arc length = remaining turn at curvature 1
  if (arc < 0) throw new Error('transition too long for this crossing angle');

  const curvature = (s) => (s < lc ? smootherstep(s / lc) : 1);
  // Turn the transition achieves with a smootherstep curvature profile: ∫ = lc/2, same as linear.
  const trace = (straight) => {
    const length = lc + arc;
    const ds = length / steps;
    const points = [];
    let x = straight * Math.cos(alpha);
    let z = straight * Math.sin(alpha);
    let heading = alpha;
    points.push([x, z]);
    for (let i = 0; i < steps; i++) {
      const s = (i + 0.5) * ds;
      const mid = heading - (curvature(s) * ds) / 2;
      x += Math.cos(mid) * ds;
      z += Math.sin(mid) * ds;
      heading -= curvature(s) * ds;
      points.push([x, z]);
    }
    return points;
  };

  // The curve's end height is linear in the straight's length → solve directly.
  const bend = trace(0);
  const straight = -bend[bend.length - 1][1] / Math.sin(alpha);
  if (straight < 0) throw new Error('crossing angle too steep: lobes would overlap');
  const curve = trace(straight);
  curve[curve.length - 1][1] = 0; // remove the integration error at the tip
  return { straight, curve };
}

/** The full ∞ as a closed plan polyline starting at the crossing, heading right and back. */
function planLoop(o) {
  const alpha = o.crossingAngle * DEG;
  const { straight, curve } = quarter(alpha, o.transition, o.samples / 8);

  // Quarter 1: crossing → lobe tip. Straight first, sampled finely too.
  const strSteps = Math.max(8, Math.round((o.samples / 8) * (straight / (o.transition + alpha + Math.PI / 2))));
  const q1 = [];
  for (let i = 0; i < strSteps; i++) {
    const s = (i / strSteps) * straight;
    q1.push([s * Math.cos(alpha), s * Math.sin(alpha)]);
  }
  q1.push(...curve);
  // Quarter 2: tip → crossing, the mirror image of quarter 1 (z → -z), run backwards.
  const q2 = q1.slice(0, -1).reverse().map(([x, z]) => [x, -z]);
  // q2 ends at the origin (q1[0] mirrored); drop it, the other lobe starts there.
  const lobe = [...q1, ...q2];
  lobe.pop();
  // Other lobe: mirror across the z axis (x → -x). It continues the heading through the crossing.
  const other = lobe.map(([x, z]) => [-x, z]);

  const scale = o.halfLength / Math.max(...lobe.map(([x]) => x));
  return [...lobe, ...other].map(([x, z]) => [x * scale, z * scale]);
}

export function createInfinityCurve(options = {}) {
  const o = { ...DEFAULT_TRACK, ...options };
  const plan = planLoop(o);
  const count = plan.length;

  // Plan arc length (used for the bridge profile, which is measured along the track).
  const planLen = new Float64Array(count + 1);
  for (let i = 1; i <= count; i++) {
    const [ax, az] = plan[i - 1];
    const [bx, bz] = plan[i % count];
    planLen[i] = planLen[i - 1] + Math.hypot(bx - ax, bz - az);
  }
  const planTotal = planLen[count];

  const liftAt = (s) => {
    // Distance along the track from the upper crossing (s = 0), either direction.
    const d = Math.min(s, planTotal - s);
    return 1 - ramp((d - o.flatTop) / o.rampLength);
  };

  /** Point at plan distance s (linear between the dense polyline's points). */
  const rawPoint = (s) => {
    const wrapped = ((s % planTotal) + planTotal) % planTotal;
    let lo = 0;
    let hi = count;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (planLen[mid] <= wrapped) lo = mid;
      else hi = mid;
    }
    const f = (wrapped - planLen[lo]) / (planLen[hi] - planLen[lo]);
    const [ax, az] = plan[lo];
    const [bx, bz] = plan[hi % count];
    return [ax + (bx - ax) * f, o.bridgeHeight * liftAt(wrapped), az + (bz - az) * f];
  };

  // 3D arc-length table (slopes make the 3D length slightly longer than the plan).
  const n = o.samples;
  const lengths = new Float64Array(n + 1);
  let prev = rawPoint(0);
  for (let i = 1; i <= n; i++) {
    const p = rawPoint((i / n) * planTotal);
    lengths[i] = lengths[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
    prev = p;
  }
  const length = lengths[n];

  /** u (share of 3D length) → s (plan distance). */
  const sAt = (u) => {
    const target = (((u % 1) + 1) % 1) * length;
    let lo = 0;
    let hi = n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] <= target) lo = mid;
      else hi = mid;
    }
    const span = lengths[hi] - lengths[lo];
    const f = span > 0 ? (target - lengths[lo]) / span : 0;
    return ((lo + f) / n) * planTotal;
  };

  const pointAt = (u) => rawPoint(sAt(u));

  /** Unit direction of travel at u. */
  const tangentAt = (u) => {
    const s = sAt(u);
    const e = planTotal / 2000; // wider than the polyline spacing → smooth
    const a = rawPoint(s - e);
    const b = rawPoint(s + e);
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...d);
    return d.map((v) => v / len);
  };

  /**
   * Orthonormal frame at u for building geometry along the track:
   * tangent (forward), side (horizontal, to the right of travel), up (perpendicular to both).
   */
  const frameAt = (u) => {
    const tangent = tangentAt(u);
    // side = tangent × worldUp, kept horizontal so sleepers never roll.
    const sl = Math.hypot(tangent[0], tangent[2]);
    const side = [-tangent[2] / sl, 0, tangent[0] / sl];
    const up = [
      side[1] * tangent[2] - side[2] * tangent[1],
      side[2] * tangent[0] - side[0] * tangent[2],
      side[0] * tangent[1] - side[1] * tangent[0],
    ];
    return { point: pointAt(u), tangent, side, up };
  };

  // By symmetry the second pass through the crossing is exactly halfway round.
  const crossing = { upper: 0, lower: 0.5 };

  return { length, pointAt, tangentAt, frameAt, crossing, options: o };
}
