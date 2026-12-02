import { describe, expect, it } from 'vitest';
import { BACKDROP_PALETTES, backdropColors, hexToRgb, moodColor } from '../../src/inspect/backdrop.js';
import { eras } from '../../src/content.js';

describe('inspect backdrop', () => {
  it('has a palette for every era', () => {
    for (const era of eras) expect(BACKDROP_PALETTES[era.id], era.id).toBeDefined();
  });

  it('full colour leaves the colour as it is', () => {
    const rgb = hexToRgb('#abc6f2');
    expect(moodColor(rgb, { saturation: 1, tone: 1 })).toEqual(rgb);
  });

  it('1902 is black and white, 1919 sepia, like the island', () => {
    const [r, g, b] = backdropColors(eras[0]).glow;
    expect(r).toBeCloseTo(g, 6);
    expect(g).toBeCloseTo(b, 6);
    const sepia = backdropColors(eras[1]).glow;
    expect(sepia[0]).toBeGreaterThan(sepia[2]);
  });

  it('the light behind the train is brighter than the background', () => {
    for (const era of eras) {
      const { top, glow } = backdropColors(era);
      const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
      expect(luma(glow), era.id).toBeGreaterThan(luma(top) * 2);
    }
  });
});
