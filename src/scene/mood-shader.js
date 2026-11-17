// Colour mood (F4): blends every lit material between sepia and its real colours.
// Done in the fragment shader so it works the same for flat colours, vertex colours
// (the track) and textures (the trains) — no per-material colour bookkeeping.

export const SATURATION_UNIFORM = 'eraSaturation';

// Runs after three.js has finished the pixel colour (incl. sRGB output), so it is what you see.
const HOOK = '#include <dithering_fragment>';

// Sepia tone multiplied onto the grey value: warm, old-photo look at saturation 0.
const MOOD_CODE = `
  {
    float eraGrey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 eraSepia = eraGrey * vec3(1.07, 0.9, 0.68);
    gl_FragColor.rgb = mix(eraSepia, gl_FragColor.rgb, ${SATURATION_UNIFORM});
  }`;

/**
 * Adds the saturation blend to a three.js fragment shader source.
 * Returns the source unchanged if it has no hook (e.g. a shader we don't know).
 */
export function injectMood(fragmentShader) {
  if (!fragmentShader.includes(HOOK) || fragmentShader.includes(SATURATION_UNIFORM)) return fragmentShader;
  return `uniform float ${SATURATION_UNIFORM};\n${fragmentShader.replace(HOOK, `${HOOK}${MOOD_CODE}`)}`;
}

/**
 * Patches a material once so it reads the shared saturation uniform.
 * @param {import('three').Material} material
 * @param {{ value: number }} uniform shared by all materials
 */
export function patchMaterial(material, uniform) {
  if (material.userData.eraMood) return;
  material.userData.eraMood = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms[SATURATION_UNIFORM] = uniform;
    shader.fragmentShader = injectMood(shader.fragmentShader);
  };
  // Separate program from unpatched copies of the same material type.
  const previousKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${previousKey?.() ?? ''}|era-mood`;
  material.needsUpdate = true;
}
