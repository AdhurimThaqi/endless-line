// Loads A-Frame and MindAR as classic scripts: CDN first, the local copy in
// public/vendor/ only if the CDN fails. A-Frame must be loaded before MindAR,
// because MindAR registers itself on the global AFRAME.

const AFRAME_SOURCES = [
  'https://aframe.io/releases/1.6.0/aframe.min.js',
  `${import.meta.env.BASE_URL}vendor/aframe-1.6.0.min.js`,
];

const MINDAR_SOURCES = [
  'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js',
  `${import.meta.env.BASE_URL}vendor/mindar-image-aframe-1.2.5.prod.js`,
];

function appendScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = () => resolve(script);
    script.onerror = () => {
      script.remove();
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.append(script);
  });
}

/** Tries each URL in order; resolves with the URL that loaded. */
export async function loadScript(urls) {
  for (const url of urls) {
    try {
      await appendScript(url);
      return url;
    } catch {
      // Try the next source.
    }
  }
  throw new Error(`Could not load ${urls[0]}`);
}

// Each library is cached on its own, so a retry only reloads the one that failed.
// Loading A-Frame a second time would throw "already registered".
function once(load) {
  let promise = null;
  return () => {
    promise ??= load().catch((error) => {
      promise = null;
      throw error;
    });
    return promise;
  };
}

const loadAFrame = once(() => loadScript(AFRAME_SOURCES));
const loadMindAR = once(() => loadScript(MINDAR_SOURCES));

/**
 * Loads A-Frame, then MindAR. Safe to call repeatedly; a failed load can be retried.
 * @param {(loaded: number, total: number) => void} [onStep] called after each library
 */
export async function loadLibraries(onStep = () => {}) {
  await loadAFrame();
  onStep(1, 2);
  await loadMindAR();
  onStep(2, 2);
}
