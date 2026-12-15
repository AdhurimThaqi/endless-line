// weather (on <a-scene>): clear, rain, snow or fog over the island (15.12.2026).
//   rain – falling streaks, a darker light, wet (darker) colours, now and then lightning
//   snow – falling flakes; snow settles on roofs, trees and the ground
//   fog  – drifting mist and the far side of the valley fading into grey
// The particles live in the island's own space, so they scale with it in AR. Colours change in
// the shared colour-mood shader (src/scene/mood-shader.js), so trains and landmarks take part
// too. Changes fade over about 1.5 s. Emits 'weather-thunder' when lightning strikes.

export const WEATHERS = ['clear', 'rain', 'snow', 'fog'];
const FADE_S = 1.5;
const BOUNDS = { x: 0.52, z: 0.29, top: 0.42 }; // island units: over the island only
const RAIN_DROPS = 650;
const SNOW_FLAKES = 550;
const MIST = 12;
const MIST_X = 0.36; // mist drifts over the island, never past its edge

/** Light kept in each weather (1 = clear). */
export const LIGHT = { rain: 0.62, snow: 0.95, fog: 0.82 };

export function registerWeather(AFRAME) {
  if (AFRAME.components.weather) return;
  const { THREE } = AFRAME;

  AFRAME.registerComponent('weather', {
    schema: { mode: { default: 'clear', oneOf: WEATHERS } },

    init() {
      this.amount = { rain: 0, snow: 0, fog: 0 };
      this.rig = null;
      this.flash = 0;
      this.untilThunder = 8 + Math.random() * 10;
      this.lights = null;
      this.view = new THREE.Vector3();
      this.centre = new THREE.Vector3();
    },

    update(old) {
      if (old.mode !== undefined && old.mode !== this.data.mode) this.el.emit('weather-changed', { mode: this.data.mode });
    },

    remove() {
      if (!this.rig) return;
      this.rig.group.removeFromParent();
      this.rig.group.traverse((node) => {
        node.geometry?.dispose();
        node.material?.map?.dispose();
        node.material?.dispose();
      });
    },

    /** Particles, built once the island is there. */
    buildRig(island) {
      const group = new THREE.Group();
      group.name = 'weather';
      const random = (range) => (Math.random() * 2 - 1) * range;

      const rainPositions = new Float32Array(RAIN_DROPS * 6);
      const rainSpeed = new Float32Array(RAIN_DROPS);
      for (let i = 0; i < RAIN_DROPS; i++) {
        const x = random(BOUNDS.x);
        const y = Math.random() * BOUNDS.top;
        const z = random(BOUNDS.z);
        rainPositions.set([x, y, z, x, y, z], i * 6);
        rainSpeed[i] = 0.75 + Math.random() * 0.25;
      }
      const rainGeometry = new THREE.BufferGeometry();
      rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: '#c3ccd8', transparent: true, opacity: 0, depthWrite: false }));
      rain.frustumCulled = false;

      const snowPositions = new Float32Array(SNOW_FLAKES * 3);
      const snowPhase = new Float32Array(SNOW_FLAKES);
      for (let i = 0; i < SNOW_FLAKES; i++) {
        snowPositions.set([random(BOUNDS.x), Math.random() * BOUNDS.top, random(BOUNDS.z)], i * 3);
        snowPhase[i] = Math.random() * Math.PI * 2;
      }
      const snowGeometry = new THREE.BufferGeometry();
      snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
      const snow = new THREE.Points(
        snowGeometry,
        new THREE.PointsMaterial({ color: '#ffffff', map: softDot(THREE, 64, 0.5), transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }),
      );
      snow.frustumCulled = false;

      const mistTexture = softDot(THREE, 128, 0.15);
      const mist = [];
      for (let i = 0; i < MIST; i++) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture, color: '#e6eaf0', transparent: true, opacity: 0, depthWrite: false }));
        const size = 0.16 + Math.random() * 0.1;
        sprite.scale.set(size * 1.6, size * 0.5, 1);
        sprite.position.set(random(MIST_X), 0.03 + Math.random() * 0.05, random(0.2));
        sprite.userData.drift = 0.006 + Math.random() * 0.006;
        mist.push(sprite);
      }
      group.add(rain, snow, ...mist);
      island.add(group);
      this.rig = { group, rain, rainSpeed, snow, snowPhase, mist, island };
      this.el.components['era-mood']?.patchAll(); // the mood's colours apply to the particles too
    },

    tick(time, delta) {
      const dt = Math.min(delta, 100) / 1000;
      const island = this.el.querySelector('#scenery')?.components['track-scenery']?.model;
      if (!island) return;
      if (!this.rig) this.buildRig(island);
      const live = this.el.querySelector('#scenery')?.components['track-scenery']?.live;
      if (live) live.weather = this.data.mode; // people open their umbrellas in the rain
      const mode = this.data.mode;
      let busy = false;
      for (const key of Object.keys(this.amount)) {
        const target = key === mode ? 1 : 0;
        const value = this.amount[key];
        if (value !== target) {
          this.amount[key] = target > value ? Math.min(target, value + dt / FADE_S) : Math.max(target, value - dt / FADE_S);
        }
        busy ||= this.amount[key] > 0;
      }
      this.updateParticles(dt, time / 1000);
      this.updateShader(island);
      this.updateLights(dt);
      if (this.amount.rain > 0.9) this.thunderClock(dt);
      if (!busy && this.flash === 0) this.rig.group.visible = false;
      else this.rig.group.visible = true;
    },

    updateParticles(dt, seconds) {
      const { rain, rainSpeed, snow, snowPhase, mist, island } = this.rig;
      const { rain: wet, snow: snowy, fog } = this.amount;
      rain.visible = wet > 0.01;
      if (rain.visible) {
        rain.material.opacity = 0.55 * wet;
        const p = rain.geometry.attributes.position.array;
        for (let i = 0; i < rainSpeed.length; i++) {
          const o = i * 6;
          let y = p[o + 1] - rainSpeed[i] * dt;
          if (y < 0) {
            y += BOUNDS.top;
            p[o] = (Math.random() * 2 - 1) * BOUNDS.x;
            p[o + 2] = (Math.random() * 2 - 1) * BOUNDS.z;
          }
          p[o + 1] = y;
          p[o + 3] = p[o] - 0.003; // slanted by a little wind
          p[o + 4] = y + 0.018;
          p[o + 5] = p[o + 2];
        }
        rain.geometry.attributes.position.needsUpdate = true;
      }
      snow.visible = snowy > 0.01;
      if (snow.visible) {
        snow.material.opacity = 0.95 * snowy;
        // Points have a size in world units: the island's scale (huge in AR) decides it.
        snow.material.size = 0.0055 * island.getWorldScale(this.view).x;
        const p = snow.geometry.attributes.position.array;
        for (let i = 0; i < snowPhase.length; i++) {
          const o = i * 3;
          p[o + 1] -= (0.03 + (i % 5) * 0.006) * dt;
          p[o] += Math.sin(seconds * 0.9 + snowPhase[i]) * 0.006 * dt;
          if (p[o + 1] < 0) {
            p[o + 1] += BOUNDS.top;
            p[o] = (Math.random() * 2 - 1) * BOUNDS.x;
            p[o + 2] = (Math.random() * 2 - 1) * BOUNDS.z;
          }
        }
        snow.geometry.attributes.position.needsUpdate = true;
      }
      const haze = Math.max(fog, wet * 0.35);
      for (const sprite of mist) {
        sprite.visible = haze > 0.01;
        // Fades in from one end and out at the other, so the wrap is not seen.
        const edge = Math.min(1, (MIST_X - Math.abs(sprite.position.x)) / 0.08);
        sprite.material.opacity = 0.45 * haze * edge;
        sprite.position.x += sprite.userData.drift * dt;
        if (sprite.position.x > MIST_X) sprite.position.x = -MIST_X; // stays over the island
      }
    },

    /** Snow, wet and fog in the colour-mood shader, with the camera's view of the island. */
    updateShader(island) {
      const uniforms = this.el.components['era-mood']?.uniforms;
      const camera = this.el.camera;
      if (!uniforms || !camera) return;
      const { rain, snow, fog } = this.amount;
      uniforms.weatherSnow.value = snow;
      uniforms.weatherWet.value = rain;
      uniforms.weatherFog.value = Math.min(1, fog * 0.9 + rain * 0.25 + snow * 0.12);
      if (snow === 0 && rain === 0 && fog === 0) return;
      camera.updateMatrixWorld();
      island.updateMatrixWorld();
      // The island's up, in the camera's view space (where the shader's normals are).
      const up = uniforms.weatherUp.value.set(0, 1, 0).transformDirection(island.matrixWorld);
      up.transformDirection(camera.matrixWorldInverse);
      // Fog from the island's near edge (light) to its far edge (strong), in world units.
      island.getWorldPosition(this.centre);
      const distance = camera.getWorldPosition(this.view).distanceTo(this.centre);
      const radius = 0.6 * island.getWorldScale(this.view).x;
      uniforms.weatherFogRange.value.set(Math.max(0, distance - radius * 0.7), distance + radius * 0.8);
    },

    updateLights(dt) {
      if (!this.lights) {
        this.lights = [];
        this.el.object3D.traverse((node) => {
          if (node.isLight) this.lights.push({ light: node, base: node.intensity });
        });
      }
      const { rain, snow, fog } = this.amount;
      const keep = 1 - (1 - LIGHT.rain) * rain - (1 - LIGHT.snow) * snow - (1 - LIGHT.fog) * fog;
      this.flash = Math.max(0, this.flash - dt * 5);
      const flicker = this.flash > 0 ? this.flash * (this.flash > 0.5 ? 2.2 : 1.4) : 0;
      for (const entry of this.lights) entry.light.intensity = entry.base * (keep + flicker);
    },

    /** Lightning every 20–45 s while it rains; the thunder follows (main.js plays it). */
    thunderClock(dt) {
      this.untilThunder -= dt;
      if (this.untilThunder > 0) return;
      this.untilThunder = 20 + Math.random() * 25;
      this.flash = 1;
      setTimeout(() => (this.flash = Math.max(this.flash, 0.7)), 140);
      setTimeout(() => this.el.emit('weather-thunder'), 900 + Math.random() * 900);
    },
  });
}

/** A round soft dot texture (snow flakes, mist). `hard` 0 … 1: how much of it is solid. */
function softDot(THREE, size, hard) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(hard, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
