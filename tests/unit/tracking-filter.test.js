import { describe, expect, it } from 'vitest';
import { readTrackingFilter } from '../../src/tracking-filter.js';

const DEFAULTS = 'filterMinCF: 0.0001; filterBeta: 0.01; missTolerance: 15';

describe('tracking filter', () => {
  it('uses the steadier defaults without parameters', () => {
    expect(readTrackingFilter('')).toBe(DEFAULTS);
    expect(readTrackingFilter('?debug')).toBe(DEFAULTS);
  });

  it('URL values override the defaults', () => {
    expect(readTrackingFilter('?filterMinCF=0.00001&filterBeta=0.001')).toBe('filterMinCF: 0.00001; filterBeta: 0.001; missTolerance: 15');
    expect(readTrackingFilter('?missTolerance=10&warmupTolerance=2')).toBe('filterMinCF: 0.0001; filterBeta: 0.01; missTolerance: 10; warmupTolerance: 2');
  });

  it('ignores unknown names and values that are not positive numbers', () => {
    expect(readTrackingFilter('?imageTargetSrc=evil.mind&filterBeta=abc&filterMinCF=-1')).toBe(DEFAULTS);
    expect(readTrackingFilter('?filterBeta=1;imageTargetSrc:x')).toBe(DEFAULTS);
  });
});
