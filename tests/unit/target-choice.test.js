import { describe, expect, it } from 'vitest';
import { readTarget, TARGETS } from '../../src/target-choice.js';

describe('readTarget', () => {
  it('uses the printed ticket by default', () => {
    expect(readTarget('')).toBe(TARGETS.ticket);
    expect(readTarget('?debug')).toBe(TARGETS.ticket);
  });

  it('switches to the high-contrast test ticket with ?target=test', () => {
    expect(readTarget('?target=test').mind).toBe('targets/ticket-test.mind');
    expect(readTarget('?debug&target=test')).toBe(TARGETS.test);
  });

  it('switches to the random pattern with ?target=random', () => {
    expect(readTarget('?target=random').mind).toBe('targets/random.mind');
    expect(readTarget('?target=random').preview).toMatch(/random-preview.*\.webp/);
  });

  it('ignores unknown names and anything that is not a key of its own', () => {
    for (const bad of ['?target=evil.mind', '?target=toString', '?target=__proto__', '?target=']) {
      expect(readTarget(bad)).toBe(TARGETS.ticket);
    }
  });
});
