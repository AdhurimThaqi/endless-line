// Which printed target the AR camera looks for.
// Default: the ticket from "Endless Line - A4.pdf". `?target=test` switches to the high-contrast
// test ticket ("Endless Line - test ticket A4.pdf"), `?target=random` to an abstract greyscale
// pattern ("Endless Line - random target A4.pdf"), to compare how well each one tracks.
// `preview` is the small picture the scan guide shows, so people know what to point at.
import ticketPreview from './assets/targets/ticket-preview.webp?url';
import testPreview from './assets/targets/ticket-test-preview.webp?url';
import randomPreview from './assets/targets/random-preview.webp?url';

export const TARGETS = {
  ticket: { mind: 'targets/ticket.mind', preview: ticketPreview, label: 'the ticket' },
  test: { mind: 'targets/ticket-test.mind', preview: testPreview, label: 'the ticket' },
  random: { mind: 'targets/random.mind', preview: randomPreview, label: 'the printed pattern' },
};

/** @param {string} search location.search @returns {{ mind: string, preview: string, label: string }} */
export function readTarget(search) {
  const name = new URLSearchParams(search).get('target');
  return Object.hasOwn(TARGETS, name ?? '') ? TARGETS[name] : TARGETS.ticket;
}
