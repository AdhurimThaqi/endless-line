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
/** Where the station stands; the train stops beside it (src/components/era-train.js setStop). */
export const STATION_AT = [0.25, 0.222];

/** Villagers along the lake: in front of it and behind it, past the house. */
function villagers(name, from, until, clothes) {
  return [
    {
      id: `walkers-${name}`, kind: 'walkers', from, until, clothes, at: [0.24, 0.11], clear: 0,
      paths: [[[0.19, 0.112], [0.31, 0.106]], [[0.158, -0.074], [0.29, -0.083]]],
      people: [[0, 0], [1, 0.35], [1, 0.8]],
    },
  ];
}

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
  // As on the ticket's picture, in every era: cows behind a fence in front, a house by the
  // lake, snowy mountains behind (added 14.12.2026).
  {
    id: 'pasture', kind: 'pasture', from: 0, at: [0, 0.15], clear: 0, box: [0.075, 0.035],
    size: [0.062, 0.026],
    // x, z, heading, grazing, bell
    cows: [[-0.036, -0.006, 0.3, true, false], [-0.008, 0.011, 2.9, false, true], [0.022, -0.01, -0.5, true, false], [0.042, 0.012, 3.6, true, false]],
  },
  { id: 'lake-house', kind: 'house', from: 0, at: [0.165, -0.095], turn: 10, clear: 0.038 },
  {
    id: 'mountains', kind: 'mountains', from: 0, at: [-0.3, -0.27], clear: 0, box: [0.5, 0.05], boxAt: [0, -0.275],
    // Two massifs either side of the power plant (x -0.1 … 0.06), their ridge along z -0.272.
    ranges: [[-0.5, -0.1], [0.07, 0.47]],
    ridge: -0.272,
    // x, z, height, width (turn: unused since the massifs)
    peaks: [
      [-0.43, -0.262, 0.088, 0.05, 0.3], [-0.35, -0.272, 0.131, 0.06, 0.9], [-0.255, -0.266, 0.106, 0.055, 0.1],
      [-0.165, -0.275, 0.081, 0.045, 0.6], [0.125, -0.272, 0.094, 0.05, 0.4], [0.215, -0.268, 0.138, 0.06, 0.2],
      [0.305, -0.27, 0.11, 0.055, 0.8], [0.39, -0.262, 0.077, 0.045, 0.5],
    ],
  },
  // People: villagers walking about (clothes of their time), and passengers at the station who
  // board when the train stops (src/scenery/people.js). Paths are [x, z] points in open ground.
  ...villagers('old', 0, 1, 0),
  ...villagers('mid', 2, 2, 2),
  ...villagers('new', 3, 4, 3),
  { id: 'farmer', kind: 'walkers', from: 0, until: 2, clothes: 0, at: [0.072, 0.15], clear: 0, paths: [[[0.072, 0.13], [0.072, 0.171]]], people: [[0, 0.3]] },
  { id: 'town', kind: 'walkers', from: 3, clothes: 4, at: [-0.25, 0], clear: 0, paths: [[[-0.35, 0.002], [-0.16, 0.006]]], people: [[0, 0.1], [0, 0.55]] },
  { id: 'kids', kind: 'walkers', footpath: false, from: 4, clothes: 4, at: [-0.255, 0.014], clear: 0, paths: [[[-0.272, 0.006], [-0.24, 0.024]]], people: [[0, 0, true], [0, 0.5, true]], speed: 0.016, pause: 0.6 },
  // More everyday life in the newer valley (user feedback 15.12.2026).
  { id: 'market', kind: 'market', from: 3, at: [0.45, 0.092], clear: 0, box: [0.058, 0.064], boxAt: [0.45, 0.122] },
  { id: 'shoppers', kind: 'walkers', footpath: false, floor: 'market', from: 3, clothes: 4, seed: 11, at: [0.45, 0.14], clear: 0, paths: [[[0.419, 0.156], [0.419, 0.131], [0.443, 0.128]], [[0.469, 0.156], [0.469, 0.131], [0.457, 0.128]]], people: [[0, 0.1, false, true], [1, 0.55, false, false]], pause: 3 },
  { id: 'busstop', kind: 'busstop', from: 3, at: [-0.12, 0.215], clear: 0.022 },
  { id: 'cyclists', kind: 'cyclists', from: 4, at: [0, 0], clear: 0 },
  { id: 'passengers-old', kind: 'passengers', from: 0, until: 1, clothes: 0, at: STATION_AT, clear: 0 },
  { id: 'passengers-mid', kind: 'passengers', from: 2, until: 2, clothes: 2, at: STATION_AT, clear: 0 },
  { id: 'passengers-new', kind: 'passengers', from: 3, clothes: 4, at: STATION_AT, clear: 0 },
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
    title: 'Water drives the train',
    text: 'Water from a mountain lake rushes down the pipe and spins turbines. From 1920 their power ran the Gotthard line through the overhead wire.',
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
/** Shortest distance from an [x, z] point to a path of [x, z] points. */
export function distanceToPath([px, pz], path) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1];
    const [bx, bz] = path[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(px - (ax + dx * t), pz - (az + dz * t)));
  }
  return best;
}

export function clearedByLandmark(point, era, landmarks = LANDMARKS) {
  return landmarks.some((l) => {
    if (!landmarkShown(l, era)) return false;
    if (l.strip) {
      // The band along the road, and a bit more round the tunnel mouths.
      const ends = [ROAD_POINTS[0], ROAD_POINTS.at(-1)];
      return distanceToRoad(point) < l.strip || ends.some(([x, z]) => Math.hypot(point[0] - x, point[1] - z) < 0.065);
    }
    if (l.paths && l.footpath !== false) {
      // Footpaths (people walking): grass, bushes and trees make way along them.
      return l.paths.some((path) => distanceToPath(point, path) < (l.pathClear ?? 0.014));
    }
    if (l.box) {
      // A rectangle (half sizes) round boxAt, or round `at`.
      const [cx, cz] = l.boxAt ?? l.at;
      return Math.abs(point[0] - cx) < l.box[0] && Math.abs(point[1] - cz) < l.box[1];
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
  // Both ends lie inside the tunnel rocks, at the foot of the corner hills (not up their slopes,
  // where the grass showed through the road on phones).
  [-0.405, 0.219],
  [-0.31, 0.224],
  [-0.23, 0.214],
  [-0.15, 0.206],
  [-0.06, 0.201],
  [0.02, 0.197],
  [0.1, 0.21],
  [0.17, 0.236],
  [0.25, 0.25],
  [0.33, 0.248],
  [0.405, 0.229],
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
