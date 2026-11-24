// Inspect mode: the current train on its own, in front of the camera, to turn and zoom.
//
// Same scene, no second canvas: a copy of the train model (materials shared, so the era's
// colour mood stays) and a dark backdrop are hung on the camera. The ticket content is
// hidden meanwhile; in AR, MindAR stops tracking (the camera keeps running, so closing is
// instant). One history entry, so the back gesture closes it.

import { INSPECT, clampPitch, clampZoom, fitDistance, pinchZoom } from './view-limits.js';

const DEG = Math.PI / 180;
const DRAG_SPEED = 0.4; // degrees per pixel
const WHEEL_STEP = 1.1;
const BACKDROP = '#0f1420';

/**
 * @param {{ getScene: () => HTMLElement | null, getModel: () => object | null,
 *           eraOf: () => number | null, eras: object[] }} options
 */
export function createInspectView({ getScene, getModel, eraOf, eras }) {
  const root = document.getElementById('inspect');
  const year = document.getElementById('inspect-year');
  const name = document.getElementById('inspect-name');
  const closeListeners = new Set();
  const openListeners = new Set();
  const view = { yaw: 0, pitch: 0, zoom: 1 };
  let rig = null; // { scene, holder, pivot, clone, wasPaused }
  let pushedHistory = false;
  let ignorePop = false;
  const pointers = new Map(); // pointerId → { x, y }
  let pinch = null; // { distance, zoom } at the start of a two-finger gesture

  function apply() {
    if (!rig) return;
    rig.pivot.rotation.set(view.pitch * DEG, view.yaw * DEG, 0, 'XYZ');
    rig.pivot.scale.setScalar(rig.baseScale * view.zoom);
  }

  function build(scene, model) {
    const { THREE } = window.AFRAME;
    const camera = scene.camera;
    const holder = new THREE.Group();
    holder.name = 'inspect';

    // Far enough to stay beyond the near plane in AR (MindAR's camera works in large units).
    const distance = Math.max(camera.near * 4, 1);
    const backdrop = new THREE.Mesh(
      new THREE.SphereGeometry(distance * 3, 24, 12),
      new THREE.MeshBasicMaterial({ color: BACKDROP, side: THREE.BackSide, depthWrite: false }),
    );
    backdrop.renderOrder = -1;
    holder.add(backdrop);

    const light = new THREE.DirectionalLight('#ffffff', 1.4);
    light.position.set(distance, distance * 1.5, distance * 0.5);
    light.target.position.set(0, 0, -distance);
    holder.add(light, light.target, new THREE.AmbientLight('#ffffff', 0.7));

    const clone = model.clone(true);
    clone.userData.inspectClone = true;
    clone.scale.setScalar(1);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    clone.position.copy(center).negate(); // turn around the train's middle

    const pivot = new THREE.Group();
    pivot.position.set(0, 0, -distance);
    pivot.add(clone);
    holder.add(pivot);
    // The train is 1.0 long along Z; seen from the side it is `size.z` wide on screen.
    const width = Math.max(size.x, size.z);
    const baseScale = distance / fitDistance(width, camera.fov, camera.aspect, INSPECT.fill);

    camera.add(holder);
    return { holder, pivot, clone, baseScale, backdrop };
  }

  function open() {
    if (rig) return true;
    const scene = getScene();
    const model = getModel();
    if (!scene?.camera || !model) return false;

    const parts = build(scene, model);
    const content = scene.querySelector('#content');
    content.object3D.visible = false;
    if (content.hasAttribute('drag-orbit')) content.setAttribute('drag-orbit', 'enabled', false);
    const system = scene.dataset.mode === 'ar' ? scene.systems['mindar-image-system'] : null;
    let paused = false;
    if (system?.controller) {
      system.pause(true); // keep the camera running
      paused = true;
    }
    rig = { scene, content, system: paused ? system : null, ...parts };

    // Side view, slightly from above: the classic locomotive portrait.
    Object.assign(view, { yaw: -90, pitch: 12, zoom: 1 });
    apply();

    const era = eras[eraOf() ?? 0];
    year.textContent = String(era.year);
    name.textContent = era.nickname ? `${era.name} “${era.nickname}”` : era.name;
    root.hidden = false;

    history.pushState({ inspect: true }, '');
    pushedHistory = true;
    for (const listener of openListeners) listener();
    return true;
  }

  function teardown() {
    if (!rig) return false;
    const { scene, content, system, holder, backdrop } = rig;
    holder.parent?.remove(holder);
    backdrop.geometry.dispose();
    backdrop.material.dispose();
    if (content.isConnected) {
      content.object3D.visible = true;
      if (content.hasAttribute('drag-orbit')) content.setAttribute('drag-orbit', 'enabled', true);
    }
    if (system && scene.isConnected) system.unpause();
    rig = null;
    pointers.clear();
    pinch = null;
    root.hidden = true;
    return true;
  }

  function close() {
    if (!teardown()) return;
    if (pushedHistory) {
      pushedHistory = false;
      ignorePop = true;
      history.back();
    }
    for (const listener of closeListeners) listener();
  }

  window.addEventListener('popstate', () => {
    if (ignorePop) {
      ignorePop = false;
      return;
    }
    if (!rig) return;
    pushedHistory = false; // the entry is already gone
    close();
  });

  // Gestures on the layer: one finger turns, two fingers pinch, the mouse wheel zooms.
  root.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    root.setPointerCapture?.(event.pointerId);
    if (pointers.size === 2) pinch = { distance: spread(), zoom: view.zoom };
  });
  root.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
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
    get isOpen() {
      return rig !== null;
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
