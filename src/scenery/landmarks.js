// The valley grows with the railway (13.12.2026: "the changes should be more obvious"). On top
// of the island's own changes (era-scenery.js), each era brings a landmark built in code, so
// every step on the timeline visibly changes the place:
//
//   1902  wooden station, a water tower (steam engines had to refill), a hay meadow, a rowing boat
//   1919  a hydropower plant at the back, its pipe coming down from the mountain
//   1964  a village road with cars between two tunnels, street lamps, a petrol station; the
//         water tower and the meadow are gone
//   1992  apartment blocks where the forest in the left loop was, a modern station, a bus on
//         the road, a sailing boat instead of the rowing boat
//   2019  wind turbines, solar panels on the blocks, a playground between them; the petrol
//         station has become a charging station
//
// The landmark that arrives in an era carries a pin: tap it for one short fact (landmark-pin.js).
// Pure data and rules here (unit-tested); the meshes are in landmark-meshes.js.
// Ground plane in ticket units: x right, z towards the viewer; the island is 1.07 × 0.61.

/**
 * @typedef {{ id: string, kind: string, from: number, until?: number, at: [number, number],
 *             turn?: number, clear: number }} Landmark
 *   from / until: first and last era index it stands in (until left out: to the end)
 *   at: [x, z] of its foot; turn: rotation about the vertical, in degrees
 *   clear: radius around `at` in which trees, bushes, flowers and rocks make room while it stands
 *   strip: instead of a circle, a band of this half-width along the road (roadPath)
 */

/** @type {Landmark[]} */
export const LANDMARKS = [
  { id: 'station-old', kind: 'station-old', from: 0, until: 2, at: [0.25, 0.222], clear: 0.05 },
  { id: 'water-tower', kind: 'water-tower', from: 0, until: 1, at: [0.13, 0.215], clear: 0.03 },
  { id: 'power-plant', kind: 'power-plant', from: 1, at: [-0.02, -0.255], clear: 0.07 },
  { id: 'road', kind: 'road', from: 2, at: [-0.15, 0.206], clear: 0, strip: 0.04 }, // at: where its pin stands
  { id: 'lamps', kind: 'lamps', from: 2, at: [0, 0], clear: 0 },
  { id: 'block-1', kind: 'block', from: 3, at: [-0.31, -0.06], turn: 8, clear: 0.065 },
  { id: 'block-2', kind: 'block', from: 3, at: [-0.215, -0.035], turn: -6, clear: 0.065 },
  { id: 'block-3', kind: 'block', from: 3, at: [-0.29, 0.065], turn: 4, clear: 0.065 },
  { id: 'block-4', kind: 'block', from: 3, at: [-0.195, 0.07], turn: -10, clear: 0.065 },
  { id: 'station-new', kind: 'station-new', from: 3, at: [0.25, 0.222], clear: 0.05 },
  { id: 'turbine-1', kind: 'turbine', from: 4, at: [-0.49, -0.07], clear: 0.03 },
  { id: 'turbine-2', kind: 'turbine', from: 4, at: [-0.47, 0.1], clear: 0.03 },
  { id: 'turbine-3', kind: 'turbine', from: 4, at: [0.475, -0.25], clear: 0.03 },
  { id: 'solar', kind: 'solar', from: 4, at: [0, 0], clear: 0 }, // panels on the blocks' roofs
  { id: 'playground', kind: 'playground', from: 4, at: [-0.255, 0.014], turn: -4, clear: 0.035 },
  { id: 'meadow', kind: 'meadow', from: 0, until: 1, at: [0.452, 0.125], clear: 0.068 },
  { id: 'boat-row', kind: 'boat', from: 0, until: 2, at: [0.245, -0.005], clear: 0 },
  { id: 'boat-sail', kind: 'boat', from: 3, at: [0.245, -0.005], clear: 0 },
  { id: 'fuel', kind: 'fuel', from: 2, until: 3, at: [-0.37, 0.18], clear: 0.045 },
  { id: 'charging', kind: 'charging', from: 4, at: [-0.37, 0.18], clear: 0.045 },
  { id: 'bus', kind: 'bus', from: 3, at: [0, 0], clear: 0 },
];

/**
 * One fact per era, on the landmark that arrives with it. Checked 13.12.2026: Ritom in service
 * 1920 (alptransit-portal "Water replaces coal", Swiss National Museum blog); first motorway
 * Lucerne 1955 (Swiss National Museum blog); Bahn 2000 vote 6.12.1987, 57.0 % yes (swissvotes);
 * SBB renewable traction power from 2025, ~90 % hydro before (SBB via blue News).
 */
export const PINS = [
  {
    landmark: 'water-tower',
    title: 'Water stop',
    text: 'Steam engines boiled their water away fast. Stations had water towers to fill them up again.',
  },
  {
    landmark: 'power-plant',
    title: 'Water replaces coal',
    text: 'In 1920 the Gotthard line went electric, powered by SBB’s own hydropower plant at Ritom.',
  },
  {
    landmark: 'road',
    title: 'The car arrives',
    text: 'Switzerland’s first motorway opened at Lucerne in 1955. Trains now had a rival.',
  },
  {
    landmark: 'station-new',
    title: 'Bahn 2000',
    text: 'In 1987, 57 % of voters said yes to Bahn 2000: more trains, more often, on a fixed timetable.',
  },
  {
    landmark: 'turbine-1',
    title: 'Green power',
    text: 'Since 2025 all SBB trains run on renewable electricity, most of it from hydropower.',
  },
];

const clampEra = (era) => Math.min(PINS.length - 1, Math.max(0, Math.round(Number(era) || 0)));

/** Whether a landmark stands in that era. */
export function landmarkShown(landmark, era) {
  const e = clampEra(era);
  return e >= landmark.from && e <= (landmark.until ?? Infinity);
}

/** The pin of that era, or null. */
export function pinOfEra(era) {
  return PINS[clampEra(era)] ?? null;
}

/**
 * Whether an island object at [x, z] has to make room for a landmark standing in that era.
 * @param {[number, number]} point
 */
export function clearedByLandmark(point, era, landmarks = LANDMARKS) {
  return landmarks.some((l) => {
    if (!landmarkShown(l, era)) return false;
    if (l.strip) {
      // The band along the road, and a bit more round the tunnel mouths.
      const ends = [ROAD_POINTS[0], ROAD_POINTS.at(-1)];
      return distanceToRoad(point) < l.strip || ends.some(([x, z]) => Math.hypot(point[0] - x, point[1] - z) < 0.065);
    }
    return l.clear > 0 && Math.hypot(point[0] - l.at[0], point[1] - l.at[1]) < l.clear;
  });
}

/**
 * The village road (1964), on the island's flat top: out of a tunnel in the front-left hill,
 * below the left loop, behind the two chalets, in front of the station and into a tunnel in the
 * front-right hill. It keeps clear of the raised rim, which lines up with the ticket's edge in AR.
 * [x, z] control points; the chalets stand at (-0.06, 0.245) and (0.02, 0.235).
 */
export const ROAD_POINTS = [
  [-0.455, 0.212],
  [-0.39, 0.222],
  [-0.31, 0.224],
  [-0.23, 0.214],
  [-0.15, 0.206],
  [-0.06, 0.201],
  [0.02, 0.197],
  [0.1, 0.21],
  [0.17, 0.236],
  [0.25, 0.25],
  [0.33, 0.248],
  [0.4, 0.232],
  [0.455, 0.222],
];
export const ROAD = { width: 0.02 };

/** The lake in the right loop: water level and the loop the boat drifts on (measured 13.12.2026). */
export const LAKE = { level: 0.0022, centre: [0.245, -0.005], radius: [0.03, 0.02] };

/** Catmull-Rom through the control points, sampled evenly by distance. */
export function roadPath(points = ROAD_POINTS, steps = 24) {
  const raw = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
      raw.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  raw.push(points.at(-1));
  const lengths = [0];
  for (let i = 1; i < raw.length; i++) lengths.push(lengths[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const length = lengths.at(-1);
  /** Position and unit direction at distance d along the road (clamped to its ends). */
  const at = (d) => {
    const target = Math.min(length, Math.max(0, d));
    let i = 1;
    while (i < raw.length - 1 && lengths[i] < target) i++;
    const f = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [ax, az] = raw[i - 1];
    const [bx, bz] = raw[i];
    const seg = Math.hypot(bx - ax, bz - az) || 1;
    return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, dx: (bx - ax) / seg, dz: (bz - az) / seg };
  };
  return { points: raw, length, at };
}

const ROAD_PATH = roadPath();

/** Shortest distance from [x, z] to the road's centre line. */
export function distanceToRoad([x, z], path = ROAD_PATH) {
  let best = Infinity;
  const pts = path.points;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const lx = bx - ax;
    const lz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz || 1)));
    best = Math.min(best, Math.hypot(x - ax - lx * t, z - az - lz * t));
  }
  return best;
}

/**
 * How far along the road a car is at `seconds`: steady speed, and back to the start at the end.
 * @param {number} lane 0 drives left → right, 1 right → left
 */
export function carDistance(seconds, offset, lane, length = ROAD_PATH.length, speed = 0.05) {
  const d = (((seconds * speed + offset * length) % length) + length) % length;
  return lane === 0 ? d : length - d;
}
