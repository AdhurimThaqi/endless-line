import { describe, expect, it } from 'vitest';
import { labelOpacity, labelVisible } from '../../src/ui/train-labels.js';

describe('train labels', () => {
  it('shows a label only in front of the camera, for a grown car, while tracking', () => {
    expect(labelVisible({ behind: false, size: 1, tracking: true })).toBe(true);
    expect(labelVisible({ behind: true, size: 1, tracking: true })).toBe(false);
    expect(labelVisible({ behind: false, size: 0.49, tracking: true })).toBe(false);
    expect(labelVisible({ behind: false, size: 0.5, tracking: true })).toBe(true);
    expect(labelVisible({ behind: false, size: 1, tracking: false })).toBe(false);
  });

  it('fades in from half size to full size', () => {
    expect(labelOpacity(0.5)).toBe(0);
    expect(labelOpacity(0.75)).toBeCloseTo(0.5, 9);
    expect(labelOpacity(1)).toBe(1);
    expect(labelOpacity(1.02)).toBe(1); // tiny spring overshoot
    expect(labelOpacity(0.2)).toBe(0);
  });
});
