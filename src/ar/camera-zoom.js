// Pinch to zoom in AR (third feedback, tested on a Samsung S26).
//
// Why: leaning in close blurs the picture. Phone main cameras can't focus closer than about
// 15-20 cm (the camera app switches to a macro lens, the browser can't), and MindAR asks for a
// plain 640 x 480 stream. Zooming the camera instead keeps the phone at a distance it can
// focus, while the ticket gets bigger and sharper in the picture. MindAR then sees a bigger
// ticket and draws the island bigger, so the island still sits on the ticket.
//
// Camera zoom needs the browser to offer it (Chrome on Android does, Safari on iPhone doesn't).
// Without it, pinching scales the island itself.
// The camera is also asked to keep focusing continuously, where it allows that, and a tap
// focuses where you tap (like the camera app), on browsers that let a website do that.

export const ZOOM = {
  maxCamera: 4, // more is digital zoom only: blurry, and tracking gets jumpy
  maxIsland: 3,
  resetBelow: 1.05, // closer to 1× than this counts as not zoomed
};

/**
 * @param {MediaTrackCapabilities | undefined} capabilities
 * @returns {{ min: number, max: number, step: number } | null} the camera's zoom range, capped
 */
export function zoomRange(capabilities) {
  const zoom = capabilities?.zoom;
  if (!zoom || !(zoom.max > zoom.min)) return null;
  const min = Math.max(zoom.min, 1);
  const max = Math.min(zoom.max, min * ZOOM.maxCamera);
  if (!(max > min)) return null;
  return { min, max, step: zoom.step > 0 ? zoom.step : 0 };
}

/** Zoom range when only the island can be scaled. */
export const ISLAND_RANGE = { min: 1, max: ZOOM.maxIsland, step: 0 };

/**
 * Zoom while pinching: grows with the distance between the two fingers.
 * @param {number} startZoom zoom when the second finger touched
 * @param {number} startDistance finger distance then (px)
 * @param {number} distance finger distance now (px)
 * @param {{ min: number, max: number, step: number }} range
 */
export function pinchZoom(startZoom, startDistance, distance, range) {
  if (!(startDistance > 0) || !(distance > 0)) return clampZoom(startZoom, range);
  return clampZoom(startZoom * (distance / startDistance), range);
}

export function clampZoom(value, { min, max, step }) {
  let v = Math.min(Math.max(value, min), max);
  if (step > 0) v = min + Math.round((v - min) / step) * step;
  return Math.min(Math.max(v, min), max);
}

/** Relative zoom for the label: "2.0×". */
export function zoomLabel(value, min = 1) {
  return `${(value / min).toFixed(1)}×`;
}

export function isZoomed(value, min = 1) {
  return value / min >= ZOOM.resetBelow;
}

/** @returns {MediaTrackConstraintSet[]} what to ask the camera for, only what it supports */
export function focusConstraints(capabilities) {
  const modes = capabilities?.focusMode;
  return Array.isArray(modes) && modes.includes('continuous') ? [{ focusMode: 'continuous' }] : [];
}

/** After a tap: keep focus on that spot this long, then go back to continuous focus there. */
export const FOCUS_HOLD_MS = 3000;

/**
 * Where a tap lands in the camera picture, 0-1 from the top left (the picture may be cropped
 * to fill the screen, so it's measured on the video element, not the screen).
 * @param {{ left: number, top: number, width: number, height: number }} rect the video's box
 */
export function focusPoint(clientX, clientY, rect) {
  if (!(rect?.width > 0) || !(rect?.height > 0)) return null;
  const clamp = (v) => Math.min(Math.max(v, 0), 1);
  return { x: clamp((clientX - rect.left) / rect.width), y: clamp((clientY - rect.top) / rect.height) };
}

/** Constraint sets for a tap: focus once on the point; or at least focus around it. */
export function tapFocusConstraints(point) {
  return [{ pointsOfInterest: [point], focusMode: 'single-shot' }, { pointsOfInterest: [point] }];
}

/**
 * @param {{
 *   surface: HTMLElement,            // where the fingers go (the AR view)
 *   enabled: () => boolean,          // e.g. false while inspect mode or the info card is open
 *   setIslandScale: (scale: number) => void,
 *   onChange?: (state: { value: number, min: number, zoomed: boolean, mode: string | null }) => void,
 *   pinch?: boolean,                 // false: focus only, no two-finger zoom (removed 13.12.2026)
 * }} options
 */
export function createCameraZoom({ surface, enabled, setIslandScale = () => {}, onChange = () => {}, pinch: canPinch = true }) {
  let track = null;
  let mode = null; // 'camera' | 'island' | null (no AR camera yet)
  let range = ISLAND_RANGE;
  let value = 1;
  const pointers = new Map();
  let pinch = null;
  let applying = false;
  let pending = null;
  let focusTimer = 0;

  function report() {
    onChange({ value, min: range.min, zoomed: isZoomed(value, range.min), mode });
  }

  function applyCamera(target) {
    if (!track) return;
    if (applying) {
      pending = target;
      return;
    }
    applying = true;
    track
      .applyConstraints({ advanced: [{ zoom: target }] })
      .catch(() => {})
      .finally(() => {
        applying = false;
        if (pending !== null && pending !== target) {
          const next = pending;
          pending = null;
          applyCamera(next);
        } else pending = null;
      });
  }

  function set(next) {
    value = clampZoom(next, range);
    if (mode === 'camera') applyCamera(value);
    else if (mode === 'island') setIslandScale(value);
    report();
  }

  function distance() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function down(event) {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && mode && enabled()) pinch = { zoom: value, distance: distance() };
  }

  function move(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size === 2) set(pinchZoom(pinch.zoom, pinch.distance, distance(), range));
  }

  function up(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
  }

  if (canPinch) {
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
  }

  return {
    /** After every camera (re)start (MindAR's arReady): keeps the zoom across restarts. */
    attach(videoTrack) {
      track = videoTrack ?? null;
      const capabilities = track?.getCapabilities?.() ?? {};
      const focus = focusConstraints(capabilities);
      if (focus.length) track.applyConstraints({ advanced: focus }).catch(() => {});
      const cameraRange = zoomRange(capabilities);
      const relative = value / range.min;
      if (cameraRange) {
        if (mode === 'island') setIslandScale(1);
        mode = 'camera';
        range = cameraRange;
      } else {
        mode = 'island';
        range = ISLAND_RANGE;
      }
      set(range.min * relative);
    },
    reset() {
      set(range.min);
    },
    /** Tap to focus. @param {{ x: number, y: number }} point from focusPoint() */
    focusAt(point) {
      if (!track || !point) return false;
      clearTimeout(focusTimer);
      // Sets the camera can't do are skipped by the browser, not errors.
      track.applyConstraints({ advanced: tapFocusConstraints(point) }).catch(() => {});
      focusTimer = setTimeout(() => {
        track?.applyConstraints({ advanced: [{ pointsOfInterest: [point], focusMode: 'continuous' }] }).catch(() => {});
      }, FOCUS_HOLD_MS);
      return true;
    },
    get value() {
      return value;
    },
    get mode() {
      return mode;
    },
    get range() {
      return range;
    },
    get pinching() {
      return pinch !== null;
    },
  };
}
