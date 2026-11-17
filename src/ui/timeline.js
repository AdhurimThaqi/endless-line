// Timeline (F4): a native range slider with one stop per era, a year counter and a Play button.
// The slider only talks to the era state; the train, mood and (later) sound listen to the state.

export const PLAY_INTERVAL_MS = 5000;
export const YEAR_TWEEN_MS = 550; // same as the train swap

/** Year shown at progress t (0…1) of the counter animation from one year to another. */
export function yearAt(from, to, t) {
  const clamped = Math.min(1, Math.max(0, t));
  const eased = 1 - (1 - clamped) ** 3;
  return Math.round(from + (to - from) * eased);
}

/** Label for screen readers, e.g. "1919 · Ce 6/8 II “Krokodil”". */
export function eraLabel(era) {
  return era.nickname ? `${era.year} · ${era.name} “${era.nickname}”` : `${era.year} · ${era.name}`;
}

/**
 * @param {{ eras: { year: number, name: string, nickname: string | null }[],
 *           state: ReturnType<import('../state.js').createEraState> }} options
 */
export function createTimeline({ eras, state }) {
  const $ = (id) => document.getElementById(id);
  const root = $('timeline');
  const slider = $('timeline-slider');
  const year = $('era-year');
  const name = $('era-name');
  const count = $('era-count');
  const status = $('era-status');
  const play = $('timeline-play');

  slider.max = String(eras.length - 1);
  const last = eras.length - 1;
  $('timeline-labels').replaceChildren(
    ...eras.map((era, i) => {
      const li = document.createElement('li');
      li.textContent = String(era.year);
      li.style.setProperty('--at', String(i / last)); // position under its stop (ui.css)
      return li;
    }),
  );

  let shownYear = eras[state.index].year;
  let tween = 0;
  let timer = 0;

  function render(index, { animate }) {
    const era = eras[index];
    slider.value = String(index);
    slider.setAttribute('aria-valuetext', eraLabel(era));
    slider.style.setProperty('--progress', String(index / last)); // red fill up to the thumb
    count.textContent = `Era ${index + 1} of ${eras.length}`;
    name.replaceChildren(era.name);
    if (era.nickname) {
      const nickname = document.createElement('span');
      nickname.className = 'era-nickname';
      nickname.textContent = ` “${era.nickname}”`;
      name.append(nickname);
    }
    root.querySelectorAll('.timeline-labels li').forEach((li, i) => li.classList.toggle('is-current', i === index));

    cancelAnimationFrame(tween);
    const from = shownYear;
    const to = era.year;
    if (!animate || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownYear = to;
      year.textContent = String(to);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      shownYear = yearAt(from, to, (now - start) / YEAR_TWEEN_MS);
      year.textContent = String(shownYear);
      if (shownYear !== to) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  function setPlaying(playing) {
    clearInterval(timer);
    timer = 0;
    play.setAttribute('aria-pressed', String(playing));
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play through the eras');
    play.classList.toggle('is-playing', playing);
    if (!playing) return;
    timer = setInterval(() => {
      state.setEra(state.index + 1);
      if (state.isLast) setPlaying(false);
    }, PLAY_INTERVAL_MS);
  }

  slider.addEventListener('input', () => {
    setPlaying(false); // any manual input stops auto-play
    state.setEra(slider.value);
  });

  play.addEventListener('click', () => {
    if (timer) {
      setPlaying(false);
      return;
    }
    if (state.isLast) state.setEra(0); // start over from 1902
    setPlaying(true);
  });

  state.onChange(({ index }) => render(index, { animate: true }));
  render(state.index, { animate: false });

  return {
    show() {
      root.hidden = false;
    },
    /** "Loading train…" while the picked era's model is still downloading. */
    setStatus(text) {
      status.textContent = text ?? '';
      status.hidden = !text;
    },
    stop() {
      setPlaying(false);
    },
  };
}
