// Timeline (F4): a native range slider with one stop per era, a year counter and a Play button.
// The slider only talks to the era state; the train, mood and (later) sound listen to the state.

export const PLAY_INTERVAL_MS = 5000;
export const YEAR_TWEEN_MS = 550; // same as the train swap
export const NEXT_HIGHLIGHT_MS = 1000; // the next year label lights up in the last second
// A frame longer than this counts as 1 s: a tab back from the background moves on at most one
// second, while a slow device (down to 1 fps) still keeps real time.
const MAX_FRAME_MS = 1000;

/**
 * One frame of the Play countdown. Adds the frame time (clamped, so a tab coming back from the
 * background continues where it was instead of skipping eras) and wraps when the interval is up.
 * @returns {{ elapsed: number, progress: number, advance: boolean }} progress is 0…1 of the interval
 */
export function countdownStep(elapsed, dtMs, interval = PLAY_INTERVAL_MS) {
  let next = elapsed + Math.min(Math.max(dtMs, 0), MAX_FRAME_MS);
  const advance = next >= interval;
  if (advance) next -= interval;
  return { elapsed: next, progress: next / interval, advance };
}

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
  let playing = false;
  let countdown = 0; // rAF id of the Play loop
  let elapsed = 0;
  let lastFrame = 0;

  /** Shows how far Play is towards the next era (progress 0…1), or clears it (null). */
  function showCountdown(progress) {
    const index = state.index;
    const at = progress === null ? index / last : (index + progress) / last;
    slider.style.setProperty('--next', String(at));
    play.style.setProperty('--ring', String(progress ?? 0));
    const soon = progress !== null && (1 - progress) * PLAY_INTERVAL_MS <= NEXT_HIGHLIGHT_MS;
    root.querySelectorAll('.timeline-labels li').forEach((li, i) => li.classList.toggle('is-next', soon && i === index + 1));
  }

  function tick(now) {
    countdown = requestAnimationFrame(tick);
    const step = countdownStep(elapsed, now - lastFrame);
    lastFrame = now;
    elapsed = step.elapsed;
    if (step.advance) {
      state.setEra(state.index + 1);
      if (state.isLast) {
        setPlaying(false);
        return;
      }
    }
    showCountdown(step.progress);
  }

  function render(index, { animate }) {
    const era = eras[index];
    slider.value = String(index);
    slider.setAttribute('aria-valuetext', eraLabel(era));
    slider.style.setProperty('--progress', String(index / last)); // red fill up to the thumb
    if (!playing) slider.style.setProperty('--next', String(index / last)); // no countdown segment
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

  function setPlaying(on) {
    cancelAnimationFrame(countdown);
    countdown = 0;
    playing = on;
    elapsed = 0;
    play.setAttribute('aria-pressed', String(on));
    play.setAttribute('aria-label', on ? 'Pause' : 'Play through the eras');
    play.classList.toggle('is-playing', on);
    showCountdown(on ? 0 : null);
    if (!on) return;
    lastFrame = performance.now();
    countdown = requestAnimationFrame(tick);
  }

  slider.addEventListener('input', () => {
    setPlaying(false); // any manual input stops auto-play
    state.setEra(slider.value);
  });

  play.addEventListener('click', () => {
    if (playing) {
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
    hide() {
      root.hidden = true;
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
