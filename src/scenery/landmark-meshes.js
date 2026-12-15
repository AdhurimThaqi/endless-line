// The landmarks of landmarks.js as low-poly meshes, built from boxes and cylinders in the
// island's own colours (the Blender materials), so they look like they belong. Sizes in ticket
// units: a chalet is about 0.04 wide and 0.03 high.
//
// Every builder returns { group, top, rise, animate? }:
//   group   pivot at the landmark's foot, on the ground
//   top     height of the pin above the foot
//   rise    true: grows upwards out of the ground (buildings, towers); false: grows in place
//   animate (seconds) => void, for moving parts (cars, rotor blades)

import { LAKE, ROAD, STATION_AT, carDistance, roadPath } from './landmarks.js';
import { face, makePerson, pathLength, pointAlong, pose, walkAt } from './people.js';
import { RAIL_TOP } from '../track/track-geometry.js';

export const COLORS = {
  wood: '#895a37',
  woodDark: '#6b4b33',
  plaster: '#e7e1d5',
  sand: '#d8c389',
  roof: '#a23d2e',
  window: '#212c39',
  rock: '#898e94',
  steel: '#5d646b',
  asphalt: '#4a4d52',
  white: '#f4f2ec',
  red: '#d52b1e',
  solar: '#1f3b63',
  lamp: '#ffd98a',
  stone: '#a59d8f',
  tunnel: '#15181c',
  yellow: '#e0a93b',
  blue: '#3a6ea5',
  grass: '#6f9a45',
  hay: '#cfa94f',
  concrete: '#b9b6ae',
  green: '#4caf6a',
  verge: '#8b8f78', // gravel shoulder: between asphalt and grass
  cowWhite: '#f1ede4',
  cowBrown: '#8a4a26',
  cowPink: '#e2a3a0',
  cowHoof: '#3a2e28',
  cowHorn: '#e9dcc0',
  snow: '#f7f8fb',
  mountain: '#8e949c',
  mountainDark: '#6f757e',
};

const LIFT = 0.0018; // road surface above the highest grass under it
const TUNNEL = 0.03; // road inside each tunnel: the portal stands this far from the road's end
const VERGE = 0.0045; // gravel shoulder each side, sloping down to the grass
const PROFILE_STEP = 0.004;

/**
 * The road's height along its length: one smooth line both the asphalt and the cars follow, so a
 * car can never sink into the road or nod on the low-poly grass (phone test 13.12.2026). It runs
 * over the highest ground across the road's width, smoothed along it like a real road bed.
 */
const profiles = new WeakMap();
function roadProfile(path, ground) {
  if (profiles.has(ground)) return profiles.get(ground);
  const n = Math.ceil(path.length / PROFILE_STEP);
  const raw = [];
  for (let i = 0; i <= n; i++) {
    const p = path.at((i / n) * path.length);
    let high = -Infinity;
    for (const across of [-1.1, 0, 1.1]) {
      high = Math.max(high, ground(p.x - p.dz * across * (ROAD.width / 2), p.z + p.dx * across * (ROAD.width / 2)));
    }
    raw.push(high);
  }
  // Keep the highest point within 6 steps, then average 3 times over ±2 steps: the averaging
  // reaches 6 steps at most, so the bed stays above every bump without kinks.
  const widen = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 6), i + 7)));
  let smooth = widen;
  for (let pass = 0; pass < 3; pass++) {
    smooth = smooth.map((_, i) => {
      const part = smooth.slice(Math.max(0, i - 2), i + 3);
      return part.reduce((sum, v) => sum + v, 0) / part.length;
    });
  }
  const heights = smooth.map((v) => v + LIFT);
  const at = (d) => {
    const f = Math.min(n, Math.max(0, (d / path.length) * n));
    const i = Math.min(n - 1, Math.floor(f));
    return heights[i] + (heights[i + 1] - heights[i]) * (f - i);
  };
  const profile = { height: at, slope: (d) => (at(d + 0.006) - at(d - 0.006)) / 0.012 };
  profiles.set(ground, profile);
  return profile;
}

/** Puts a vehicle (long side along local x) at distance d on the road, on its lane's side. */
function driveOnRoad(vehicle, path, profile, d, lane) {
  const p = path.at(d);
  const side = lane === 0 ? 1 : -1; // drive on the right
  vehicle.position.set(p.x - p.dz * 0.0052 * side, profile.height(d) + 0.0005, p.z + p.dx * 0.0052 * side);
  vehicle.rotation.set(0, Math.atan2(-p.dz * side, p.dx * side), Math.atan(profile.slope(d) * side), 'YXZ');
  // Switched off only deep inside the rock: through the portal they drive into the dark opening.
  const deep = TUNNEL - 0.016;
  vehicle.visible = d > deep && d < path.length - deep;
}

/** A small car, long side along x, wheels (a dark underbody) on the road. */
function makeCar({ box, group }, color) {
  return group(
    box(0.0128, 0.0016, 0.0066, COLORS.tunnel, 0, 0), // wheels and underbody
    box(0.015, 0.0038, 0.0074, color, 0, 0.0013),
    box(0.0082, 0.0038, 0.0066, color, -0.0013, 0.0051),
    box(0.0084, 0.0024, 0.0068, COLORS.window, -0.0013, 0.0058), // window band
  );
}

export const BLOCK_HEIGHTS = { 'block-1': 0.085, 'block-2': 0.06, 'block-3': 0.07, 'block-4': 0.095 };

/**
 * @param {object} THREE
 * @param {import('./landmarks.js').Landmark} landmark
 * @param {{ ground: (x: number, z: number) => number, landmarks: object[] }} context
 */
export function buildLandmark(THREE, landmark, context) {
  const kit = makeKit(THREE);
  const build = BUILDERS[landmark.kind];
  const result = build(kit, landmark, context);
  result.group.name = `landmark-${landmark.id}`;
  mergeStatic(THREE, result.group);
  return result;
}

/**
 * Phones pay per draw call: merges the landmark's still parts into one mesh per material.
 * Moving parts (marked userData.moving: cars, rotors) stay separate.
 */
export function mergeStatic(THREE, root) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMaterial = new Map();
  const still = [];
  const walk = (node) => {
    if (node.userData.moving) return;
    if (node.isMesh) still.push(node);
    node.children.forEach(walk);
  };
  root.children.forEach(walk);
  if (still.length < 2) return;
  const matrix = new THREE.Matrix4();
  for (const mesh of still) {
    const geometry = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone());
    geometry.applyMatrix4(matrix.multiplyMatrices(toRoot, mesh.matrixWorld));
    if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
    byMaterial.get(mesh.material).push(geometry);
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  // Drop the now empty helper groups.
  const empty = (node) => !node.isMesh && node.children.every(empty) && !node.userData.moving;
  for (const child of [...root.children]) if (empty(child)) child.removeFromParent();
  for (const [material, geometries] of byMaterial) {
    const merged = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      const parts = geometries.map((g) => g.getAttribute(name).array);
      const array = new Float32Array(parts.reduce((n, a) => n + a.length, 0));
      let offset = 0;
      for (const part of parts) {
        array.set(part, offset);
        offset += part.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(array, 3));
    }
    geometries.forEach((g) => g.dispose());
    root.add(new THREE.Mesh(merged, material));
  }
}

function makeKit(THREE) {
  const cache = new Map();
  const material = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!cache.has(key)) {
      cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra }));
    }
    return cache.get(key);
  };
  const box = (w, h, d, color, x = 0, y = 0, z = 0, extra) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color, extra));
    mesh.position.set(x, y + h / 2, z); // y = the box's bottom
    return mesh;
  };
  const cylinder = (rTop, rBottom, h, color, x = 0, y = 0, z = 0, sides = 8) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, sides), material(color));
    mesh.position.set(x, y + h / 2, z);
    return mesh;
  };
  /** A pitched roof along x: a triangular prism. */
  const roof = (w, h, d, color, x = 0, y = 0, z = 0) => {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geometry.rotateY(Math.PI / 2);
    geometry.translate(-w / 2, 0, 0);
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    return mesh;
  };
  const group = (...children) => {
    const g = new THREE.Group();
    if (children.length) g.add(...children);
    return g;
  };
  return { THREE, material, box, cylinder, roof, group };
}

const BUILDERS = {
  pasture(kit, landmark, { ground }) {
    // The cows behind a wooden fence in the foreground of the ticket's picture.
    const { group } = kit;
    const [ax, az] = landmark.at;
    const base = ground(ax, az);
    const h = (x, z) => ground(ax + x, az + z) - base;
    const [hx, hz] = landmark.size;
    const g = group(fence(kit, hx, hz, h, 0));
    for (const [x, z, turn, grazing, bell] of landmark.cows) {
      const cow = makeCow(kit, { grazing, bell });
      cow.position.set(x, h(x, z), z);
      cow.rotation.y = turn;
      g.add(cow);
    }
    return { group: g, top: 0.03, rise: true };
  },

  house({ box, roof, group }, landmark) {
    // A village house by the lake: a plastered ground floor, a timber upper floor with a
    // balcony, a deep red roof, and a small shed beside it.
    const main = group(
      box(0.03, 0.012, 0.02, COLORS.plaster),
      box(0.03, 0.011, 0.02, COLORS.wood, 0, 0.012, 0),
      roof(0.036, 0.011, 0.026, COLORS.roof, 0, 0.023, 0),
      box(0.032, 0.0012, 0.004, COLORS.woodDark, 0, 0.012, 0.012), // balcony
      box(0.032, 0.0035, 0.0008, COLORS.woodDark, 0, 0.0132, 0.0138), // its railing
      box(0.005, 0.005, 0.001, COLORS.window, -0.008, 0.004, 0.0101),
      box(0.005, 0.005, 0.001, COLORS.window, 0.008, 0.004, 0.0101),
      box(0.005, 0.0045, 0.001, COLORS.window, -0.008, 0.016, 0.0101),
      box(0.005, 0.0045, 0.001, COLORS.window, 0.008, 0.016, 0.0101),
      box(0.004, 0.0075, 0.001, COLORS.woodDark, 0, 0, 0.0101), // door
    );
    const shed = group(box(0.012, 0.009, 0.01, COLORS.wood), roof(0.015, 0.006, 0.013, COLORS.roof, 0, 0.009, 0));
    shed.position.set(0.026, 0, -0.004);
    const g = group(main, shed);
    g.rotation.y = ((landmark.turn ?? 0) * Math.PI) / 180;
    return { group: g, top: 0.035, rise: true };
  },

  mountains({ group, THREE, material }, landmark, { ground }) {
    // The snowy range behind the valley, as on the ticket, either side of the hydropower plant:
    // each side one low-poly massif (a height field with its peaks), grey rock with jagged snow
    // fields on top and grassy slopes at the foot, flat-shaded like the rest of the island.
    const look = material('#ffffff', { vertexColors: true });
    const ranges = landmark.ranges.map(([x0, x1]) => {
      const peaks = landmark.peaks.filter(([x]) => x > x0 && x < x1);
      const mesh = new THREE.Mesh(massif(THREE, peaks, x0, x1, landmark.ridge, ground), look);
      mesh.userData.moving = true; // one mesh already; the merge would drop its vertex colours
      return mesh;
    });
    return { group: group(...ranges), top: 0.15, absolute: true, rise: true };
  },

  'station-old'(kit, landmark, context) {
    const { box, roof, group } = kit;
    // Wooden station building behind a low platform along the track.
    const building = group(
      box(0.05, 0.022, 0.02, COLORS.wood, 0, 0, 0.004),
      box(0.052, 0.004, 0.022, COLORS.plaster, 0, 0, 0.004), // stone base
      roof(0.058, 0.014, 0.028, COLORS.roof, 0, 0.022, 0.004),
      box(0.008, 0.01, 0.001, COLORS.window, -0.014, 0.006, -0.0065),
      box(0.008, 0.01, 0.001, COLORS.window, 0.014, 0.006, -0.0065),
      box(0.007, 0.013, 0.001, COLORS.woodDark, 0, 0.004, -0.0065), // door
    );
    const raised = raisedPlatform(kit, landmark, context, false);
    const parts = raised ? raised.parts : [box(0.11, 0.004, 0.016, COLORS.plaster, 0, 0, -0.02)];
    return { group: group(building, ...parts), top: raised ? raised.top : 0.045, rise: true };
  },

  'water-tower'({ box, cylinder, group, THREE }) {
    const legs = [];
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      legs.push(box(0.0022, 0.034, 0.0022, COLORS.woodDark, x * 0.007, 0, z * 0.007));
    }
    const tank = cylinder(0.012, 0.012, 0.016, COLORS.wood, 0, 0.034, 0, 10);
    const hoops = [0.038, 0.045].map((y) => cylinder(0.0125, 0.0125, 0.0015, COLORS.steel, 0, y, 0, 10));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.009, 10), tank.material.clone());
    cap.material.color.set(COLORS.roof);
    cap.position.set(0, 0.05 + 0.0045, 0);
    // The spout that swings over the tender.
    const spout = box(0.016, 0.002, 0.002, COLORS.steel, -0.012, 0.03, 0);
    return { group: group(...legs, tank, ...hoops, cap, spout), top: 0.065, rise: true };
  },

  'power-plant'(kit, landmark, context) {
    const { box, roof, cylinder, group, THREE } = kit;
    const hall = group(
      box(0.075, 0.032, 0.034, COLORS.plaster),
      roof(0.079, 0.012, 0.038, COLORS.roof, 0, 0.032, 0),
    );
    // Tall arched-looking windows along the front.
    for (let i = -2; i <= 2; i++) hall.add(box(0.006, 0.018, 0.001, COLORS.window, i * 0.013, 0.007, 0.0175));
    // Penstock: the pipe bringing water down from the mountain behind.
    // It comes down beside the hall, not behind it, so it can be seen from the front.
    const start = new THREE.Vector3(0.038, 0.012, 0.002);
    const end = new THREE.Vector3(0.078, 0.058, -0.014);
    const length = start.distanceTo(end);
    const pipe = cylinder(0.0035, 0.0035, length, COLORS.steel);
    pipe.position.copy(start).lerp(end, 0.5);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    const anchors = [0.3, 0.6].map((t) => {
      const p = start.clone().lerp(end, t);
      return box(0.008, p.y, 0.008, COLORS.rock, p.x, 0, p.z);
    });
    // The pipe comes down from a rocky ledge with a small reservoir on top.
    const ledge = group(
      box(0.05, end.y + 0.002, 0.03, COLORS.rock, end.x, 0, end.z - 0.006),
      box(0.04, 0.003, 0.022, '#408ec6', end.x, end.y + 0.001, end.z - 0.007),
      box(0.046, 0.008, 0.004, COLORS.plaster, end.x, end.y - 0.004, end.z + 0.006), // dam wall
    );
    // A transmission pylon beside it.
    const pylon = group(
      cylinder(0.0012, 0.003, 0.07, COLORS.steel, 0, 0, 0, 4),
      box(0.03, 0.0015, 0.0015, COLORS.steel, 0, 0.06, 0),
      box(0.022, 0.0015, 0.0015, COLORS.steel, 0, 0.05, 0),
    );
    pylon.position.set(-0.06, 0, 0.005);

    // Made easy to read (user feedback 15.12.2026): water visibly runs down the pipe, a turbine
    // wheel spins by the hall, and power pulses run from the pylon into the overhead line.
    const flow = new THREE.Vector3().subVectors(start, end);
    const dashes = [0, 1, 2, 3].map(() => {
      const dash = box(0.0076, 0.0024, 0.0076, '#7fd0ff', 0, -0.0012, 0, { emissive: '#2a7fb8', emissiveIntensity: 0.6 });
      dash.material.userData.eraMood = true; // keeps its colour in the old photo eras: the energy stands out
      const holder = group(dash);
      holder.quaternion.copy(pipe.quaternion);
      holder.userData.moving = true;
      return holder;
    });
    const wheel = group();
    for (let i = 0; i < 6; i++) {
      const blade = box(0.0016, 0.013, 0.0012, COLORS.steel, 0, -0.0065, 0);
      blade.rotation.z = (i / 6) * Math.PI;
      wheel.add(blade);
    }
    wheel.add(cylinder(0.0028, 0.0028, 0.003, '#7fd0ff', 0, -0.0015, 0, 8).rotateX(Math.PI / 2));
    hall.add(box(0.016, 0.019, 0.004, COLORS.stone, 0.03, 0, 0.0185)); // the turbine's housing
    wheel.position.set(0.03, 0.0095, 0.0218); // on the turbine housing, facing out
    wheel.userData.moving = true;

    const feeder = buildFeeder(kit, landmark, context, new THREE.Vector3(-0.06, 0.06, 0.005));
    const animate = (seconds) => {
      dashes.forEach((holder, i) => {
        const t = (seconds * 0.55 + i / dashes.length) % 1;
        holder.position.copy(end).addScaledVector(flow, t);
      });
      wheel.rotation.z = -seconds * 5;
      feeder?.animate(seconds);
    };
    animate(0);
    const parts = [hall, pipe, ...anchors, ledge, pylon, ...dashes, wheel];
    if (feeder) parts.push(feeder.group);
    return { group: group(...parts), top: 0.06, rise: true, animate };
  },

  road({ box, group, material, THREE }, _landmark, { ground }) {
    const path = roadPath();
    const half = ROAD.width / 2;
    const profile = roadProfile(path, ground);
    const count = Math.ceil(path.length / PROFILE_STEP);
    // Drawn on top of the grass it lies on: phones have little depth precision at this scale.
    const onTop = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
    /**
     * A band along the road between two offsets from its centre line (negative: left). `y(d, w)`
     * gives each edge's height; flat across the road, sloping down for the verges.
     */
    const band = (from, to, inner, outer, y, color, skip) => {
      const positions = [];
      for (let i = 0; i < count; i++) {
        const d0 = (i / count) * path.length;
        const d1 = ((i + 1) / count) * path.length;
        if (d0 < from || d1 > to || skip?.(d0)) continue;
        const [a0, a1, b0, b1] = [d0, d1].flatMap((d) => {
          const p = path.at(d);
          return [inner, outer].map((w) => {
            const x = p.x - p.dz * w;
            const z = p.z + p.dx * w;
            return [x, y(d, w, x, z), z];
          });
        });
        // Wound to face up whichever side of the centre the band is on.
        if (outer > inner) positions.push(...a0, ...a1, ...b0, ...a1, ...b1, ...b0);
        else positions.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, material(color, onTop));
    };
    const flat = (d) => profile.height(d);
    // The verge meets the grass just below its surface, so no gap shows where the ground dips.
    const verge = (d, w, x, z) => (Math.abs(w) <= half ? flat(d) : Math.min(flat(d), ground(x, z) - 0.0004));
    const inside = TUNNEL;
    const g = group(
      band(0, path.length, -half, half, flat, COLORS.asphalt),
      band(0, path.length, half, half + VERGE, verge, COLORS.verge),
      band(0, path.length, -half, -half - VERGE, verge, COLORS.verge),
      // Dashed centre line, kept out of the tunnels.
      band(inside, path.length - inside, -0.0007, 0.0007, (d) => flat(d) + 0.0003, COLORS.white, (d) => d % 0.03 > 0.016),
    );
    // A tunnel portal at each end, set into a rocky knoll in the corner hills.
    for (const end of [0, path.length]) {
      const p = path.at(end === 0 ? TUNNEL : end - TUNNEL);
      const facing = end === 0 ? 1 : -1; // portal faces along the road, towards the island
      const portal = group(
        box(0.036, 0.024, 0.006, COLORS.stone, 0, -0.002, 0),
        box(0.022, 0.016, 0.0065, COLORS.tunnel, 0, -0.002, 0.0004), // the dark opening
        box(0.04, 0.003, 0.008, COLORS.rock, 0, 0.021, 0), // coping
      );
      // One rock outcrop the portal is built into: no grass cap (it hung over the rock like a
      // blob, phone test 13.12.2026). Its top meets the coping and it reaches past the portal's
      // sides, so the portal reads as cut into the hill.
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.028, 0), material(COLORS.rock));
      rock.scale.set(1.35, 0.85, 0.85);
      rock.rotation.y = 0.3;
      rock.position.set(0, 0.001, -0.023);
      const mouth = group(portal, rock);
      // The portal's front (local +z) looks along the road onto the island; the knoll is behind it.
      mouth.rotation.y = Math.atan2(p.dx * facing, p.dz * facing);
      mouth.position.set(p.x, ground(p.x, p.z), p.z);
      g.add(mouth);
    }
    // Cars: two lanes, opposite directions; they come out of one tunnel and drive into the other.
    const cars = [
      { color: COLORS.red, lane: 0, offset: 0 },
      { color: COLORS.yellow, lane: 0, offset: 0.52 },
      { color: COLORS.blue, lane: 1, offset: 0.23 },
      { color: COLORS.white, lane: 1, offset: 0.74 },
    ].map((c) => {
      const car = group(makeCar({ box, group }, c.color));
      car.userData = { ...c, moving: true };
      g.add(car);
      return car;
    });
    const animate = (seconds) => {
      for (const car of cars) {
        const { lane, offset } = car.userData;
        driveOnRoad(car, path, profile, carDistance(seconds, offset, lane, path.length), lane);
      }
    };
    animate(0);
    return { group: g, top: 0.03, rise: true, animate, absolute: true }; // rises out of the ground
  },

  lamps({ box, group }, _landmark, { ground, landmarks }) {
    // Street lamps on the track side of the road, every 0.1, but not in front of the station.
    const path = roadPath();
    const station = landmarks.find((l) => l.id === 'station-new')?.at ?? [0, 0];
    const g = group();
    for (let d = 0.06; d < path.length - 0.05; d += 0.1) {
      const p = path.at(d);
      const x = p.x + p.dz * 0.016;
      const z = p.z - p.dx * 0.016;
      if (Math.hypot(x - station[0], z - station[1]) < 0.06) continue;
      const y = ground(x, z);
      const lamp = group(
        box(0.0016, 0.024, 0.0016, COLORS.steel, 0, 0, 0),
        box(0.0016, 0.0014, 0.006, COLORS.steel, 0, 0.024, 0.0025),
        box(0.003, 0.002, 0.004, COLORS.lamp, 0, 0.0222, 0.0045, { emissive: COLORS.lamp, emissiveIntensity: 0.6 }),
      );
      lamp.position.set(x, y, z);
      lamp.rotation.y = Math.atan2(-p.dz, p.dx); // arm reaches over the road
      g.add(lamp);
    }
    return { group: g, top: 0.03, rise: true, absolute: true };
  },

  playground({ box, cylinder, group, THREE }, landmark) {
    // Between the blocks: a sandpit with a swing, a slide, a seesaw and a bench.
    const sand = group(
      box(0.058, 0.0016, 0.04, COLORS.sand, 0, 0, 0),
      box(0.06, 0.0028, 0.0016, COLORS.wood, 0, 0, -0.0208),
      box(0.06, 0.0028, 0.0016, COLORS.wood, 0, 0, 0.0208),
      box(0.0016, 0.0028, 0.04, COLORS.wood, -0.0298, 0, 0),
      box(0.0016, 0.0028, 0.04, COLORS.wood, 0.0298, 0, 0),
    );
    // Swing: an A-frame at each end, a top bar, two seats on chains.
    const swing = group();
    for (const x of [-0.011, 0.011]) {
      for (const lean of [-1, 1]) {
        const leg = box(0.0012, 0.019, 0.0012, COLORS.red, 0, 0, 0);
        leg.position.set(x, 0, lean * 0.0035);
        leg.rotation.x = lean * -0.19;
        swing.add(leg);
      }
    }
    swing.add(box(0.024, 0.0012, 0.0012, COLORS.red, 0, 0.0182, 0));
    const seats = [-0.005, 0.005].map((x) => {
      const seat = group(
        box(0.0004, 0.012, 0.0004, COLORS.steel, -0.0015, -0.0125, 0),
        box(0.0004, 0.012, 0.0004, COLORS.steel, 0.0015, -0.0125, 0),
        box(0.0042, 0.0008, 0.0026, COLORS.woodDark, 0, -0.0133, 0),
      );
      seat.position.set(x, 0.0182, 0);
      seat.userData.moving = true;
      swing.add(seat);
      return seat;
    });
    swing.position.set(-0.016, 0.0016, -0.008);
    // Slide: a ladder up to a little platform, and the chute down.
    const slide = group(
      box(0.0012, 0.013, 0.0012, COLORS.steel, -0.003, 0, -0.003),
      box(0.0012, 0.013, 0.0012, COLORS.steel, 0.003, 0, -0.003),
      box(0.0012, 0.013, 0.0012, COLORS.steel, -0.003, 0, 0.003),
      box(0.0012, 0.013, 0.0012, COLORS.steel, 0.003, 0, 0.003),
      box(0.0075, 0.0012, 0.0075, COLORS.yellow, 0, 0.013, 0),
      box(0.0075, 0.004, 0.0008, COLORS.yellow, 0, 0.0142, -0.0035),
    );
    const chute = box(0.0055, 0.0008, 0.019, COLORS.blue, 0, 0, 0);
    chute.position.set(0, 0.0065, 0.0115);
    chute.rotation.x = 0.62;
    slide.add(chute);
    slide.position.set(0.014, 0.0016, -0.006);
    // Seesaw.
    const seesaw = group(
      box(0.002, 0.0035, 0.0025, COLORS.steel, 0, 0, 0),
      box(0.02, 0.001, 0.0028, COLORS.yellow, 0, 0.0035, 0),
    );
    seesaw.children[1].rotation.z = 0.14;
    seesaw.position.set(0.005, 0.0016, 0.012);
    // Bench outside the sandpit, and a young tree.
    const bench = group(
      box(0.012, 0.0008, 0.003, COLORS.wood, 0, 0.0028, 0),
      box(0.012, 0.0028, 0.0006, COLORS.wood, 0, 0.0036, -0.0014),
      box(0.0008, 0.0028, 0.0026, COLORS.steel, -0.005, 0, 0),
      box(0.0008, 0.0028, 0.0026, COLORS.steel, 0.005, 0, 0),
    );
    bench.position.set(-0.014, 0, 0.0265);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0075, 0), swing.children[0].material.clone());
    crown.material.color.set(COLORS.grass);
    crown.position.set(0.0, 0.014, 0);
    const tree = group(cylinder(0.0008, 0.0012, 0.009, COLORS.woodDark), crown);
    tree.position.set(0.033, 0, 0.022);
    const g = group(sand, swing, slide, seesaw, bench, tree);
    g.rotation.y = ((landmark.turn ?? 0) * Math.PI) / 180;
    // The swings sway a little, out of step, as if someone just jumped off.
    const animate = (seconds) => {
      seats.forEach((seat, i) => {
        seat.rotation.x = Math.sin(seconds * 2.1 + i * 1.7) * (0.12 + 0.06 * i);
      });
    };
    animate(0);
    return { group: g, top: 0.04, rise: true, animate };
  },

  bus({ box, group }, _landmark, { ground }) {
    // A regional bus joins the cars, in the gap between the two cars of its lane, at their speed.
    const path = roadPath();
    const profile = roadProfile(path, ground);
    const body = group(
      box(0.026, 0.0016, 0.0076, COLORS.tunnel, 0, 0), // wheels and underbody
      box(0.03, 0.0085, 0.0085, COLORS.white, 0, 0.0014),
      box(0.03, 0.0022, 0.0087, COLORS.red, 0, 0.0014), // red skirt
      box(0.026, 0.003, 0.0088, COLORS.window, -0.001, 0.0058), // window band
      box(0.0006, 0.0052, 0.0072, COLORS.window, 0.0151, 0.0036), // windscreen
      box(0.028, 0.0008, 0.0078, COLORS.rock, 0, 0.0099), // roof
    );
    const bus = group(body);
    bus.userData.moving = true;
    const animate = (seconds) => {
      driveOnRoad(bus, path, profile, carDistance(seconds, 0.485, 1, path.length), 1);
    };
    animate(0);
    return { group: group(bus), top: 0.03, rise: true, animate, absolute: true };
  },

  /** A supermarket with its car park (1992 on): more everyday life in the valley. */
  market(kit, landmark, { ground }) {
    const { box, group, THREE } = kit;
    const [ax, az] = landmark.at;
    const base = ground(ax, az);
    const parkTop = carParkTop(ground, landmark.at);
    const building = group(
      box(0.068, 0.022, 0.038, '#ece6da'),
      box(0.072, 0.003, 0.042, '#8d939a', 0, 0.022, 0), // flat roof
      box(0.052, 0.011, 0.001, COLORS.window, 0, 0.002, 0.0192), // shop window
      box(0.0012, 0.011, 0.0014, COLORS.white, -0.009, 0.002, 0.0195), // door frame
      box(0.0012, 0.011, 0.0014, COLORS.white, 0.009, 0.002, 0.0195),
      box(0.022, 0.0012, 0.009, '#f08a24', 0, 0.0145, 0.0235), // canopy over the entrance, above head height
      box(0.068, 0.0065, 0.0012, '#f08a24', 0, 0.0152, 0.0196), // sign band
      box(0.011, 0.0045, 0.008, COLORS.concrete, -0.02, 0.025, -0.008), // roof plant
      box(0.008, 0.0035, 0.006, COLORS.concrete, 0.022, 0.025, -0.01),
    );
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.0055), signMaterial(THREE, 'MARKT'));
    sign.position.set(0, 0.0185, 0.0204);
    sign.userData.moving = true; // kept out of the merge, which drops the texture coordinates
    // The car park in front: asphalt, white bays, parked cars, a trolley shelter.
    const park = group(box(0.074, 0.008, 0.042, COLORS.asphalt, 0, -0.0068, 0.043));
    for (let i = 0; i < 6; i++) park.add(box(0.0008, 0.0003, 0.014, COLORS.white, -0.0315 + i * 0.0126, 0.0012, 0.054));
    [[-0.0252, '#3a6ea5'], [0.0, '#e9e6df'], [0.0252, '#b83a2e'], [-0.0126, '#5d646b']].forEach(([x, color], i) => {
      const car = makeCar(kit, color);
      car.rotation.y = Math.PI / 2 + (i % 2 ? Math.PI : 0);
      car.position.set(x + 0.0063, 0.0012, 0.054);
      park.add(car);
    });
    park.add(box(0.014, 0.005, 0.005, '#9aa3ad', 0.03, 0.0012, 0.027)); // trolleys
    park.add(box(0.016, 0.0008, 0.007, COLORS.steel, 0.03, 0.0065, 0.027)); // their shelter
    park.position.y = parkTop - base;
    return { group: group(building, sign, park), top: 0.04, rise: true };
  },

  /** A bus stop by the road (1992 on) with people waiting. */
  busstop(kit, landmark, { ground, live }) {
    const { box, group, THREE, material } = kit;
    const path = roadPath();
    let best = 0;
    for (let d = 0, min = Infinity; d < path.length; d += 0.002) {
      const p = path.at(d);
      const m = Math.hypot(p.x - landmark.at[0], p.z - landmark.at[1]);
      if (m < min) [min, best] = [m, d];
    }
    const p = path.at(best);
    let [nx, nz] = [-p.dz, p.dx];
    if (nz < 0) [nx, nz] = [-nx, -nz]; // the side away from the track
    const x = p.x + nx * 0.0175;
    const z = p.z + nz * 0.0175;
    const y = ground(x, z);
    const shelter = group(
      box(0.022, 0.0012, 0.009, '#d9dde2', 0, -0.0005, 0), // kerb
      box(0.02, 0.0165, 0.0008, '#bcd6e8', 0, 0, 0.0038, { transparent: true, opacity: 0.55 }), // glass back
      box(0.023, 0.0012, 0.0095, COLORS.steel, 0, 0.0165, 0.0005), // roof, above the people
      box(0.012, 0.0006, 0.003, COLORS.wood, 0, 0.0032, 0.0022), // bench
      box(0.0008, 0.021, 0.0008, COLORS.steel, -0.0125, 0, -0.003), // sign pole
      box(0.004, 0.004, 0.0006, '#e0a93b', -0.0125, 0.0175, -0.003), // the stop sign
    );
    const clothes = material('#ffffff', { vertexColors: true });
    const waiting = [-0.004, 0.0045].map((at, i) => {
      const person = makePerson(THREE, 4, 21 + i * 4, { material: clothes });
      person.position.set(at, 0.0007, 0.0004 - i * 0.0012);
      person.rotation.y = Math.PI; // facing the road
      return person;
    });
    const stop = group(shelter, ...waiting);
    stop.position.set(x, y, z);
    stop.rotation.y = Math.atan2(nx, nz); // the glass back away from the road
    const animate = (seconds) => waiting.forEach((w) => pose(w, seconds, false, false)); // under the roof: no umbrella
    return { group: group(stop), top: 0.025, rise: true, animate, absolute: true };
  },

  /** Cyclists on the village road (2019), at its edge, slower than the cars. */
  cyclists(kit, landmark, { ground, live }) {
    const { box, group, THREE, material } = kit;
    const path = roadPath();
    const profile = roadProfile(path, ground);
    const clothes = material('#ffffff', { vertexColors: true });
    const riders = [0, 1].map((i) => {
      const wheel = () => {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.0017, 0.00032, 4, 10), material(COLORS.tunnel));
        return w;
      };
      const front = wheel();
      front.position.set(0.0032, 0.002, 0);
      const back = wheel();
      back.position.set(-0.0032, 0.002, 0);
      const frame = box(0.0066, 0.0005, 0.0005, i ? COLORS.red : '#2f9e8f', 0, 0.0034, 0);
      const bar = box(0.0005, 0.0026, 0.0024, COLORS.steel, 0.0031, 0.0028, 0);
      const rider = makePerson(THREE, 4, 40 + i * 9, { material: clothes });
      rider.scale.setScalar(0.85);
      rider.rotation.y = Math.PI / 2;
      rider.position.set(-0.0006, 0.0005, 0);
      const bike = group(front, back, frame, bar, rider);
      bike.userData.moving = true;
      return { bike, rider, lane: i, offset: 0.2 + i * 0.47 };
    });
    const animate = (seconds) => {
      for (const r of riders) {
        const d = (((seconds * 0.016 + r.offset * path.length) % path.length) + path.length) % path.length;
        const along = r.lane === 0 ? d : path.length - d;
        driveOnRoad(r.bike, path, profile, along, r.lane);
        const p = path.at(along);
        const side = r.lane === 0 ? 1 : -1;
        r.bike.position.x -= p.dz * 0.0033 * side; // at the road's edge, beside the cars
        r.bike.position.z += p.dx * 0.0033 * side;
        pose(r.rider, seconds * 1.4, true, live?.weather === 'rain');
      }
    };
    animate(0);
    return { group: group(...riders.map((r) => r.bike)), top: 0.02, rise: true, animate, absolute: true };
  },

  meadow(kit, landmark, { ground }) {
    const { box, cylinder, roof, group, THREE } = kit;
    // A fenced hay meadow with haystacks and a small barn: farmland the valley later builds on.
    const [ax, az] = landmark.at;
    const base = ground(ax, az);
    const h = (x, z) => ground(ax + x, az + z) - base;
    const hx = 0.028;
    const hz = 0.045;
    const g = group();
    g.add(fence(kit, hx, hz, h));
    // Haystacks: a round stack with a pointed top, in loose rows.
    for (const [x, z, s] of [[-0.012, -0.026, 1], [0.008, -0.03, 0.85], [-0.006, -0.004, 1.1], [0.014, 0.002, 0.9], [-0.01, 0.022, 0.95], [0.01, 0.026, 1]]) {
      const stack = group(
        cylinder(0.0045 * s, 0.0052 * s, 0.005 * s, COLORS.hay, 0, 0, 0, 7),
        new THREE.Mesh(new THREE.ConeGeometry(0.0046 * s, 0.0055 * s, 7), new THREE.MeshStandardMaterial({ color: COLORS.hay, roughness: 0.9, flatShading: true })),
      );
      stack.children[1].position.y = 0.005 * s + 0.00275 * s;
      stack.position.set(x, h(x, z), z);
      stack.rotation.y = x * 300;
      g.add(stack);
    }
    // A hay barn in the back corner.
    const barn = group(box(0.016, 0.01, 0.012, COLORS.wood), roof(0.018, 0.007, 0.015, COLORS.woodDark, 0, 0.01, 0));
    barn.position.set(0.0, h(0, -0.052), -0.052);
    g.add(barn);
    return { group: g, top: 0.03, rise: true };
  },

  boat({ box, group, THREE }, landmark) {
    // Drifts slowly round the lake. Rowing boat until 1964, then a small sailing boat.
    const sail = landmark.id === 'boat-sail';
    const hull = group(
      box(0.012, 0.0025, 0.005, sail ? COLORS.white : COLORS.wood, 0, -0.0008),
      box(0.004, 0.0025, 0.0035, sail ? COLORS.white : COLORS.wood, 0.0072, -0.0008), // bow
      box(0.0105, 0.0008, 0.0038, sail ? COLORS.blue : COLORS.woodDark, 0, 0.0012), // deck / inside
    );
    hull.children[1].rotation.y = Math.PI / 4;
    const boat = group(hull);
    if (sail) {
      boat.add(box(0.0006, 0.02, 0.0006, COLORS.steel, -0.001, 0.0015, 0));
      const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.009, 0), new THREE.Vector2(0, 0.017)]);
      const cloth = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: COLORS.white, side: THREE.DoubleSide, flatShading: true }));
      cloth.position.set(-0.0008, 0.0035, 0);
      boat.add(cloth);
    } else {
      for (const side of [-1, 1]) {
        const oar = box(0.0005, 0.0005, 0.009, COLORS.woodDark, 0, 0.0014, side * 0.0045);
        oar.rotation.y = side * 0.5;
        boat.add(oar);
      }
    }
    boat.userData.moving = true;
    boat.scale.setScalar(1.4); // big enough to spot from arm's length
    const [cx, cz] = LAKE.centre;
    const [rx, rz] = LAKE.radius;
    const animate = (seconds) => {
      const a = seconds * (sail ? 0.12 : 0.08) + (sail ? 2 : 0);
      boat.position.set(cx + Math.cos(a) * rx, LAKE.level + Math.sin(seconds * 1.7) * 0.0004, cz + Math.sin(a) * rz);
      // Heading along the loop, with a gentle roll.
      boat.rotation.set(Math.sin(seconds * 1.3) * 0.06, Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx), 0, 'YXZ');
    };
    animate(0);
    return { group: group(boat), top: sail ? 0.03 : 0.015, rise: true, animate, absolute: true };
  },

  fuel(kit) {
    return forecourt(kit, false);
  },

  charging(kit) {
    return forecourt(kit, true);
  },

  block({ box, group }, landmark) {
    const h = BLOCK_HEIGHTS[landmark.id] ?? 0.07;
    const color = landmark.id.endsWith('2') || landmark.id.endsWith('4') ? COLORS.sand : COLORS.plaster;
    const g = group(box(0.042, h, 0.032, color));
    // Rows of windows: dark bands on every floor, all four sides.
    for (let y = 0.008; y < h - 0.006; y += 0.0115) {
      g.add(box(0.036, 0.0045, 0.0325, COLORS.window, 0, y, 0));
      g.add(box(0.0425, 0.0045, 0.026, COLORS.window, 0, y, 0));
    }
    g.add(box(0.044, 0.002, 0.034, COLORS.rock, 0, h, 0)); // roof edge
    g.rotation.y = ((landmark.turn ?? 0) * Math.PI) / 180;
    return { group: g, top: h + 0.012, rise: true };
  },

  'station-new'(kit, landmark, context) {
    const { box, group } = kit;
    const raised = raisedPlatform(kit, landmark, context, true);
    const hall = group(
      box(0.05, 0.026, 0.022, '#c9ccd1', 0, 0, 0.006),
      box(0.046, 0.012, 0.001, COLORS.window, 0, 0.008, -0.0052), // glass front
      box(0.05, 0.003, 0.001, COLORS.red, 0, 0.022, -0.0052),
    );
    if (raised) return { group: group(...raised.parts, hall), top: raised.top, rise: true };
    const platform = box(0.12, 0.004, 0.016, COLORS.plaster, 0, 0, -0.02);
    const posts = [-0.045, -0.015, 0.015, 0.045].map((x) => box(0.0016, 0.02, 0.0016, COLORS.steel, x, 0.004, -0.02));
    const canopy = box(0.11, 0.0022, 0.02, COLORS.white, 0, 0.024, -0.02);
    const stripe = box(0.11, 0.0024, 0.0012, COLORS.red, 0, 0.0238, -0.0302);
    return { group: group(platform, ...posts, canopy, stripe, hall), top: 0.042, rise: true };
  },

  walkers({ THREE, group, material }, landmark, context) {
    const { ground, live } = context;
    const clothes = material('#ffffff', { vertexColors: true });
    // A gravel footpath under each route (left out where they walk on something else, e.g. the
    // playground's sand), its height taken over its whole width so no grass shows through it.
    const surfaces = landmark.paths.map((path) => footpath(THREE, path, ground, landmark.footpath !== false));
    const people = landmark.people.map(([path, offset, child, cart], i) => {
      const person = makePerson(THREE, landmark.clothes, i * 3 + path + Math.round(offset * 10) + (landmark.seed ?? 0), { child, material: clothes, cart });
      return { person, path: landmark.paths[path], surface: surfaces[path], offset };
    });
    const options = { speed: landmark.speed, pause: landmark.pause };
    // Shoppers walk on the supermarket's car park, which lies above the sloping meadow.
    const market = landmark.floor && context.landmarks?.find((l) => l.id === landmark.floor);
    const floor = market ? carParkTop(ground, market.at) + 0.0012 : -Infinity;
    const animate = (seconds) => {
      const raining = live?.weather === 'rain';
      for (const p of people) {
        const at = walkAt(p.path, seconds, { ...options, offset: p.offset });
        p.person.position.set(at.x, Math.max(p.surface.height(at.d), floor), at.z);
        face(p.person, at.dx, at.dz);
        pose(p.person, seconds + p.offset * 3, at.walking, raining);
      }
    };
    animate(0);
    const meshes = surfaces.filter((s) => s.mesh).map((s) => s.mesh);
    return { group: group(...meshes, ...people.map((p) => p.person)), top: 0.02, rise: false, animate, absolute: true };
  },

  passengers({ THREE, group, material }, landmark, { ground, live, curve, stopU, railTop }) {
    const clothes = material('#ffffff', { vertexColors: true });
    return stationPassengers(THREE, group, landmark, ground, live, curve, stopU, railTop, clothes);
  },

  turbine({ box, cylinder, group, THREE }) {
    const height = 0.13;
    const tower = cylinder(0.0018, 0.0036, height, COLORS.white, 0, 0, 0, 10);
    const nacelle = box(0.006, 0.005, 0.012, COLORS.white, 0, height - 0.0025, -0.002);
    const rotor = group();
    rotor.userData.moving = true;
    rotor.position.set(0, height, 0.005);
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), nacelle.material));
    for (let i = 0; i < 3; i++) {
      const blade = box(0.0035, 0.048, 0.001, COLORS.white, 0, 0.001, 0);
      const arm = group(blade);
      arm.rotation.z = (i * 2 * Math.PI) / 3;
      rotor.add(arm);
    }
    const phase = Math.random() * Math.PI * 2;
    const animate = (seconds) => {
      rotor.rotation.z = -(seconds * 1.6 + phase);
    };
    return { group: group(tower, nacelle, rotor), top: height + 0.055, rise: true, animate };
  },

  solar({ box, group }, _landmark, { landmarks, ground }) {
    // Tilted panels on the flat roofs of the apartment blocks.
    const g = group();
    for (const block of landmarks.filter((l) => l.kind === 'block')) {
      const h = BLOCK_HEIGHTS[block.id] ?? 0.07;
      const roofPanels = group();
      for (let i = -1; i <= 1; i++) {
        const panel = box(0.011, 0.0012, 0.024, COLORS.solar, i * 0.0125, 0, 0, { metalness: 0.4, roughness: 0.35 });
        panel.rotation.x = -0.35;
        roofPanels.add(panel);
      }
      roofPanels.position.set(block.at[0], ground(block.at[0], block.at[1]) + h + 0.004, block.at[1]);
      roofPanels.rotation.y = ((block.turn ?? 0) * Math.PI) / 180;
      roofPanels.userData.blockId = block.id;
      g.add(roofPanels);
    }
    return { group: g, top: 0.1, rise: false, absolute: true }; // absolute: placed at the origin, not at `at`
  },
};

/**
 * The roadside station facing the road (+z): a petrol station from 1964, a charging station with
 * solar panels on the canopy in 2019. Same place and shape, so the change is easy to see.
 */
/**
 * Split-rail fence round a rectangle (half sizes hx, hz) following the ground h(x, z): posts on
 * the ground, two rails between each pair, a gate gap in the middle of side `gate` (0 back,
 * 1 right, 2 front, 3 left).
 */
function fence({ box, group }, hx, hz, h, gate = 3) {
  const g = group();
  const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  corners.forEach(([x0, z0], i) => {
    const [x1, z1] = corners[(i + 1) % 4];
    const length = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(length / 0.012));
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const px = x0 + (x1 - x0) * t0;
      const pz = z0 + (z1 - z0) * t0;
      const qx = x0 + (x1 - x0) * t1;
      const qz = z0 + (z1 - z0) * t1;
      if (i === gate && k === Math.floor(n / 2)) continue; // the gate
      g.add(box(0.0012, 0.0055, 0.0012, COLORS.woodDark, px, h(px, pz), pz));
      for (const y of [0.0022, 0.0042]) {
        const rail = box(length / n, 0.0007, 0.0007, COLORS.wood, 0, 0, 0);
        rail.position.set((px + qx) / 2, (h(px, pz) + h(qx, qz)) / 2 + y, (pz + qz) / 2);
        rail.rotation.y = -Math.atan2(qz - pz, qx - px);
        g.add(rail);
      }
    }
  });
  return g;
}

/**
 * A Swiss brown-and-white cow (Simmental, as on the ticket), facing +x, standing at y = 0.
 * Larger than life on purpose: at true size it would be two millimetres on the ticket.
 */
function makeCow({ box, group }, { grazing = false, bell = false } = {}) {
  const L = 0.018; // body length
  const legs = [];
  for (const [x, z] of [[0.36, 0.3], [0.36, -0.3], [-0.36, 0.3], [-0.36, -0.3]]) {
    legs.push(box(L * 0.1, L * 0.3, L * 0.1, COLORS.cowWhite, x * L, 0, z * L));
    legs.push(box(L * 0.11, L * 0.06, L * 0.11, COLORS.cowHoof, x * L, 0, z * L)); // hooves
  }
  const body = box(L, L * 0.38, L * 0.5, COLORS.cowWhite, 0, L * 0.28, 0);
  // Brown patches over the back and the front half: slightly larger boxes, so they wrap the body.
  const patches = [
    box(L * 0.46, L * 0.4, L * 0.52, COLORS.cowBrown, L * 0.24, L * 0.29, 0),
    box(L * 0.3, L * 0.3, L * 0.52, COLORS.cowBrown, -L * 0.26, L * 0.37, -L * 0.004),
  ];
  const udder = box(L * 0.16, L * 0.08, L * 0.18, COLORS.cowPink, -L * 0.22, L * 0.21, 0);
  const tail = box(L * 0.04, L * 0.34, L * 0.04, COLORS.cowWhite, -L * 0.52, L * 0.3, 0);
  // Head: brown with a white face, and short horns; lowered to the grass when grazing.
  const head = group(
    box(L * 0.3, L * 0.26, L * 0.26, COLORS.cowBrown, L * 0.12, -L * 0.13, 0),
    box(L * 0.12, L * 0.2, L * 0.2, COLORS.cowWhite, L * 0.29, -L * 0.12, 0), // face and muzzle
    box(L * 0.05, L * 0.05, L * 0.4, COLORS.cowHorn, L * 0.06, L * 0.12, 0), // horns
    box(L * 0.06, L * 0.1, L * 0.14, COLORS.cowBrown, L * 0.03, L * 0.04, L * 0.17), // ears
    box(L * 0.06, L * 0.1, L * 0.14, COLORS.cowBrown, L * 0.03, L * 0.04, -L * 0.17),
  );
  head.position.set(L * 0.5, L * 0.6, 0);
  head.rotation.z = grazing ? -0.95 : -0.1;
  const cow = group(...legs, body, ...patches, udder, tail, head);
  if (bell) cow.add(box(L * 0.1, L * 0.12, L * 0.1, COLORS.yellow, L * 0.53, L * 0.36, 0)); // the bell
  return cow;
}

function forecourt({ box, group }, charging) {
  const g = group(box(0.052, 0.0012, 0.032, COLORS.concrete, 0, 0, 0));
  // Little shop at the back left.
  g.add(
    box(0.02, 0.015, 0.012, COLORS.plaster, -0.014, 0.0012, -0.009),
    box(0.021, 0.0015, 0.013, COLORS.rock, -0.014, 0.0162, -0.009),
    box(0.014, 0.007, 0.0006, COLORS.window, -0.014, 0.004, -0.0029),
  );
  // Canopy over the pumps on four posts.
  for (const x of [0.003, 0.021]) for (const z of [-0.004, 0.008]) g.add(box(0.0012, 0.015, 0.0012, COLORS.steel, x, 0.0012, z));
  g.add(box(0.026, 0.0025, 0.018, COLORS.white, 0.012, 0.0162, 0.002));
  g.add(box(0.0262, 0.0018, 0.0006, charging ? COLORS.green : COLORS.red, 0.012, 0.0165, 0.0112)); // fascia
  if (charging) {
    for (const x of [0.006, 0.018]) g.add(box(0.0105, 0.0008, 0.016, COLORS.solar, x, 0.0188, 0.002, { metalness: 0.4, roughness: 0.35 }));
  }
  // Pumps, or chargers with a green light; one car standing at them.
  for (const x of [0.007, 0.017]) {
    g.add(box(0.0028, 0.0075, 0.0035, charging ? COLORS.white : COLORS.red, x, 0.0012, 0.002));
    g.add(
      box(0.0029, 0.0016, 0.0036, charging ? COLORS.green : COLORS.white, x, 0.0072, 0.002, charging ? { emissive: COLORS.green, emissiveIntensity: 0.5 } : undefined),
    );
  }
  const car = group(
    box(0.015, 0.0045, 0.0075, charging ? COLORS.white : COLORS.blue, 0, 0.0012),
    box(0.008, 0.004, 0.0068, charging ? COLORS.white : COLORS.blue, -0.0012, 0.0057),
    box(0.0084, 0.0026, 0.007, COLORS.window, -0.0012, 0.0062),
  );
  car.position.set(0.012, 0.0, 0.0085);
  g.add(car);
  // Price sign by the road (no brand).
  g.add(
    box(0.0012, 0.022, 0.0012, COLORS.steel, -0.022, 0, 0.013),
    box(0.007, 0.008, 0.0012, charging ? COLORS.green : COLORS.red, -0.022, 0.016, 0.013),
    box(0.0055, 0.0035, 0.0013, COLORS.white, -0.022, 0.0175, 0.013),
  );
  return { group: g, top: 0.035, rise: true };
}

/**
 * The power line from the plant's pylon to the nearest point of the overhead line, with pulses
 * of light running along it: the power reaching the train. Null without an overhead line.
 */
function buildFeeder({ THREE, group }, landmark, { ground, wire }, pylonTop) {
  if (!wire?.length) return null;
  const [ax, az] = landmark.at;
  const base = ground(ax, az);
  const from = pylonTop.clone();
  const fromAbs = new THREE.Vector3(ax + from.x, base + from.y, az + from.z);
  let best = wire[0];
  for (const p of wire) if (p.distanceToSquared(fromAbs) < best.distanceToSquared(fromAbs)) best = p;
  const to = new THREE.Vector3(best.x - ax, best.y - base, best.z - az);
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * 0.012; // the cable sags
    points.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), new THREE.LineBasicMaterial({ color: '#2b2f33' }));
  cable.userData.moving = true; // a line, not merged with the meshes
  const pulseMaterial = new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true });
  pulseMaterial.userData.eraMood = true; // in colour even in sepia 1919
  const pulses = [0, 1, 2].map(() => {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), pulseMaterial);
    pulse.userData.moving = true;
    return pulse;
  });
  return {
    group: group(cable, ...pulses),
    animate(seconds) {
      pulses.forEach((pulse, i) => {
        const t = (seconds * 0.4 + i / pulses.length) % 1;
        pulse.position.copy(curve.getPointAt(t));
        pulse.scale.setScalar(t > 0.92 ? 1 + (t - 0.92) * 18 : 1); // flashes into the wire
      });
      pulseMaterial.opacity = 0.75 + Math.sin(seconds * 6) * 0.25;
    },
  };
}

// Passengers wait on the platform. When the train stops they walk to its doors and get in; two
// get off and leave by the stair tower. After it has gone, new passengers come up one by one.
// They move in platform coordinates (along the track, across from the platform edge), so they
// stay on the raised platform where it follows the track's curve and slope.
const SPOTS = [-0.04, -0.017, 0.006, 0.03]; // along the track from the stop
const DOORS = [-0.014, 0.014];
const STAIRS = 0.11 * 0.32; // where the stair tower meets the platform (raisedPlatform)

function stationPassengers(THREE, group, landmark, ground, live, curve, stopU, railTop, clothes) {
  if (!curve || stopU === null || stopU === undefined) return { group: group(), top: 0.03, rise: false, absolute: true };
  const wait = 0.016 * 0.45;
  const make = (i) => {
    const person = makePerson(THREE, landmark.clothes, i * 5 + 1, { material: clothes });
    person.scale.setScalar(0.001);
    person.visible = false;
    return { person, mode: 'gone', a: STAIRS, c: 0.01, target: null, then: null, wait: 1 + i * 1.6, size: 0, grow: 0 };
  };
  const waiting = SPOTS.map((_, i) => Object.assign(make(i), { spot: i }));
  const leaving = [make(7), make(8)];
  let phase = 'run';
  let last = null;
  const walkTo = (p, target, then) => Object.assign(p, { mode: 'walk', target, then });
  const appear = (p, a, c) => Object.assign(p, { a, c, grow: 1 });
  const place = (a, c) => platformPlace(curve, stopU, a, c, railTop);

  function update(p, dt, seconds) {
    if (p.wait > 0) {
      p.wait -= dt;
      return;
    }
    if (p.mode === 'gone' && p.spot !== undefined && p.respawn !== false) {
      appear(p, STAIRS, 0.012);
      walkTo(p, [SPOTS[p.spot], wait], 'stand');
    }
    if (p.mode === 'gone') return;
    let walking = false;
    const here = place(p.a, p.c);
    if (p.mode === 'walk') {
      const da = p.target[0] - p.a;
      const dc = p.target[1] - p.c;
      const d = Math.hypot(da, dc);
      const stepLength = 0.012 * dt;
      if (d <= stepLength) {
        p.a = p.target[0];
        p.c = p.target[1];
        p.mode = p.then === 'stand' ? 'stand' : 'vanish';
      } else {
        p.a += (da / d) * stepLength;
        p.c += (dc / d) * stepLength;
        const next = place(p.a + (da / d) * 0.002, p.c + (dc / d) * 0.002);
        face(p.person, next.x - here.x, next.z - here.z);
        walking = true;
      }
    }
    if (p.mode === 'stand') {
      const track = place(p.a, p.c - 0.01);
      face(p.person, track.x - here.x, track.z - here.z);
    }
    if (p.mode === 'vanish') p.grow = -1;
    p.size = Math.min(1, Math.max(0, p.size + p.grow * dt * 4));
    if (p.size === 0 && p.grow < 0) {
      p.mode = 'gone';
      p.grow = 0;
    }
    p.person.visible = p.size > 0.001;
    p.person.scale.setScalar(Math.max(0.001, p.size));
    p.person.position.set(here.x, here.y, here.z);
    pose(p.person, seconds, walking, raining);
  }

  let raining = false;
  const animate = (seconds) => {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, seconds - last));
    last = seconds;
    raining = live?.weather === 'rain';
    const now = live?.phase ?? 'run';
    if (now === 'dwell' && phase !== 'dwell') {
      // The train is in: the waiting passengers board, two others get off.
      waiting.forEach((p, i) => {
        p.respawn = false;
        if (p.mode !== 'stand' && p.mode !== 'walk') return;
        p.wait = 0.3 + i * 0.45;
        walkTo(p, [DOORS[i % 2], 0.001], 'vanish');
      });
      leaving.forEach((p, i) => {
        p.wait = 0.4 + i * 0.9;
        appear(p, DOORS[(i + 1) % 2], 0.001);
        p.size = 0.001;
        walkTo(p, [STAIRS, 0.012], 'vanish');
      });
    }
    if (now !== 'dwell' && phase === 'dwell') {
      // Departed: new passengers come up over the next lap.
      waiting.forEach((p, i) => {
        p.respawn = true;
        if (p.mode === 'gone') p.wait = 4 + i * 3.5;
      });
    }
    phase = now;
    for (const p of waiting) update(p, dt, seconds);
    for (const p of leaving) update(p, dt, seconds);
  };
  animate(0);
  return { group: group(...waiting.map((p) => p.person), ...leaving.map((p) => p.person)), top: 0.03, rise: false, animate, absolute: true };
}

// The station's platform. The track beside the station runs on the viaduct, 9 cm up (found when
// the train first stopped there, 15.12.2026), so the platform is raised to the train on pillars,
// follows the curve of the track, and a stair tower leads down to the station building.
export const PLATFORM_SPAN = 0.11; // along the track
const DECK_EDGE = 0.024; // viaduct deck half width (src/track/track-geometry.js) and a little air
const PLATFORM_WIDTH = 0.016;

/**
 * A place beside the track at the stop, in island space: `along` the track from the stop and
 * `across` from the deck edge outwards (towards the station). Returns { x, y, z, angle } with y
 * at the platform's top and angle the track's heading (rotation about y).
 */
export function platformPlace(curve, stopU, along, across, railTop = RAIL_TOP) {
  const u = (((stopU + along / curve.length) % 1) + 1) % 1;
  const p = curve.pointAt(u);
  const q = curve.pointAt((u + 0.001) % 1);
  let tx = q[0] - p[0];
  let tz = q[2] - p[2];
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl;
  tz /= tl;
  let nx = -tz;
  let nz = tx;
  if (nx * (STATION_AT[0] - p[0]) + nz * (STATION_AT[1] - p[2]) < 0) {
    nx = -nx;
    nz = -nz;
  }
  const off = DECK_EDGE + across;
  // The platform's top a little above the rails, level with the train's floor.
  return { x: p[0] + nx * off, y: p[1] + railTop + 0.0015, z: p[2] + nz * off, angle: Math.atan2(-tz, tx) };
}

function raisedPlatform({ box, cylinder, group }, landmark, { ground, curve, stopU, railTop }, modern) {
  const placeAt = (a, c) => platformPlace(curve, stopU, a, c, railTop);
  if (!curve || stopU === undefined || stopU === null) return null;
  const [ax, az] = landmark.at;
  const base = ground(ax, az);
  const parts = [];
  const segments = 20; // short pieces, so the deck follows the curve without gaps
  const step = PLATFORM_SPAN / segments;
  const deckColor = modern ? COLORS.concrete : COLORS.wood;
  let top = 0;
  // One level roof over the whole platform (the deck below follows the track's slope).
  let roofY = 0;
  for (let i = 0; i < segments; i++) roofY = Math.max(roofY, placeAt((i + 0.5 - segments / 2) * step, 0).y);
  roofY += 0.021 - base;
  for (let i = 0; i < segments; i++) {
    const along = (i + 0.5 - segments / 2) * step;
    const mid = placeAt(along, PLATFORM_WIDTH / 2);
    top = Math.max(top, mid.y - base);
    const deck = box(step * 1.25, 0.004, PLATFORM_WIDTH, deckColor, mid.x - ax, mid.y - base - 0.004, mid.z - az);
    deck.rotation.y = mid.angle;
    parts.push(deck);
    const edge = box(step * 1.25, 0.0012, 0.0022, modern ? COLORS.white : COLORS.plaster, 0, 0, 0);
    const lip = placeAt(along, 0.0011);
    edge.position.set(lip.x - ax, lip.y - base - 0.0005, lip.z - az);
    edge.rotation.y = mid.angle;
    parts.push(edge); // the platform edge line
    if (i % 5 === 2) {
      // Pillars from the ground up to the deck, at its outer edge.
      const foot = placeAt(along, PLATFORM_WIDTH * 0.8);
      const groundY = ground(foot.x, foot.z);
      const h = foot.y - 0.004 - groundY;
      parts.push(cylinder(0.0022, 0.0028, h, COLORS.stone, foot.x - ax, groundY - base, foot.z - az, 6));
    }
    if (modern && i % 4 === 1) {
      const post = placeAt(along, PLATFORM_WIDTH * 0.85);
      parts.push(box(0.0016, roofY - (post.y - base), 0.0016, COLORS.steel, post.x - ax, post.y - base, post.z - az));
    }
    // Canopy (modern) or a railing (old) along the outer edge.
    if (modern) {
      const roofAt = placeAt(along, PLATFORM_WIDTH * 0.55);
      const canopy = box(step * 1.3, 0.0022, PLATFORM_WIDTH * 1.15, COLORS.white, roofAt.x - ax, roofY, roofAt.z - az);
      canopy.rotation.y = mid.angle;
      parts.push(canopy);
    } else {
      const rail = placeAt(along, PLATFORM_WIDTH - 0.001);
      const bar = box(step * 1.25, 0.001, 0.001, COLORS.woodDark, rail.x - ax, rail.y - base + 0.006, rail.z - az);
      bar.rotation.y = mid.angle;
      parts.push(bar);
    }
  }
  // Stair tower beside the building, up to the platform's outer edge, with a short bridge.
  const end = placeAt(STAIRS, PLATFORM_WIDTH + 0.009);
  const towerH = end.y - ground(end.x, end.z);
  const tower = box(0.016, towerH + 0.006, 0.014, modern ? '#c9ccd1' : COLORS.stone, end.x - ax, ground(end.x, end.z) - base, end.z - az);
  tower.rotation.y = end.angle;
  parts.push(tower);
  for (let k = 0; k < 3; k++) {
    const w = box(0.006, 0.008, 0.001, COLORS.window, 0, 0, 0);
    w.position.set(end.x - ax, ground(end.x, end.z) - base + 0.015 + k * 0.022, end.z - az);
    w.rotation.y = end.angle;
    w.translateZ(0.0072);
    parts.push(w);
  }
  if (modern) parts.push(box(0.017, 0.0024, 0.015, COLORS.red, end.x - ax, end.y - base + 0.006, end.z - az));
  return { parts, top: top + 0.035 };
}

const PATH_WIDTH = 0.0075;
const PATH_STEP = 0.003;

/**
 * A footpath along a route of [x, z] points: { height(d), mesh } where height(d) is the walking
 * surface at distance d along it. Its height is the highest ground across its width, smoothed
 * along it, plus a little, so the path always lies on top of the grass (phone test 15.12.2026:
 * people half in the grass). `visible` false: only the height, no gravel.
 */
function footpath(THREE, path, ground, visible) {
  const length = pathLength(path);
  const n = Math.max(2, Math.ceil(length / PATH_STEP));
  const raw = [];
  const across = [];
  for (let i = 0; i <= n; i++) {
    const p = pointAlong(path, (i / n) * length);
    const side = [-p.dz, p.dx];
    across.push({ p, side });
    let high = -Infinity;
    for (const k of [-1, -0.5, 0, 0.5, 1]) high = Math.max(high, ground(p.x + side[0] * k * PATH_WIDTH, p.z + side[1] * k * PATH_WIDTH));
    raw.push(high);
  }
  const widened = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 2), i + 3)));
  const heights = widened.map((_, i) => {
    const part = widened.slice(Math.max(0, i - 2), i + 3);
    return part.reduce((a, b) => a + b, 0) / part.length + 0.0009;
  });
  const height = (d) => {
    const f = Math.min(n, Math.max(0, (d / length) * n));
    const i = Math.min(n - 1, Math.floor(f));
    return heights[i] + (heights[i + 1] - heights[i]) * (f - i);
  };
  if (!visible) return { height, mesh: null };
  const positions = [];
  const half = PATH_WIDTH / 2;
  for (let i = 0; i < n; i++) {
    const a = across[i];
    const b = across[i + 1];
    const ya = heights[i] - 0.0006;
    const yb = heights[i + 1] - 0.0006;
    const al = [a.p.x + a.side[0] * half, ya, a.p.z + a.side[1] * half];
    const ar = [a.p.x - a.side[0] * half, ya, a.p.z - a.side[1] * half];
    const bl = [b.p.x + b.side[0] * half, yb, b.p.z + b.side[1] * half];
    const br = [b.p.x - b.side[0] * half, yb, b.p.z - b.side[1] * half];
    positions.push(...al, ...br, ...ar, ...al, ...bl, ...br);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: '#cbbd96', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  );
  mesh.name = 'footpath';
  return { height, mesh };
}

/** A shop sign: white letters on the sign colour, drawn once into a texture. */
function signMaterial(THREE, text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 42;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f08a24';
  g.fillRect(0, 0, 256, 42);
  g.fillStyle = '#ffffff';
  g.font = 'bold 32px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 23);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 });
}

/** The supermarket's car park lies level on the highest ground under it (the meadow slopes). */
function carParkTop(ground, [ax, az]) {
  let top = -Infinity;
  for (let x = -0.036; x <= 0.036; x += 0.012) for (let z = 0.022; z <= 0.064; z += 0.007) top = Math.max(top, ground(ax + x, az + z));
  return top;
}

const ROCK = ['#848b95', '#737a85', '#8f969f'];
const SNOW = '#f3f5f8';
const FOOT = '#7f8e6c'; // grassy lower slopes, between the island's grass and the rock

/** A small deterministic noise in [-1, 1] for a grid point. */
function jitter(i, j, salt) {
  const v = Math.sin(i * 12.9898 + j * 78.233 + salt * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/**
 * One mountain massif between x0 and x1, its ridge along z = ridge: a jittered height-field grid
 * whose heights are the peaks' bell shapes, falling to the ground at every edge. Faces coloured by
 * height and steepness (snow on top, rock, a grassy foot). Non-indexed, so each face is flat.
 * peaks: [x, z, height, width]; ground(x, z): the island's surface height.
 */
export function massif(THREE, peaks, x0, x1, ridge, ground) {
  const NX = 30;
  const NZ = 11;
  const DEPTH = 0.13; // front to back
  const grid = [];
  for (let i = 0; i < NX; i++) {
    const row = [];
    for (let j = 0; j < NZ; j++) {
      const edge = i === 0 || j === 0 || i === NX - 1 || j === NZ - 1;
      const u = (i + (edge ? 0 : jitter(i, j, 1) * 0.3)) / (NX - 1);
      const v = (j + (edge ? 0 : jitter(i, j, 2) * 0.3)) / (NZ - 1);
      const x = x0 + u * (x1 - x0);
      const z = ridge - DEPTH / 2 + v * DEPTH;
      // Across the range: highest on the ridge, down to nothing at the front and back.
      const across = Math.max(0, 1 - Math.abs(z - ridge) / (DEPTH / 2));
      const along = Math.min(1, u * 6, (1 - u) * 6); // and down at both ends
      let h = 0;
      let top = 0; // the height of the peak this point belongs to, for the snow line
      for (const [px, , height, width] of peaks) {
        const bell = height * Math.exp(-((x - px) ** 2) / (2 * (width * 0.85) ** 2));
        if (bell > h) {
          h = bell;
          top = height;
        }
      }
      h *= across ** 0.9 * along;
      if (!edge) h *= 1 + jitter(i, j, 3) * 0.12; // rough, not smooth
      const base = ground(x, z) - 0.004;
      row.push({ p: [x, base + h, z], h, top: top || 1 });
    }
    grid.push(row);
  }
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const face = (p, q, r, salt) => {
    if (p.h + q.h + r.h < 0.003) return; // flat ground: the island shows there anyway
    a.set(...p.p);
    b.set(...q.p);
    c.set(...r.p);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const rel = (p.h + q.h + r.h) / 3 / Math.max(p.top, q.top, r.top);
    const snowLine = 0.6 + jitter(salt, 7, 4) * 0.1;
    if (rel > snowLine && n.y > 0.25) color.set(SNOW);
    else if (rel < 0.16) color.set(FOOT);
    else color.set(ROCK[Math.floor((jitter(salt, 3, 5) + 1) * 1.5) % ROCK.length]);
    positions.push(...p.p, ...q.p, ...r.p);
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  };
  for (let i = 0; i < NX - 1; i++) {
    for (let j = 0; j < NZ - 1; j++) {
      const p00 = grid[i][j];
      const p10 = grid[i + 1][j];
      const p01 = grid[i][j + 1];
      const p11 = grid[i + 1][j + 1];
      // Alternate the diagonal, so the facets do not all line up.
      if ((i + j) % 2) {
        face(p00, p01, p10, i * 31 + j);
        face(p10, p01, p11, i * 31 + j + 500);
      } else {
        face(p00, p01, p11, i * 31 + j);
        face(p00, p11, p10, i * 31 + j + 500);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
