import { describe, expect, it } from 'vitest';
import { eras, sourceUrl } from '../../src/content.js';

const wordCount = (text) => text.trim().split(/\s+/).length;

describe('content', () => {
  it('has the five eras from the proposal, in order', () => {
    expect(eras.map((e) => [e.id, e.year])).toEqual([
      ['steam', 1902],
      ['krokodil', 1919],
      ['re44ii', 1964],
      ['re460', 1992],
      ['giruno', 2019],
    ]);
  });

  it('every era has a name, model and sound', () => {
    for (const e of eras) {
      expect(e.name, e.id).toMatch(/\S/);
      expect(e.model, e.id).toMatch(/\.glb$/);
      expect(e.sound, e.id).toMatch(/\.(mp3|m4a|aac)$/);
    }
  });

  it('every fact is one short sentence (at most 30 words)', () => {
    for (const e of eras) {
      expect(wordCount(e.fact), e.id).toBeLessThanOrEqual(30);
    }
  });

  it('every era has a top speed, a use and no placeholder text', () => {
    for (const e of eras) {
      expect(e.topSpeedKmh, e.id).toBeGreaterThan(0);
      expect(e.builtFor, e.id).toMatch(/\S/);
      expect(`${e.builtFor} ${e.fact}`, e.id).not.toMatch(/placeholder/i);
    }
  });

  it('colour mood goes from sepia to full colour', () => {
    const saturations = eras.map((e) => e.mood.saturation);
    expect(saturations).toEqual([...saturations].sort((a, b) => a - b));
    expect(saturations.at(-1)).toBe(1);
  });

  it('every era has a light colour', () => {
    for (const e of eras) expect(e.mood.light, e.id).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('sourceUrl is an https URL', () => {
    expect(new URL(sourceUrl).protocol).toBe('https:');
  });
});
