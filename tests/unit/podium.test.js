import { describe, expect, it } from 'vitest';
import { sleeperPlace } from '../../src/inspect/podium.js';

const COUNT = 21;
const SPACING = 0.055;
const LENGTH = COUNT * SPACING;
const places = (travelled) => Array.from({ length: COUNT }, (_, i) => sleeperPlace(i, COUNT, SPACING, travelled));

describe('turntable treadmill', () => {
  it('sleepers move backwards (towards -Z) as the train drives forwards', () => {
    const before = sleeperPlace(10, COUNT, SPACING, 0).z;
    const after = sleeperPlace(10, COUNT, SPACING, 0.02).z;
    expect(after).toBeCloseTo(before - 0.02, 10);
  });

  it('stay on the track piece and keep their even spacing', () => {
    for (const travelled of [0, 0.3, 1.7, 25.123]) {
      const zs = places(travelled).map((p) => p.z).sort((a, b) => a - b);
      for (const z of zs) expect(Math.abs(z)).toBeLessThanOrEqual(LENGTH / 2 + 1e-9);
      for (let i = 1; i < zs.length; i += 1) expect(zs[i] - zs[i - 1]).toBeCloseTo(SPACING, 6);
    }
  });

  it('a sleeper wraps round to the front after a full track length', () => {
    const a = sleeperPlace(3, COUNT, SPACING, 0.1);
    const b = sleeperPlace(3, COUNT, SPACING, 0.1 + LENGTH);
    expect(b.z).toBeCloseTo(a.z, 6);
  });

  it('shrink to nothing at the ends, full size in the middle', () => {
    expect(sleeperPlace(10, COUNT, SPACING, 0).size).toBe(1);
    const ends = places(0.013).filter((p) => Math.abs(p.z) > LENGTH / 2 - SPACING * 0.5);
    for (const p of ends) expect(p.size).toBeLessThan(0.4);
  });
});
