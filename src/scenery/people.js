// People on the island: villagers walking about and passengers at the station.
// A person is three meshes (body with head and hat in one vertex-coloured mesh, two legs),
// so a dozen of them cost few draw calls. Sizes in island units, larger than life like the
// cows: a person is about 0.012 tall, a chalet 0.03.

export const PERSON_HEIGHT = 0.012;
const LEG = 0.0045; // hip height
const WALK_SPEED = 0.011; // island units per second
const STEP_HZ = 2.2; // leg swings per second while walking

/** Clothes per era: dark coats and hats in 1902, brighter jackets towards today. */
export const CLOTHES = [
  { coats: ['#3b3a40', '#5a4a3a', '#2f3a4f', '#6b5d4f'], hats: true },
  { coats: ['#45403a', '#2f3a4f', '#6a5240', '#3d4a3a'], hats: true },
  { coats: ['#a83a32', '#3f5f8a', '#c9a24a', '#5b6b4a'], hats: false },
  { coats: ['#2f6f9f', '#7a3b8f', '#d07a2a', '#2e8c6a'], hats: false },
  { coats: ['#e0533c', '#2f9e8f', '#f2c14e', '#3b5bdb'], hats: false },
];
const SKIN = ['#e8c4a0', '#c99a72', '#a87452', '#f0d2b4'];
const TROUSERS = ['#2b2d33', '#3d4a5c', '#4a3f35'];

/** A box geometry painted one colour, moved so its bottom sits at y. */
function paintedBox(THREE, w, h, d, color, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y + h / 2, z);
  const c = new THREE.Color(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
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
 * A person facing +z, feet at y 0. `seed` picks the clothes; `child` makes a smaller one.
 * `material`: a vertex-coloured material of this scene (never shared between scenes: each
 * scene's colour mood binds its own materials). userData.moving keeps it out of the landmark
 * merge; userData.legs swing while walking.
 */
export function makePerson(THREE, era, seed, { child = false, material } = {}) {
  const clothes = CLOTHES[Math.min(CLOTHES.length - 1, Math.max(0, era))];
  const coat = clothes.coats[seed % clothes.coats.length];
  const skin = SKIN[(seed * 7 + 3) % SKIN.length];
  const trousers = TROUSERS[(seed * 5 + 1) % TROUSERS.length];
  const parts = [
    paintedBox(THREE, 0.0052, 0.0052, 0.0032, coat, 0, LEG, 0), // body
    paintedBox(THREE, 0.0014, 0.0042, 0.0016, coat, -0.0033, LEG + 0.0008, 0), // arms
    paintedBox(THREE, 0.0014, 0.0042, 0.0016, coat, 0.0033, LEG + 0.0008, 0),
    paintedBox(THREE, 0.0028, 0.0028, 0.0028, skin, 0, LEG + 0.0054, 0), // head
  ];
  if (clothes.hats && seed % 3 !== 2) {
    parts.push(paintedBox(THREE, 0.0042, 0.0005, 0.0042, '#26262a', 0, LEG + 0.0082, 0)); // brim
    parts.push(paintedBox(THREE, 0.003, 0.0016, 0.003, '#26262a', 0, LEG + 0.0087, 0));
  }
  const person = new THREE.Group();
  person.add(new THREE.Mesh(merge(THREE, parts), material));
  const legs = [-0.0013, 0.0013].map((x) => {
    const hip = new THREE.Group();
    hip.position.set(x, LEG, 0);
    const leg = new THREE.Mesh(merge(THREE, [paintedBox(THREE, 0.0018, LEG, 0.0019, trousers, 0, -LEG, 0)]), material);
    hip.add(leg);
    person.add(hip);
    return hip;
  });
  person.userData.moving = true;
  person.userData.legs = legs;
  if (child) person.scale.setScalar(0.72);
  return person;
}

/** Legs and a slight bob while walking (phase in seconds); standing still: legs together. */
export function pose(person, seconds, walking) {
  const [left, right] = person.userData.legs;
  const swing = walking ? Math.sin(seconds * STEP_HZ * Math.PI * 2) * 0.55 : 0;
  left.rotation.x = swing;
  right.rotation.x = -swing;
  person.children[0].position.y = walking ? Math.abs(Math.sin(seconds * STEP_HZ * Math.PI * 2)) * 0.0004 : 0;
}

/** Faces the person along (dx, dz). */
export function face(person, dx, dz) {
  if (Math.abs(dx) + Math.abs(dz) > 1e-9) person.rotation.y = Math.atan2(dx, dz);
}

/**
 * Where a walker is at a time: back and forth along a path of [x, z] points, with a pause at
 * each end. A pure function of time, like the cars, so it needs no state and never drifts.
 * Returns { x, z, dx, dz, walking }.
 */
export function walkAt(path, seconds, { speed = WALK_SPEED, pause = 2.5, offset = 0 } = {}) {
  const lengths = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    lengths.push(l);
    total += l;
  }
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
  let i = 0;
  while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
  const [ax, az] = path[i];
  const [bx, bz] = path[i + 1];
  const f = lengths[i] ? Math.min(1, d / lengths[i]) : 0;
  const dirX = (bx - ax) * (back ? -1 : 1);
  const dirZ = (bz - az) * (back ? -1 : 1);
  return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, dx: dirX, dz: dirZ, walking };
}

export { WALK_SPEED };
