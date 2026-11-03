import { describe, expect, it } from 'vitest';
import { checkBudgets } from '../../scripts/budgets.js';

describe('checkBudgets', () => {
  it('passes when under all budgets', () => {
    const files = [
      { name: 'a.js', bytes: 1_000_000 },
      { name: 'm.glb', bytes: 2_500_000 },
      { name: 'steam.mp3', bytes: 250_000 },
    ];
    expect(checkBudgets(files)).toEqual({ ok: true, errors: [] });
  });

  it('fails when GLBs exceed 3 MB', () => {
    const files = [
      { name: 'a.glb', bytes: 1_600_000 },
      { name: 'b.glb', bytes: 1_600_000 },
    ];
    const result = checkBudgets(files);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('GLB total 3.2 MB exceeds 3.0 MB');
  });

  it('fails when one audio file exceeds 300 KB', () => {
    const result = checkBudgets([{ name: 'steam.MP3', bytes: 320_000 }]);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Audio steam.MP3 320 KB exceeds 300 KB');
  });

  it('fails when total exceeds 8 MB', () => {
    const result = checkBudgets([{ name: 'big.js', bytes: 8_100_000 }]);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Total 8.1 MB exceeds 8.0 MB');
  });

  it('counts .GLB case-insensitively', () => {
    expect(checkBudgets([{ name: 'M.GLB', bytes: 3_100_000 }]).ok).toBe(false);
  });
});
