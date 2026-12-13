// A pin over the landmark that arrived with the current era (src/scenery/landmarks.js): a small
// pulsing label ("Water stop") that follows the landmark on screen. Tap it for one short fact.
// Hidden while something else is in front (info card, inspect mode, the AR ticket lost).

import { pinOfEra } from '../scenery/landmarks.js';

const BUBBLE_MS = 7000; // the fact closes itself after this long
const EDGE = 12; // keep pin and bubble this far inside the screen
const TRAIN_ROOM = 36; // px around the label: the train passing closer fades it and lets taps through

/**
 * @param {{ getScene: () => any, era: () => number, blocked: () => boolean }} options
 *   blocked: true while the pin must not show (card open, inspecting, ticket lost)
 */
export function createLandmarkPin({ getScene, era, blocked }) {
  const pin = document.getElementById('landmark-pin');
  const label = pin.querySelector('.landmark-pin-label');
  const bubble = document.getElementById('landmark-bubble');
  const title = bubble.querySelector('.landmark-bubble-title');
  const text = bubble.querySelector('.landmark-bubble-text');
  const seen = new Set(); // eras whose fact was opened: their pin stops pulsing
  let shownEra = -1;
  let bubbleTimer = 0;
  let point = null;
  let raf = 0;
  let trainScreen = null; // scratch vector

  function closeBubble() {
    clearTimeout(bubbleTimer);
    if (bubble.hidden) return;
    bubble.classList.remove('is-open');
    bubble.hidden = true;
    pin.setAttribute('aria-expanded', 'false');
  }

  function openBubble() {
    const p = pinOfEra(era());
    if (!p) return;
    title.textContent = p.title;
    text.textContent = p.text;
    bubble.hidden = false;
    bubble.classList.remove('is-open');
    void bubble.offsetWidth; // restart the pop-in
    bubble.classList.add('is-open');
    pin.setAttribute('aria-expanded', 'true');
    seen.add(era());
    pin.classList.add('is-seen');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(closeBubble, BUBBLE_MS);
    place();
  }

  /** Puts pin and bubble at the projected point, kept inside the screen. */
  function place() {
    if (!point) return;
    const x = Math.min(innerWidth - EDGE, Math.max(EDGE, point.x));
    const y = Math.min(innerHeight - EDGE, Math.max(EDGE, point.y));
    pin.style.transform = `translate(${x}px, ${y}px)`;
    if (bubble.hidden) return;
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    const bx = Math.min(innerWidth - EDGE - w, Math.max(EDGE, x - w / 2));
    const above = y - 28 - h;
    const by = above > EDGE ? above : y + 28; // below the pin if there is no room above
    bubble.style.transform = `translate(${bx}px, ${by}px)`;
  }

  function hidePin() {
    point = null;
    if (!pin.hidden) pin.hidden = true;
    closeBubble();
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const scene = getScene();
    const scenery = scene?.querySelector('#scenery');
    const component = scenery?.components['track-scenery'];
    const THREE = window.AFRAME?.THREE;
    if (!component?.pinAnchor || !THREE || !scene.camera || blocked() || !drawn(scenery.object3D)) return hidePin();
    const current = era();
    if (current !== shownEra) {
      shownEra = current;
      closeBubble();
      const p = pinOfEra(current);
      label.textContent = p?.title ?? '';
      pin.setAttribute('aria-label', p ? `${p.title}: tap for a fact` : '');
      pin.classList.toggle('is-seen', seen.has(current));
    }
    const world = component.pinAnchor(new THREE.Vector3());
    if (!world) return hidePin();
    const ndc = world.project(scene.camera);
    if (ndc.z > 1 || Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05) return hidePin();
    const rect = scene.canvas.getBoundingClientRect();
    point = { x: rect.left + ((ndc.x + 1) / 2) * rect.width, y: rect.top + ((1 - ndc.y) / 2) * rect.height };
    pin.classList.toggle('is-passing', trainNear(scene, rect, THREE));
    if (pin.hidden) {
      pin.hidden = false;
      pin.classList.remove('is-entering');
      void pin.offsetWidth;
      pin.classList.add('is-entering');
    }
    place();
  }

  /** Is the train on screen right under (or next to) the label? Then the train gets the taps. */
  function trainNear(scene, rect, THREE) {
    const group = scene.querySelector('#train')?.components['era-train']?.group;
    if (!group || pin.hidden) return false;
    trainScreen ??= new THREE.Vector3();
    const p = group.getWorldPosition(trainScreen).project(scene.camera);
    const x = rect.left + ((p.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - p.y) / 2) * rect.height;
    const box = pin.firstElementChild.getBoundingClientRect();
    return (
      x > box.left - TRAIN_ROOM && x < box.right + TRAIN_ROOM && y > box.top - TRAIN_ROOM && y < box.bottom + TRAIN_ROOM
    );
  }

  pin.addEventListener('click', (event) => {
    event.stopPropagation();
    if (bubble.hidden) openBubble();
    else closeBubble();
  });
  // A tap anywhere else closes the fact.
  document.addEventListener('pointerdown', (event) => {
    if (!bubble.hidden && !bubble.contains(event.target) && !pin.contains(event.target)) closeBubble();
  });

  return {
    start() {
      if (!raf) raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      hidePin();
    },
  };
}

/** Is the object drawn (it and all its parents visible)? A lost AR ticket hides the content. */
function drawn(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
