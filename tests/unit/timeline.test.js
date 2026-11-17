import { describe, expect, it } from 'vitest';
import { eras } from '../../src/content.js';
import { countdownStep, eraLabel, yearAt } from '../../src/ui/timeline.js';

describe('timeline', () => {
  it('year counter starts at the old year and ends exactly on the new one', () => {
    expect(yearAt(1902, 2019, 0)).toBe(1902);
    expect(yearAt(1902, 2019, 1)).toBe(2019);
    expect(yearAt(1902, 2019, 5)).toBe(2019);
    expect(yearAt(1902, 2019, -1)).toBe(1902);
  });

  it('year counter moves forward and backward without overshooting', () => {
    let last = 1902;
    for (let t = 0; t <= 1; t += 0.05) {
      const y = yearAt(1902, 1964, t);
      expect(y).toBeGreaterThanOrEqual(last);
      expect(y).toBeLessThanOrEqual(1964);
      last = y;
    }
    expect(yearAt(2019, 1919, 0.5)).toBeLessThan(2019);
    expect(yearAt(2019, 1919, 0.5)).toBeGreaterThan(1919);
  });

  it('screen-reader label names the year and the train', () => {
    expect(eraLabel(eras[0])).toBe('1902 · A 3/5');
    expect(eraLabel(eras[1])).toBe('1919 · Ce 6/8 II “Krokodil”');
  });

  it('countdownStep accumulates', () => {
    expect(countdownStep(0, 16)).toEqual({ elapsed: 16, progress: 0.0032, advance: false });
  });

  it('countdownStep advances at the interval and wraps', () => {
    const step = countdownStep(4990, 20);
    expect(step.advance).toBe(true);
    expect(step.elapsed).toBe(10);
    expect(step.progress).toBeCloseTo(0.002, 6);
  });

  it('countdownStep clamps long frames (tab in the background)', () => {
    expect(countdownStep(0, 60000)).toEqual({ elapsed: 1000, progress: 0.2, advance: false });
  });

  it('countdownStep keeps real time on a slow device (5 fps)', () => {
    let elapsed = 0;
    let advances = 0;
    for (let i = 0; i < 25; i++) {
      const step = countdownStep(elapsed, 200);
      elapsed = step.elapsed;
      if (step.advance) advances++;
    }
    expect(advances).toBe(1); // 25 × 200 ms = 5 s
  });
});
