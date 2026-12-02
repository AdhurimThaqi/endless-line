// Boot: feature detection → load libraries → build the scene → wait for the user's tap.
import { assetUrl } from './asset-urls.js';
import { registerDragOrbit } from './components/drag-orbit.js';
import { registerEraMood } from './components/era-mood.js';
import { registerTrack } from './components/track.js';
import { registerTrackScenery } from './components/track-scenery.js';
import { registerEraTrain } from './components/era-train.js';
import { eras, sourceUrl } from './content.js';
import { detectSupport, readEnvironment } from './detect.js';
import { loadLibraries } from './load-libs.js';
import { buildScene, destroyScene } from './scene/build-scene.js';
import { createEraState } from './state.js';
import { createInfoCard } from './ui/info-card.js';
import { createInspectView } from './inspect/inspect-view.js';
import { isTap } from './inspect/view-limits.js';
import { createTimeline } from './ui/timeline.js';
import { createTrackingHint } from './ui/tracking-hint.js';
import { readTrackingFilter } from './tracking-filter.js';
import { readTrainScale } from './train-scale.js';
import { watchCameraShape } from './ar/camera-shape.js';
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

// The printed ticket card (the area inside the dashed line on "Endless Line - A4.pdf").
// ticket.png is the source image; ticket.mind was compiled from it with MindAR 1.2.5.
const TARGET = 'targets/ticket.mind';
const MODELS = eras.map((era) => assetUrl(era.model));
const MOODS = eras.map((era) => era.mood.saturation);
const TONES = eras.map((era) => era.mood.tone);
const SCENERY = assetUrl('scenery/scenery.glb');
const container = document.getElementById('xr');
let scene = null;
let cameraShape = null; // AR only: restarts MindAR when the phone is turned

const state = createEraState(eras.length);
const timeline = createTimeline({ eras, state });
const trackingHint = createTrackingHint({ show: showHint });
const card = createInfoCard({ eras, state, sourceUrl, onLookCloser: () => inspect.open() });
const inspect = createInspectView({
  getScene: () => scene,
  getModel: () => trainOf(scene)?.currentModel() ?? null,
  eraOf: () => trainOf(scene)?.current ?? null,
  eras,
  // Back gesture: the card on top closes first (like Escape).
  beforeBack: () => {
    if (!card.isOpen) return false;
    card.close();
    return true;
  },
});
const hud = document.getElementById('hud');
inspect.onOpen(() => {
  timeline.stop();
  timeline.hide();
  hud.classList.add('is-inspecting'); // hint and legal link step aside
});
inspect.onClose(() => {
  hud.classList.remove('is-inspecting');
  if (scene) timeline.show();
  cameraShape?.check(); // the phone may have been turned while inspecting
});
document.getElementById('inspect-info').addEventListener('click', () => card.open());

// One Escape handler for the whole HUD: the topmost layer closes first.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (card.isOpen) card.close();
  else if (inspect.isOpen) inspect.close();
});

const trainOf = (s) => s?.querySelector('#train')?.components['era-train'];

/** A tap (not a drag) on the train opens inspect mode. */
function watchTaps(s) {
  const canvas = s.canvas;
  let down = null;
  canvas.addEventListener('pointerdown', (event) => {
    down = event.isPrimary ? { x: event.clientX, y: event.clientY, t: event.timeStamp } : null;
  });
  canvas.addEventListener('pointerup', (event) => {
    const up = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    if (!down || !isTap(down, up) || inspect.isOpen || card.isOpen) return;
    down = null;
    if (hitsTrain(s, event)) inspect.open();
  });
}

function hitsTrain(s, event) {
  const train = trainOf(s);
  if (!train?.currentModel()) return false;
  // A lost ticket hides the content but keeps its last pose: a hidden train can't be tapped.
  for (let node = train.el.object3D; node; node = node.parent) if (!node.visible) return false;
  const { THREE } = window.AFRAME;
  const rect = s.canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, s.camera);
  return raycaster.intersectObject(train.hitBox, false).length > 0;
}

// One era change → train, colour mood and island. (F5 adds the sound here.)
state.onChange(({ index }) => {
  if (!scene) return;
  const { saturation, tone, light } = eras[index].mood;
  scene.setAttribute('era-mood', { saturation, tone, light });
  scene.querySelector('#scenery')?.setAttribute('track-scenery', 'era', index);
  trainOf(scene)?.show(index).catch(() => {}); // failures are reported as 'era-error'
});

/** Hooks the timeline's status line to the train of a freshly built scene. */
function watchTrain(s) {
  const train = s.querySelector('#train');
  train.addEventListener('era-loading', () => timeline.setStatus('Loading train…'));
  train.addEventListener('era-shown', () => {
    timeline.setStatus(null);
    inspect.refresh();
  });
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
  card.close();
  inspect.close();
  destroyScene(scene);
  scene = null;
  setReady(false);
  setProgress('train', 0);
  scene = await buildScene({
    container,
    mode,
    models: MODELS,
    moods: MOODS,
    tones: TONES,
    scenery: SCENERY,
    era: state.index, // the current era loads before Start; the others are preloaded later
    mood: eras[state.index].mood,
    targetUrl: mode === 'ar' ? assetUrl(TARGET) : undefined,
    trackingFilter: readTrackingFilter(location.search),
    trainScale: readTrainScale(location.search),
    onProgress: (fraction) => setProgress('train', fraction),
  });
  watchTrain(scene);
  watchTaps(scene);
  setReady(true);
}

function startAr() {
  showXr();
  timeline.show();
  showHint('Starting camera…');
  // Don't compete with the camera start-up: preload once the ticket has been found.
  const target = scene.querySelector('[mindar-image-target]');
  target?.addEventListener('targetFound', preloadOtherTrains, { once: true });
  target?.addEventListener('targetFound', () => trackingHint.found());
  target?.addEventListener('targetLost', () => trackingHint.lost());
  scene.addEventListener('arError', () => {
    showMessage({
      ...MESSAGES.cameraBlocked,
      actions: [
        { label: 'Try again', onClick: reload },
        { label: 'View in 3D', onClick: openFallback, secondary: true },
      ],
    });
  }, { once: true });
  scene.addEventListener('arReady', () => {
    // Also after a restart: the old tracker's last frame can mark the ticket found after
    // stop(), and MindAR only emits targetFound on a change, so start from "not found".
    // arReady comes just before the new tracker processes its first frame.
    if (target) target.object3D.visible = false;
    trackingHint.ready();
  });
  cameraShape = watchCameraShape({
    scene,
    canRestart: () => !inspect.isOpen, // inspect holds MindAR paused; checked again on close
    onRestart: () => {
      trackingHint.stop();
      showHint('Starting camera…');
      // Hide the island until the new tracker finds the ticket (MindAR then emits targetFound).
      if (target) target.object3D.visible = false;
    },
  });
  scene.systems['mindar-image-system'].start();
}

async function openFallback() {
  trackingHint.stop();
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
    registerTrackScenery(window.AFRAME);
    registerEraTrain(window.AFRAME);
    registerEraMood(window.AFRAME);
    await prepare(support.mode === 'ar' ? 'ar' : 'fallback');
  } catch (error) {
    console.error(error);
    showLoadFailed();
  }
}

if (new URLSearchParams(location.search).has('debug')) {
  window.__endless = { loadLibraries, state, card, inspect, get scene() { return scene; } };
}

boot();
