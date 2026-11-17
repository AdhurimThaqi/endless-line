// Year labels floating above each locomotive of the coupled train (F4).
// Plain HTML over the canvas, so they are crisp and use the app's fonts. Every frame the point
// just above each car's roof is projected to the screen; only `transform` and `opacity` change,
// so the browser never has to lay the page out again.

const ABOVE_ROOF = 0.025; // ticket units

export function labelVisible({ behind, size, tracking }) {
  return !behind && size >= 0.5 && tracking;
}

/** 0 at half size → 1 at full size. */
export function labelOpacity(size) {
  return Math.min(1, Math.max(0, (size - 0.5) / 0.5));
}

/**
 * @param {{ root: HTMLElement, eras: { year: number }[] }} options
 */
export function createTrainLabels({ root, eras }) {
  const labels = eras.map((era, index) => {
    const label = document.createElement('span');
    label.className = 'train-label';
    label.dataset.era = String(index);
    label.textContent = String(era.year);
    label.hidden = true;
    return label;
  });
  root.replaceChildren(...labels);

  let scene = null;
  let frame = 0;
  let tracking = true;
  let point = null;

  function hideAll() {
    for (const label of labels) label.hidden = true;
  }

  function update() {
    frame = requestAnimationFrame(update);
    const consist = scene?.querySelector('#train')?.components['train-consist'];
    const camera = scene?.camera;
    if (!consist || !camera || !scene.canvas) return;
    const { THREE } = window.AFRAME;
    point ??= new THREE.Vector3();
    const rect = scene.canvas.getBoundingClientRect();
    const front = consist.length - 1;

    for (const label of labels) {
      const car = consist.cars.find((c) => c.era === Number(label.dataset.era));
      const shown = car?.group?.parent && car.phase !== 'gone' && car.group.visible;
      if (!shown) {
        label.hidden = true;
        continue;
      }
      // Roof in model units + a fixed gap in ticket units (the car's scale is 0.2 × size).
      const scale = car.group.scale.y || 1;
      point.set(0, car.roof + ABOVE_ROOF / scale, 0);
      car.group.localToWorld(point).project(camera);
      const behind = point.z > 1;
      const size = car.size.value;
      if (!labelVisible({ behind, size, tracking })) {
        label.hidden = true;
        continue;
      }
      label.hidden = false;
      const x = rect.left + ((point.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - point.y) / 2) * rect.height;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      label.style.opacity = labelOpacity(size).toFixed(3);
      label.classList.toggle('is-front', car.era === front);
    }
  }

  return {
    attach(sceneEl) {
      cancelAnimationFrame(frame);
      scene = sceneEl;
      hideAll();
      frame = requestAnimationFrame(update);
    },
    /** AR: labels only while the ticket is tracked. */
    setTracking(on) {
      tracking = on;
    },
    detach() {
      cancelAnimationFrame(frame);
      scene = null;
      hideAll();
    },
  };
}
