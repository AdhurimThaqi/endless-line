// "Tap the train" (demo day 16.12.2026): a small tag that follows the train on screen until the
// train has been opened once, so it is clear the train can be tapped. Tapping the tag opens it too.

const LIFT = 46; // px above the train's centre

/**
 * @param {{ getScene: () => any, blocked: () => boolean, onTap: () => void }} options
 *   blocked: true while the tag must not show (card open, inspecting, ticket lost, no timeline)
 */
export function createTrainTag({ getScene, blocked, onTap }) {
  const tag = document.getElementById('train-tag');
  let done = false;
  let raf = 0;
  let scratch = null;

  const hide = () => {
    if (!tag.hidden) tag.hidden = true;
  };

  function frame() {
    raf = requestAnimationFrame(frame);
    const scene = getScene();
    const THREE = window.AFRAME?.THREE;
    const group = scene?.querySelector('#train')?.components['era-train']?.group;
    if (done || !THREE || !scene?.camera || !group || blocked() || !drawn(group)) return hide();
    scratch ??= new THREE.Vector3();
    const p = group.getWorldPosition(scratch).project(scene.camera);
    if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95) return hide();
    const rect = scene.canvas.getBoundingClientRect();
    const x = rect.left + ((p.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - p.y) / 2) * rect.height - LIFT;
    tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    tag.hidden = false;
  }

  tag.addEventListener('click', (event) => {
    event.stopPropagation();
    onTap();
  });

  return {
    start() {
      if (!raf) raf = requestAnimationFrame(frame);
    },
    /** The train was opened: the tag has done its job. */
    done() {
      done = true;
      hide();
    },
  };
}

/** Visible with every parent (AR hides the whole target while the ticket is lost). */
function drawn(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
