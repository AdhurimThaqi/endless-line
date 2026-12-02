// The studio backdrop behind the train in inspect mode: a dark gradient with a soft light
// behind the train, in a colour per era (lamp-light for the old engines, cool daylight today).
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
  void main() {
    vec3 dir = normalize(vDir);
    vec3 col = mix(bottom, top, smoothstep(-0.7, 0.6, dir.y));
    // Soft light behind the train (straight ahead, slightly up) and a fainter, wider halo.
    float ahead = max(dot(dir, normalize(vec3(0.0, 0.08, -1.0))), 0.0);
    col += glow * (0.16 * pow(ahead, 40.0) + 0.035 * pow(ahead, 8.0));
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
