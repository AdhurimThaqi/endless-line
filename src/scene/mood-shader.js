// Colour mood (F4): blends every lit material between an old photo and its real colours.
// The old photo is black and white (tone 0) or sepia (tone 1): 1902 is black and white,
// 1919 sepia, later eras turn to colour (second feedback, 02.12.2026).
// Done in the fragment shader so it works the same for flat colours, vertex colours
// (the track) and textures (the trains) — no per-material colour bookkeeping.

export const SATURATION_UNIFORM = 'eraSaturation';
export const TONE_UNIFORM = 'eraTone';

// Runs after three.js has finished the pixel colour (incl. sRGB output), so it is what you see.
const HOOK = '#include <dithering_fragment>';

// Sepia tone (scaled by eraTone) multiplied onto the grey value: old-photo look at saturation 0.
const MOOD_CODE = `
  {
    float eraGrey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 eraSepia = eraGrey * mix(vec3(1.0), vec3(1.07, 0.9, 0.68), ${TONE_UNIFORM});
    gl_FragColor.rgb = mix(eraSepia, gl_FragColor.rgb, ${SATURATION_UNIFORM});
  }`;

/**
 * Adds the saturation blend to a three.js fragment shader source.
 * Returns the source unchanged if it has no hook (e.g. a shader we don't know).
 */
export function injectMood(fragmentShader) {
  if (!fragmentShader.includes(HOOK) || fragmentShader.includes(SATURATION_UNIFORM)) return fragmentShader;
  return `uniform float ${SATURATION_UNIFORM};\nuniform float ${TONE_UNIFORM};\n${fragmentShader.replace(HOOK, `${HOOK}${MOOD_CODE}`)}`;
}

/**
 * Patches a material once so it reads the shared mood uniforms.
 * @param {import('three').Material} material
 * @param {{ saturation: { value: number }, tone: { value: number } }} uniforms shared by all materials
 */
export function patchMaterial(material, uniforms) {
  if (material.userData.eraMood) return;
  material.userData.eraMood = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms[SATURATION_UNIFORM] = uniforms.saturation;
    shader.uniforms[TONE_UNIFORM] = uniforms.tone;
    shader.fragmentShader = injectMood(shader.fragmentShader);
  };
  // Separate program from unpatched copies of the same material type.
  const previousKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${previousKey?.() ?? ''}|era-mood`;
  material.needsUpdate = true;
}
