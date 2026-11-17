import { describe, expect, it } from 'vitest';
import { stepSpring } from '../../src/train/spring.js';

const run = (state, target, duration, seconds, dt = 1 / 60) => {
  const values = [];
  let s = state;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    s = stepSpring(s, target, duration, dt);
    values.push(s.value);
  }
  return { s, values };
};

describe('stepSpring', () => {
  it('reaches the target within its duration', () => {
    const { s } = run({ value: 0, velocity: 0 }, 1, 0.8, 0.8);
    expect(Math.abs(1 - s.value)).toBeLessThan(0.01);
  });

  it('is critically damped: no overshoot', () => {
    const { values } = run({ value: 0, velocity: 0 }, 1, 0.8, 3);
    expect(Math.max(...values)).toBeLessThanOrEqual(1.0005);
  });

  it('a reversal continues from the current value', () => {
    const half = run({ value: 0, velocity: 0 }, 1, 1, 0.4).s;
    const next = stepSpring(half, 0, 1, 1 / 60);
    expect(Math.abs(next.value - half.value)).toBeLessThan(0.02);
  });

  it('a large time step stays stable', () => {
    const s = stepSpring({ value: 0, velocity: 0 }, 1, 0.8, 5);
    expect(Number.isFinite(s.value)).toBe(true);
    expect(s.value).toBeGreaterThanOrEqual(0);
    expect(s.value).toBeLessThanOrEqual(1);
  });
});
