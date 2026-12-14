// Ties the sounds to the movement in the scene: every frame it reads where the train and the
// village cars are, relative to the camera, and lets src/audio/sound.js play what they make.
// All in island space (the scenery model's own units), so the same numbers work in the 3D view
// and in AR, where the scene is thousands of times larger.
import { createApproachTrigger, createPassTrigger, placeInMix } from './triggers.js';

// Where the 1902 train whistles: passing the old station (src/scenery/landmarks.js).
export const WHISTLE_AT = [0.25, 0.222];
const WHISTLE_RADIUS = 0.08; // the track passes about 0.05 from it
const HALF_WIDTH = 0.4; // the track's half width on the island, for left/right
const SAMPLES = 32; // points along the track, for its nearest and farthest this frame
const FIRST_ROAD_ERA = 2; // the road and its cars arrive in 1964

/**
 * @param {{ sound: ReturnType<import('./sound.js').createSound>, getScene: () => any,
 *   era: () => number, isQuiet: () => boolean }} options
 *   isQuiet: true while the train is not the subject (inspect mode, the info card).
 */
export function createSceneAudio({ sound, getScene, era, isQuiet }) {
  const approach = createApproachTrigger();
  const whistle = createPassTrigger({ radius: WHISTLE_RADIUS, every: 2 });
  const cars = new WeakMap(); // vehicle → its own approach trigger
  let lastEra = null;
  let raf = 0;
  let frame = null; // this frame's view: see read()
  let track = null; // { curve, points: island-space samples }

  function tick() {
    raf = requestAnimationFrame(tick);
    const scene = getScene();
    const trainEl = scene?.querySelector('#train');
    const train = trainEl?.components['era-train'];
    const island = scene?.querySelector('#scenery')?.components['track-scenery']?.model;
    if (!scene?.camera || !train || !island || !train.curve()) return;
    frame = read(scene, trainEl, train, island);

    const index = era();
    if (index !== lastEra) {
      // Another train: its sounds stop; the triggers start over.
      if (lastEra !== null) sound.stopEffects();
      lastEra = index;
      approach.reset();
      whistle.reset();
    }

    const shown = isShown(trainEl.object3D);
    if (shown) sound.intro(); // once per visit, as the railway first appears
    const quiet = isQuiet() || train.pace < 0.5;
    if (shown && !quiet) {
      const at = frame.train;
      if (index === 0) {
        const distance = Math.hypot(at.x - WHISTLE_AT[0], at.z - WHISTLE_AT[1]);
        if (whistle.update(distance)) sound.whistle(followTrain(index));
      } else if (approach.update(frame.mix(at).near)) {
        sound.pass(followTrain(index), index);
      }
      if (index >= FIRST_ROAD_ERA) listenToCars(scene);
    } else if (!shown) {
      approach.reset();
    }
    sound.frame(train.pace);
  }

  /**
   * The view this frame, in island space: where the camera stands over the island, the train's
   * place on the track, and how near the track's nearest and farthest points are.
   */
  function read(scene, trainEl, train, island) {
    const { THREE } = window.AFRAME;
    const curve = train.curve();
    const parent = trainEl.object3D.parent;
    const toIsland = (local) => island.worldToLocal(parent.localToWorld(local));
    if (track?.curve !== curve) {
      track = { curve, points: [] };
      for (let i = 0; i < SAMPLES; i += 1) track.points.push(toIsland(curvePoint(THREE, curve, i / SAMPLES)));
    }
    const camera = scene.camera;
    camera.updateMatrixWorld();
    const foot = island.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
    const distances = track.points.map((p) => Math.hypot(p.x - foot.x, p.z - foot.z));
    const range = { min: Math.min(...distances), max: Math.max(...distances) };
    const view = camera.matrixWorldInverse.clone();
    const halfWidth = island.localToWorld(new THREE.Vector3(HALF_WIDTH, 0, 0)).distanceTo(island.localToWorld(new THREE.Vector3()));
    return {
      train: toIsland(curvePoint(THREE, curve, train.u)),
      /** Mix for a point in island space. */
      mix(p) {
        const side = island.localToWorld(p.clone()).applyMatrix4(view).x / halfWidth;
        return placeInMix(Math.hypot(p.x - foot.x, p.z - foot.z), range, side);
      },
      /** Mix for an object on the island (a car). */
      mixObject(object) {
        return this.mix(island.worldToLocal(object.getWorldPosition(new THREE.Vector3())));
      },
    };
  }

  /** The sound keeps following the train it started with, until its era is left or it is hidden. */
  function followTrain(index) {
    const trainEl = getScene()?.querySelector('#train');
    return () => (era() === index && frame && trainEl?.isConnected && isShown(trainEl.object3D) ? frame.mix(frame.train) : null);
  }

  function listenToCars(scene) {
    const items = scene.querySelector('#scenery')?.components['track-scenery']?.items ?? [];
    for (const item of items) {
      const id = item.landmark?.id;
      if ((id !== 'road' && id !== 'bus') || !isShown(item.object)) continue;
      item.object.traverse((node) => {
        if (!node.userData.moving) return;
        let trigger = cars.get(node);
        if (!trigger) cars.set(node, (trigger = createApproachTrigger({ enter: 0.8, leave: 0.45 })));
        if (!node.visible) {
          trigger.reset(); // in a tunnel
          return;
        }
        if (trigger.update(frame.mixObject(node).near)) {
          sound.car(() => (frame && node.visible && isShown(item.object) ? frame.mixObject(node) : null));
        }
      });
    }
  }

  return {
    start() {
      if (!raf) raf = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      lastEra = null;
      sound.stopEffects(0.3);
    },
  };
}

/** A point of the track curve at share u, as a Vector3 in the track's own space. */
function curvePoint(THREE, curve, u) {
  const p = curve.pointAt ? curve.pointAt(u) : curve.getPointAt(u);
  return Array.isArray(p) ? new THREE.Vector3(...p) : new THREE.Vector3(p.x, p.y, p.z);
}

/** Visible, with every parent visible too (AR hides the whole target while the ticket is lost). */
function isShown(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
