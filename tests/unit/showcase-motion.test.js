import { describe, expect, it } from 'vitest';
import { SHOWCASE, introPose, spinStep } from '../../src/inspect/showcase-motion.js';

describe('inspect fly-in', () => {
  it('starts small and turned, ends at rest', () => {
    const start = introPose(0);
    expect(start.yaw).toBe(-SHOWCASE.introTurn);
    expect(start.scale).toBe(SHOWCASE.introScaleFrom);
    expect(start.done).toBe(false);
    expect(introPose(SHOWCASE.introMs)).toEqual({ yaw: -0, scale: 1, done: true });
  });

  it('moves towards rest over time', () => {
    const mid = introPose(SHOWCASE.introMs / 2);
    expect(mid.scale).toBeGreaterThan(SHOWCASE.introScaleFrom);
    expect(mid.scale).toBeLessThan(1);
    expect(Math.abs(mid.yaw)).toBeLessThan(SHOWCASE.introTurn);
  });

  it('is skipped with reduced motion', () => {
    expect(introPose(0, true)).toEqual({ yaw: -0, scale: 1, done: true });
  });
});

describe('inspect turntable', () => {
  it('turns at a steady speed when idle', () => {
    expect(spinStep(1000, 10_000)).toBeCloseTo(SHOWCASE.spinDegPerSec * 0.1); // capped at 100 ms
    expect(spinStep(16, 10_000)).toBeCloseTo((SHOWCASE.spinDegPerSec * 16) / 1000);
  });

  it('waits after a gesture', () => {
    expect(spinStep(16, SHOWCASE.resumeAfterMs - 1)).toBe(0);
    expect(spinStep(16, SHOWCASE.resumeAfterMs)).toBeGreaterThan(0);
  });

  it('never turns with reduced motion', () => {
    expect(spinStep(16, 10_000, true)).toBe(0);
  });
});
