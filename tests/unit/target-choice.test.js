import { describe, expect, it } from 'vitest';
import { TARGET } from '../../src/target-choice.js';

describe('TARGET', () => {
  it('is the printed ticket, with its scan-guide preview', () => {
    expect(TARGET.mind).toBe('targets/ticket.mind');
    expect(TARGET.preview).toMatch(/ticket-preview.*\.webp/);
    expect(TARGET.label).toBe('the ticket');
  });
});
