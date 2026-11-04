import { describe, expect, test } from 'vitest';
import { createInfinityCurve } from '../../src/track/infinity-curve.js';

const curve = createInfinityCurve();
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe('infinity curve', () => {
  test('is closed: no jump between u = 0 and u = 1', () => {
    expect(dist(curve.pointAt(0), curve.pointAt(1))).toBeLessThan(1e-9);
    expect(dist(curve.pointAt(0.9999), curve.pointAt(0))).toBeLessThan(0.001);
    expect(dot(curve.tangentAt(0.9999), curve.tangentAt(0.0001))).toBeGreaterThan(0.999);
  });

  test('constant speed: equal steps in u are equal distances', () => {
    const steps = 400;
    const expected = curve.length / steps;
    for (let i = 0; i < steps; i++) {
      const d = dist(curve.pointAt(i / steps), curve.pointAt((i + 1) / steps));
      expect(Math.abs(d - expected) / expected).toBeLessThan(0.01);
    }
  });

  test('heading follows the direction of travel', () => {
    for (let i = 0; i < 50; i++) {
      const u = i / 50;
      const ahead = curve.pointAt(u + 0.001);
      const here = curve.pointAt(u);
      const step = ahead.map((v, k) => v - here[k]);
      const len = Math.hypot(...step);
      expect(dot(curve.tangentAt(u), step.map((v) => v / len))).toBeGreaterThan(0.999);
    }
  });

  test('fits on the ticket and never goes below it', () => {
    for (let i = 0; i < 500; i++) {
      const [x, y, z] = curve.pointAt(i / 500);
      expect(Math.abs(x)).toBeLessThanOrEqual(0.45);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.25);
      expect(y).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  test('crosses once, and the upper branch is level and high over the crossing', () => {
    const { upper, lower } = curve.crossing;
    const top = curve.pointAt(upper);
    const bottom = curve.pointAt(lower);
    expect(Math.hypot(top[0] - bottom[0], top[2] - bottom[2])).toBeLessThan(1e-6);
    expect(top[1]).toBeCloseTo(curve.options.bridgeHeight, 6);
    expect(bottom[1]).toBeCloseTo(0, 6);
    // Level for a train length on either side of the crossing.
    for (const offset of [-0.06, 0.06]) {
      expect(curve.pointAt(upper + offset / curve.length)[1]).toBeCloseTo(curve.options.bridgeHeight, 4);
    }
  });

  test('ramps are drivable: never steeper than 25 %', () => {
    for (let i = 0; i < 1000; i++) {
      const [tx, ty, tz] = curve.tangentAt(i / 1000);
      expect(Math.abs(ty) / Math.hypot(tx, tz)).toBeLessThan(0.25);
    }
  });

  test('no tight bends: the radius never drops below 0.15 (wider than the train is long)', () => {
    const h = 0.003;
    for (let i = 0; i < 1000; i++) {
      const u = i / 1000;
      const [a, b, c] = [curve.pointAt(u - h), curve.pointAt(u), curve.pointAt(u + h)];
      const ab = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const bc = Math.hypot(c[0] - b[0], c[2] - b[2]);
      const ac = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const cross = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]));
      const radius = cross < 1e-12 ? Infinity : (ab * bc * ac) / (2 * cross);
      expect(radius).toBeGreaterThan(0.15);
    }
  });

  test('frames are orthonormal with a horizontal side vector', () => {
    for (let i = 0; i < 100; i++) {
      const { tangent, side, up } = curve.frameAt(i / 100);
      expect(Math.hypot(...side)).toBeCloseTo(1, 9);
      expect(Math.hypot(...up)).toBeCloseTo(1, 9);
      expect(dot(tangent, side)).toBeCloseTo(0, 9);
      expect(dot(tangent, up)).toBeCloseTo(0, 9);
      expect(side[1]).toBe(0);
      expect(up[1]).toBeGreaterThan(0.9);
    }
  });
});
