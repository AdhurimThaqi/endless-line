import { describe, expect, it } from 'vitest';
import {
  SHOWCASE,
  arc,
  backdropOpacity,
  flight,
  podiumScale,
  spinStep,
  swapPop,
} from '../../src/inspect/showcase-motion.js';

describe('inspect flight', () => {
  it('runs from 0 to 1 and eases at both ends', () => {
    expect(flight(0, SHOWCASE.flyInMs)).toEqual({ p: 0, t: 0, done: false });
    expect(flight(SHOWCASE.flyInMs, SHOWCASE.flyInMs)).toEqual({ p: 1, t: 1, done: true });
    const early = flight(SHOWCASE.flyInMs * 0.1, SHOWCASE.flyInMs);
    expect(early.t).toBeLessThan(early.p); // starts slowly
    expect(flight(SHOWCASE.flyInMs / 2, SHOWCASE.flyInMs).t).toBeCloseTo(0.5);
  });

  it('is instant with reduced motion', () => {
    expect(flight(0, SHOWCASE.flyInMs, true).done).toBe(true);
  });

  it('flies in an arc that starts and ends on the path', () => {
    expect(arc(0)).toBe(0);
    expect(arc(1)).toBeCloseTo(0, 10);
    expect(arc(0.5)).toBeCloseTo(SHOWCASE.arcLift);
  });
});

describe('inspect backdrop and turntable', () => {
  it('opening: the backdrop covers the island before the train lands', () => {
    expect(backdropOpacity(0, 'in')).toBe(0);
    expect(backdropOpacity(0.5, 'in')).toBe(1);
  });

  it('closing: the backdrop stays until the train is on its way back', () => {
    expect(backdropOpacity(0.2, 'out')).toBe(1);
    expect(backdropOpacity(1, 'out')).toBe(0);
  });

  it('the turntable grows in as the train lands and folds away first when closing', () => {
    expect(podiumScale(0.4, 'in')).toBe(0);
    expect(podiumScale(1, 'in')).toBe(1);
    expect(podiumScale(0, 'out')).toBe(1);
    expect(podiumScale(0.5, 'out')).toBe(0);
  });

  it('a swapped train pops in with a little overshoot', () => {
    expect(swapPop(0)).toBeLessThan(0.01);
    const values = Array.from({ length: 20 }, (_, i) => swapPop((i / 19) * SHOWCASE.swapMs));
    expect(Math.max(...values)).toBeGreaterThan(1);
    expect(swapPop(SHOWCASE.swapMs)).toBe(1);
    expect(swapPop(0, true)).toBe(1);
  });
});

describe('inspect turntable spin', () => {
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
