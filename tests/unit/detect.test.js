import { describe, expect, it } from 'vitest';
import { detectSupport, hasWebGL } from '../../src/detect.js';

describe('detectSupport', () => {
  const all = { secure: true, camera: true, webgl: true };

  it('uses AR when HTTPS, camera and WebGL are available', () => {
    expect(detectSupport(all)).toEqual({ mode: 'ar', reason: null });
  });

  it('falls back to 3D without HTTPS', () => {
    expect(detectSupport({ ...all, secure: false })).toEqual({ mode: '3d', reason: 'not-https' });
  });

  it('falls back to 3D without a camera API', () => {
    expect(detectSupport({ ...all, camera: false })).toEqual({ mode: '3d', reason: 'no-camera' });
  });

  it('shows nothing 3D without WebGL, whatever else is available', () => {
    for (const secure of [true, false]) {
      for (const camera of [true, false]) {
        expect(detectSupport({ secure, camera, webgl: false })).toEqual({ mode: 'none', reason: 'no-webgl' });
      }
    }
  });
});

describe('hasWebGL', () => {
  const docWith = (getContext) => ({ createElement: () => ({ getContext }) });

  it('is true when a WebGL context can be created, and frees it', () => {
    let lost = false;
    const gl = { getExtension: () => ({ loseContext: () => (lost = true) }) };
    expect(hasWebGL(docWith((type) => (type === 'webgl' ? gl : null)))).toBe(true);
    expect(lost).toBe(true);
  });

  it('is false when no context is returned', () => {
    expect(hasWebGL(docWith(() => null))).toBe(false);
  });

  it('is false when getContext throws', () => {
    expect(hasWebGL(docWith(() => { throw new Error('blocked'); }))).toBe(false);
  });
});
