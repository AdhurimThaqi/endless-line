// era-train (on #train): one train on the ∞ track, swapped when the era changes (F4).
//
// - The train drives along the curve at constant speed; it sits between its two bogie points
//   (src/track/placement.js), so it stays on the rails in curves and pitches on the ramps.
// - Each era's GLB is loaded once and kept, so switching back is instant.
// - preloadAll() fetches the remaining eras one after another in the background.
// - Swap: old model shrinks away, new one grows in (≤ 600 ms). If a new era is picked
//   mid-swap, the running swap is finished at once and only the newest era is committed,
//   so there is never zero or two trains.
// - Steam smoke from the chimney while the 1902 engine is on the track.
//
// - An invisible hit box (`hitBox`, 1.4 × the model's bounds, more for a small train) makes the
//   moving train easy to tap.
//
// Events: 'model-loaded' (bubbles; every model that enters the scene, for era-mood and the
// loader), 'model-error' if the first train can't load, and, not bubbling, 'era-loading'
// { index } while the picked era's model downloads, 'era-shown' { index } once it is on the
// track, 'era-error' { index } if it fails.

import { CHIMNEY_FALLBACK, findChimneyTop } from '../train/chimney.js';
import { createSmoke } from '../train/smoke.js';
import { findWheels } from '../train/wheels.js';
import { placeOnCurve } from '../track/placement.js';
import { DEFAULT_TRAIN_SCALE } from '../train-scale.js';

const OUT_MS = 220;
const IN_MS = 330;
const STEAM = 0; // era with smoke

const PACE_S = 0.6; // seconds to brake to a stop or get back to speed
// The station stop (setStop): brakes evenly over BRAKE ticket units, waits, pulls away the same.
// dwellMs: long enough for the arrival and boarding announcements (15.12.2026); closeMs before
// leaving, the doors close (door chime or the conductor's call).
export const STOP = { brake: 0.09, dwellMs: 10500, closeMs: 1200, crawl: 0.05 };

/**
 * Speed share near a stop: an even brake (v² falls in step with the distance left) and the same
 * on pulling away; never quite 0, so the train always reaches the stop.
 */
export function stopFactor(distance, brake = STOP.brake, crawl = STOP.crawl) {
  return Math.min(1, Math.max(crawl, Math.sqrt(Math.max(0, distance) / brake)));
}
const easeInOut = (t) => t * t * (3 - 2 * t);

export function registerEraTrain(AFRAME) {
  if (AFRAME.components['era-train']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('era-train', {
    schema: {
      models: { type: 'array' }, // one GLB URL per era
      era: { type: 'int', default: 0 }, // era shown first
      track: { type: 'selector', default: '#track' },
      speed: { default: 0.075 }, // ticket units per second (≈ 30 s per loop)
      start: { default: 0.5 }, // start position, share of the loop (ground branch)
      bogies: { default: 0.3 }, // bogie pivots at ±this, model units
      moods: { type: 'array' }, // colour saturation per era (only for the smoke colour)
      tones: { type: 'array' }, // sepia tone per era (only for the smoke colour)
      scale: { default: DEFAULT_TRAIN_SCALE }, // every model is 1.0 long (src/train-scale.js)
    },

    init() {
      this.loader = new THREE.GLTFLoader();
      this.requests = new Map(); // era → Promise<THREE.Object3D>
      this.loaded = new Map(); // era → THREE.Object3D
      this.group = new THREE.Group(); // moves along the track; holds the model
      this.group.name = 'train';
      this.group.scale.setScalar(this.data.scale);
      this.el.object3D.add(this.group);
      this.model = null; // model on the track
      this.current = null; // its era
      this.swap = null;
      this.token = 0;
      this.s = null; // distance along the track (set from `start` on the first tick)
      this.u = this.data.start; // the same as a share of the loop
      this.pace = 1; // 0 = standing; eases towards 1 or 0 (see setPaused)
      this.paused = false;
      this.stopAt = null; // share of the loop where it stops (the station), or null
      this.station = { phase: 'run', t: 0, left: 0 }; // run → dwell → leave → run
      this.speedShare = 1;
      this.wheels = [];
      this.matrix = new THREE.Matrix4();
      this.basis = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      this.hitBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
      this.hitBox.name = 'train-hit';
      this.hitBox.visible = false; // never drawn; the raycaster still finds it
      this.group.add(this.hitBox);
      this.smoke = null;
      this.chimney = null; // chimney top in model space, while the steam engine is shown
      this.puffPoint = new THREE.Vector3();
      this.puffBack = new THREE.Vector3();
      this.show(this.data.era, { instant: true }).catch(() => {}); // reported as 'model-error'
    },

    remove() {
      this.token += 1;
      this.removed = true;
      this.smoke?.dispose();
      this.el.object3D.remove(this.group);
      this.hitBox.geometry.dispose();
      this.hitBox.material.dispose();
      for (const model of this.loaded.values()) dispose(model);
      this.loaded.clear();
      this.requests.clear();
    },

    curve() {
      return this.data.track?.components['infinity-track']?.curve ?? null;
    },

    railTop() {
      return this.data.track?.components['infinity-track']?.railTop;
    },

    /** The model on the track now, or null while there is none. */
    /** Brakes to a stop (while the info card is read) or pulls away again, over about half a second. */
    setPaused(paused) {
      this.paused = Boolean(paused);
    },

    /**
     * Build-up (src/components/track-scenery.js buildUp): the train is gone until `afterMs`, then
     * pops onto the rails where it stands and pulls away.
     */
    /** Stops at u (share of the loop) every lap: the station. null: no stop. */
    setStop(u) {
      this.stopAt = u;
      this.station = { phase: 'run', t: 0, left: 0 };
    },

    /** How far it may move this frame near the station; also steps run → dwell → leave → run. */
    stationStep(wanted, ms, length) {
      const st = this.station;
      if (this.stopAt === null || this.arrival) return wanted;
      if (st.phase === 'dwell') {
        if (!this.paused) st.t += ms;
        if (!st.closing && st.t >= STOP.dwellMs - STOP.closeMs) {
          st.closing = true;
          this.el.emit('train-closing'); // doors close, the conductor whistles
        }
        if (st.t >= STOP.dwellMs) {
          st.phase = 'leave';
          st.left = 0;
          this.el.emit('train-departing');
        }
        return 0;
      }
      if (st.phase === 'leave') {
        const step = wanted * stopFactor(st.left);
        st.left += step;
        if (st.left >= STOP.brake) st.phase = 'run';
        return step;
      }
      const stopS = this.stopAt * length;
      const ahead = (((stopS - this.s) % length) + length) % length;
      if (ahead > STOP.brake) return wanted;
      if (!st.braking) {
        st.braking = true;
        this.el.emit('train-braking');
      }
      const step = wanted * stopFactor(ahead);
      if (step >= ahead || ahead < 0.0005) {
        st.phase = 'dwell';
        st.braking = false;
        st.closing = false;
        st.t = 0;
        this.el.emit('train-stopped');
        return ahead;
      }
      return step;
    },

    arrive(afterMs) {
      this.arrival = { wait: afterMs, t: 0 };
      this.pace = 0;
      this.group.scale.setScalar(0.001);
    },

    tickArrival(ms) {
      const a = this.arrival;
      if (!a) return;
      this.pace = 0; // standing until it is there
      if (a.wait > 0) {
        a.wait -= ms;
        return;
      }
      a.t = Math.min(1, a.t + ms / IN_MS);
      this.group.scale.setScalar(this.data.scale * Math.max(0.001, easeOutBack(a.t)));
      if (a.t === 1) this.arrival = null; // then it pulls away (pace eases up)
    },

    currentModel() {
      return this.model;
    },

    /** Loads (once) the model of an era. */
    load(index) {
      if (!this.requests.has(index)) {
        const request = this.loader.loadAsync(this.data.models[index]).then((gltf) => {
          gltf.scene.userData.era = index;
          this.loaded.set(index, gltf.scene);
          return gltf.scene;
        });
        request.catch(() => this.requests.delete(index)); // a later request retries
        this.requests.set(index, request);
      }
      return this.requests.get(index);
    },

    /** Loads every era that isn't loaded yet, one at a time. Failures are retried on demand. */
    async preloadAll() {
      for (let i = 0; i < this.data.models.length; i += 1) {
        if (this.removed) return;
        await this.load(i).catch(() => {});
      }
    },

    /**
     * Puts an era's train on the track. Latest call wins.
     * @returns {Promise<boolean>} true if this era was committed
     */
    async show(index, { instant = false } = {}) {
      const token = ++this.token;
      this.finishSwap();
      if (index === this.current) {
        this.el.emit('era-shown', { index }, false);
        return true;
      }
      if (!this.loaded.has(index)) this.el.emit('era-loading', { index }, false);

      let model;
      try {
        model = await this.load(index);
      } catch (error) {
        if (token === this.token) {
          // First train missing → the app's "Couldn't load" message; later → keep the current train.
          this.el.emit(this.current === null ? 'model-error' : 'era-error', { index, error }, false);
        }
        throw error;
      }
      if (token !== this.token || this.removed) return false; // a newer era was picked meanwhile

      this.finishSwap();
      if (instant || this.current === null) this.put(index, model, 1);
      else this.swap = { index, model, elapsed: 0, swapped: false };
      return true;
    },

    put(index, model, scale) {
      if (this.model) this.group.remove(this.model);
      this.fitHitBox(model);
      model.scale.setScalar(scale);
      this.group.add(model);
      this.model = model;
      this.current = index;
      this.wheels = findWheels(THREE, model);
      this.chimney = index === STEAM ? this.findChimney(model) : null;
      this.el.emit('model-loaded', { format: 'gltf', model });
      this.el.emit('era-shown', { index }, false);
    },

    /**
     * Sizes the hit box to 1.4 × the model's bounds (model space, before it is shrunk for a swap).
     * A train smaller than scale 0.2 keeps the hit box of one at 0.2, so it stays as easy to tap.
     */
    fitHitBox(model) {
      model.scale.setScalar(1);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const grow = 1.4 * Math.max(1, 0.2 / this.data.scale);
      const size = box.getSize(new THREE.Vector3()).multiplyScalar(grow);
      this.hitBox.scale.set(Math.max(size.x, 0.01), Math.max(size.y, 0.01), Math.max(size.z, 0.01));
      box.getCenter(this.hitBox.position);
    },

    /** Jumps a running swap to its end state. */
    finishSwap() {
      const swap = this.swap;
      if (!swap) return;
      this.swap = null;
      if (swap.swapped) swap.model.scale.setScalar(1);
      else this.put(swap.index, swap.model, 1);
    },

    /** Top of the 1902 engine's black chimney (its `smoke_box` part), in model space. */
    findChimney(model) {
      const saved = model.scale.x;
      model.scale.setScalar(1);
      model.updateMatrix();
      model.updateMatrixWorld(true);
      const inverse = new THREE.Matrix4().copy(model.matrixWorld).invert();
      let top = null;
      model.traverse((node) => {
        if (top || !node.isMesh || ![].concat(node.material).some((m) => m.name === 'smoke_box')) return;
        const attribute = node.geometry.attributes.position;
        const positions = new Float32Array(attribute.count * 3);
        for (let i = 0; i < attribute.count; i += 1) {
          positions.set([attribute.getX(i), attribute.getY(i), attribute.getZ(i)], i * 3);
        }
        const found = findChimneyTop(positions);
        if (found) {
          top = new THREE.Vector3(found.x, found.y, found.z).applyMatrix4(node.matrixWorld).applyMatrix4(inverse);
        }
      });
      model.scale.setScalar(saved);
      const { x, y, z } = CHIMNEY_FALLBACK;
      const chimney = top ?? new THREE.Vector3(x, y, z);
      // Two puffs per quarter turn of the biggest wheel: a real engine's four exhaust beats per
      // turn, doubled so the plume reads as one soft trail at this small scale.
      const wheel = Math.max(0.05, ...this.wheels.map((w) => w.radius)) * this.data.scale;
      this.puffEvery = (Math.PI * wheel) / 4;
      this.untilPuff = 0;
      if (!this.smoke) {
        this.smoke = createSmoke(THREE, {
          saturation: Number(this.data.moods[STEAM] ?? 1),
          tone: Number(this.data.tones[STEAM] ?? 1),
          size: this.data.scale / 0.2, // the puffs were sized for a train at scale 0.2
        });
        this.el.object3D.add(this.smoke.object3D);
      }
      return chimney;
    },

    /** The chimney top now, in the train entity's (= the track's) space. */
    chimneyPoint(target = new THREE.Vector3()) {
      if (!this.chimney || !this.model) return target.set(0, 0, 0);
      this.model.updateMatrixWorld(true);
      target.copy(this.chimney);
      this.model.localToWorld(target);
      return this.el.object3D.worldToLocal(target);
    },

    /** Emits puffs by distance travelled (steam engine only), then ages them. */
    updateSmoke(moved, dt) {
      if (!this.smoke) return;
      if (this.chimney && !this.swap) {
        this.untilPuff -= moved;
        if (this.untilPuff <= 0) {
          this.untilPuff = this.puffEvery * (0.8 + Math.random() * 0.4);
          this.chimneyPoint(this.puffPoint);
          this.puffBack.set(0, 0, -1).applyQuaternion(this.group.quaternion);
          this.smoke.emit(this.puffPoint, this.puffBack);
        }
      }
      this.smoke.update(dt);
    },

    tick(time, delta) {
      const curve = this.curve();
      if (!curve) return;
      const dt = Math.min(delta, 100) / 1000; // no jump after a pause or a background tab
      this.tickSwap(dt * 1000);
      this.tickArrival(dt * 1000);
      if (this.s === null) this.s = this.data.start * curve.length;
      this.pace = Math.min(1, Math.max(0, this.pace + (this.paused ? -dt : dt) / PACE_S));
      const full = this.data.speed * dt;
      const moved = this.stationStep(full * easeInOut(this.pace), dt * 1000, curve.length);
      this.speedShare = full > 0 ? moved / full : 0; // 0 standing … 1 full speed (for the sound)
      this.s += moved;
      this.u = (this.s / curve.length) % 1;

      const reach = (this.data.bogies * this.data.scale) / curve.length;
      const { position, forward, side, up } = placeOnCurve(curve, this.u, reach, this.railTop());
      const [x, y, z] = this.basis;
      this.matrix.makeBasis(x.fromArray(side), y.fromArray(up), z.fromArray(forward));
      this.group.quaternion.setFromRotationMatrix(this.matrix);
      this.group.position.fromArray(position);

      const modelStep = moved / this.data.scale;
      for (const { node, radius } of this.wheels) node.rotation.x += modelStep / radius;
      this.updateSmoke(moved, dt);
    },

    tickSwap(ms) {
      const swap = this.swap;
      if (!swap) return;
      swap.elapsed += ms;
      if (!swap.swapped) {
        const t = Math.min(1, swap.elapsed / OUT_MS);
        this.model?.scale.setScalar(Math.max(0.001, 1 - easeInCubic(t)));
        if (t < 1) return;
        swap.swapped = true;
        this.put(swap.index, swap.model, 0.001);
        return;
      }
      const t = Math.min(1, (swap.elapsed - OUT_MS) / IN_MS);
      swap.model.scale.setScalar(Math.max(0.001, easeOutBack(t)));
      if (t === 1) this.swap = null;
    },
  });
}

const easeInCubic = (t) => t * t * t;
// Slight overshoot, like the train settling onto the rails.
const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

function dispose(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}
