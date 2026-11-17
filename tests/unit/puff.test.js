import { describe, expect, it } from 'vitest';
import { puffState } from '../../src/train/puff.js';

describe('puffState', () => {
  it('starts small and invisible at the chimney', () => {
    const p = puffState(0);
    expect(p.width).toBeCloseTo(0.018, 6);
    expect(p.opacity).toBe(0);
    expect(p.rise).toBe(0);
    expect(p.drift).toBe(0);
  });

  it('rises and grows the whole time, ending near 0.09 up and 0.075 wide', () => {
    let last = puffState(0);
    for (let age = 0.05; age < 1.5; age += 0.05) {
      const p = puffState(age);
      expect(p.rise).toBeGreaterThan(last.rise);
      expect(p.width).toBeGreaterThan(last.width);
      last = p;
    }
    expect(last.rise).toBeGreaterThan(0.085);
    expect(last.width).toBeGreaterThan(0.07);
  });

  it('fades in quickly, never above 0.85, and fades out', () => {
    let max = 0;
    for (let age = 0; age < 1.5; age += 0.01) max = Math.max(max, puffState(age).opacity);
    expect(max).toBeLessThanOrEqual(0.85);
    expect(max).toBeGreaterThan(0.7);
    expect(puffState(1.49).opacity).toBeLessThan(0.05);
  });

  it('is gone at the end of its life', () => {
    expect(puffState(1.5)).toBeNull();
    expect(puffState(9)).toBeNull();
  });

  it('treats a negative or invalid age as just born', () => {
    expect(puffState(-1)).toEqual(puffState(0));
    expect(puffState(NaN)).toEqual(puffState(0));
  });
});
