import { describe, expect, it } from 'vitest';
import { byteFraction, progressLabel, progressPercent } from '../../src/ui/progress.js';

describe('progressPercent', () => {
  it('maps the libraries to the first 45 %', () => {
    expect(progressPercent('libs', 0)).toBe(0);
    expect(progressPercent('libs', 0.5)).toBe(23);
    expect(progressPercent('libs', 1)).toBe(45);
  });

  it('maps the train download to 45–100 %', () => {
    expect(progressPercent('train', 0)).toBe(45);
    expect(progressPercent('train', 0.5)).toBe(73);
    expect(progressPercent('train', 1)).toBe(100);
  });

  it('never leaves 0–100, and treats unknown progress as the stage start', () => {
    expect(progressPercent('train', 2)).toBe(100);
    expect(progressPercent('libs', -1)).toBe(0);
    expect(progressPercent('train', null)).toBe(45);
    expect(progressPercent('done', null)).toBe(100);
  });
});

describe('byteFraction', () => {
  it('divides loaded by total', () => {
    expect(byteFraction(50, 200)).toBe(0.25);
  });

  it('is null when the total size is unknown', () => {
    expect(byteFraction(50, 0)).toBeNull();
  });
});

describe('progressLabel', () => {
  it('talks about trains once the models load', () => {
    expect(progressLabel('libs', 20)).toBe('Loading… 20 %');
    expect(progressLabel('train', 70)).toBe('Loading trains… 70 %');
  });
});
