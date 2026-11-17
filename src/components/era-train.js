// era-train (on #train): owns the train model and swaps it when the era changes (F4).
//
// - One entity on the track; only its 'mesh' changes. follow-track keeps driving the entity,
//   so the train never stops, and it re-reads the wheels on every 'model-loaded'.
// - Each era's GLB is loaded once and kept, so switching back is instant.
// - preloadAll() fetches the remaining eras one after another in the background (option 2):
//   the first train shows fast, later swaps don't wait for the network.
// - Swap: old model shrinks away, new one grows in (≤ 600 ms). If a new era is picked
//   mid-swap, the running swap is finished at once and only the newest era is committed,
//   so there is never zero or two trains.
//
// Events: 'model-loaded' / 'model-error' (like gltf-model), 'era-loading' while the picked
// era's model is still downloading, 'era-shown' { index } once it is on the track.

const OUT_MS = 220;
const IN_MS = 330;

export function registerEraTrain(AFRAME) {
  if (AFRAME.components['era-train']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('era-train', {
    schema: {
      models: { type: 'array' }, // one GLB URL per era
      era: { type: 'int', default: 0 }, // era shown first
    },

    init() {
      this.loader = new THREE.GLTFLoader();
      this.models = new Map(); // era index → Promise<THREE.Object3D>
      this.current = null; // era index on the track
      this.requested = this.data.era;
      this.swap = null;
      this.token = 0;
      this.show(this.data.era, { instant: true }).catch(() => {}); // errors are reported as 'model-error'
    },

    remove() {
      this.token += 1;
      for (const promise of this.models.values()) {
        promise.then(dispose, () => {});
      }
      this.models.clear();
    },

    /** Loads (once) and returns the model of an era. */
    load(index) {
      if (!this.models.has(index)) {
        const url = this.data.models[index];
        const promise = this.loader.loadAsync(url).then((gltf) => gltf.scene);
        promise.catch(() => this.models.delete(index)); // allow a retry later
        this.models.set(index, promise);
      }
      return this.models.get(index);
    },

    /** Loads every era that isn't loaded yet, one at a time. Failures are retried on demand. */
    async preloadAll() {
      for (let i = 0; i < this.data.models.length; i += 1) {
        if (!this.el.isConnected) return;
        await this.load(i).catch(() => {});
      }
    },

    /**
     * Puts an era's train on the track. Latest call wins.
     * @returns {Promise<boolean>} true if this era was committed
     */
    async show(index, { instant = false } = {}) {
      const token = ++this.token;
      this.requested = index;
      this.finishSwap();
      if (index === this.current) {
        this.el.emit('era-shown', { index }, false);
        return true;
      }

      let ready = false;
      const model = this.load(index);
      model.then(() => (ready = true), () => {});
      await Promise.resolve(); // a loaded model resolves within this microtask
      if (!ready) this.el.emit('era-loading', { index }, false);

      let object;
      try {
        object = await model;
      } catch (error) {
        if (token === this.token) {
          // First train missing → the app's "Couldn't load" message; later → keep the current train.
          this.el.emit(this.current === null ? 'model-error' : 'era-error', { index, error }, false);
        }
        throw error;
      }
      if (token !== this.token) return false; // a newer era was picked meanwhile

      this.finishSwap();
      if (instant || this.current === null) this.put(index, object, 1);
      else this.swap = { index, object, elapsed: 0, swapped: false };
      return true;
    },

    put(index, object, scale) {
      object.scale.setScalar(scale);
      this.el.setObject3D('mesh', object);
      this.current = index;
      this.el.emit('model-loaded', { format: 'gltf', model: object });
      this.el.emit('era-shown', { index }, false);
    },

    /** Jumps a running swap to its end state. */
    finishSwap() {
      const swap = this.swap;
      if (!swap) return;
      this.swap = null;
      if (swap.swapped) swap.object.scale.setScalar(1);
      else this.put(swap.index, swap.object, 1);
    },

    tick(time, delta) {
      const swap = this.swap;
      if (!swap) return;
      swap.elapsed += Math.min(delta, 100);
      if (!swap.swapped) {
        const t = Math.min(1, swap.elapsed / OUT_MS);
        this.el.getObject3D('mesh')?.scale.setScalar(1 - easeInCubic(t));
        if (t < 1) return;
        swap.swapped = true;
        this.put(swap.index, swap.object, 0.001);
        return;
      }
      const t = Math.min(1, (swap.elapsed - OUT_MS) / IN_MS);
      swap.object.scale.setScalar(Math.max(0.001, easeOutBack(t)));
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
