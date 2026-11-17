// train-consist (on #train): the coupled train (F4, Documentation/design-coupled-train.md).
//
// The slider sets how many locomotives run coupled: era n = eras 0 … n, newest in front.
// The 1902 engine (era 0) is the anchor at the back and moves at constant speed; every car
// ahead sits at a fixed distance in front of it, plus two spring-animated values:
//   lead – extra distance ahead of its slot (0 = coupled)
//   size – 0 … 1 (grows in when joining, shrinks out when leaving)
// Springs always continue from where they are, so reversing half-way never jumps.
//
// Events: 'model-loaded' (bubbles; when models enter the scene, for era-mood and the loader),
// 'model-error' if the first cars can't load, and, for the timeline status (not bubbling),
// 'era-loading' while the front car's model downloads, 'era-shown' { index } once it is
// coupled, 'era-error' if it fails.

import { CAR, bumpAt, planCars, slotOffset } from '../train/consist-layout.js';
import { CHIMNEY_FALLBACK, findChimneyTop } from '../train/chimney.js';
import { createSmoke } from '../train/smoke.js';
import { stepSpring } from '../train/spring.js';
import { patchMaterial } from '../scene/mood-shader.js';
import { placeOnCurve } from '../track/placement.js';

const CONTACT = 0.002; // lead below which a joining car counts as coupled

export function registerTrainConsist(AFRAME) {
  if (AFRAME.components['train-consist']) return;
  const { THREE } = AFRAME;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  AFRAME.registerComponent('train-consist', {
    schema: {
      models: { type: 'array' }, // GLB URL per era
      moods: { type: 'array' }, // colour saturation per era
      length: { type: 'int', default: 1 }, // cars coupled at start (no animation)
      track: { type: 'selector', default: '#track' },
      speed: { default: 0.075 }, // ticket units per second (≈ 30 s per loop)
      start: { default: 0.5 }, // anchor start, share of the loop (ground branch)
      bogies: { default: 0.3 }, // bogie pivots at ±this, model units
    },

    init() {
      this.loader = new THREE.GLTFLoader();
      this.requests = new Map(); // era → Promise<THREE.Object3D>
      this.loaded = new Map(); // era → THREE.Object3D (ready to use)
      this.cars = []; // one per era that ever joined, sorted by era
      this.anchorS = 0; // distance of the anchor along the track (set from `start` on the first tick)
      this.anchorU = this.data.start; // the same as a share of the loop, for tests and debugging
      this.anchorReady = false;
      this.length = this.data.length;
      this.time = 0;
      this.matrix = new THREE.Matrix4();
      this.basis = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      this.smoke = null; // created with the 1902 engine
      this.puffPoint = new THREE.Vector3();
      this.puffBack = new THREE.Vector3();
      this.startTrain();
    },

    remove() {
      this.removed = true;
      this.smoke?.dispose();
      for (const car of this.cars) this.el.object3D.remove(car.group);
      for (const model of this.loaded.values()) dispose(model);
    },

    curve() {
      return this.data.track?.components['infinity-track']?.curve ?? null;
    },

    /** The first `length` cars, coupled from the start (scene start or rebuild). */
    async startTrain() {
      const eras = Array.from({ length: this.length }, (_, i) => i);
      try {
        const models = await Promise.all(eras.map((era) => this.load(era)));
        if (this.removed) return;
        eras.forEach((era, i) => {
          const car = this.carOf(era);
          if (era >= this.length || car?.group) return; // the slider moved meanwhile
          this.addCar(era, models[i], 'coupled', car);
        });
        this.el.emit('model-loaded', { format: 'gltf', model: this.cars[0].group });
        this.el.emit('era-shown', { index: this.length - 1 }, false);
      } catch (error) {
        this.el.emit('model-error', { error }, false);
      }
    },

    /** Loads (once) the model of an era. */
    load(era) {
      if (!this.requests.has(era)) {
        const request = this.loader.loadAsync(this.data.models[era]).then((gltf) => {
          this.loaded.set(era, gltf.scene);
          return gltf.scene;
        });
        request.catch(() => this.requests.delete(era)); // a later request retries
        this.requests.set(era, request);
      }
      return this.requests.get(era);
    },

    /** Loads every era not loaded yet, one after another (background preload). */
    async preloadAll() {
      for (let era = 0; era < this.data.models.length; era += 1) {
        if (this.removed) return;
        await this.load(era).catch(() => {});
      }
    },

    /** Sets how many locomotives are coupled (1 … number of eras). */
    setLength(value) {
      const length = Math.min(this.data.models.length, Math.max(1, Math.round(value)));
      this.length = length;
      const { join, leave } = planCars(this.cars, length);
      for (const era of leave) this.leave(this.carOf(era));
      join.forEach((era, i) => this.join(era, i * CAR.stagger));

      const front = this.carOf(length - 1);
      if (front?.phase === 'coupled') this.el.emit('era-shown', { index: length - 1 }, false);
      else if (front && !front.group) this.el.emit('era-loading', { index: length - 1 }, false);
    },

    /** True while a wanted, older car is joining but its model hasn't arrived yet. */
    waitsForOlder(car) {
      return this.cars.some((other) => other.era < car.era && other.phase === 'joining' && !other.group);
    },

    carOf(era) {
      return this.cars.find((car) => car.era === era);
    },

    /** Starts a car joining, after `delay` seconds; reverses a leaving car from where it is. */
    join(era, delay) {
      let car = this.carOf(era);
      if (car?.group && car.phase === 'leaving') {
        car.phase = 'joining';
        return;
      }
      if (!car) {
        car = { era, phase: 'joining', group: null, wait: delay, ...restingSprings(false) };
        this.cars.push(car);
        this.cars.sort((a, b) => a.era - b.era);
      } else {
        Object.assign(car, { phase: 'joining', wait: delay });
      }
      if (car.group) {
        this.resetForJoin(car);
        return;
      }
      const put = (model) => {
        // Still wanted, and not already placed by an earlier request?
        if (this.removed || car.phase !== 'joining' || car.group) return;
        this.addCar(era, model, 'joining', car);
        this.el.emit('model-loaded', { format: 'gltf', model: car.group });
      };
      // Already preloaded: put it on the track now, not a frame later (no "Loading train…" flash).
      if (this.loaded.has(era)) {
        put(this.loaded.get(era));
        return;
      }
      this.load(era).then(
        put,
        (error) => {
          if (car.phase !== 'joining') return;
          car.phase = 'gone';
          this.el.emit('era-error', { index: era, error }, false);
        },
      );
    },

    leave(car) {
      if (!car) return;
      if (!car.group) {
        car.phase = 'gone'; // never placed (model still loading): it simply never appears
        return;
      }
      car.phase = 'leaving';
    },

    resetForJoin(car) {
      if (car.group.parent) return; // still on the track (was leaving): continue from here
      Object.assign(car, restingSprings(false));
      car.group.scale.setScalar(0.0001);
      this.el.object3D.add(car.group);
    },

    /**
     * Wraps a model in a car: its own colour uniform, wheels, springs.
     * @param {'coupled' | 'joining'} phase
     */
    addCar(era, model, phase, existing) {
      const car = existing ?? { era, phase, wait: 0 };
      car.phase = phase;
      const group = new THREE.Group();
      group.name = `car-${era}`;
      group.add(model);
      // The car keeps its own era's colour; era-mood leaves already patched materials alone.
      const saturation = { value: Number(this.data.moods[era] ?? 1) };
      group.userData.saturation = saturation;
      model.traverse((node) => {
        for (const material of [].concat(node.material ?? [])) patchMaterial(material, saturation);
      });
      car.group = group;
      car.wheels = findWheels(THREE, model);
      car.roof = new THREE.Box3().setFromObject(model).max.y; // model units, for the year label
      Object.assign(car, restingSprings(phase === 'coupled'));
      car.bumpStart = -Infinity;
      car.s = null; // arc position last frame (for the wheels)
      group.scale.setScalar(phase === 'coupled' ? CAR.length : 0.0001);
      if (!existing) {
        this.cars.push(car);
        this.cars.sort((a, b) => a.era - b.era);
      }
      this.el.object3D.add(group);
      if (era === 0) this.setUpSmoke(car, model);
      return car;
    },

    /** Smoke from the top of the 1902 engine's black chimney (its `smoke_box` part). */
    setUpSmoke(car, model) {
      model.updateMatrixWorld(true); // model is the group's only child, at identity: world = model space
      let top = null;
      model.traverse((node) => {
        if (top || !node.isMesh || ![].concat(node.material).some((m) => m.name === 'smoke_box')) return;
        const attribute = node.geometry.attributes.position;
        const positions = new Float32Array(attribute.count * 3);
        for (let i = 0; i < attribute.count; i += 1) {
          positions.set([attribute.getX(i), attribute.getY(i), attribute.getZ(i)], i * 3);
        }
        const found = findChimneyTop(positions);
        if (found) top = new THREE.Vector3(found.x, found.y, found.z).applyMatrix4(node.matrixWorld);
      });
      const { x, y, z } = CHIMNEY_FALLBACK;
      car.chimney = top ?? new THREE.Vector3(x, y, z);
      // Two puffs per quarter turn of the biggest wheel: a real engine's four exhaust beats per
      // turn, doubled so the plume reads as one soft trail at this small scale.
      const wheel = Math.max(0.05, ...car.wheels.map((w) => w.radius)) * CAR.length;
      this.puffEvery = (Math.PI * wheel) / 4;
      this.untilPuff = 0;
      if (!this.smoke) {
        this.smoke = createSmoke(THREE, { saturation: Number(this.data.moods[0] ?? 1) });
        this.el.object3D.add(this.smoke.object3D);
      }
    },

    /** The chimney top now, in the train entity's (= the track's) space. */
    chimneyPoint(target = new THREE.Vector3()) {
      const car = this.carOf(0);
      if (!car?.chimney) return target.set(0, 0, 0);
      car.group.updateMatrixWorld(true);
      target.copy(car.chimney);
      car.group.localToWorld(target);
      return this.el.object3D.worldToLocal(target);
    },

    /** Emits puffs by distance travelled, then ages them. */
    updateSmoke(moved, dt) {
      const car = this.carOf(0);
      if (!this.smoke || !car?.group?.parent) return;
      this.untilPuff -= moved;
      if (this.untilPuff <= 0) {
        this.untilPuff = this.puffEvery * (0.8 + Math.random() * 0.4);
        this.chimneyPoint(this.puffPoint);
        this.puffBack.set(0, 0, -1).applyQuaternion(car.group.quaternion);
        this.smoke.emit(this.puffPoint, this.puffBack);
      }
      this.smoke.update(dt);
    },

    /** Distance of a car's centre along the track (same units as the curve length). */
    arcOf(car) {
      const bump = reducedMotion() ? 0 : bumpAt(this.time - car.bumpStart);
      return this.anchorS + slotOffset(car.era) + (car.lead?.value ?? 0) + bump;
    },

    tick(time, delta) {
      const curve = this.curve();
      if (!curve) return;
      if (!this.anchorReady) {
        this.anchorS = this.data.start * curve.length;
        this.anchorReady = true;
      }
      const dt = Math.min(delta, 100) / 1000; // no jump after a pause or a background tab
      this.time += dt;
      this.anchorS += this.data.speed * dt;
      this.anchorU = (this.anchorS / curve.length) % 1;
      const reduced = reducedMotion();
      const reach = (this.data.bogies * CAR.length) / curve.length;

      for (const car of this.cars) {
        if (!car.group || car.phase === 'gone') continue;
        // Join in order: while an older locomotive is still downloading, the ones that go in
        // front of it wait unseen, so the train never shows a hole or cars sliding through cars.
        if (car.phase === 'joining' && this.waitsForOlder(car)) {
          car.group.visible = false;
          continue;
        }
        if (car.phase === 'joining' && car.wait > 0) {
          car.wait -= dt;
          car.group.visible = false;
          continue;
        }
        car.group.visible = true;
        this.animate(car, dt, reduced);
        if (car.phase === 'gone') continue;
        const before = car.s;
        this.place(car, curve, reach);
        if (car.era === 0) this.updateSmoke(before === null ? 0 : car.s - before, dt);
      }
    },

    animate(car, dt, reduced) {
      const joining = car.phase === 'joining' || car.phase === 'coupled';
      const leadTarget = joining ? 0 : CAR.leaveLead;
      const sizeTarget = joining ? 1 : 0;
      const leadTime = reduced ? CAR.reducedDuration : joining ? CAR.coupleDuration : CAR.leaveDuration;
      const sizeTime = reduced ? CAR.reducedDuration : joining ? CAR.growDuration : CAR.leaveDuration;
      car.lead = stepSpring(car.lead, leadTarget, leadTime, dt);
      car.size = stepSpring(car.size, sizeTarget, sizeTime, dt);

      if (car.phase === 'joining' && car.lead.value < CONTACT) {
        car.phase = 'coupled';
        car.lead = { value: 0, velocity: 0 };
        this.bump(car);
        if (car.era === this.length - 1) this.el.emit('era-shown', { index: car.era }, false);
      }
      if (car.phase === 'leaving' && car.size.value < CAR.hideBelow) {
        car.phase = 'gone';
        this.el.object3D.remove(car.group);
        car.s = null;
      }
    },

    /** Buffer bump: ripples back through the cars behind the one that just coupled. */
    bump(car) {
      for (const other of this.cars) {
        if (other.era < car.era && other.phase === 'coupled') {
          other.bumpStart = this.time + CAR.bumpDelay * (car.era - 1 - other.era);
        }
      }
    },

    place(car, curve, reach) {
      const s = this.arcOf(car);
      const { position, forward, side, up } = placeOnCurve(curve, s / curve.length, reach);
      const [x, y, z] = this.basis;
      x.fromArray(side);
      y.fromArray(up);
      z.fromArray(forward);
      this.matrix.makeBasis(x, y, z);
      car.group.quaternion.setFromRotationMatrix(this.matrix);
      car.group.position.fromArray(position);
      car.group.scale.setScalar(CAR.length * Math.max(0.0001, car.size.value));

      // Wheels roll with the distance this car really moved (slower while catching up).
      if (car.s !== null) {
        const modelStep = (s - car.s) / CAR.length;
        for (const { node, radius } of car.wheels) node.rotation.x += modelStep / radius;
      }
      car.s = s;
    },
  });
}

/** Springs of a car that is coupled (true) or about to join (false). */
function restingSprings(coupled) {
  return {
    lead: { value: coupled ? 0 : CAR.joinLead, velocity: 0 },
    size: { value: coupled ? 1 : 0, velocity: 0 },
  };
}

/** Wheel nodes (wheel_00 …) with their radius in model units. */
function findWheels(THREE, model) {
  const wheels = [];
  model.traverse((node) => {
    if (!/^wheel/i.test(node.name)) return;
    const box = new THREE.Box3();
    node.traverse((part) => {
      if (!part.geometry) return;
      part.geometry.computeBoundingBox();
      box.union(part.geometry.boundingBox);
    });
    const radius = (box.max.y - box.min.y) / 2;
    if (radius > 0) wheels.push({ node, radius });
  });
  return wheels;
}

function dispose(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}
