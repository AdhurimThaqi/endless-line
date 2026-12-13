// The landmarks of landmarks.js as low-poly meshes, built from boxes and cylinders in the
// island's own colours (the Blender materials), so they look like they belong. Sizes in ticket
// units: a chalet is about 0.04 wide and 0.03 high.
//
// Every builder returns { group, top, rise, animate? }:
//   group   pivot at the landmark's foot, on the ground
//   top     height of the pin above the foot
//   rise    true: grows upwards out of the ground (buildings, towers); false: grows in place
//   animate (seconds) => void, for moving parts (cars, rotor blades)

import { ROAD, carX } from './landmarks.js';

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
};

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
  'station-old'({ box, roof, group }) {
    // Wooden station building behind a low platform along the track.
    const building = group(
      box(0.05, 0.022, 0.02, COLORS.wood, 0, 0, 0.004),
      box(0.052, 0.004, 0.022, COLORS.plaster, 0, 0, 0.004), // stone base
      roof(0.058, 0.014, 0.028, COLORS.roof, 0, 0.022, 0.004),
      box(0.008, 0.01, 0.001, COLORS.window, -0.014, 0.006, -0.0065),
      box(0.008, 0.01, 0.001, COLORS.window, 0.014, 0.006, -0.0065),
      box(0.007, 0.013, 0.001, COLORS.woodDark, 0, 0.004, -0.0065), // door
    );
    const platform = box(0.11, 0.004, 0.016, COLORS.plaster, 0, 0, -0.02);
    return { group: group(building, platform), top: 0.045, rise: true };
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

  'power-plant'({ box, roof, cylinder, group, THREE }) {
    const hall = group(
      box(0.075, 0.032, 0.034, COLORS.plaster),
      roof(0.079, 0.012, 0.038, COLORS.roof, 0, 0.032, 0),
    );
    // Tall arched-looking windows along the front.
    for (let i = -2; i <= 2; i++) hall.add(box(0.006, 0.018, 0.001, COLORS.window, i * 0.013, 0.007, 0.0175));
    // Penstock: the pipe bringing water down from the mountain behind.
    const start = new THREE.Vector3(0.02, 0.012, -0.016);
    const end = new THREE.Vector3(0.03, 0.058, -0.04);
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
    return { group: group(hall, pipe, ...anchors, ledge, pylon), top: 0.06, rise: true };
  },

  road({ box, group }, landmark, { ground }) {
    const z0 = landmark.at[1];
    const base = ground(landmark.at[0], z0);
    const half = ROAD.width / 2;
    /** Height and sideways tilt of the ground under the road at x (the island's rim slopes). */
    const lie = (x, z = z0) => {
      const back = ground(x, z - half);
      const front = ground(x, z + half);
      return { y: (back + front) / 2 - base, tilt: Math.atan2(front - back, ROAD.width) };
    };
    const g = group();
    const segments = 12;
    const span = (ROAD.to - ROAD.from) / segments;
    for (let i = 0; i < segments; i++) {
      const x = ROAD.from + span * (i + 0.5);
      const { y, tilt } = lie(x);
      const piece = group(
        box(span + 0.002, 0.003, ROAD.width, COLORS.asphalt, 0, -0.0012, 0),
        box(span * 0.45, 0.0006, 0.0014, COLORS.white, 0, 0.0018, 0),
      );
      piece.position.set(x, y, 0);
      piece.rotation.x = tilt;
      g.add(piece);
    }
    // Cars: two lanes, opposite directions.
    const cars = [
      { color: COLORS.red, lane: 0, offset: 0 },
      { color: '#f2c14e', lane: 0, offset: 0.45 },
      { color: '#3a6ea5', lane: 1, offset: 0.2 },
      { color: COLORS.white, lane: 1, offset: 0.7 },
    ].map((c) => {
      const car = group(
        box(0.016, 0.005, 0.008, c.color, 0, 0.0015),
        box(0.008, 0.0045, 0.007, c.color, -0.0015, 0.0065),
        box(0.0085, 0.003, 0.0072, COLORS.window, -0.0015, 0.007),
      );
      car.userData = { ...c, moving: true };
      g.add(car);
      return car;
    });
    const animate = (seconds) => {
      for (const car of cars) {
        const { lane, offset } = car.userData;
        const x = carX(seconds, offset, lane);
        const dz = lane === 0 ? 0.0055 : -0.0055;
        const { y, tilt } = lie(Math.round(x * 100) / 100); // cached ground samples
        car.position.set(x, y + Math.tan(tilt) * dz, dz);
        car.rotation.set(tilt, lane === 0 ? 0 : Math.PI, 0, 'YXZ');
        // Shrink away at the ends of the road instead of popping.
        const edge = Math.min(x - ROAD.from, ROAD.to - x);
        car.scale.setScalar(Math.min(1, Math.max(0.0001, edge / 0.03)));
      }
    };
    animate(0);
    return { group: g, top: 0.03, rise: false, animate };
  },

  lamps({ box, group }, landmark, { ground }) {
    const z0 = landmark.at[1];
    const g = group();
    for (let x = -0.38; x <= 0.39; x += 0.127) {
      const y = ground(x, z0 - 0.016) - ground(landmark.at[0], z0);
      g.add(box(0.0016, 0.024, 0.0016, COLORS.steel, x, y, -0.016));
      g.add(box(0.006, 0.0014, 0.0016, COLORS.steel, x, y + 0.024, -0.0135));
      g.add(box(0.004, 0.002, 0.003, COLORS.lamp, x, y + 0.022, -0.0115, { emissive: COLORS.lamp, emissiveIntensity: 0.6 }));
    }
    return { group: g, top: 0.03, rise: true };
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

  'station-new'({ box, group }) {
    const platform = box(0.12, 0.004, 0.016, COLORS.plaster, 0, 0, -0.02);
    const posts = [-0.045, -0.015, 0.015, 0.045].map((x) => box(0.0016, 0.02, 0.0016, COLORS.steel, x, 0.004, -0.02));
    const canopy = box(0.11, 0.0022, 0.02, COLORS.white, 0, 0.024, -0.02);
    const stripe = box(0.11, 0.0024, 0.0012, COLORS.red, 0, 0.0238, -0.0302);
    const hall = group(
      box(0.05, 0.026, 0.022, '#c9ccd1', 0, 0, 0.006),
      box(0.046, 0.012, 0.001, COLORS.window, 0, 0.008, -0.0052), // glass front
      box(0.05, 0.003, 0.001, COLORS.red, 0, 0.022, -0.0052),
    );
    return { group: group(platform, ...posts, canopy, stripe, hall), top: 0.042, rise: true };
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
