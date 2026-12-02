// Inspect mode: the current train on its own, in front of the camera, to turn and zoom.
//
// Same scene, no second canvas: a copy of the train model (materials shared, so the era's
// colour mood stays), a studio backdrop (backdrop.js) and a turntable with a piece of track
// (podium.js) are hung on the camera. In AR, MindAR stops tracking meanwhile (the camera keeps
// running). One history entry, so the back gesture closes it.
//
// Transitions (timing in showcase-motion.js): opening, the copy starts exactly where the train
// is on the track and flies to the middle of the screen while the backdrop fades in over the
// island; closing, it flies back to where the train is now. If the train isn't visible on the
// track (e.g. the ticket is lost), it grows in / shrinks away in place instead.

import { backdropColors, createBackdrop } from './backdrop.js';
import { TREADMILL_SPEED, buildPodium } from './podium.js';
import { SHOWCASE, arc, backdropOpacity, flight, podiumScale, spinStep, swapPop } from './showcase-motion.js';
import { INSPECT, clampPitch, clampZoom, fitDistance, pinchZoom } from './view-limits.js';
import { patchMaterial } from '../scene/mood-shader.js';
import { findWheels } from '../train/wheels.js';

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const DEG = Math.PI / 180;
const DRAG_SPEED = 0.4; // degrees per pixel
const WHEEL_STEP = 1.1;
const COLOR_FADE_MS = 450; // backdrop colour change when the era changes while open

/**
 * @param {{ getScene: () => HTMLElement | null, getModel: () => object | null,
 *           eraOf: () => number | null, eras: object[], beforeBack?: () => boolean }} options
 *   beforeBack: called on the back gesture while open; returns true if it closed a layer on
 *   top (the info card), so inspect stays open.
 */
export function createInspectView({ getScene, getModel, eraOf, eras, beforeBack = () => false }) {
  const root = document.getElementById('inspect');
  const year = document.getElementById('inspect-year');
  const name = document.getElementById('inspect-name');
  const closeListeners = new Set();
  const openListeners = new Set();
  const view = { yaw: 0, pitch: 0, zoom: 1 };
  let rig = null; // everything hung on the camera, plus what was hidden meanwhile
  let pushedHistory = false;
  let ignorePop = false;
  const pointers = new Map(); // pointerId → { x, y }
  let pinch = null; // { distance, zoom } at the start of a two-finger gesture
  const motion = { raf: 0, lastFrame: 0, lastInput: -Infinity };
  let pose = null; // scratch objects for the flight maths (made once three.js is there)

  function scratch() {
    if (pose) return pose;
    const { THREE } = window.AFRAME;
    pose = {
      show: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 },
      track: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 },
      euler: new THREE.Euler(),
      matrix: new THREE.Matrix4(),
      offset: new THREE.Matrix4(),
      size: new THREE.Vector3(),
    };
    return pose;
  }

  /** The showcase pose of the pivot, in the holder's (camera's) space. */
  function showPose(out) {
    const p = scratch();
    out.pos.set(0, 0, -rig.distance);
    out.quat.setFromEuler(p.euler.set(view.pitch * DEG, view.yaw * DEG, 0, 'XYZ'));
    out.scale = rig.baseScale * view.zoom;
  }

  /** Is the train on the track drawn (ignoring what inspect itself hid)? */
  function onTrack() {
    for (let node = rig.source.parent; node; node = node.parent) {
      if (!node.visible && node !== rig.content.object3D) return false;
    }
    return rig.source.parent !== null;
  }

  /** The pivot pose that puts the copy exactly over the train on the track. False if it isn't there. */
  function trackPose(out) {
    if (!onTrack()) return false;
    const p = scratch();
    rig.source.updateWorldMatrix(true, false);
    rig.holder.updateWorldMatrix(true, false);
    p.offset.makeTranslation(rig.center.x, rig.center.y, rig.center.z);
    p.matrix.copy(rig.holder.matrixWorld).invert().multiply(rig.source.matrixWorld).multiply(p.offset);
    p.matrix.decompose(out.pos, out.quat, p.size);
    out.scale = p.size.x;
    return Number.isFinite(out.scale) && out.scale > 0;
  }

  function apply(now = performance.now()) {
    if (!rig) return;
    const p = scratch();
    const { pivot } = rig;
    showPose(p.show);
    let opacity = 1;
    let podium = 1;

    const f = rig.flight;
    if (f) {
      const step = flight(now - f.start, f.duration, reducedMotion());
      const k = f.direction === 'in' ? step.t : 1 - step.t; // 0 = on the track, 1 = showcase
      if (f.fromTrack && trackPose(p.track)) {
        pivot.position.lerpVectors(p.track.pos, p.show.pos, k);
        pivot.position.y += arc(k) * rig.distance;
        pivot.quaternion.slerpQuaternions(p.track.quat, p.show.quat, k);
        pivot.scale.setScalar(Math.exp(Math.log(p.track.scale) * (1 - k) + Math.log(p.show.scale) * k));
      } else {
        f.fromTrack = false; // lost on the way: finish in place
        pivot.position.copy(p.show.pos);
        pivot.quaternion.copy(p.show.quat);
        pivot.scale.setScalar(p.show.scale * (0.5 + 0.5 * k));
      }
      opacity = backdropOpacity(step.p, f.direction);
      podium = podiumScale(step.p, f.direction);
      if (step.done) {
        if (f.direction === 'out') {
          finishClose();
          return;
        }
        rig.flight = null;
      }
    } else {
      pivot.position.copy(p.show.pos);
      pivot.quaternion.copy(p.show.quat);
      pivot.scale.setScalar(p.show.scale);
    }

    rig.clone.scale.setScalar(swapPop(now - rig.swappedAt, reducedMotion()));
    rig.podium.group.scale.setScalar(Math.max(0.0001, podium));
    rig.podium.group.visible = podium > 0.001;
    rig.backdrop.setOpacity(opacity);
    rig.content.object3D.visible = opacity < 1; // the island is fully covered: skip drawing it
    blendColors(now);
  }

  function blendColors(now) {
    const c = rig.colors;
    if (!c.from) return;
    const t = Math.min(1, (now - c.at) / COLOR_FADE_MS);
    const mixed = {};
    for (const key of Object.keys(c.to)) mixed[key] = c.to[key].map((v, i) => c.from[key][i] + (v - c.from[key][i]) * t);
    rig.backdrop.setColors(mixed);
    c.now = mixed;
    if (t === 1) c.from = null;
  }

  function setEraColors(instant) {
    const to = backdropColors(eras[eraOf() ?? 0]);
    const c = rig.colors;
    if (instant || !c.now) {
      Object.assign(c, { from: null, to, now: to });
      rig.backdrop.setColors(to);
    } else {
      Object.assign(c, { from: c.now, to, at: performance.now() });
    }
  }

  function tick(now) {
    if (!rig) return;
    if (!rig.scene.isConnected) {
      finishClose(); // the scene was rebuilt or removed meanwhile
      return;
    }
    const reduced = reducedMotion();
    if (!rig.flight) view.yaw += spinStep(now - motion.lastFrame, now - motion.lastInput, reduced);
    if (!reduced) drive(Math.min(now - motion.lastFrame, 100) / 1000);
    motion.lastFrame = now;
    apply(now);
    if (rig) motion.raf = requestAnimationFrame(tick);
  }

  /** Treadmill: the sleepers scroll back under the train and its wheels turn, at track speed. */
  function drive(seconds) {
    const step = TREADMILL_SPEED * seconds;
    rig.travelled += step;
    rig.podium.scroll(rig.travelled);
    for (const { node, radius } of rig.wheels) node.rotation.x += step / radius;
  }

  /** A drag, pinch or wheel: the turntable pauses for a moment. */
  function touched() {
    motion.lastInput = performance.now();
  }

  function build(scene, model) {
    const { THREE } = window.AFRAME;
    const camera = scene.camera;
    const holder = new THREE.Group();
    holder.name = 'inspect';

    // Far enough to stay beyond the near plane in AR (MindAR's camera works in large units).
    const distance = Math.max(camera.near * 4, 1);
    const backdrop = createBackdrop(THREE, distance * 3);
    holder.add(backdrop.mesh);

    const light = new THREE.DirectionalLight('#ffffff', 1.4);
    light.position.set(distance, distance * 1.5, distance * 0.5);
    light.target.position.set(0, 0, -distance);
    holder.add(light, light.target, new THREE.AmbientLight('#ffffff', 0.7));

    const pivot = new THREE.Group();
    pivot.position.set(0, 0, -distance);
    holder.add(pivot);
    camera.add(holder);
    const parts = {
      scene, holder, pivot, backdrop, distance, camera,
      clone: null, baseScale: 1, source: null, center: new THREE.Vector3(), podium: null,
      swappedAt: -Infinity, colors: {}, wheels: [], travelled: 0,
    };
    putClone(parts, model);
    return parts;
  }

  /** Puts a copy of `model` on the pivot (replacing the previous one), centred and sized, on its turntable. */
  function putClone(parts, model) {
    const { THREE } = window.AFRAME;
    if (parts.clone) parts.pivot.remove(parts.clone);
    if (parts.source && parts.source !== model) parts.source.visible = true;
    const clone = model.clone(true);
    clone.userData.inspectClone = true;
    clone.visible = true;
    clone.scale.setScalar(1);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    clone.traverse((node) => {
      node.renderOrder = 2; // after the backdrop, which resets the depth
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    box.getCenter(parts.center);
    clone.position.copy(parts.center).negate(); // turn around the train's middle
    parts.pivot.add(clone);
    // The train is 1.0 long along Z; seen from the side it is `size.z` wide on screen.
    const width = Math.max(size.x, size.z);
    parts.baseScale = parts.distance / fitDistance(width, parts.camera.fov, parts.camera.aspect, INSPECT.fill);
    parts.clone = clone;
    parts.wheels = findWheels(THREE, clone);
    parts.source = model;
    model.visible = false; // the copy stands in for it, also while flying back

    // The turntable under the wheels (the bottom of the train's bounds).
    if (parts.podium) {
      parts.pivot.remove(parts.podium.group);
      parts.podium.dispose();
    }
    parts.podium = buildPodium(THREE, -size.y / 2);
    parts.podium.scroll(parts.travelled);
    const mood = parts.scene?.components?.['era-mood']?.uniforms;
    if (mood) for (const material of parts.podium.materials) patchMaterial(material, mood);
    parts.pivot.add(parts.podium.group);
  }

  function showHeader() {
    const era = eras[eraOf() ?? 0];
    year.textContent = String(era.year);
    name.textContent = era.nickname ? `${era.name} “${era.nickname}”` : era.name;
  }

  /** While open: follow the train on the track (e.g. "Ride again" from the card on top). */
  function refresh() {
    if (!rig) return;
    const model = getModel();
    if (!model || model === rig.source) return;
    putClone(rig, model);
    rig.swappedAt = performance.now(); // the new train pops onto the turntable
    setEraColors(false);
    apply();
    showHeader();
  }

  /** Objects of the island that draw in the transparent pass (above the backdrop): hidden while open. */
  function hideTransparent(content) {
    const hidden = [];
    content.object3D.traverse((node) => {
      const transparent = node.name === 'steam-smoke' || [].concat(node.material ?? []).some((m) => m.transparent);
      if (transparent && node.visible) {
        node.visible = false;
        hidden.push(node);
      }
    });
    return hidden;
  }

  function startFlight(direction, fromTrack) {
    const duration = direction === 'in' ? SHOWCASE.flyInMs : SHOWCASE.flyOutMs;
    const now = performance.now();
    // Reversing a running flight: carry on from the same point of the path.
    const running = rig.flight;
    const done = running ? flight(now - running.start, running.duration, reducedMotion()).p : 1;
    const start = running ? now - (1 - done) * duration : now;
    rig.flight = { direction, start, duration, fromTrack: running ? running.fromTrack : fromTrack };
  }

  function open() {
    if (rig?.flight?.direction === 'out') {
      // Tapped again while it was flying back: turn round.
      startFlight('in', rig.flight.fromTrack);
      root.classList.remove('is-leaving');
      root.hidden = false;
      history.pushState({ inspect: true }, '');
      pushedHistory = true;
      for (const listener of openListeners) listener();
      return true;
    }
    if (rig) return true;
    const scene = getScene();
    const model = getModel();
    if (!scene?.camera || !model) return false;

    const content = scene.querySelector('#content');
    const parts = build(scene, model);
    if (content.hasAttribute('drag-orbit')) content.setAttribute('drag-orbit', 'enabled', false);
    const system = scene.dataset.mode === 'ar' ? scene.systems['mindar-image-system'] : null;
    let paused = false;
    if (system?.controller) {
      system.pause(true); // keep the camera running
      paused = true;
    }
    rig = { scene, content, system: paused ? system : null, hidden: hideTransparent(content), flight: null, ...parts };
    setEraColors(true);

    // Side view, slightly from above: the classic locomotive portrait.
    Object.assign(view, { yaw: -90, pitch: 12, zoom: 1 });
    const fromTrack = onTrack();
    startFlight('in', fromTrack);
    const now = performance.now();
    Object.assign(motion, { lastFrame: now, lastInput: -Infinity });
    apply(now);
    motion.raf = requestAnimationFrame(tick);

    showHeader();
    root.classList.remove('is-leaving');
    root.hidden = false;

    history.pushState({ inspect: true }, '');
    pushedHistory = true;
    for (const listener of openListeners) listener();
    return true;
  }

  /** Removes everything inspect added and gives the island back. */
  function finishClose() {
    if (!rig) return;
    cancelAnimationFrame(motion.raf);
    const { scene, content, system, holder, backdrop, podium, hidden, source } = rig;
    holder.parent?.remove(holder);
    backdrop.dispose();
    podium.dispose();
    source.visible = true;
    for (const node of hidden) node.visible = true;
    if (content.isConnected) {
      content.object3D.visible = true;
      if (content.hasAttribute('drag-orbit')) content.setAttribute('drag-orbit', 'enabled', true);
    }
    if (system && scene.isConnected) system.unpause();
    rig = null;
    root.hidden = true;
    root.classList.remove('is-leaving');
    for (const listener of closeListeners) listener();
  }

  function close() {
    if (!rig || rig.flight?.direction === 'out') return;
    pointers.clear();
    pinch = null;
    root.classList.add('is-leaving'); // header and hint fade out; gestures are ignored
    startFlight('out', onTrack());
    if (pushedHistory) {
      pushedHistory = false;
      ignorePop = true;
      history.back();
    }
    apply(); // with reduced motion this already finishes
  }

  window.addEventListener('popstate', () => {
    if (ignorePop) {
      ignorePop = false;
      return;
    }
    if (!rig || rig.flight?.direction === 'out') return;
    if (beforeBack()) {
      history.pushState({ inspect: true }, ''); // inspect stays open: restore its entry
      return;
    }
    pushedHistory = false; // the entry is already gone
    close();
  });

  const closing = () => !rig || rig.flight?.direction === 'out';

  // Gestures on the layer: one finger turns, two fingers pinch, the mouse wheel zooms.
  root.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button') || closing()) return;
    touched();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    root.setPointerCapture?.(event.pointerId);
    if (pointers.size === 2) pinch = { distance: spread(), zoom: view.zoom };
  });
  root.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last || closing()) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
    touched();
    if (pointers.size >= 2 && pinch) {
      view.zoom = pinchZoom(pinch.zoom, pinch.distance, spread());
    } else if (pointers.size === 1) {
      view.yaw += (point.x - last.x) * DRAG_SPEED;
      view.pitch = clampPitch(view.pitch + (point.y - last.y) * DRAG_SPEED);
    }
    apply();
  });
  const release = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
  };
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
  root.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      if (closing()) return;
      touched();
      view.zoom = clampZoom(view.zoom * (event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP));
      apply();
    },
    { passive: false },
  );

  function spread() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  document.getElementById('inspect-close').addEventListener('click', close);

  return {
    open,
    close,
    refresh,
    /** Open and not on its way out. */
    get isOpen() {
      return rig !== null && rig.flight?.direction !== 'out';
    },
    /** Current yaw / pitch (degrees) and zoom, for tests. */
    get view() {
      return { ...view };
    },
    onOpen(fn) {
      openListeners.add(fn);
    },
    onClose(fn) {
      closeListeners.add(fn);
    },
  };
}
