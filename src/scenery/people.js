// People on the island: villagers walking about, shoppers and passengers at the station.
// Low-poly figures in the island's style (round head with hair or a hat, a coat or jacket that
// is wider at the hem, arms and legs that swing as they walk), vertex-coloured so a person is
// four meshes: body, two legs, an umbrella shown only in the rain. Sizes in island units, a
// little larger than life like the cows: a person is about 0.013 tall, a chalet 0.03.
// (Redone 15.12.2026: the first, boxy version looked generated.)

export const PERSON_HEIGHT = 0.013;
const HIP = 0.0047;
const SHOULDER = 0.0091;
const WALK_SPEED = 0.011; // island units per second
const STEP_HZ = 1.9; // leg swings per second while walking

/** Clothes per era: dark coats and hats in 1902, brighter jackets towards today. */
export const CLOTHES = [
  { coats: ['#3b3a40', '#5a4a3a', '#2f3a4f', '#6b5d4f'], long: 0.7, hats: 0.75 },
  { coats: ['#45403a', '#2f3a4f', '#6a5240', '#3d4a3a'], long: 0.6, hats: 0.6 },
  { coats: ['#a83a32', '#3f5f8a', '#c9a24a', '#5b6b4a'], long: 0.35, hats: 0.15 },
  { coats: ['#2f6f9f', '#7a3b8f', '#d07a2a', '#2e8c6a'], long: 0.15, hats: 0 },
  { coats: ['#e0533c', '#2f9e8f', '#f2c14e', '#3b5bdb'], long: 0.1, hats: 0 },
];
const SKIN = ['#f0d2b4', '#e2b48f', '#c48f6a', '#8d5a3b'];
const HAIR = ['#2a211c', '#5b3b24', '#b8874a', '#8f8a84', '#1a1a1a'];
const TROUSERS = ['#2b2d33', '#3d4a5c', '#4a3f35', '#5a5f66'];
const UMBRELLAS = ['#d52b1e', '#2f6f9f', '#2b2d33', '#e0a93b'];

/** A deterministic 0 … 1 from a seed and a salt, so a person always looks the same. */
const pick = (seed, salt) => {
  const x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const choose = (list, seed, salt) => list[Math.floor(pick(seed, salt) * list.length) % list.length];

/** A geometry painted one colour (non-indexed, no UVs), ready to merge. */
function paint(THREE, geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function merge(THREE, geometries) {
  const count = geometries.reduce((n, g) => n + g.attributes.position.count, 0);
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const array = new Float32Array(count * 3);
    let offset = 0;
    for (const g of geometries) {
      array.set(g.attributes[name].array, offset);
      offset += g.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  geometries.forEach((g) => g.dispose());
  return merged;
}

/**
 * A person facing +z, feet at y 0. `seed` picks face, hair, clothes; `child` makes a smaller
 * one. `material`: a vertex-coloured material of this scene (never shared between scenes: each
 * scene's colour mood binds its own materials). userData.moving keeps it out of the landmark
 * merge; userData.legs and .arms swing while walking; userData.umbrella shows in the rain.
 */
export function makePerson(THREE, era, seed, { child = false, material, cart = false } = {}) {
  const clothes = CLOTHES[Math.min(CLOTHES.length - 1, Math.max(0, era))];
  const coat = choose(clothes.coats, seed, 1);
  const skin = choose(SKIN, seed, 2);
  const hair = choose(HAIR, seed, 3);
  const trousers = choose(TROUSERS, seed, 4);
  const longCoat = pick(seed, 5) < clothes.long;
  const hat = pick(seed, 6) < clothes.hats;
  const geo = (g, color, x, y, z, rx = 0) => {
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    return paint(THREE, g, color);
  };

  // Body: a jacket (or a long coat down to the knees), neck, head, hair or a hat.
  const hem = longCoat ? 0.0026 : 0.0043;
  const torso = new THREE.CylinderGeometry(0.0016, longCoat ? 0.0024 : 0.0019, SHOULDER - hem + 0.0004, 7, 1, true);
  torso.scale(1, 1, 0.72);
  const parts = [
    geo(torso, coat, 0, (SHOULDER + hem) / 2, 0),
    geo(new THREE.SphereGeometry(0.0017, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2), coat, 0, SHOULDER - 0.0002, 0), // shoulders
    geo(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0008, 5, 1, true), skin, 0, SHOULDER + 0.0006, 0),
    geo(new THREE.SphereGeometry(0.0016, 7, 5), skin, 0, SHOULDER + 0.0022, 0.0001),
  ];
  if (hat) {
    parts.push(geo(new THREE.CylinderGeometry(0.0024, 0.0024, 0.00028, 8), '#26262a', 0, SHOULDER + 0.0032, 0));
    parts.push(geo(new THREE.CylinderGeometry(0.0013, 0.0015, 0.0014, 7, 1), '#26262a', 0, SHOULDER + 0.0039, 0));
  } else {
    const cap = new THREE.SphereGeometry(0.00172, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.55);
    parts.push(geo(cap, hair, 0, SHOULDER + 0.0024, -0.00012));
  }
  // Arms hang slightly forward of the body's sides, hands in skin colour.
  for (const side of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.00052, 0.00048, 0.0039, 5, 1, true);
    arm.rotateZ(side * 0.12);
    parts.push(geo(arm, coat, side * 0.0021, SHOULDER - 0.0021, 0.0001));
    parts.push(geo(new THREE.BoxGeometry(0.00085, 0.0011, 0.00085), skin, side * 0.0024, SHOULDER - 0.0043, 0.0002));
  }
  if (cart) {
    // A shopping trolley pushed in front.
    parts.push(geo(new THREE.BoxGeometry(0.0034, 0.0026, 0.0042), '#9aa3ad', 0, 0.0036, 0.0046));
    parts.push(geo(new THREE.BoxGeometry(0.003, 0.0004, 0.0036), '#5d646b', 0, 0.0012, 0.0046));
  }

  const person = new THREE.Group();
  person.add(new THREE.Mesh(merge(THREE, parts), material));
  const legs = [-0.0009, 0.0009].map((x) => {
    const hip = new THREE.Group();
    hip.position.set(x, HIP, 0);
    const leg = new THREE.CylinderGeometry(0.00072, 0.0006, HIP - 0.0004, 5, 1, true);
    const shoe = new THREE.BoxGeometry(0.0011, 0.0006, 0.0018);
    hip.add(
      new THREE.Mesh(
        merge(THREE, [geo(leg, trousers, 0, -(HIP - 0.0004) / 2, 0), geo(shoe, '#1f1f22', 0, -HIP + 0.0003, 0.0003)]),
        material,
      ),
    );
    person.add(hip);
    return hip;
  });

  // An umbrella, hidden until it rains (src/components/weather.js tells the landmarks).
  const umbrella = new THREE.Mesh(
    merge(THREE, [
      geo(new THREE.ConeGeometry(0.0048, 0.0019, 7, 1, true), choose(UMBRELLAS, seed, 7), 0, SHOULDER + 0.0058, 0.001),
      geo(new THREE.CylinderGeometry(0.00018, 0.00018, 0.0068, 3, 1, true), '#2b2d33', 0.0021, SHOULDER + 0.0016, 0.001),
    ]),
    material,
  );
  umbrella.visible = false;
  person.add(umbrella);

  person.userData.moving = true;
  person.userData.legs = legs;
  person.userData.umbrella = umbrella;
  if (child) person.scale.setScalar(0.7);
  return person;
}

/** Legs swing and the body bobs slightly while walking; standing still: legs together. */
export function pose(person, seconds, walking, raining = false) {
  const [left, right] = person.userData.legs;
  const phase = seconds * STEP_HZ * Math.PI * 2;
  const swing = walking ? Math.sin(phase) * 0.5 : 0;
  left.rotation.x = swing;
  right.rotation.x = -swing;
  person.children[0].position.y = walking ? Math.abs(Math.cos(phase)) * 0.00035 : 0;
  person.children[0].rotation.z = walking ? Math.sin(phase) * 0.03 : 0; // a slight sway
  if (person.userData.umbrella) person.userData.umbrella.visible = raining;
}

/** Faces the person along (dx, dz). */
export function face(person, dx, dz) {
  if (Math.abs(dx) + Math.abs(dz) > 1e-9) person.rotation.y = Math.atan2(dx, dz);
}

/** Total length of a path of [x, z] points. */
export function pathLength(path) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return total;
}

/** The point at distance d along a path: { x, z, dx, dz }. */
export function pointAlong(path, d) {
  let i = 0;
  let rest = Math.max(0, d);
  for (; i < path.length - 2; i++) {
    const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    if (rest <= l) break;
    rest -= l;
  }
  const [ax, az] = path[i];
  const [bx, bz] = path[i + 1];
  const l = Math.hypot(bx - ax, bz - az) || 1;
  const f = Math.min(1, rest / l);
  return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, dx: (bx - ax) / l, dz: (bz - az) / l };
}

/**
 * Where a walker is at a time: back and forth along a path of [x, z] points, with a pause at
 * each end. A pure function of time, like the cars, so it needs no state and never drifts.
 * Returns { x, z, dx, dz, walking, d } (d: distance along the path).
 */
export function walkAt(path, seconds, { speed = WALK_SPEED, pause = 2.5, offset = 0 } = {}) {
  const total = pathLength(path);
  const leg = total / speed; // seconds one way
  const cycle = 2 * (leg + pause);
  const t = (((seconds + offset * cycle) % cycle) + cycle) % cycle;
  let d;
  let back = false;
  let walking = true;
  if (t < leg) d = t * speed;
  else if (t < leg + pause) {
    d = total;
    walking = false;
  } else if (t < 2 * leg + pause) {
    d = total - (t - leg - pause) * speed;
    back = true;
  } else {
    d = 0;
    walking = false;
    back = true;
  }
  const at = pointAlong(path, d);
  const sign = back ? -1 : 1;
  return { x: at.x, z: at.z, dx: at.dx * sign, dz: at.dz * sign, walking, d };
}

export { WALK_SPEED };
