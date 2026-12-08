// AR onboarding (feedback 08.12.2026: "the user has no idea what to do").
// While the target isn't found: a frame in the middle of the screen with a faint picture of the
// target to point at, a scanning line, and a phone held above a card, with one short sentence.
// Gone as soon as the target is found; back (with "lost" text) once it has been lost for 1 s.

/** @param {string} label e.g. 'the ticket' */
export function guideTexts(label) {
  const bare = label.replace(/^the /, ''); // 'the ticket' → 'ticket'
  const name = bare.charAt(0).toUpperCase() + bare.slice(1);
  return {
    searching: { title: `Point your camera at ${label}`, tip: 'Hold your phone flat above it, about 30 cm away' },
    lost: { title: `${name} lost, point at it again`, tip: 'Pinch to zoom instead of moving closer' },
  };
}

/**
 * @param {{ root: HTMLElement, preview: string, label: string }} options
 * @returns {{ show: (state: 'searching' | 'lost') => void, hide: () => void, readonly state: string | null }}
 */
export function createScanGuide({ root, preview, label }) {
  const texts = guideTexts(label);
  const image = root.querySelector('.scan-preview');
  const title = root.querySelector('.scan-title');
  const tip = root.querySelector('.scan-tip');
  if (image) image.src = preview;
  let state = null;

  return {
    show(next) {
      state = next;
      title.textContent = texts[next].title;
      tip.textContent = texts[next].tip;
      root.dataset.state = next;
      root.hidden = false;
    },
    hide() {
      state = null;
      root.hidden = true;
    },
    get state() {
      return state;
    },
  };
}
