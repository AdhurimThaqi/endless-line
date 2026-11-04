// infinity-track: builds the ∞ track mesh and keeps the curve for others to read.
// follow-track:   drives a train along that curve at constant speed, endlessly, and turns its wheels.

import { createInfinityCurve } from '../track/infinity-curve.js';
import { RAIL_TOP, buildTrack } from '../track/track-geometry.js';

export function registerTrack(AFRAME) {
  if (AFRAME.components['infinity-track']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('infinity-track', {
    init() {
      this.curve = createInfinityCurve();
      this.mesh = buildTrack(THREE, this.curve);
      this.el.setObject3D('mesh', this.mesh);
    },
    remove() {
      this.el.removeObject3D('mesh');
      this.mesh.traverse((node) => node.geometry?.dispose());
      Object.values(this.mesh.userData.materials).forEach((m) => m.dispose());
    },
  });

  AFRAME.registerComponent('follow-track', {
    schema: {
      track: { type: 'selector', default: '#track' },
      speed: { default: 0.075 }, // ticket units per second (≈ 30 s per loop)
      position: { default: 0.5 }, // start on the ground branch, away from the bridge
      bogies: { default: 0.3 }, // bogie pivots at ±this (model units, model length = 1)
    },

    init() {
      this.u = this.data.position;
      this.wheels = [];
      this.forward = new THREE.Vector3();
      this.side = new THREE.Vector3();
      this.up = new THREE.Vector3();
      this.matrix = new THREE.Matrix4();
      this.onModel = this.onModel.bind(this);
      this.el.addEventListener('model-loaded', this.onModel);
    },

    remove() {
      this.el.removeEventListener('model-loaded', this.onModel);
    },

    /** Collect the wheel nodes (wheel_00…) with their radius, for rolling. */
    onModel() {
      this.wheels = [];
      this.el.getObject3D('mesh')?.traverse((node) => {
        if (!/^wheel/i.test(node.name)) return;
        // Radius in the model's own units, from the geometry (independent of any world scale).
        const box = new THREE.Box3();
        node.traverse((part) => {
          if (!part.geometry) return;
          part.geometry.computeBoundingBox();
          box.union(part.geometry.boundingBox);
        });
        const radius = (box.max.y - box.min.y) / 2;
        if (radius > 0) this.wheels.push({ node, radius });
      });
    },

    tick(time, delta) {
      const curve = this.data.track?.components['infinity-track']?.curve;
      if (!curve) return;
      const dt = Math.min(delta, 100) / 1000; // no jump after a pause or a background tab
      const step = this.data.speed * dt;
      this.u = (this.u + step / curve.length) % 1;
      this.place(curve);

      if (this.wheels.length) {
        const modelStep = step / this.el.object3D.scale.z; // distance in model units
        for (const { node, radius } of this.wheels) node.rotation.x += modelStep / radius;
      }
    },

    /** Sit on the rails: centre between the two bogies, facing along the chord between them. */
    place(curve) {
      const reach = (this.data.bogies * this.el.object3D.scale.z) / curve.length;
      const front = curve.pointAt(this.u + reach);
      const rear = curve.pointAt(this.u - reach);
      this.forward.set(front[0] - rear[0], front[1] - rear[1], front[2] - rear[2]).normalize();
      // Model axes: +Z front, +Y up, +X to the train's left.
      this.side.set(this.forward.z, 0, -this.forward.x).normalize();
      this.up.crossVectors(this.forward, this.side).normalize();
      this.matrix.makeBasis(this.side, this.up, this.forward);

      const o = this.el.object3D;
      o.quaternion.setFromRotationMatrix(this.matrix);
      o.position.set((front[0] + rear[0]) / 2, (front[1] + rear[1]) / 2 + RAIL_TOP, (front[2] + rear[2]) / 2);
    },
  });
}
