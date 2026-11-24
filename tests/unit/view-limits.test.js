import { describe, expect, it } from 'vitest';
import { INSPECT, clampPitch, clampZoom, fitDistance, isTap, pinchZoom } from '../../src/inspect/view-limits.js';

describe('inspect limits', () => {
  it('has the limits from the design', () => {
    expect(INSPECT).toMatchObject({ minZoom: 0.6, maxZoom: 2.5, maxPitch: 60, fill: 0.7, tapMovePx: 8, tapMs: 300 });
  });

  it('clamps zoom to 0.6 … 2.5', () => {
    expect(clampZoom(0.1)).toBe(0.6);
    expect(clampZoom(9)).toBe(2.5);
    expect(clampZoom(1.2)).toBe(1.2);
  });

  it('clamps pitch to ±60°', () => {
    expect(clampPitch(-90)).toBe(-60);
    expect(clampPitch(75)).toBe(60);
    expect(clampPitch(10)).toBe(10);
  });

  it('pinch zooms by the finger distance ratio, within limits', () => {
    expect(pinchZoom(1, 100, 200)).toBe(2);
    expect(pinchZoom(2, 100, 200)).toBe(2.5);
    expect(pinchZoom(1, 200, 100)).toBe(0.6);
  });

  it('finds the distance at which an object fills a share of the screen width', () => {
    // 90° vertical fov, square screen: at distance 1 the half-width visible is 1.
    expect(fitDistance(1, 90, 1, 0.5)).toBeCloseTo(1, 9);
    expect(fitDistance(1, 90, 2, 0.5)).toBeCloseTo(0.5, 9); // twice as wide a screen
  });

  it('tells a tap from a drag or a long press', () => {
    expect(isTap({ x: 0, y: 0, t: 0 }, { x: 3, y: 4, t: 200 })).toBe(true);
    expect(isTap({ x: 0, y: 0, t: 0 }, { x: 12, y: 0, t: 100 })).toBe(false);
    expect(isTap({ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 400 })).toBe(false);
  });
});
