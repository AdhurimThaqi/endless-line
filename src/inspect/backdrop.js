// The backdrop behind the train in inspect mode: an alpine evening (sky, two low-poly mountain
// ranges with snow, mist on the horizon; 16.12.2026) with a soft light behind the train, in a colour per era (lamp-light for the old engines, cool daylight today).
// The era's colour mood is applied too, so 1902 is black and white, 1919 sepia.
//
// It covers the island while it fades in. It is drawn after the island and before the train
// (render order), ignores and resets the depth buffer, and blends itself: the island shows
// through while it fades, and the train is always drawn on top.

export const BACKDROP_PALETTES = {
  steam: { top: '#2c2620', bottom: '#0c0a09', glow: '#f2c27a' },
  krokodil: { top: '#2b231a', bottom: '#0d0a08', glow: '#e7b36e' },
  re44ii: { top: '#1d2a30', bottom: '#090e11', glow: '#a5d3c6' },
  re460: { top: '#1d2333', bottom: '#090b13', glow: '#abc6f2' },
  giruno: { top: '#1f2a3d', bottom: '#080b13', glow: '#e1ebff' },
};
const FALLBACK = BACKDROP_PALETTES.giruno;

const SEPIA = [1.07, 0.9, 0.68];

/** "#rrggbb" → [r, g, b] in 0…1. */
export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
}

/**
 * A colour seen through the era's colour mood, like mood-shader.js: saturation 0 → its grey
 * value, tinted sepia by `tone`; saturation 1 → unchanged.
 */
export function moodColor(rgb, { saturation = 1, tone = 1 } = {}) {
  const grey = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return rgb.map((c, i) => {
    const old = Math.min(1, grey * (1 + (SEPIA[i] - 1) * tone));
    return old + (c - old) * saturation;
  });
}

/** Backdrop colours ([r, g, b] in 0…1, sRGB) for an era. */
export function backdropColors(era) {
  const palette = BACKDROP_PALETTES[era?.id] ?? FALLBACK;
  const mood = era?.mood ?? {};
  return Object.fromEntries(Object.entries(palette).map(([key, hex]) => [key, moodColor(hexToRgb(hex), mood)]));
}

const VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAGMENT = `
  uniform vec3 top;
  uniform vec3 bottom;
  uniform vec3 glow;
  uniform float opacity;
  varying vec3 vDir;
  // A triangle wave: straight ridges and slopes, low-poly like the island.
  float tri(float x) { return abs(fract(x) - 0.5) * 2.0; }
  void main() {
    vec3 dir = normalize(vDir);
    float az = atan(dir.x, -dir.z); // 0 straight ahead
    float y = dir.y;
    // Sky: lit near the horizon, the era's dark colour overhead.
    vec3 horizon = mix(bottom, glow, 0.32);
    vec3 col = mix(horizon, top, smoothstep(0.0, 0.75, y));
    float ahead = max(dot(dir, normalize(vec3(0.0, 0.08, -1.0))), 0.0);
    col += glow * (0.12 * pow(ahead, 40.0) + 0.03 * pow(ahead, 8.0));
    // Far range (demo day 16.12.2026): faceted peaks with snow caps, hazy with distance.
    float fu = az * 2.4 + 0.3;
    float far = 0.05 + 0.13 * tri(fu) + 0.04 * tri(az * 6.1 + 0.2);
    if (y < far) {
      vec3 rock = mix(horizon, top, 0.5) * (fract(fu) < 0.5 ? 1.12 : 0.88);
      col = rock;
      if (far > 0.12 && y > far - 0.022 - 0.018 * tri(az * 17.0)) col = mix(rock, glow, 0.55) + 0.12;
    }
    // Near range: darker, lower hills in front.
    float nu = az * 3.5 + 0.6;
    float near = 0.01 + 0.05 * tri(nu) + 0.02 * tri(az * 8.3 + 0.2);
    if (y < near) col = mix(bottom, top, 0.5) * (fract(nu) < 0.5 ? 1.1 : 0.9);
    // The valley floor fades into the dark below the podium.
    if (y < 0.0) col = mix(bottom, mix(bottom, top, 0.5), smoothstep(-0.45, 0.0, y));
    // Mist along the horizon.
    col = mix(col, horizon, 0.4 * exp(-abs(y - 0.01) * 22.0));
    gl_FragColor = vec4(col, opacity);
    #include <colorspace_fragment>
  }`;

/**
 * @param {typeof import('three')} THREE
 * @param {number} radius
 * @returns {{ mesh: object, setColors: (colors: ReturnType<typeof backdropColors>) => void,
 *             setOpacity: (value: number) => void, dispose: () => void }}
 */
export function createBackdrop(THREE, radius) {
  const color = (rgb) => new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
  const uniforms = {
    top: { value: new THREE.Color() },
    bottom: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    opacity: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.BackSide,
    // Opaque pass (so it sits between the island and the train in render order), blended by hand.
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    // Always drawn, and it resets the depth so the island can't hide the train.
    depthTest: true,
    depthFunc: THREE.AlwaysDepth,
    depthWrite: true,
  });
  material.userData.eraMood = true; // its colours already follow the mood; era-mood leaves it alone
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), material);
  mesh.name = 'inspect-backdrop';
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;

  return {
    mesh,
    setColors(colors) {
      uniforms.top.value.copy(color(colors.top));
      uniforms.bottom.value.copy(color(colors.bottom));
      uniforms.glow.value.copy(color(colors.glow));
    },
    setOpacity(value) {
      uniforms.opacity.value = value;
      mesh.visible = value > 0.001;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
