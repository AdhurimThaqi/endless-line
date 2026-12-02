// Steam smoke from the 1902 engine's chimney: a small pool of soft billboard puffs.
// Puffs live in the track's space, not the engine's, so they stay behind as it drives on.

import { PUFF_LIFE, puffState } from './puff.js';

const GREY = [0xeb / 255, 0xe6 / 255, 0xdc / 255]; // warm light grey

/**
 * Smoke colour for the engine's era mood, like mood-shader: saturation 0 → the grey value,
 * tinted sepia by `tone` (0 = black and white, 1 = sepia); saturation 1 → the warm grey.
 */
export function smokeColor(saturation, tone = 1) {
  const grey = 0.2126 * GREY[0] + 0.7152 * GREY[1] + 0.0722 * GREY[2];
  const sepia = [1.07, 0.9, 0.68].map((t) => grey * (1 + (t - 1) * tone));
  return GREY.map((c, i) => sepia[i] + (c - sepia[i]) * saturation);
}

/** One soft round puff texture, drawn once. */
function puffTexture(THREE) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  gradient.addColorStop(0.75, 'rgba(255,255,255,0.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * @param {typeof import('three')} THREE
 * @param {{ saturation: number, tone?: number, size?: number, count?: number }} options
 *   size: multiplies the puffs' size and travel (1 = made for a train at scale 0.2)
 */
export function createSmoke(THREE, { saturation, tone = 1, size = 1, count = 24 }) {
  const object3D = new THREE.Group();
  object3D.name = 'steam-smoke';
  const texture = puffTexture(THREE);
  const color = new THREE.Color().fromArray(smokeColor(saturation, tone));
  const up = new THREE.Vector3(0, 1, 0);

  const puffs = Array.from({ length: count }, () => {
    const material = new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false, opacity: 0 });
    material.userData.eraMood = true; // its colour is set here; era-mood leaves it alone
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 2;
    object3D.add(sprite);
    return {
      sprite,
      alive: false,
      age: 0,
      life: PUFF_LIFE,
      spin: 0,
      origin: new THREE.Vector3(),
      back: new THREE.Vector3(),
    };
  });

  return {
    object3D,
    puffs,

    /**
     * A new puff at `point`, drifting along `back` (both in the smoke's space).
     * Reuses the oldest puff if all are in use.
     */
    emit(point, back) {
      const puff =
        puffs.find((p) => !p.alive) ?? puffs.reduce((oldest, p) => (p.age > oldest.age ? p : oldest));
      puff.alive = true;
      puff.age = 0;
      puff.life = PUFF_LIFE * (0.85 + Math.random() * 0.3); // no two puffs alike
      puff.spin = (Math.random() - 0.5) * 0.8;
      puff.origin.copy(point);
      puff.back.copy(back);
      puff.sprite.material.rotation = Math.random() * Math.PI * 2;
    },

    update(dt) {
      for (const puff of puffs) {
        if (!puff.alive) continue;
        puff.age += Math.min(dt, 0.1);
        const state = puffState(puff.age, puff.life);
        if (!state) {
          puff.alive = false;
          puff.sprite.visible = false;
          puff.sprite.material.opacity = 0;
          continue;
        }
        const { sprite } = puff;
        sprite.visible = true;
        sprite.position.copy(puff.origin).addScaledVector(up, state.rise * size).addScaledVector(puff.back, state.drift * size);
        sprite.scale.setScalar(state.width * size);
        sprite.material.opacity = state.opacity;
        sprite.material.rotation += puff.spin * Math.min(dt, 0.1);
      }
    },

    dispose() {
      texture.dispose();
      for (const { sprite } of puffs) sprite.material.dispose();
    },
  };
}
