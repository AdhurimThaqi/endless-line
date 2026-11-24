// The landscape around the ∞ track: low-poly conifers, soft hills and a mountain backdrop
// behind the far edge of the ticket. Built in code (no download); 3 meshes, ≈ 5k triangles.
// Placement maths: scatter.js and ridgeline.js (unit-tested).

import { ridgeline } from './ridgeline.js';
import { SCENERY, distanceToPolyline, scatterTrees } from './scatter.js';

const COLORS = {
  trunk: '#5b4030',
  crownLow: '#2f5a32',
  crownHigh: '#3d7040',
  hill: '#6f9a52',
  ridges: ['#7d8fa6', '#6f8a86', '#6a8a5e'], // back (bluish, far) → front (green, near)
  snow: '#f2f4f7',
};

const HILLS = { count: 5, spacing: 0.15, minRadius: 0.05, maxRadius: 0.09, height: 0.03, margin: 0.03, seed: 1919 };

// Back → front: the back layer is the tallest and gets snow above 75 % of its height.
// A shallow arc (radius 3) so the ends come a little towards the viewer but stay behind the card.
const RIDGES = [
  { width: 1.3, height: 0.25, z: -0.35, seed: 1, snow: 0.75 },
  { width: 1.2, height: 0.19, z: -0.33, seed: 2, snow: null },
  { width: 1.1, height: 0.13, z: -0.31, seed: 3, snow: null },
];
const ARC_RADIUS = 3;
const RIDGE_SEGMENTS = 48;

/**
 * @param {*} THREE
 * @param {{ pointAt: (u: number) => number[] }} curve
 * @returns {THREE.Group} children 'trees' (InstancedMesh), 'hills', 'backdrop';
 *   userData.materials lists the materials (for disposal).
 */
export function buildScenery(THREE, curve) {
  const points = Array.from({ length: 400 }, (_, i) => curve.pointAt(i / 400));
  const materials = {
    tree: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    hill: new THREE.MeshStandardMaterial({ color: COLORS.hill, roughness: 1 }),
    backdrop: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  };
  const hills = placeHills(points);

  const group = new THREE.Group();
  group.name = 'track-scenery';
  group.add(buildTrees(THREE, points, hills, materials.tree));
  group.add(buildHills(THREE, hills, materials.hill));
  group.add(buildBackdrop(THREE, materials.backdrop));
  group.userData.materials = Object.values(materials);
  return group;
}

function placeHills(points) {
  const spots = scatterTrees({
    points,
    seed: HILLS.seed,
    count: HILLS.count,
    bounds: SCENERY.bounds,
    clearance: SCENERY.hillClearance,
    spacing: HILLS.spacing,
  });
  return spots
    .map(({ x, z, scale }) => {
      const { minX, maxX, minZ, maxZ } = SCENERY.bounds;
      const toEdge = Math.min(x - minX, maxX - x, z - minZ, maxZ - z); // stay on the card
      const room = Math.min(distanceToPolyline(x, z, points) - HILLS.margin, toEdge);
      const radius = Math.min(HILLS.maxRadius, room, HILLS.minRadius + (scale - 0.7) * 0.07);
      return { x, z, radius };
    })
    .filter((hill) => hill.radius >= HILLS.minRadius);
}

/** Height of the hills at (x, z): trees on a hill stand on its surface. */
function hillHeightAt(hills, x, z) {
  let height = 0;
  for (const hill of hills) {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.radius;
    if (d < 1) height = Math.max(height, HILLS.height * Math.sqrt(1 - d * d));
  }
  return height;
}

function buildTrees(THREE, points, hills, material) {
  const geometry = mergeColored(THREE, [
    { geometry: new THREE.CylinderGeometry(0.002, 0.002, 0.012, 6, 1, true).translate(0, 0.006, 0), color: COLORS.trunk },
    { geometry: new THREE.ConeGeometry(0.016, 0.03, 7).translate(0, 0.025, 0), color: COLORS.crownLow },
    { geometry: new THREE.ConeGeometry(0.011, 0.03, 7).translate(0, 0.04, 0), color: COLORS.crownHigh },
  ]);
  const trees = scatterTrees({
    points,
    seed: SCENERY.seed,
    count: SCENERY.treeCount,
    bounds: SCENERY.bounds,
    clearance: SCENERY.treeClearance,
    spacing: SCENERY.treeSpacing,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
  mesh.name = 'trees';
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  trees.forEach(({ x, z, scale, turn }, i) => {
    rotation.setFromAxisAngle(up, turn);
    matrix.compose(
      new THREE.Vector3(x, hillHeightAt(hills, x, z) - 0.002, z),
      rotation,
      new THREE.Vector3(scale, scale, scale),
    );
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function buildHills(THREE, hills, material) {
  const parts = hills.map(({ x, z, radius }) => ({
    geometry: new THREE.SphereGeometry(radius, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, HILLS.height / radius, 1)
      .translate(x, -0.001, z),
    color: COLORS.hill,
  }));
  const mesh = new THREE.Mesh(mergeColored(THREE, parts), material);
  mesh.name = 'hills';
  return mesh;
}

/** Vertical strips along shallow arcs, facing +z (the viewer); invisible from behind. */
function buildBackdrop(THREE, material) {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const push = (x, y, z, c) => {
    positions.push(x, y, z);
    colors.push(c.r, c.g, c.b);
  };
  for (const layer of RIDGES) {
    const heights = ridgeline({ ...layer, segments: RIDGE_SEGMENTS, roughness: 0.5 });
    const base = new THREE.Color(COLORS.ridges[RIDGES.indexOf(layer)]);
    const foot = base.clone().multiplyScalar(0.75);
    const snow = new THREE.Color(COLORS.snow);
    const at = (i) => {
      const x = -layer.width / 2 + (i / RIDGE_SEGMENTS) * layer.width;
      const z = layer.z + (ARC_RADIUS - Math.sqrt(ARC_RADIUS ** 2 - x * x));
      return { x, z, h: heights[i] };
    };
    const top = (h) => (layer.snow !== null && h > layer.snow * layer.height ? snow : base);
    for (let i = 0; i < RIDGE_SEGMENTS; i += 1) {
      const a = at(i);
      const b = at(i + 1);
      // Two triangles, counter-clockwise seen from +z.
      push(a.x, 0, a.z, foot);
      push(b.x, 0, b.z, foot);
      push(b.x, b.h, b.z, color.copy(top(b.h)));
      push(a.x, 0, a.z, foot);
      push(b.x, b.h, b.z, color.copy(top(b.h)));
      push(a.x, a.h, a.z, color.copy(top(a.h)));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'backdrop';
  return mesh;
}

/** Merges geometries into one non-indexed geometry with a per-part vertex colour. */
function mergeColored(THREE, parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const color = new THREE.Color();
  for (const { geometry, color: hex } of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    color.set(hex);
    positions.push(...flat.attributes.position.array);
    normals.push(...flat.attributes.normal.array);
    for (let i = 0; i < flat.attributes.position.count; i += 1) colors.push(color.r, color.g, color.b);
    geometry.dispose();
    if (flat !== geometry) flat.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}
