// Boot: feature detection → load libraries → build the scene → wait for the user's tap.
import { assetUrl } from './asset-urls.js';
import { registerDragOrbit } from './components/drag-orbit.js';
import { registerTrack } from './components/track.js';
import { eras } from './content.js';
import { detectSupport, readEnvironment } from './detect.js';
import { loadLibraries } from './load-libs.js';
import { buildScene, destroyScene } from './scene/build-scene.js';
import {
  MESSAGES,
  setProgress,
  setReady,
  setStartMode,
  showHint,
  showMessage,
  showStart,
  showXr,
} from './ui/screens.js';

// Placeholder target (MindAR's example card) until the ticket card's ticket.mind exists.
const TARGET = 'targets/placeholder.mind';
const container = document.getElementById('xr');
let scene = null;

const reload = () => location.reload();

function showLoadFailed() {
  showMessage({ ...MESSAGES.loadFailed, actions: [{ label: 'Reload', onClick: reload }] });
}

/** Builds a scene for `mode` and drives the loading bar while the first train downloads. */
async function prepare(mode) {
  destroyScene(scene);
  scene = null;
  setReady(false);
  setProgress('train', 0);
  scene = await buildScene({
    container,
    mode,
    trainUrl: assetUrl(eras[0].model), // first era preloaded; the others load later (F4)
    targetUrl: mode === 'ar' ? assetUrl(TARGET) : undefined,
    onProgress: (fraction) => setProgress('train', fraction),
  });
  setReady(true);
}

function startAr() {
  showXr();
  showHint('Starting camera…');
  scene.addEventListener('arError', () => {
    showMessage({
      ...MESSAGES.cameraBlocked,
      actions: [
        { label: 'Try again', onClick: reload },
        { label: 'View in 3D', onClick: openFallback, secondary: true },
      ],
    });
  }, { once: true });
  scene.addEventListener('arReady', () => showHint('Point your camera at the ticket'), { once: true });
  scene.systems['mindar-image-system'].start();
}

async function openFallback() {
  if (scene?.dataset.mode !== 'fallback') {
    showStart();
    try {
      await prepare('fallback');
    } catch {
      showLoadFailed();
      return;
    }
  }
  showXr();
  showHint('Drag to look around');
}

async function boot() {
  const support = detectSupport(readEnvironment());
  if (support.mode === 'none') {
    showMessage(MESSAGES.noWebGL);
    return;
  }
  setStartMode(support.mode, support.reason);
  document.getElementById('start-ar').addEventListener('click', startAr);
  document.getElementById('view-3d').addEventListener('click', openFallback);
  document.getElementById('view-3d-link').addEventListener('click', openFallback);

  try {
    setProgress('libs', 0);
    await loadLibraries((loaded, total) => setProgress('libs', loaded / total));
    registerDragOrbit(window.AFRAME);
    registerTrack(window.AFRAME);
    await prepare(support.mode === 'ar' ? 'ar' : 'fallback');
  } catch (error) {
    console.error(error);
    showLoadFailed();
  }
}

if (new URLSearchParams(location.search).has('debug')) {
  window.__endless = { loadLibraries, get scene() { return scene; } };
}

boot();
