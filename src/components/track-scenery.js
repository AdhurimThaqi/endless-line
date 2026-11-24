// track-scenery (on #scenery): the modelled island around the ∞ track — trees, bushes,
// flowers, rocks, chalets and a lake (src/assets/scenery/scenery.glb, made in Blender and
// prepared with `npm run scenery`). The track itself stays built in code.
//
// Pure decoration: it loads alongside the first train and the app works without it. Emits
// 'model-loaded' (bubbles) so era-mood gives its materials the era's colour mood.

export function registerTrackScenery(AFRAME) {
  if (AFRAME.components['track-scenery']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('track-scenery', {
    schema: {
      src: { default: '' }, // URL of the scenery GLB
    },

    init() {
      this.model = null;
      if (!this.data.src) return;
      new THREE.GLTFLoader().loadAsync(this.data.src).then(
        (gltf) => {
          if (this.removed) return dispose(gltf.scene);
          this.model = gltf.scene;
          this.el.setObject3D('mesh', this.model);
          this.el.emit('model-loaded', { format: 'gltf', model: this.model });
        },
        (error) => console.warn('Scenery could not be loaded; showing the track without it.', error),
      );
    },

    remove() {
      this.removed = true;
      if (!this.model) return;
      this.el.removeObject3D('mesh');
      dispose(this.model);
    },
  });
}

function dispose(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) material.dispose();
  });
}
