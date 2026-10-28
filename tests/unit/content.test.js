import { describe, expect, it } from 'vitest';
import { hotspots, programmeUrl } from '../../src/content.js';

const wordCount = (text) => text.trim().split(/\s+/).length;

describe('content', () => {
  it('has exactly three hotspots with ids vr, ar, games', () => {
    expect(hotspots.map((h) => h.id)).toEqual(['vr', 'ar', 'games']);
  });

  it('every card has a title, label and icon', () => {
    for (const h of hotspots) {
      expect(h.title, h.id).toMatch(/\S/);
      expect(h.label, h.id).toMatch(/\S/);
      expect(h.icon, h.id).toMatch(/\S/);
    }
  });

  it('every card body is at most 40 words', () => {
    for (const h of hotspots) {
      expect(wordCount(h.body), h.id).toBeLessThanOrEqual(40);
    }
  });

  it('programmeUrl is an https URL', () => {
    expect(new URL(programmeUrl).protocol).toBe('https:');
  });
});
