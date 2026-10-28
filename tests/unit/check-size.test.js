import { describe, expect, it } from 'vitest';
import { checkBudgets } from '../../scripts/budgets.js';

describe('checkBudgets', () => {
  it('passes when under both budgets', () => {
    const files = [
      { name: 'a.js', bytes: 1_000_000 },
      { name: 'm.glb', bytes: 1_500_000 },
    ];
    expect(checkBudgets(files)).toEqual({ ok: true, errors: [] });
  });

  it('fails when GLBs exceed 2 MB', () => {
    const files = [
      { name: 'a.glb', bytes: 1_200_000 },
      { name: 'b.glb', bytes: 1_200_000 },
    ];
    const result = checkBudgets(files);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('GLB total 2.4 MB exceeds 2.0 MB');
  });

  it('fails when total exceeds 5 MB', () => {
    const result = checkBudgets([{ name: 'big.js', bytes: 5_100_000 }]);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Total 5.1 MB exceeds 5.0 MB');
  });

  it('counts .GLB case-insensitively', () => {
    expect(checkBudgets([{ name: 'M.GLB', bytes: 2_100_000 }]).ok).toBe(false);
  });
});
