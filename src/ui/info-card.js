// F6 info card: a bottom sheet about the current train, opened by the Info button.
// Texts come from content.js; it follows the era while it is open.

/**
 * The card's texts for one era. Unknown values are null, so their rows can be left out.
 * @returns {{ eraLine: string, name: string, nickname: string | null, topSpeed: string | null,
 *             builtFor: string, fact: string, next: string | null, isLast: boolean }}
 */
export function cardFields(eras, index) {
  const era = eras[index];
  const isLast = index === eras.length - 1;
  return {
    eraLine: `Era ${index + 1} of ${eras.length} · ${era.year}`,
    name: era.name,
    nickname: era.nickname ?? null,
    topSpeed: era.topSpeedKmh == null ? null : `${era.topSpeedKmh} km/h`,
    builtFor: era.builtFor,
    fact: era.fact,
    next: isLast ? null : `Next era → ${eras[index + 1].year}`,
    isLast,
  };
}

/**
 * @param {{ eras: object[], state: ReturnType<import('../state.js').createEraState>,
 *           sourceUrl: string, onLookCloser: () => void }} options
 */
export function createInfoCard({ eras, state, sourceUrl, onLookCloser }) {
  const $ = (id) => document.getElementById(id);
  const sheet = $('info-card');
  const backdrop = $('info-backdrop');
  const opener = $('info-open');
  let isOpen = false;
  let returnFocus = opener;
  let hideTimer = 0;
  const CLOSE_MS = 260; // matches .sheet.is-closing in ui.css
  const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  function setText(id, text, rowId = id) {
    $(id).textContent = text ?? '';
    $(rowId).hidden = text == null;
  }

  function render(index) {
    const f = cardFields(eras, index);
    setText('info-era', f.eraLine);
    setText('info-name', f.name);
    setText('info-nickname', f.nickname);
    setText('info-speed', f.topSpeed, 'info-speed-row');
    setText('info-built', f.builtFor, 'info-built-row');
    setText('info-fact', f.fact);
    setText('info-next', f.next);
    $('info-again').hidden = !f.isLast;
    $('info-source').hidden = !f.isLast;
  }

  $('info-source').href = sourceUrl;
  state.onChange(({ index }) => isOpen && render(index));

  const card = {
    get isOpen() {
      return isOpen;
    },
    open() {
      if (isOpen) return;
      isOpen = true;
      // Safari doesn't focus a clicked button, so activeElement may be <body>: fall back to Info.
      const active = document.activeElement;
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : opener;
      render(state.index);
      clearTimeout(hideTimer); // reopened while still sliding away
      sheet.classList.remove('is-closing');
      backdrop.classList.remove('is-closing');
      backdrop.hidden = false;
      sheet.hidden = false;
      // Restart the entrance (slide up, backdrop fade, lines one after another): ui.css.
      sheet.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      sheet.getBoundingClientRect();
      sheet.classList.add('is-open');
      backdrop.classList.add('is-open');
      $('info-close').focus({ preventScroll: true });
    },
    close() {
      if (!isOpen) return;
      isOpen = false;
      // Slide away, then hide (at once with "reduce motion").
      sheet.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      sheet.classList.add('is-closing');
      backdrop.classList.add('is-closing');
      const hide = () => {
        sheet.hidden = true;
        backdrop.hidden = true;
        sheet.classList.remove('is-closing');
        backdrop.classList.remove('is-closing');
      };
      if (reducedMotion()) hide();
      else hideTimer = setTimeout(hide, CLOSE_MS);
      if (returnFocus?.isConnected && !returnFocus.closest('[hidden]')) returnFocus.focus();
    },
  };

  opener.addEventListener('click', () => card.open());
  $('info-close').addEventListener('click', () => card.close());
  backdrop.addEventListener('click', () => card.close());
  $('info-again').addEventListener('click', () => state.rideAgain());
  $('info-look').addEventListener('click', () => {
    card.close();
    onLookCloser();
  });
  return card;
}
