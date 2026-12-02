// infinity-track: builds the ∞ track mesh and keeps the curve for others to read.
// The train itself is driven by era-train (src/components/era-train.js).

import { createInfinityCurve } from '../track/infinity-curve.js';
import { buildTrack, railTop } from '../track/track-geometry.js';
import { DEFAULT_TRAIN_SCALE, REFERENCE_TRAIN_SCALE } from '../train-scale.js';

export function registerTrack(AFRAME) {
  if (AFRAME.components['infinity-track']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('infinity-track', {
    schema: {
      trainScale: { default: DEFAULT_TRAIN_SCALE }, // rails, sleepers and ballast are sized for it
    },

    init() {
      const scale = this.data.trainScale / REFERENCE_TRAIN_SCALE;
      this.curve = createInfinityCurve();
      this.railTop = railTop(scale); // rail top over the centre line, for the train
      this.mesh = buildTrack(THREE, this.curve, { scale });
      this.el.setObject3D('mesh', this.mesh);
    },
    remove() {
      this.el.removeObject3D('mesh');
      this.mesh.traverse((node) => node.geometry?.dispose());
      Object.values(this.mesh.userData.materials).forEach((m) => m.dispose());
    },
  });
}
