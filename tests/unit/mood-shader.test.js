import { describe, expect, it } from 'vitest';
import { SATURATION_UNIFORM, TONE_UNIFORM, injectMood, patchMaterial } from '../../src/scene/mood-shader.js';

const SHADER = 'void main() {\n  gl_FragColor = vec4(1.0);\n  #include <dithering_fragment>\n}';

describe('mood shader', () => {
  it('declares the uniform and blends after the final colour', () => {
    const out = injectMood(SHADER);
    expect(out.startsWith(`uniform float ${SATURATION_UNIFORM};
uniform float ${TONE_UNIFORM};`)).toBe(true);
    expect(out.indexOf('mix(eraSepia')).toBeGreaterThan(out.indexOf('#include <dithering_fragment>'));
  });

  it('is applied only once', () => {
    const once = injectMood(SHADER);
    expect(injectMood(once)).toBe(once);
  });

  it('leaves unknown shaders alone', () => {
    expect(injectMood('void main() {}')).toBe('void main() {}');
  });

  it('patches a material once and shares the uniform', () => {
    const uniform = { saturation: { value: 0.3 }, tone: { value: 0 } };
    const material = { userData: {}, needsUpdate: false };
    patchMaterial(material, uniform);
    const hook = material.onBeforeCompile;
    patchMaterial(material, uniform);
    expect(material.onBeforeCompile).toBe(hook);
    expect(material.needsUpdate).toBe(true);

    const shader = { uniforms: {}, fragmentShader: SHADER };
    material.onBeforeCompile(shader);
    expect(shader.uniforms[SATURATION_UNIFORM]).toBe(uniform.saturation);
    expect(shader.uniforms[TONE_UNIFORM]).toBe(uniform.tone);
    expect(shader.fragmentShader).toContain('mix(eraSepia');
    expect(material.customProgramCacheKey()).toContain('era-mood');
  });
});
