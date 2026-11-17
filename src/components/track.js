// infinity-track: builds the ∞ track mesh and keeps the curve for others to read.
// The train itself is driven by train-consist (src/components/train-consist.js).

import { createInfinityCurve } from '../track/infinity-curve.js';
import { buildTrack } from '../track/track-geometry.js';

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
}
