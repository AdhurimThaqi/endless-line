import { describe, expect, it } from 'vitest';
import { createInfinityCurve } from '../../src/track/infinity-curve.js';
import { arcToU, placeOnCurve } from '../../src/track/placement.js';
import { RAIL_TOP } from '../../src/track/track-geometry.js';

const curve = createInfinityCurve();
const reach = (0.3 * 0.2) / curve.length;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a);

describe('placeOnCurve', () => {
  it('sits on the rails', () => {
    const u = 0.25; // ground branch, level
    const { position } = placeOnCurve(curve, u, reach);
    expect(position[1]).toBeCloseTo(curve.pointAt(u)[1] + RAIL_TOP, 3);
  });

  it('forward is a unit vector along the chord between the bogies', () => {
    const u = 0.3;
    const { forward } = placeOnCurve(curve, u, reach);
    const front = curve.pointAt(u + reach);
    const rear = curve.pointAt(u - reach);
    const chord = front.map((v, i) => v - rear[i]);
    expect(len(forward)).toBeCloseTo(1, 6);
    expect(dot(forward, chord) / len(chord)).toBeGreaterThan(0.99);
  });

  it('gives an orthonormal basis', () => {
    const { forward, side, up } = placeOnCurve(curve, 0.1, reach);
    expect(dot(forward, side)).toBeCloseTo(0, 6);
    expect(dot(forward, up)).toBeCloseTo(0, 6);
    expect(dot(side, up)).toBeCloseTo(0, 6);
    expect(len(side)).toBeCloseTo(1, 6);
    expect(len(up)).toBeCloseTo(1, 6);
    expect(up[1]).toBeGreaterThan(0);
  });

  it('wraps across u = 0/1', () => {
    const a = placeOnCurve(curve, 0.999, reach).position;
    const b = placeOnCurve(curve, -0.001, reach).position;
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
  });

  it('arcToU turns a distance into a share of the loop', () => {
    expect(arcToU(curve, curve.length / 4)).toBeCloseTo(0.25, 9);
  });
});
