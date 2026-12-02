import { describe, expect, it } from 'vitest';
import { DEFAULT_TRAIN_SCALE, readTrainScale } from '../../src/train-scale.js';
import { createInfinityCurve } from '../../src/track/infinity-curve.js';

describe('train scale', () => {
  it('uses the default without a parameter', () => {
    expect(readTrainScale('')).toBe(DEFAULT_TRAIN_SCALE);
    expect(readTrainScale('?debug')).toBe(DEFAULT_TRAIN_SCALE);
  });

  it('takes a value in range from the URL', () => {
    expect(readTrainScale('?trainScale=0.15')).toBe(0.15);
    expect(readTrainScale('?trainScale=.2')).toBe(0.2);
  });

  it('ignores values out of range or not a number', () => {
    for (const bad of ['0', '0.01', '1', 'abc', '-0.1', '0.1;x']) {
      expect(readTrainScale(`?trainScale=${bad}`), bad).toBe(DEFAULT_TRAIN_SCALE);
    }
  });

  it('the default train is shorter than the tightest curve radius', () => {
    // Plan radius from three points around each sample (circumscribed circle).
    const curve = createInfinityCurve();
    let tightest = Infinity;
    const n = 1000;
    for (let i = 0; i < n; i += 1) {
      const [a, b, c] = [-0.004, 0, 0.004].map((d) => curve.pointAt(i / n + d)).map((p) => [p[0], p[2]]);
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const ac = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
      if (area > 1e-9) tightest = Math.min(tightest, (ab * bc * ac) / (4 * area));
    }
    expect(tightest / DEFAULT_TRAIN_SCALE).toBeGreaterThan(1.3);
  });
});
