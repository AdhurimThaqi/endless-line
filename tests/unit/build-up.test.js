import { describe, expect, it } from 'vitest';
import { wantsBuildUp } from '../../src/build-up.js';

describe('wantsBuildUp', () => {
  it('builds up for people, not with reduce motion or in automated browsers', () => {
    expect(wantsBuildUp('')).toBe(true);
    expect(wantsBuildUp('', { reducedMotion: true })).toBe(false);
    expect(wantsBuildUp('', { webdriver: true })).toBe(false);
  });
  it('?intro decides over everything', () => {
    expect(wantsBuildUp('?intro=1', { webdriver: true, reducedMotion: true })).toBe(true);
    expect(wantsBuildUp('?intro=0')).toBe(false);
  });
});
