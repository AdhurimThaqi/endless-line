// Builds the 3D track along an infinity curve: ballast and grass embankments on the ground,
// a stone arch viaduct (deck, arches, piers) where it climbs over itself, sleepers and rails.
// All sizes are in ticket units (ticket width = 1). TRACK_SIZE matches the trains at scale 0.2
// (the models' wheelsets put the rails 0.084 apart → 0.0168 here); buildTrack's `scale` sizes
// the cross-section for another train scale (train scale / 0.2), see src/train-scale.js.

export const TRACK_SIZE = {
  gauge: 0.0168, // rail centre to rail centre
  railWidth: 0.0018,
  railHeight: 0.0025,
  sleeperLength: 0.031,
  sleeperWidth: 0.0045,
  sleeperHeight: 0.0025,
  sleeperSpacing: 0.011,
  ballastDepth: 0.005,
  ballastTop: 0.019, // half-width of the ballast's flat top
  ballastToe: 0.026, // half-width where the ballast meets the embankment / ground
  grassSlope: 1.0, // horizontal run per unit height of the embankment's sides
  deckHalfWidth: 0.023,
  deckDepth: 0.008,
  parapetHeight: 0.004,
  parapetWidth: 0.003,
  viaductFrom: 0.028, // above this formation height the track runs on a viaduct
  pierThickness: 0.014,
  pierSpacing: 0.085,
  archGap: 0.006, // stone between the arch's crown and the deck
  clearance: 0.09, // lowest arch height over the lower rails' surroundings (tallest train + margin)
};
// Sizes that stay the same whatever the train's size: a slope ratio, the height where the
// viaduct starts (the bridge's height doesn't change) and the distance between piers.
const FIXED = new Set(['grassSlope', 'viaductFrom', 'pierSpacing']);

/** TRACK_SIZE for trains `scale` times the reference size. */
export function trackSize(scale = 1) {
  return Object.fromEntries(Object.entries(TRACK_SIZE).map(([k, v]) => [k, FIXED.has(k) ? v : v * scale]));
}

/** Height of the rail top above the ground when the track lies on the ground. */
export function railTop(scale = 1) {
  const s = trackSize(scale);
  return s.ballastDepth + s.sleeperHeight + s.railHeight;
}
export const RAIL_TOP = railTop(1);

// Set by buildTrack for the track being built (the helpers below read them).
let S = TRACK_SIZE;
let RAIL = RAIL_TOP;
let TRAIN_HALF_WIDTH = 0.03;

const COLORS = {
  grass: '#728f4c',
  ballast: '#7e776f',
  ballastTop: '#8b847b',
  stone: '#aea494',
  stoneLight: '#bdb4a5',
  stoneDark: '#8f8577',
  sleeper: '#57412f',
  rail: '#98a0a8',
};

const SEGMENTS_PER_UNIT = 350; // rings per unit of track length: under 1° of turn per ring on the tightest curve

/** Frame at u, lifted so `point` is the rail top. */
function frame(curve, u) {
  const f = curve.frameAt(u);
  f.point = [f.point[0], f.point[1] + RAIL, f.point[2]];
  return f;
}

/** Point at (side offset, up offset) in the frame. */
function at(f, s, v) {
  return [
    f.point[0] + f.side[0] * s + f.up[0] * v,
    f.point[1] + f.side[1] * s + f.up[1] * v,
    f.point[2] + f.side[2] * s + f.up[2] * v,
  ];
}

/** Point at side offset s, dropped onto the ground (y = 0). */
function ground(f, s) {
  const p = at(f, s, 0);
  return [p[0], 0, p[2]];
}

/**
 * Sweeps a profile along the track. `ring(f, u)` returns { points: [[x,y,z]…], flat: [[s,y]…] }
 * with the same count every time; `edges` lists [from, to, color] of the profile.
 * Every edge gets its own vertices: smooth along the track, crisp across the profile.
 */
function sweep(THREE, curve, { from, to, ring, edges, closed = false, capColor = null }) {
  const span = to - from;
  const count = Math.max(2, Math.ceil(Math.abs(span) * curve.length * SEGMENTS_PER_UNIT));
  const rings = [];
  const last = closed ? count - 1 : count;
  for (let i = 0; i <= last; i++) {
    const u = from + (span * i) / count;
    rings.push(ring(frame(curve, u), u));
  }

  const positions = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();

  for (const [a, b, hex] of edges) {
    color.set(hex);
    const base = positions.length / 3;
    for (const r of rings) {
      positions.push(...r.points[a], ...r.points[b]);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    const segments = closed ? rings.length : rings.length - 1;
    for (let i = 0; i < segments; i++) {
      const p = base + i * 2;
      const q = base + ((i + 1) % rings.length) * 2;
      indices.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }

  if (capColor && !closed) {
    color.set(capColor);
    const contour = rings[0].flat.map(([x, y]) => new THREE.Vector2(x, y));
    const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const r of [rings[0], rings[rings.length - 1]]) {
      const base = positions.length / 3;
      for (const p of r.points) {
        positions.push(...p);
        colors.push(color.r, color.g, color.b);
      }
      for (const [a, b, c] of triangles) indices.push(base + a, base + b, base + c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Ballast on the ground, or on an embankment with grass sides where the track climbs. */
function embankmentRing(f) {
  const ballastTop = -(S.railHeight + S.sleeperHeight);
  const formation = Math.max(0, f.point[1] + ballastTop - S.ballastDepth); // height of the ballast's base
  const foot = S.ballastToe + formation * S.grassSlope;
  const points = [
    ground(f, -foot),
    [...ground(f, -S.ballastToe)].map((v, k) => (k === 1 ? formation : v)),
    at(f, -S.ballastTop, ballastTop),
    at(f, S.ballastTop, ballastTop),
    [...ground(f, S.ballastToe)].map((v, k) => (k === 1 ? formation : v)),
    ground(f, foot),
  ];
  const flat = [
    [-foot, 0],
    [-S.ballastToe, formation],
    [-S.ballastTop, points[2][1]],
    [S.ballastTop, points[3][1]],
    [S.ballastToe, formation],
    [foot, 0],
  ];
  return { points, flat };
}
const EMBANKMENT_EDGES = [
  [0, 1, COLORS.grass],
  [1, 2, COLORS.ballast],
  [2, 3, COLORS.ballastTop],
  [3, 4, COLORS.ballast],
  [4, 5, COLORS.grass],
];

/** Viaduct deck: a trough with low parapets, ballast on the floor. */
function deckRing(f) {
  const floor = -(S.railHeight + S.sleeperHeight);
  const w = S.deckHalfWidth;
  const inner = w - S.parapetWidth;
  const top = floor + S.parapetHeight;
  const bottom = floor - S.deckDepth;
  const flat = [
    [-w, top], [-inner, top], [-inner, floor], [inner, floor],
    [inner, top], [w, top], [w, bottom], [-w, bottom],
  ];
  return { points: flat.map(([s, v]) => at(f, s, v)), flat };
}
const DECK_EDGES = [
  [0, 1, COLORS.stoneLight],
  [1, 2, COLORS.stone],
  [2, 3, COLORS.ballastTop],
  [3, 4, COLORS.stone],
  [4, 5, COLORS.stoneLight],
  [5, 6, COLORS.stone],
  [6, 7, COLORS.stoneDark],
  [7, 0, COLORS.stone],
];

function railRing(offset) {
  return (f) => {
    const h = S.railWidth / 2;
    const flat = [[offset - h, 0], [offset + h, 0], [offset + h, -S.railHeight], [offset - h, -S.railHeight]];
    return { points: flat.map(([s, v]) => at(f, s, v)), flat };
  };
}
const RAIL_EDGES = [
  [0, 1, COLORS.rail],
  [1, 2, COLORS.rail],
  [3, 0, COLORS.rail],
];

/** u (either side of the upper crossing at u = 0) where the track comes down off the viaduct. */
function viaductEnd(curve) {
  for (let u = 0; u < 0.5; u += 0.0005) {
    const formation = curve.pointAt(u)[1] + RAIL - S.railHeight - S.sleeperHeight - S.ballastDepth;
    if (formation < S.viaductFrom) return u;
  }
  return 0;
}

/** Orientation with local X across the track, Y up, Z along it (right-handed). */
function basis(THREE, f, { level = false } = {}) {
  const x = new THREE.Vector3(-f.side[0], -f.side[1], -f.side[2]);
  const y = level ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(...f.up);
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function sleepers(THREE, curve, material) {
  const count = Math.floor(curve.length / S.sleeperSpacing);
  const geometry = new THREE.BoxGeometry(S.sleeperLength, S.sleeperHeight, S.sleeperWidth);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const f = frame(curve, i / count);
    const position = new THREE.Vector3(...at(f, 0, -S.railHeight - S.sleeperHeight / 2));
    mesh.setMatrixAt(i, matrix.compose(position, basis(THREE, f), scale));
  }
  mesh.name = 'sleepers';
  return mesh;
}

/** Height of the deck's underside at u. */
function deckBottomAt(curve, u) {
  return at(frame(curve, u), 0, -(S.railHeight + S.sleeperHeight + S.deckDepth))[1];
}

/** Where the piers stand (signed u around the upper crossing), clear of the lower track. */
function pierPositions(curve, end) {
  // The lower track passes under the viaduct around u = 0.5.
  const lower = [];
  for (let u = 0.42; u <= 0.58; u += 0.002) lower.push(curve.pointAt(u));
  const clearance = S.ballastToe + S.pierThickness / 2 + 0.012;
  const clearOfLowerTrack = (p) => lower.every((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > clearance);

  const positions = [];
  for (const sign of [1, -1]) {
    for (let d = S.pierSpacing * 0.8; d / curve.length < end; d += S.pierSpacing) {
      const u = (sign * d) / curve.length;
      if (deckBottomAt(curve, u) < 0.012 || !clearOfLowerTrack(curve.pointAt(u))) continue;
      positions.push(u);
    }
  }
  return positions.sort((a, b) => a - b);
}

function piers(THREE, curve, positions, material) {
  // Unit pier: 1 wide, 1 high, 1 thick, standing on y = 0, slightly tapered towards the top.
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.translate(0, 0.5, 0);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.5) pos.setX(i, pos.getX(i) * 0.86);
  }
  geometry.computeVertexNormals();

  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  const matrix = new THREE.Matrix4();
  positions.forEach((u, i) => {
    const f = frame(curve, u);
    const position = new THREE.Vector3(f.point[0], 0, f.point[2]);
    const scale = new THREE.Vector3(S.deckHalfWidth * 2 * 1.04, deckBottomAt(curve, u), S.pierThickness);
    mesh.setMatrixAt(i, matrix.compose(position, basis(THREE, f, { level: true }), scale));
  });
  mesh.name = 'piers';
  return mesh;
}

/**
 * Arch shape under the deck: for every span between two supports (piers or the embankment
 * ends), an elliptical arch springing from the supports. Returns the arch height at u.
 */
function archProfile(curve, supports) {
  const spans = [];
  for (let i = 0; i < supports.length - 1; i++) {
    const a = supports[i];
    const b = supports[i + 1];
    const length = (b - a) * curve.length;
    const crown = deckBottomAt(curve, (a + b) / 2) - S.archGap;
    let rise = Math.min(length * 0.42, crown - 0.004);
    // The span over the lower track (u = 0 lies inside it) must clear the trains below.
    if (a < 0 && b > 0) {
      const k = Math.min(0.95, (TRAIN_HALF_WIDTH / (length / 2)) * 1.1); // train half-width as a share of the half-span
      const drop = 1 - Math.sqrt(1 - k * k);
      rise = Math.min(rise, (crown - S.clearance) / drop);
    }
    spans.push({ a, b, crown, rise: Math.max(0, rise) });
  }
  return (u) => {
    const span = spans.find(({ a, b }) => u >= a && u <= b);
    if (!span || span.rise < 0.006) return Infinity; // no arch: wall goes down to the deck only
    const x = ((u - span.a) / (span.b - span.a)) * 2 - 1;
    return span.crown - span.rise * (1 - Math.sqrt(Math.max(0, 1 - x * x)));
  };
}

function archRing(archAt) {
  const w = S.deckHalfWidth - 0.001;
  return (f, u) => {
    const top = at(f, 0, -(S.railHeight + S.sleeperHeight + S.deckDepth))[1];
    const bottom = Math.min(top, archAt(u));
    const flat = [[-w, top], [w, top], [w, bottom], [-w, bottom]];
    const points = flat.map(([s, y]) => {
      const p = at(f, s, 0);
      return [p[0], y, p[2]];
    });
    return { points, flat };
  };
}
const ARCH_EDGES = [
  [1, 2, COLORS.stone],
  [2, 3, COLORS.stoneDark],
  [3, 0, COLORS.stone],
];

/**
 * The whole track as a THREE.Group. Materials are exposed on group.userData.materials
 * so the era colour mood (F4) can tint them.
 */
export function buildTrack(THREE, curve, { scale = 1 } = {}) {
  S = trackSize(scale);
  RAIL = railTop(scale);
  TRAIN_HALF_WIDTH = 0.03 * scale;
  const materials = {
    structure: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    rail: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }),
    sleeper: new THREE.MeshStandardMaterial({ color: COLORS.sleeper, roughness: 0.9 }),
    pier: new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.95 }),
  };

  const end = viaductEnd(curve);
  const overlap = 0.004 / curve.length; // deck reaches slightly into the embankment, no gap
  const group = new THREE.Group();
  group.name = 'infinity-track';

  const add = (geometry, material, name) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    group.add(mesh);
  };

  add(sweep(THREE, curve, { from: end, to: 1 - end, ring: embankmentRing, edges: EMBANKMENT_EDGES, capColor: COLORS.stone }),
    materials.structure, 'embankment');
  add(sweep(THREE, curve, { from: -end - overlap, to: end + overlap, ring: deckRing, edges: DECK_EDGES, capColor: COLORS.stone }),
    materials.structure, 'viaduct');
  for (const side of [-1, 1]) {
    add(sweep(THREE, curve, { from: 0, to: 1, closed: true, ring: railRing((side * S.gauge) / 2), edges: RAIL_EDGES }),
      materials.rail, side < 0 ? 'rail-left' : 'rail-right');
  }
  const pierUs = pierPositions(curve, end);
  const archAt = archProfile(curve, [-end, ...pierUs, end]);
  add(sweep(THREE, curve, { from: -end, to: end, ring: archRing(archAt), edges: ARCH_EDGES }), materials.structure, 'arches');
  group.add(piers(THREE, curve, pierUs, materials.pier));
  group.add(sleepers(THREE, curve, materials.sleeper));

  group.userData.materials = materials;
  return group;
}
