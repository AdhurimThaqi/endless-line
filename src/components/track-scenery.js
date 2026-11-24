// track-scenery (on #scenery): trees, hills and a mountain backdrop around the ∞ track.
// Built from the track's curve, so nothing grows on the rails (src/scenery/).

import { buildScenery } from '../scenery/scenery-geometry.js';

export function registerTrackScenery(AFRAME) {
  if (AFRAME.components['track-scenery']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('track-scenery', {
    schema: {
      track: { default: '#track' }, // looked up in the scene: it isn't in the page yet at parse time
    },

    init() {
      this.mesh = null;
      this.build();
    },

    /** Builds once the track's curve exists (the track may initialise after this entity). */
    build() {
      const curve = this.el.sceneEl.querySelector(this.data.track)?.components['infinity-track']?.curve;
      if (!curve || this.mesh) return;
      this.mesh = buildScenery(THREE, curve);
      this.el.setObject3D('mesh', this.mesh);
    },

    tick() {
      if (!this.mesh) this.build();
    },

    remove() {
      if (!this.mesh) return;
      this.el.removeObject3D('mesh');
      this.mesh.traverse((node) => node.geometry?.dispose());
      this.mesh.userData.materials.forEach((m) => m.dispose());
    },
  });
}
