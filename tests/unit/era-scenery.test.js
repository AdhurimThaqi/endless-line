import { describe, expect, it } from 'vitest';
import { catenaryInEra, clearableForMast, shownInEra } from '../../src/scenery/era-scenery.js';
import { CATENARY, mastSpots, wirePoints } from '../../src/track/catenary.js';
import { createInfinityCurve } from '../../src/track/infinity-curve.js';
import { railTop } from '../../src/track/track-geometry.js';

const names = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}_${String(i).padStart(2, '0')}`);
const shownCount = (list, era) => list.filter((name) => shownInEra(name, era)).length;
const TREES = names('tree', 62);
const FLOWERS = names('flowers', 31);
const CHALETS = names('chalet', 4);

describe('era scenery', () => {
  it('the village grows: one chalet in 1902, all four from 1992', () => {
    expect([0, 1, 2, 3, 4].map((era) => shownCount(CHALETS, era))).toEqual([1, 2, 3, 4, 4]);
  });

  it('the forest is cleared bit by bit, never all of it', () => {
    const trees = [0, 1, 2, 3, 4].map((era) => shownCount(TREES, era));
    expect(trees[0]).toBe(62);
    for (let e = 1; e < trees.length; e += 1) expect(trees[e]).toBeLessThan(trees[e - 1]);
    expect(trees[4]).toBeGreaterThan(30);
  });

  it('a tree once cut down stays cut down', () => {
    for (const tree of TREES) {
      const shown = [0, 1, 2, 3, 4].map((era) => shownInEra(tree, era));
      expect(shown.indexOf(false) === -1 || shown.slice(shown.indexOf(false)).every((s) => !s), tree).toBe(true);
    }
  });

  it('gardens bloom: no flowers in 1902, all in 2019', () => {
    expect(shownCount(FLOWERS, 0)).toBe(0);
    expect(shownCount(FLOWERS, 4)).toBe(31);
  });

  it('island, lake, hills, bushes and rocks are always there', () => {
    for (const name of ['island', 'lake_water', 'hills', 'bush_03', 'rock_07']) {
      for (let era = 0; era < 5; era += 1) expect(shownInEra(name, era), name).toBe(true);
    }
  });

  it('overhead line from 1919 (the electric Krokodil)', () => {
    expect([0, 1, 2, 3, 4].map(catenaryInEra)).toEqual([false, true, true, true, true]);
  });

  it('only plants and rocks are cleared for a mast', () => {
    expect(clearableForMast('tree_12')).toBe(true);
    expect(clearableForMast('rock_01')).toBe(true);
    expect(clearableForMast('chalet_01')).toBe(false);
    expect(clearableForMast('island')).toBe(false);
  });
});

describe('catenary', () => {
  const curve = createInfinityCurve();
  const size = { trainScale: 0.12, railTop: railTop(0.6) };
  const spots = mastSpots(curve, size);

  it('places masts along the loop, none near the crossing', () => {
    expect(spots.length).toBeGreaterThan(12);
    for (const { u } of spots) {
      const a = u % 0.5;
      expect(Math.min(a, 0.5 - a)).toBeGreaterThanOrEqual(CATENARY.crossingGap);
    }
  });

  it('masts stand beside the track on the outside of the loop', () => {
    for (const { base, arm } of spots) {
      const offset = Math.hypot(base[0] - arm[0], base[2] - arm[2]);
      expect(offset).toBeCloseTo(CATENARY.mastOffset * 0.12, 6);
      // Outside: farther from the lobe's centre than the track.
      const cx = Math.sign(arm[0]) * curve.options.halfLength * 0.6;
      expect(Math.hypot(base[0] - cx, base[2])).toBeGreaterThan(Math.hypot(arm[0] - cx, arm[2]));
      expect(base[1]).toBe(0);
    }
  });

  it('the wire runs above the tallest train everywhere', () => {
    const wire = wirePoints(curve, size);
    const tallest = 0.38 * 0.12;
    for (let i = 0; i < wire.length; i += 1) {
      const track = curve.frameAt(i / wire.length).point[1] + size.railTop;
      expect(wire[i][1] - track).toBeGreaterThan(tallest);
    }
  });
});
