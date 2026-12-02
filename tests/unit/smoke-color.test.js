import { describe, expect, it } from 'vitest';
import { smokeColor } from '../../src/train/smoke.js';

describe('smokeColor', () => {
  it('is the warm grey at full colour', () => {
    const [r, g, b] = smokeColor(1);
    expect(r).toBeCloseTo(0xeb / 255, 6);
    expect(g).toBeCloseTo(0xe6 / 255, 6);
    expect(b).toBeCloseTo(0xdc / 255, 6);
  });

  it('turns sepia (red > green > blue) for the 1902 engine', () => {
    const [r, g, b] = smokeColor(0.15);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(r - b).toBeGreaterThan(0.2);
  });

  it('is a neutral grey in black and white (tone 0)', () => {
    const [r, g, b] = smokeColor(0, 0);
    expect(r).toBeCloseTo(g, 6);
    expect(g).toBeCloseTo(b, 6);
  });
});
