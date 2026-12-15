// What a station voice says, shown just above the timeline while it plays (15.12.2026).
// Testers could not tell whether an announcement had played; a caption also helps in a loud
// room and for people who cannot hear it. The lines describe the recordings in English.

export const VOICE_CAPTIONS = {
  announceArrive: 'Train arriving: please stand back',
  announceDepart: 'Please board: the train is leaving',
  conductor: 'Conductor: “Einsteigen!” (all aboard)',
};

const SPEAKER =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>';

/** @param {HTMLElement} el the caption element (hidden until a voice plays) */
export function createVoiceCaption(el) {
  let timer = 0;
  const hide = () => {
    clearTimeout(timer);
    el.hidden = true;
  };
  return {
    /** Shows the caption for a voice for its length (at least 2.5 s); no name: hides it. */
    show(name, seconds = 0) {
      const text = VOICE_CAPTIONS[name];
      if (!text) return hide();
      clearTimeout(timer);
      el.innerHTML = SPEAKER;
      el.append(text);
      el.hidden = false;
      timer = setTimeout(hide, Math.max(2500, seconds * 1000 + 600));
    },
    hide,
  };
}
