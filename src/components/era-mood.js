// era-mood (on <a-scene>): the colour mood of the current era (F4).
//   saturation – old photo (0) → full colour (1), applied to every material in the scene
//   tone       – the old photo's tint: black and white (0) → sepia (1)
//   light      – colour of the main light (warm for old eras, neutral today)
// Changes ease over `duration` ms, in step with the train swap.

import { patchMaterial } from '../scene/mood-shader.js';

export function registerEraMood(AFRAME) {
  if (AFRAME.components['era-mood']) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('era-mood', {
    schema: {
      saturation: { default: 1 },
      tone: { default: 1 },
      light: { type: 'color', default: '#ffffff' },
      lights: { default: '[data-mood-light]' },
      duration: { default: 550 },
    },

    init() {
      this.uniforms = {
        saturation: { value: this.data.saturation },
        tone: { value: this.data.tone },
        // Set by the weather component (src/components/weather.js); clear weather: all off.
        weatherSnow: { value: 0 },
        weatherWet: { value: 0 },
        weatherFog: { value: 0 },
        weatherUp: { value: new THREE.Vector3(0, 1, 0) },
        weatherFogRange: { value: new THREE.Vector2(1, 2) },
        weatherFogColor: { value: new THREE.Color('#c9ced6') },
      };
      this.lightColor = new THREE.Color(this.data.light);
      this.from = null;
      this.patchAll = this.patchAll.bind(this);
      // New trains bring new materials; patch them as they appear.
      this.el.addEventListener('model-loaded', this.patchAll);
      if (this.el.hasLoaded) this.patchAll();
      else this.el.addEventListener('loaded', this.patchAll, { once: true });
    },

    remove() {
      this.el.removeEventListener('model-loaded', this.patchAll);
    },

    update(old) {
      if (old.saturation === undefined) {
        this.applyLights(this.lightColor);
        return; // first update: the values from init are already in place
      }
      const { saturation, tone } = this.uniforms;
      this.from = { saturation: saturation.value, tone: tone.value, light: this.lightColor.clone(), elapsed: 0 };
    },

    patchAll() {
      this.el.object3D.traverse((node) => {
        if (!node.material) return;
        for (const material of [].concat(node.material)) patchMaterial(material, this.uniforms);
      });
      if (!this.from) this.applyLights(this.lightColor); // lights may not have existed at init
    },

    applyLights(color) {
      for (const entity of this.el.querySelectorAll(this.data.lights)) {
        const light = entity.getObject3D('light');
        if (light) light.color.copy(color);
      }
    },

    tick(time, delta) {
      if (!this.from) return;
      const { saturation, tone, light, duration } = this.data;
      this.from.elapsed += delta;
      const t = Math.min(1, this.from.elapsed / duration);
      const eased = t * t * (3 - 2 * t);
      this.uniforms.saturation.value = this.from.saturation + (saturation - this.from.saturation) * eased;
      this.uniforms.tone.value = this.from.tone + (tone - this.from.tone) * eased;
      this.lightColor.copy(this.from.light).lerp(new THREE.Color(light), eased);
      this.applyLights(this.lightColor);
      if (t === 1) this.from = null;
    },
  });
}
