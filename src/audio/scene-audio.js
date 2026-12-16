// Ties the sounds to the movement in the scene: every frame it reads where the train and the
// village cars are, relative to the camera, and lets src/audio/sound.js play what they make.
// All in island space (the scenery model's own units), so the same numbers work in the 3D view
// and in AR, where the scene is thousands of times larger.
import { STATION_AT } from '../scenery/landmarks.js';
import { createApproachTrigger, placeInMix } from './triggers.js';

// Where the 1902 train whistles: leaving the old station, where it now stops (15.12.2026).
export const WHISTLE_AT = STATION_AT;
// Wheel beats, by distance along the track (ticket units), so they speed up and slow down with
// the train: a steam exhaust beat, and a bogie over a rail joint.
export const CHUFF_STEP = 0.016;
export const CLACK_STEP = 0.07;
const PASS_FREE_BEFORE_STOP = 0.7; // ticket units: about 9 s before the stop
// The arrival announcement starts this far before the stop (about 8 s): gong, then the voice,
// finished as the train comes to a halt.
const ANNOUNCE_BEFORE_STOP = 0.55;
const HALF_WIDTH = 0.4; // the track's half width on the island, for left/right
const SAMPLES = 32; // points along the track, for its nearest and farthest this frame
const FIRST_ROAD_ERA = 2; // the road and its cars arrive in 1964
// Demo day 16.12.2026: a voice at least this often while the train is in view, whether or not a
// stop is reached (Play changes the era every 5 s; 1919 does not stop). The first comes soon.
export const VOICE_EVERY_MS = 20000;
const FIRST_VOICE_MS = 6000;
/** The timed voices take turns, in every era: the conductor, then both announcements. */
export const VOICE_TURNS = ['conductor', 'announceArrive', 'announceDepart'];

/**
 * @param {{ sound: ReturnType<import('./sound.js').createSound>, getScene: () => any,
 *   era: () => number, isQuiet: () => boolean }} options
 *   isQuiet: true while the train is not the subject (inspect mode, the info card).
 */
/**
 * @param {object} options
 * @param {(name: string, seconds: number) => void} [options.onVoice] Called when a station voice
 *   starts ('announceArrive', 'announceDepart', 'conductor'), with its length: the caption.
 */
export function createSceneAudio({ sound, getScene, era, isQuiet, onVoice = () => {} }) {
  const approach = createApproachTrigger();
  let wired = null; // the train entity whose station events we listen to
  let beat = { s: null, chuff: 0, clack: 0, n: 0 };
  let announced = false; // the arrival announcement of this approach has played
  const cars = new WeakMap(); // vehicle → its own approach trigger
  let lastEra = null;
  let raf = 0;
  let lastVoice = 0; // performance.now() of the last voice that played
  let turn = 0; // the next of VOICE_TURNS
  let frame = null; // this frame's view: see read()
  let track = null; // { curve, points: island-space samples }
  const pending = new Set(); // timers of station voices and signals still to come

  /** Runs fn after ms, unless cancel() comes first (era change, ticket lost, inspect, leaving). */
  function later(fn, ms) {
    const id = setTimeout(() => {
      pending.delete(id);
      fn();
    }, ms);
    pending.add(id);
  }
  function clearPending() {
    for (const id of pending) clearTimeout(id);
    pending.clear();
  }
  function cancel() {
    clearPending();
    onVoice(null, 0); // and the caption of a voice already playing
  }

  function tick() {
    raf = requestAnimationFrame(tick);
    try {
      update();
    } catch (error) {
      // One bad frame must never stop the sound (AR, 16.12.2026: it stopped every voice).
      if (!tick.warned) console.warn('Scene sound skipped a frame', error);
      tick.warned = true;
    }
  }

  function update() {
    const scene = getScene();
    const trainEl = scene?.querySelector('#train');
    const train = trainEl?.components['era-train'];
    const island = scene?.querySelector('#scenery')?.components['track-scenery']?.model;
    if (!scene?.camera || !train || !island || !train.curve()) return;
    frame = read(scene, trainEl, train, island);

    const index = era();
    if (index !== lastEra) {
      // Another train: its sounds stop; the triggers start over.
      if (lastEra !== null) {
        sound.stopEffects(); // (a voice already speaking finishes)
        clearPending(); // nothing of the old train's stop may still come
      }
      lastEra = index;
      approach.reset();
      beat = { s: null, chuff: 0, clack: 0, n: 0 };
    }
    if (wired !== trainEl) listenToStation(trainEl);

    const shown = isShown(trainEl.object3D);
    if (shown) sound.intro(); // once per visit, as the railway first appears
    const quiet = isQuiet() || train.pace < 0.5;
    const speed = train.speedShare ?? 1;
    if (shown && !quiet) {
      const at = frame.train;
      const where = frame.mix(at);
      sound.rolling(where, speed);
      wheelBeats(train, index, where, speed);
      // The recorded pass-by only at full speed: braking into the station has its own recording.
      const cruising = train.station?.phase === 'run' && !train.station?.braking && speed > 0.9 && !nearStop(train);
      if (approach.update(where.near) && cruising) sound.pass(followTrain(index), index); // 1902: a steam train
      announceArrival(train, index);
      if (index >= FIRST_ROAD_ERA) listenToCars(scene);
      // The platform crowd: louder while the train stands and people board.
      const busy = train.station?.phase === 'dwell' ? 1 : 0.45;
      sound.crowd(frame.mix(stationPoint()), busy);
    } else {
      sound.rolling(null, 0);
      sound.crowd(null, 0);
      if (!shown) approach.reset();
    }
    // Not reached a stop for a while (Play, 1919): the era's voice plays anyway, also while a
    // new era's train is still pulling away.
    if (shown && !isQuiet() && performance.now() - lastVoice > VOICE_EVERY_MS && say(VOICE_TURNS[turn % VOICE_TURNS.length])) {
      turn += 1;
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

  /** Distance to the station stop ahead (ticket units), or Infinity when it does not stop. */
  function toStop(train) {
    const curve = train.curve();
    if (train.stopAt === null || train.stopAt === undefined || !curve) return Infinity;
    return (((train.stopAt * curve.length - train.s) % curve.length) + curve.length) % curve.length;
  }

  /** The last stretch before the station: the arrival recording plays there, not a pass-by. */
  function nearStop(train) {
    return toStop(train) < PASS_FREE_BEFORE_STOP;
  }

  /** 1964 on: as the train comes near the station, the gong, then "the train is arriving". */
  function announceArrival(train, index) {
    const ahead = toStop(train);
    if (ahead > ANNOUNCE_BEFORE_STOP || train.station?.phase !== 'run') {
      if (ahead > ANNOUNCE_BEFORE_STOP + 0.05) announced = false;
      return;
    }
    if (announced) return;
    announced = true;
    if (index < 2) {
      say('conductor'); // 1902: the conductor calls before the train pulls in
      return;
    }
    sound.signal('gong', frame.mix(stationPoint()));
    lastVoice = performance.now(); // the announcement follows the gong
    later(() => !isQuiet() && say('announceArrive'), 2200);
  }

  /** A station voice over the loudspeakers; its caption shows while it plays. */
  function say(name) {
    // Not tied to the train or the era: once it starts, it finishes (only mute or leaving stop it).
    const played = sound.station(name, null);
    if (played) {
      lastVoice = performance.now();
      onVoice(name, sound.duration(name));
    }
    return played;
  }

  /** Steam beats (1902) or rail-joint clacks (later), counted along the distance travelled. */
  function wheelBeats(train, index, where, speed) {
    if (beat.s === null) beat.s = train.s;
    const moved = train.s - beat.s;
    beat.s = train.s;
    if (!(moved > 0)) return;
    if (index === 0) {
      beat.chuff += moved;
      if (beat.chuff >= CHUFF_STEP) {
        beat.chuff %= CHUFF_STEP;
        sound.chuff(where, beat.n++ % 4 === 0);
      }
    } else {
      beat.clack += moved;
      if (beat.clack >= CLACK_STEP) {
        beat.clack %= CLACK_STEP;
        sound.clack(where, speed);
      }
    }
  }

  /** The station stop: braking, standing, leaving. Every sound comes from the train or the station. */
  function stationPoint() {
    return new window.AFRAME.THREE.Vector3(STATION_AT[0], 0, STATION_AT[1]);
  }

  function listenToStation(trainEl) {
    wired = trainEl;
    const station = () => (frame ? frame.mix(stationPoint()) : null);
    // A sound that stays at the station (its pan follows the view), until it is hidden.
    const active = () => !isQuiet() && isShown(trainEl.object3D);
    trainEl.addEventListener('train-braking', () => {
      sound.stopSound('pass', 0.8); // the station recording takes over
      sound.stopSound('steamPass', 0.8);
      if (!active()) return;
      if (era() > 0) sound.arrive(followTrain(era()));
    });
    trainEl.addEventListener('train-stopped', () => {
      if (!active()) return;
      const index = era();
      if (index === 0) {
        sound.hiss(frame?.mix(frame.train));
        sound.signal('bell', station());
      }
      // From 1992 "please board" as the train stands (earlier eras: the conductor at the doors).
      if (index >= 3) later(() => !isQuiet() && say('announceDepart'), 1400);
    });
    trainEl.addEventListener('train-closing', () => {
      if (!active()) return;
      if (era() >= 3) {
        sound.signal('doors', station());
        return;
      }
      // Earlier: the conductor calls "Einsteigen!" once more, then blows his whistle.
      const index = era();
      say('conductor');
      later(() => active() && era() === index && sound.signal('whistle', station()), 1500);
    });
    trainEl.addEventListener('train-departing', () => {
      sound.stopSound('arrive', 1.2); // its tail gives way to the departure
      if (!active()) return;
      if (era() === 0) sound.whistle(followTrain(0));
      else sound.depart(followTrain(era()));
    });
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
      if (!raf) {
        lastVoice = performance.now() - VOICE_EVERY_MS + FIRST_VOICE_MS;
        raf = requestAnimationFrame(tick);
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      lastEra = null;
      cancel();
      sound.stopEffects(0.3);
    },
    /** Cancels voices and signals still to come (ticket lost, inspect mode opened). */
    cancel,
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
