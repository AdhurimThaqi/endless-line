// track-scenery (on #scenery): the modelled island around the ∞ track — trees, bushes,
// flowers, rocks, chalets and a lake (src/assets/scenery/scenery.glb, made in Blender and
// prepared with `npm run scenery`). The track itself stays built in code.
//
// The island changes with the era (src/scenery/era-scenery.js): chalets are built, trees
// cleared, gardens bloom, and from 1919 an overhead line (src/track/catenary.js) stands along
// the track. Each era also brings a landmark built in code (src/scenery/landmarks.js): station,
// water tower, power plant, road with cars, apartment blocks, wind turbines. Trees and bushes
// make room for them. Objects grow out of / sink into the ground, one after another.
//
// Pure decoration: it loads alongside the first train and the app works without it. Emits
// 'model-loaded' (bubbles) so era-mood gives its materials the era's colour mood.

import { catenaryInEra, clearableForMast, rank, shownInEra } from '../scenery/era-scenery.js';
import { LANDMARKS, STATION_AT, clearedByLandmark, landmarkShown, pinOfEra } from '../scenery/landmarks.js';
import { buildLandmark } from '../scenery/landmark-meshes.js';
import { mastSpots, wirePoints } from '../track/catenary.js';
import { DEFAULT_TRAIN_SCALE } from '../train-scale.js';

const GROW_MS = 450; // one object growing or sinking
const STAGGER_MS = 500; // spread of the start times over all objects
const MANAGED = /^(chalet|tree|flowers|bush|rock)_\d+$/;
const MAST_COLOR = '#5d646b';
const LANDMARK_WAIT_MS = 350; // landmarks rise once the first trees have made room
// Build-up timings (ms from the start; see buildUp).
const BUILD = { groundMs: 700, mountains: 300, track: 450, trackMs: 800, items: 900, sweep: 1500, train: 2700 };
const GROUND = /island|hill/; // meshes the landmarks stand on (named decor_island… after `npm run scenery`)

export function registerTrackScenery(AFRAME) {
  if (AFRAME.components['track-scenery']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('track-scenery', {
    schema: {
      src: { default: '' }, // URL of the scenery GLB
      era: { type: 'int', default: 0 },
      track: { default: '#track' }, // looked up when the model has loaded (the entity is built off-page)
      trainScale: { default: DEFAULT_TRAIN_SCALE },
    },

    init() {
      this.model = null;
      this.items = []; // { object, base: Vector3, value, target, wait, delay, name, at?, landmark?, rise? }
      this.catenary = null;
      this.seconds = 0;
      // What the station passengers see of the train: its stop phase and, while it stands, its doors.
      this.live = { phase: 'run' };
      this.stopU = null; // share of the loop beside the station
      if (!this.data.src) return;
      new THREE.GLTFLoader().loadAsync(this.data.src).then(
        (gltf) => {
          if (this.removed) return dispose(gltf.scene);
          this.model = gltf.scene;
          this.el.setObject3D('mesh', this.model);
          this.setUp();
          this.el.emit('model-loaded', { format: 'gltf', model: this.model });
        },
        (error) => console.warn('Scenery could not be loaded; showing the track without it.', error),
      );
    },

    update(old) {
      if (old.era === undefined || old.era === this.data.era) return;
      this.retarget(false);
      this.applyStop();
    },

    /** The train stops at the station in every era but 1919: the Krokodil pulls freight through. */
    applyStop() {
      const train = this.el.sceneEl?.querySelector('#train')?.components['era-train'];
      if (!train || this.stopU === null) return;
      const stops = this.data.era !== 1 && !new URLSearchParams(window.location.search).has('nostop');
      train.setStop(stops ? this.stopU : null);
    },

    /** Finds the stop beside the station once the track is known, and follows the train there. */
    followStation() {
      const train = this.el.sceneEl?.querySelector('#train')?.components['era-train'];
      const curve = train?.curve();
      if (!curve) return;
      if (this.stopU === null) this.stopU = nearestU(curve, STATION_AT);
      if (!this.stopApplied) {
        this.stopApplied = true;
        this.applyStop();
      }
      this.live.phase = train.station.phase;
    },

    remove() {
      this.removed = true;
      if (!this.model) return;
      this.el.removeObject3D('mesh');
      dispose(this.model);
    },

    /** Collects the era-dependent objects, builds the overhead line, shows the current era at once. */
    setUp() {
      const track = this.el.sceneEl?.querySelector(this.data.track)?.components['infinity-track'];
      const curve = track?.curve;
      const railTop = track?.railTop;

      let n = 0;
      const centre = new THREE.Vector3();
      this.model.traverse((object) => {
        if (!MANAGED.test(object.name)) return;
        const box = boxInModel(THREE, object, this.model);
        box.getCenter(centre);
        this.items.push({
          at: [centre.x, centre.z], // where it stands, to make room for landmarks
          box, // its footprint on the island, for the overhead-line masts
          name: object.name,
          object,
          base: object.scale.clone(),
          value: 1,
          target: 1,
          wait: 0,
          delay: rank(n++, 0.5) * STAGGER_MS,
          mast: false, // stands where a mast goes (cleared while the overhead line is up)
        });
      });

      if (curve && railTop !== undefined) this.buildCatenary(curve, railTop);
      this.curve = curve;
      this.railTop = railTop;
      if (curve) this.stopU = nearestU(curve, STATION_AT);
      this.buildLandmarks();
      this.retarget(true);
    },

    /** The landmarks of every era, standing on the island's surface. */
    buildLandmarks() {
      const ground = groundHeight(THREE, this.model);
      const context = { ground, landmarks: LANDMARKS, live: this.live, wire: this.wirePoints, curve: this.curve, stopU: this.stopU, railTop: this.railTop };
      LANDMARKS.forEach((landmark, i) => {
        const built = buildLandmark(THREE, landmark, context);
        const { group } = built;
        if (!built.absolute) group.position.set(landmark.at[0], ground(landmark.at[0], landmark.at[1]), landmark.at[1]);
        const pin = new THREE.Object3D();
        pin.position.set(0, built.top, 0);
        if (built.absolute) pin.position.set(landmark.at[0], built.top, landmark.at[1]);
        group.add(pin);
        this.model.add(group);
        this.items.push({
          name: landmark.id,
          landmark,
          object: group,
          base: group.scale.clone(),
          rise: built.rise,
          animate: built.animate,
          pin,
          value: 1,
          target: 1,
          wait: 0,
          delay: LANDMARK_WAIT_MS + rank(i, 0.2) * STAGGER_MS * 0.6,
        });
      });
    },

    /**
     * Screen-space anchor of the current era's pin: the world position of the top of its
     * landmark, or null while it isn't standing (yet).
     */
    pinAnchor(out) {
      const pin = pinOfEra(this.data.era);
      const item = pin && this.items.find((i) => i.landmark?.id === pin.landmark);
      if (!item || item.value < 0.98 || item.target !== 1) return null;
      return item.pin.getWorldPosition(out);
    },

    buildCatenary(curve, railTop) {
      const size = { trainScale: this.data.trainScale, railTop };
      const boxes = this.items.map((item) => item.box);
      const chalets = boxes.filter((_, i) => !clearableForMast(this.items[i].name));
      const room = 0.006 * (this.data.trainScale / 0.12); // free space around a mast
      const near = (box, [x, , z]) =>
        Math.max(box.min.x - x, 0, x - box.max.x) ** 2 + Math.max(box.min.z - z, 0, z - box.max.z) ** 2 < room * room;

      const material = new THREE.MeshStandardMaterial({ color: MAST_COLOR, roughness: 0.6, metalness: 0.3 });
      const thick = 0.0022 * (this.data.trainScale / 0.12);
      const group = new THREE.Group();
      group.name = 'catenary';
      const masts = [];
      for (const spot of mastSpots(curve, size)) {
        if (chalets.some((box) => near(box, spot.base))) continue; // never through a house
        const [mx, , mz] = spot.base;
        if (LANDMARKS.some((l) => l.clear > 0 && Math.hypot(mx - l.at[0], mz - l.at[1]) < l.clear + room)) continue; // nor a station
        boxes.forEach((box, i) => {
          if (clearableForMast(this.items[i].name) && near(box, spot.base)) this.items[i].mast = true;
        });
        masts.push(buildMast(THREE, spot, thick, material));
      }
      group.add(...masts);

      const wireMaterial = new THREE.LineBasicMaterial({ color: '#2b2f33', transparent: true });
      const points = wirePoints(curve, size).map(([x, y, z]) => new THREE.Vector3(x, y, z));
      this.wirePoints = points; // the track's own space is the island's (the masts stand in it)
      const wire = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), wireMaterial);
      wire.name = 'contact-wire';
      group.add(wire);
      this.model.add(group);
      this.catenary = { group, masts, wire, material, wireMaterial, value: 1, target: 1, wait: 0 };
    },

    /** Sets every object's target for the current era; `instant` skips the animation. */
    retarget(instant) {
      const { era } = this.data;
      const lineUp = catenaryInEra(era);
      for (const item of this.items) {
        if (item.landmark) item.target = landmarkShown(item.landmark, era) ? 1 : 0;
        else {
          const room = clearableForMast(item.name) && clearedByLandmark(item.at, era);
          item.target = shownInEra(item.name, era) && !(lineUp && item.mast) && !room ? 1 : 0;
        }
        // Landmarks leave at once (before the island regrows) and arrive after it made room.
        item.wait = instant || (item.landmark && item.target === 0) ? 0 : item.delay;
        if (instant) this.apply(item, item.target);
      }
      if (this.catenary) {
        this.catenary.target = lineUp ? 1 : 0;
        this.catenary.wait = instant ? 0 : STAGGER_MS * 0.5; // after the first trees are gone
        if (instant) this.applyCatenary(this.catenary.target);
      }
    },

    /**
     * The island builds itself up out of the ticket (first reveal, 14.12.2026): the ground rises
     * like a pop-up book, then the mountains, the track and viaduct grow up, the village, trees,
     * cows and the era's landmarks pop in sweeping from left to right, then the train arrives.
     * Uses the same grow animation as an era change. Returns its length in ms.
     */
    buildUp() {
      if (!this.model) return 0;
      const content = this.el.parentNode;
      const track = content?.querySelector?.('#track')?.object3D ?? null;
      const train = content?.querySelector?.('#train')?.components['era-train'] ?? null;
      for (const item of this.items) {
        if (item.target === 0) continue;
        this.apply(item, 0);
        const x = item.landmark?.at?.[0] ?? item.at?.[0] ?? 0;
        const sweep = Math.min(1, Math.max(0, (x + 0.55) / 1.1));
        item.wait = item.landmark?.id === 'mountains' ? BUILD.mountains : BUILD.items + sweep * BUILD.sweep + rank(item.name.length, 0.4) * 120;
      }
      if (this.catenary?.target === 1) {
        this.applyCatenary(0);
        this.catenary.wait = BUILD.items + BUILD.sweep;
      }
      this.intro = { t: 0, model: this.model.scale.clone(), track, trackScale: track?.scale.clone() };
      this.applyIntro();
      train?.arrive(BUILD.train);
      return BUILD.train + 600;
    },

    applyIntro() {
      const { t, model, track, trackScale } = this.intro;
      const ground = easeOutCubic(Math.min(1, t / BUILD.groundMs));
      this.model.scale.set(model.x, model.y * Math.max(0.02, ground), model.z);
      if (track) {
        const rise = easeOutCubic(Math.min(1, Math.max(0, (t - BUILD.track) / BUILD.trackMs)));
        track.scale.set(trackScale.x, trackScale.y * Math.max(0.001, rise), trackScale.z);
        track.visible = rise > 0;
      }
      if (t >= BUILD.track + BUILD.trackMs && t >= BUILD.groundMs) this.intro = null;
    },

    apply(item, value) {
      item.value = value;
      const s = Math.max(0.0001, easeOutBack(value));
      if (item.rise) item.object.scale.set(item.base.x, item.base.y * s, item.base.z); // grows up out of the ground
      else item.object.scale.copy(item.base).multiplyScalar(s);
      item.object.visible = value > 0.001;
    },

    applyCatenary(value) {
      const c = this.catenary;
      c.value = value;
      const grow = easeOutCubic(value);
      for (const mast of c.masts) mast.scale.set(1, Math.max(0.0001, grow), 1);
      c.wireMaterial.opacity = Math.max(0, value * 2 - 1); // wire after the masts are half up
      c.group.visible = value > 0.001;
    },

    tick(time, delta) {
      const dt = Math.min(delta, 100);
      if (this.intro) {
        this.intro.t += dt;
        this.applyIntro();
      }
      const step = dt / GROW_MS;
      this.seconds += dt / 1000;
      if (this.model) this.followStation();
      for (const item of this.items) {
        if (item.animate && item.object.visible) item.animate(this.seconds);
        if (item.value === item.target) continue;
        if (item.wait > 0) {
          item.wait -= dt;
          continue;
        }
        this.apply(item, approach(item.value, item.target, step));
      }
      const c = this.catenary;
      if (c && c.value !== c.target) {
        if (c.wait > 0) c.wait -= dt;
        else this.applyCatenary(approach(c.value, c.target, dt / (GROW_MS * 1.5)));
      }
    },
  });
}

/** A mast standing at spot.base with an arm reaching over the track to the wire. Pivot at its foot. */
function buildMast(THREE, spot, thick, material) {
  const [bx, , bz] = spot.base;
  const height = spot.top[1];
  const mast = new THREE.Group();
  mast.name = 'mast';
  mast.position.set(bx, 0, bz);

  const pole = new THREE.Mesh(new THREE.BoxGeometry(thick, height + thick, thick), material);
  pole.position.y = (height + thick) / 2;
  mast.add(pole);

  const dx = spot.arm[0] - bx;
  const dz = spot.arm[2] - bz;
  const reach = Math.hypot(dx, dz);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(reach + thick, thick * 0.7, thick * 0.7), material);
  arm.position.set(dx / 2, height, dz / 2);
  arm.rotation.y = -Math.atan2(dz, dx);
  mast.add(arm);
  return mast;
}

/**
 * An object's bounding box in the island model's own space, from its transforms relative to the
 * model. Not from world matrices: while the scene is still being set up the 3D view's start turn
 * or the AR tilt onto the ticket can be half applied, which put every tree in the wrong place for
 * the landmarks' clearing (trees left standing on the road, phone test 13.12.2026).
 */
function boxInModel(THREE, object, model) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  const toModel = (node) => {
    const chain = [];
    for (let n = node; n && n !== model; n = n.parent) chain.unshift(n);
    const m = new THREE.Matrix4();
    for (const link of chain) {
      link.updateMatrix();
      m.multiply(link.matrix);
    }
    return m;
  };
  object.traverse((node) => {
    if (!node.isMesh) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    box.union(part.copy(node.geometry.boundingBox).applyMatrix4(toModel(node)));
  });
  return box;
}

/**
 * Height of the island's surface at (x, z) in the model's space, found by casting a ray down
 * onto the island and hills; 0 where there is none.
 */
/** Share of the loop where the track passes nearest to an [x, z] point. */
function nearestU(curve, [x, z]) {
  let best = Infinity;
  let u = 0;
  for (let i = 0; i < 720; i++) {
    const p = curve.pointAt(i / 720);
    const d = Math.hypot(p[0] - x, p[2] - z);
    if (d < best) [best, u] = [d, i / 720];
  }
  return u;
}

function groundHeight(THREE, model) {
  const surfaces = [];
  model.traverse((node) => {
    if (node.isMesh && GROUND.test(`${node.name} ${node.parent?.name}`) && !/water/.test(node.name)) surfaces.push(node);
  });
  // Parents too: the model and its surfaces must agree on the same, current placement.
  model.updateWorldMatrix(true, true);
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const below = new THREE.Vector3();
  const down = new THREE.Vector3();
  const cache = new Map();
  return (x, z) => {
    const key = `${x.toFixed(3)},${z.toFixed(3)}`;
    if (cache.has(key)) return cache.get(key);
    model.localToWorld(origin.set(x, 1, z));
    model.localToWorld(below.set(x, 0, z));
    raycaster.set(origin, down.subVectors(below, origin).normalize());
    const hit = raycaster.intersectObjects(surfaces, false)[0];
    const y = hit ? model.worldToLocal(hit.point.clone()).y : 0;
    cache.set(key, y);
    return y;
  };
}

function approach(value, target, step) {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
// Slight overshoot when growing, like a plant popping up.
const easeOutBack = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2);

function dispose(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) material.dispose();
  });
}
