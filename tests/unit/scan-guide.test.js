import { describe, expect, it } from 'vitest';
import { createScanGuide, guideTexts } from '../../src/ui/scan-guide.js';

describe('scan guide', () => {
  it('names what to point at', () => {
    expect(guideTexts('the ticket').searching.title).toBe('Point your camera at the ticket');
    expect(guideTexts('the ticket').lost.title).toBe('Ticket lost, point at it again');
    expect(guideTexts('the printed pattern').lost.title).toBe('Printed pattern lost, point at it again');
  });

  it('shows the target picture and the text for each state, and hides', () => {
    const parts = { '.scan-preview': {}, '.scan-title': {}, '.scan-tip': {} };
    const root = { hidden: true, dataset: {}, querySelector: (selector) => parts[selector] };
    const guide = createScanGuide({ root, preview: '/p.webp', label: 'the ticket' });
    expect(parts['.scan-preview'].src).toBe('/p.webp');
    guide.show('searching');
    expect(root.hidden).toBe(false);
    expect(root.dataset.state).toBe('searching');
    expect(root.querySelector('.scan-title').textContent).toBe('Point your camera at the ticket');
    guide.show('lost');
    expect(root.querySelector('.scan-tip').textContent).toMatch(/Pinch to zoom/);
    guide.hide();
    expect(root.hidden).toBe(true);
    expect(guide.state).toBeNull();
  });
});
