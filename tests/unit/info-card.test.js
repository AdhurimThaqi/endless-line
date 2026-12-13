import { describe, expect, it } from 'vitest';
import { eras } from '../../src/content.js';
import { cardFields } from '../../src/ui/info-card.js';

describe('cardFields', () => {
  it('shows the era line and what comes next', () => {
    const fields = cardFields(eras, 1);
    expect(fields.eraLine).toBe('Era 2 of 5 · 1919');
    expect(fields.name).toBe('Ce 6/8 II');
    expect(fields.nickname).toBe('Krokodil');
    expect(fields.next).toBe('Next era → 1964');
    expect(fields.isLast).toBe(false);
  });

  it('hides an unknown top speed and formats a known one', () => {
    const unknown = eras.map((era, i) => (i === 0 ? { ...era, topSpeedKmh: null } : era));
    expect(cardFields(unknown, 0).topSpeed).toBeNull();
    const withSpeed = eras.map((era, i) => (i === 0 ? { ...era, topSpeedKmh: 140 } : era));
    expect(cardFields(withSpeed, 0).topSpeed).toBe('140 km/h');
  });

  it('has no next era on the last one', () => {
    const fields = cardFields(eras, 4);
    expect(fields.eraLine).toBe('Era 5 of 5 · 2019');
    expect(fields.next).toBeNull();
    expect(fields.isLast).toBe(true);
  });

  it('passes the texts through', () => {
    const fields = cardFields(eras, 0);
    expect(fields.builtFor).toBe(eras[0].builtFor);
    expect(fields.fact).toBe(eras[0].fact);
    expect(fields.nickname).toBeNull();
  });
});
