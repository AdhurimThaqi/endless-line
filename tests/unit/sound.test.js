import { describe, expect, it } from 'vitest';
import { createApproachTrigger, createPassTrigger, placeInMix } from '../../src/audio/triggers.js';
import { LEVEL, passRate, readMuted } from '../../src/audio/sound.js';

describe('placeInMix', () => {
  const range = { min: 0.2, max: 0.8 };
  it('is near at the track point nearest the viewer and far at the farthest', () => {
    expect(placeInMix(0.2, range, 0).near).toBe(1);
    expect(placeInMix(0.8, range, 0).near).toBe(0);
    expect(placeInMix(0.5, range, 0).near).toBeCloseTo(0.5);
  });
  it('is louder near, never silent far', () => {
    expect(placeInMix(0.2, range, 0).gain).toBe(1);
    expect(placeInMix(0.8, range, 0).gain).toBeCloseTo(0.35);
  });
  it('pans with the side, but never fully to one ear', () => {
    expect(placeInMix(0.5, range, -1).pan).toBeCloseTo(-0.8);
    expect(placeInMix(0.5, range, 3).pan).toBeCloseTo(0.8);
    expect(placeInMix(0.5, range, 0.5).pan).toBeCloseTo(0.4);
  });
});

describe('createApproachTrigger', () => {
  it('fires once per approach, again only after going away', () => {
    const t = createApproachTrigger({ enter: 0.75, leave: 0.35 });
    const fired = [0.1, 0.5, 0.8, 0.9, 0.6, 0.8, 0.3, 0.5, 0.8].map((n) => t.update(n));
    expect(fired).toEqual([false, false, true, false, false, false, false, false, true]);
  });
  it('does not fire for something already near when first seen (a new era, a car leaving a tunnel)', () => {
    const t = createApproachTrigger({ enter: 0.75, leave: 0.35 });
    expect([0.9, 0.95, 0.8].map((n) => t.update(n))).toEqual([false, false, false]);
    expect([0.2, 0.8].map((n) => t.update(n))).toEqual([false, true]);
  });
});

describe('createPassTrigger', () => {
  it('whistles on the first pass and then every second one', () => {
    const t = createPassTrigger({ radius: 0.08, every: 2 });
    const lap = () => [0.3, 0.05, 0.3].map((d) => t.update(d)).some(Boolean);
    expect([lap(), lap(), lap(), lap(), lap()]).toEqual([true, false, true, false, true]);
  });
  it('counts a pass only once, however long the train stays near', () => {
    const t = createPassTrigger({ radius: 0.08, every: 1 });
    expect([0.05, 0.06, 0.1, 0.07].map((d) => t.update(d))).toEqual([true, false, false, false]);
  });
});

describe('sound settings', () => {
  it('keeps the ambience in the background and cars quieter than the train', () => {
    expect(LEVEL.ambience).toBeGreaterThanOrEqual(0.1);
    expect(LEVEL.ambience).toBeLessThanOrEqual(0.15);
    expect(LEVEL.car).toBeLessThan(LEVEL.pass);
  });
  it('plays the Krokodil deeper than the modern trains', () => {
    expect(passRate(1)).toBeLessThan(passRate(4));
  });
  it('remembers mute, and survives storage that throws', () => {
    expect(readMuted({ getItem: () => '1' })).toBe(true);
    expect(readMuted({ getItem: () => null })).toBe(false);
    expect(readMuted({ getItem: () => { throw new Error('private'); } })).toBe(false);
  });
});
