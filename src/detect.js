// Feature detection (F2): decides whether the app can run in AR, only in 3D, or not at all.

/**
 * @param {{ secure: boolean, camera: boolean, webgl: boolean }} env
 * @returns {{ mode: 'ar' | '3d' | 'none', reason: null | 'not-https' | 'no-camera' | 'no-webgl' }}
 */
export function detectSupport({ secure, camera, webgl }) {
  if (!webgl) return { mode: 'none', reason: 'no-webgl' };
  if (!secure) return { mode: '3d', reason: 'not-https' };
  if (!camera) return { mode: '3d', reason: 'no-camera' };
  return { mode: 'ar', reason: null };
}

export function hasWebGL(doc = document) {
  try {
    const canvas = doc.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the test context right away
    return true;
  } catch {
    return false;
  }
}

export function readEnvironment(win = window) {
  return {
    secure: win.isSecureContext === true,
    camera: typeof win.navigator.mediaDevices?.getUserMedia === 'function',
    webgl: hasWebGL(win.document),
  };
}
