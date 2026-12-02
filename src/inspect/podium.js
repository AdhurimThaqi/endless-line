// The turntable the train stands on in inspect mode: a dark stone disc with a brass ring and a
// short piece of track (ballast, sleepers, rails) under the wheels. Model units: the trains are
// 1.0 long along Z, the rails 0.084 apart (the same track as on the ticket, at scale 1).
// It turns with the train.
//
// Treadmill (third feedback, the "illusion of movement" from the first): the sleepers scroll
// backwards under the train while its wheels turn, so it looks like it's driving while it stays
// on the turntable. Sleepers shrink away at the back end and grow in at the front.

/** Model units per second: the train's speed on the track (0.075 ticket units/s at scale 0.12). */
export const TREADMILL_SPEED = 0.6;

const SIZE = {
  radius: 0.66,
  discHeight: 0.045,
  ringHeight: 0.028,
  railHeight: 0.0125,
  railWidth: 0.009,
  gauge: 0.084,
  sleeperHeight: 0.0125,
  sleeperLength: 0.155,
  sleeperWidth: 0.0225,
  sleeperSpacing: 0.055,
  ballastHeight: 0.02,
  ballastWidth: 0.2,
  trackLength: 1.2,
};

const COLORS = {
  disc: '#2b313d',
  discTop: '#3a4250',
  ring: '#b8913a',
  ballast: '#7e776f',
  sleeper: '#57412f',
  rail: '#a3abb3',
};

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

/**
 * Where sleeper `index` of `count` is after the train has travelled `travelled` (model units).
 * The train faces +Z, so the sleepers move towards -Z and wrap round to the front.
 * @returns {{ z: number, size: number }} size 0…1: shrinks to nothing at both ends of the track
 */
export function sleeperPlace(index, count, spacing, travelled) {
  const length = count * spacing;
  const start = (index - (count - 1) / 2) * spacing - travelled + length / 2;
  const z = (((start % length) + length) % length) - length / 2;
  return { z, size: clamp01((length / 2 - Math.abs(z)) / (spacing * 1.5)) };
}

/**
 * @param {typeof import('three')} THREE
 * @param {number} floorY height of the train's wheels (the rail top)
 * @returns {{ group: object, materials: object[], scroll: (travelled: number) => void, dispose: () => void }}
 */
export function buildPodium(THREE, floorY) {
  const S = SIZE;
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  const m = {
    disc: material(COLORS.disc),
    discTop: material(COLORS.discTop, { roughness: 0.6 }),
    ring: material(COLORS.ring, { roughness: 0.35, metalness: 0.7 }),
    ballast: material(COLORS.ballast, { roughness: 0.95 }),
    sleeper: material(COLORS.sleeper, { roughness: 0.9 }),
    rail: material(COLORS.rail, { roughness: 0.35, metalness: 0.6 }),
  };
  const geometries = [];
  const group = new THREE.Group();
  group.name = 'inspect-podium';
  const add = (geometry, mat, y, x = 0, z = 0) => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 2; // after the backdrop
    group.add(mesh);
    return mesh;
  };

  const railBase = floorY - S.railHeight;
  const sleeperTop = railBase;
  const ballastTop = sleeperTop - S.sleeperHeight * 0.6; // sleepers sit a little into the ballast
  const discTop = ballastTop - S.ballastHeight;

  // Disc with a lighter top face and a brass ring around its lower edge.
  add(new THREE.CylinderGeometry(S.radius, S.radius * 0.97, S.discHeight, 64), m.disc, discTop - S.discHeight / 2);
  add(new THREE.CylinderGeometry(S.radius * 0.94, S.radius * 0.94, 0.004, 64), m.discTop, discTop + 0.001);
  add(new THREE.CylinderGeometry(S.radius * 1.025, S.radius * 1.025, S.ringHeight, 64, 1, true), m.ring,
    discTop - S.discHeight + S.ringHeight / 2 + 0.004);

  // Track along Z: ballast bed, sleepers, two rails.
  add(new THREE.BoxGeometry(S.ballastWidth, S.ballastHeight, S.trackLength), m.ballast, discTop + S.ballastHeight / 2);
  const sleeper = new THREE.BoxGeometry(S.sleeperLength, S.sleeperHeight, S.sleeperWidth);
  geometries.push(sleeper);
  const count = Math.floor(S.trackLength / S.sleeperSpacing);
  const sleepers = [];
  for (let i = 0; i < count; i += 1) {
    const mesh = new THREE.Mesh(sleeper, m.sleeper);
    mesh.position.y = sleeperTop - S.sleeperHeight / 2;
    mesh.renderOrder = 2;
    group.add(mesh);
    sleepers.push(mesh);
  }
  /** Moves the sleepers to where they are after `travelled` model units. */
  const scroll = (travelled) => {
    sleepers.forEach((mesh, i) => {
      const { z, size } = sleeperPlace(i, count, S.sleeperSpacing, travelled);
      mesh.position.z = z;
      mesh.scale.setScalar(Math.max(0.0001, size));
    });
  };
  scroll(0);
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(S.railWidth, S.railHeight, S.trackLength), m.rail, railBase + S.railHeight / 2, (side * S.gauge) / 2);
  }

  const materials = Object.values(m);
  return {
    group,
    materials,
    scroll,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}
