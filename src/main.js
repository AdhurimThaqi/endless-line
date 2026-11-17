// Boot: feature detection → load libraries → build the scene → wait for the user's tap.
import { assetUrl } from './asset-urls.js';
import { registerDragOrbit } from './components/drag-orbit.js';
import { registerEraMood } from './components/era-mood.js';
import { registerTrack } from './components/track.js';
import { registerTrainConsist } from './components/train-consist.js';
import { eras } from './content.js';
import { detectSupport, readEnvironment } from './detect.js';
import { loadLibraries } from './load-libs.js';
import { buildScene, destroyScene } from './scene/build-scene.js';
import { createEraState } from './state.js';
import { createTimeline } from './ui/timeline.js';
import { createTrainLabels } from './ui/train-labels.js';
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
const MODELS = eras.map((era) => assetUrl(era.model));
const MOODS = eras.map((era) => era.mood.saturation);
const container = document.getElementById('xr');
let scene = null;

const state = createEraState(eras.length);
const timeline = createTimeline({ eras, state });
const labels = createTrainLabels({ root: document.getElementById('train-labels'), eras });

const trainOf = (s) => s?.querySelector('#train')?.components['train-consist'];

// One era change → train length + colour mood. (F5 adds the sound here.)
state.onChange(({ index }) => {
  if (!scene) return;
  const { saturation, light } = eras[index].mood;
  scene.setAttribute('era-mood', { saturation, light });
  trainOf(scene)?.setLength(index + 1); // era n = eras 0 … n coupled
});

/** Hooks the timeline's status line to the train of a freshly built scene. */
function watchTrain(s) {
  const train = s.querySelector('#train');
  train.addEventListener('era-loading', () => timeline.setStatus('Loading train…'));
  train.addEventListener('era-shown', () => timeline.setStatus(null));
  train.addEventListener('era-error', () => timeline.setStatus("Couldn't load this train"));
}

/** Option 2: once the first train is on screen, fetch the other eras quietly in the background. */
function preloadOtherTrains() {
  trainOf(scene)?.preloadAll();
}

const reload = () => location.reload();

function showLoadFailed() {
  showMessage({ ...MESSAGES.loadFailed, actions: [{ label: 'Reload', onClick: reload }] });
}

/** Builds a scene for `mode` and drives the loading bar while the first train downloads. */
async function prepare(mode) {
  timeline.stop(); // the new scene is built for the current era; Play must not move on meanwhile
  labels.detach();
  destroyScene(scene);
  scene = null;
  setReady(false);
  setProgress('train', 0);
  scene = await buildScene({
    container,
    mode,
    models: MODELS,
    moods: MOODS,
    era: state.index, // eras 0 … current load before Start; the others are preloaded later
    mood: eras[state.index].mood,
    targetUrl: mode === 'ar' ? assetUrl(TARGET) : undefined,
    onProgress: (fraction) => setProgress('train', fraction),
  });
  watchTrain(scene);
  labels.attach(scene);
  setReady(true);
}

function startAr() {
  showXr();
  timeline.show();
  showHint('Starting camera…');
  // Don't compete with the camera start-up: preload once the ticket has been found.
  const target = scene.querySelector('[mindar-image-target]');
  target?.addEventListener('targetFound', preloadOtherTrains, { once: true });
  // Year labels only while the ticket is tracked (otherwise they'd float over the camera image).
  labels.setTracking(false);
  target?.addEventListener('targetFound', () => labels.setTracking(true));
  target?.addEventListener('targetLost', () => labels.setTracking(false));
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
  timeline.show();
  labels.setTracking(true);
  showHint('Drag to look around');
  preloadOtherTrains();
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
    registerTrainConsist(window.AFRAME);
    registerEraMood(window.AFRAME);
    await prepare(support.mode === 'ar' ? 'ar' : 'fallback');
  } catch (error) {
    console.error(error);
    showLoadFailed();
  }
}

if (new URLSearchParams(location.search).has('debug')) {
  window.__endless = { loadLibraries, state, get scene() { return scene; } };
}

boot();
