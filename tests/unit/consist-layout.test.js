import { describe, expect, it } from 'vitest';
import { CAR, bumpAt, planCars, slotOffset } from '../../src/train/consist-layout.js';

const LOOP = 2.291;

describe('consist layout', () => {
  it('slot 0 is the anchor; each slot is one car length plus the gap ahead', () => {
    expect(slotOffset(0)).toBe(0);
    expect(slotOffset(1)).toBeCloseTo(0.208, 9);
    expect(slotOffset(4)).toBeCloseTo(0.832, 9);
  });

  it('five cars fit in less than half the loop', () => {
    expect(slotOffset(4) + CAR.length).toBeLessThan(LOOP / 2);
  });

  it('growing the train joins the missing eras in order', () => {
    const cars = [{ era: 0, phase: 'coupled' }];
    expect(planCars(cars, 3)).toEqual({ join: [1, 2], leave: [] });
  });

  it('shrinking the train lets the extra cars leave', () => {
    const cars = [0, 1, 2].map((era) => ({ era, phase: 'coupled' }));
    const { join, leave } = planCars(cars, 1);
    expect(join).toEqual([]);
    expect([...leave].sort()).toEqual([1, 2]);
  });

  it('a leaving car that is wanted again joins again', () => {
    const cars = [
      { era: 0, phase: 'coupled' },
      { era: 1, phase: 'leaving' },
      { era: 2, phase: 'joining' },
    ];
    expect(planCars(cars, 2)).toEqual({ join: [1], leave: [2] });
  });

  it('cars already gone or joining are not planned twice', () => {
    const cars = [
      { era: 0, phase: 'coupled' },
      { era: 1, phase: 'joining' },
      { era: 2, phase: 'gone' },
    ];
    expect(planCars(cars, 2)).toEqual({ join: [], leave: [] });
  });

  it('the bump is a small, short wobble', () => {
    expect(bumpAt(-0.01)).toBe(0);
    expect(bumpAt(0.36)).toBe(0);
    let max = 0;
    for (let t = 0; t <= 0.35; t += 0.001) max = Math.max(max, Math.abs(bumpAt(t)));
    expect(max).toBeGreaterThan(0.001);
    expect(max).toBeLessThanOrEqual(0.003);
  });
});
