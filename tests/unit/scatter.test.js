import { describe, expect, it } from 'vitest';
import { createRandom } from '../../src/scenery/random.js';
import { SCENERY, distanceToPolyline, scatterTrees } from '../../src/scenery/scatter.js';
import { createInfinityCurve } from '../../src/track/infinity-curve.js';

const curve = createInfinityCurve();
const points = Array.from({ length: 400 }, (_, i) => curve.pointAt(i / 400));
const options = {
  points,
  seed: SCENERY.seed,
  count: SCENERY.treeCount,
  bounds: SCENERY.bounds,
  clearance: SCENERY.treeClearance,
  spacing: SCENERY.treeSpacing,
};

describe('createRandom', () => {
  it('gives the same values for the same seed', () => {
    const a = createRandom(7);
    const b = createRandom(7);
    const first = Array.from({ length: 10 }, a);
    expect(Array.from({ length: 10 }, b)).toEqual(first);
    for (const value of first) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('gives different values for another seed', () => {
    const a = Array.from({ length: 10 }, createRandom(7));
    const b = Array.from({ length: 10 }, createRandom(8));
    expect(b).not.toEqual(a);
  });
});

describe('distanceToPolyline', () => {
  const square = [
    [0, 0, 0],
    [1, 0, 0],
    [1, 0, 1],
    [0, 0, 1],
  ];
  it('is half the side in the centre of a square', () => {
    expect(distanceToPolyline(0.5, 0.5, square)).toBeCloseTo(0.5, 9);
  });
  it('is 0 on an edge, including the closing edge', () => {
    expect(distanceToPolyline(0.3, 0, square)).toBeCloseTo(0, 9);
    expect(distanceToPolyline(0, 0.6, square)).toBeCloseTo(0, 9);
  });
});

describe('scatterTrees', () => {
  const trees = scatterTrees(options);

  it('is the same on every load', () => {
    expect(scatterTrees(options)).toEqual(trees);
  });

  it('places 60–90 trees on the ticket', () => {
    expect(trees.length).toBeGreaterThanOrEqual(60);
    expect(trees.length).toBeLessThanOrEqual(90);
    const { minX, maxX, minZ, maxZ } = SCENERY.bounds;
    for (const { x, z } of trees) {
      expect(x).toBeGreaterThanOrEqual(minX);
      expect(x).toBeLessThanOrEqual(maxX);
      expect(z).toBeGreaterThanOrEqual(minZ);
      expect(z).toBeLessThanOrEqual(maxZ);
    }
  });

  it('keeps every tree clear of the track', () => {
    for (const { x, z } of trees) expect(distanceToPolyline(x, z, points)).toBeGreaterThanOrEqual(0.06);
  });

  it('keeps trees apart from each other', () => {
    for (let i = 0; i < trees.length; i += 1) {
      for (let j = i + 1; j < trees.length; j += 1) {
        expect(Math.hypot(trees[i].x - trees[j].x, trees[i].z - trees[j].z)).toBeGreaterThanOrEqual(0.03);
      }
    }
  });

  it('varies size ±30 % and turns each tree', () => {
    for (const { scale, turn } of trees) {
      expect(scale).toBeGreaterThanOrEqual(0.7);
      expect(scale).toBeLessThanOrEqual(1.3);
      expect(turn).toBeGreaterThanOrEqual(0);
      expect(turn).toBeLessThan(2 * Math.PI);
    }
  });
});
