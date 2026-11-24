import { describe, expect, it } from 'vitest';
import { ridgeline } from '../../src/scenery/ridgeline.js';

describe('ridgeline', () => {
  const options = { seed: 1, width: 1.2, height: 0.25, segments: 48, roughness: 0.5 };
  const heights = ridgeline(options);

  it('has one height per segment end', () => {
    expect(heights).toHaveLength(49);
  });

  it('stays between 0 and the height, with a peak near the top', () => {
    for (const h of heights) {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0.25 + 1e-9);
    }
    expect(Math.max(...heights)).toBeGreaterThanOrEqual(0.2);
  });

  it('fades out at both ends', () => {
    expect(heights[0]).toBeLessThanOrEqual(0.0875);
    expect(heights[48]).toBeLessThanOrEqual(0.0875);
  });

  it('is the same for the same seed and differs for another', () => {
    expect(ridgeline(options)).toEqual(heights);
    expect(ridgeline({ ...options, seed: 2 })).not.toEqual(heights);
  });
});
