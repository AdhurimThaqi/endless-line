// Boot: feature detection → load libraries → build the scene → wait for the user's tap.
import { assetUrl } from './asset-urls.js';
import { registerDragOrbit } from './components/drag-orbit.js';
import { registerEraMood } from './components/era-mood.js';
import { WEATHERS, registerWeather } from './components/weather.js';
import { registerTrack } from './components/track.js';
import { registerTrackScenery } from './components/track-scenery.js';
import { registerEraTrain } from './components/era-train.js';
import { eras, sourceUrl } from './content.js';
import { detectSupport, readEnvironment } from './detect.js';
import { loadLibraries } from './load-libs.js';
import { buildScene, destroyScene } from './scene/build-scene.js';
import { createEraState } from './state.js';
import { createInfoCard } from './ui/info-card.js';
import { createLandmarkPin } from './ui/landmark-pin.js';
import { createInspectView } from './inspect/inspect-view.js';
import { createTrainTag } from './ui/train-tag.js';
import { isTap } from './inspect/view-limits.js';
import { createTimeline } from './ui/timeline.js';
import { createVoiceCaption } from './ui/voice-caption.js';
import { createTrackingHint, HINTS } from './ui/tracking-hint.js';
import { createScanGuide } from './ui/scan-guide.js';
import { guardTracker, readKeepShare } from './ar/track-guard.js';
import { readTrackingFilter } from './tracking-filter.js';
import { readTrainScale } from './train-scale.js';
import { TARGET } from './target-choice.js';
import { createCameraZoom, focusPoint } from './ar/camera-zoom.js';
import { watchCameraShape } from './ar/camera-shape.js';
import { createSound } from './audio/sound.js';
import { createSceneAudio } from './audio/scene-audio.js';
import { wantsBuildUp } from './build-up.js';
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
const MODELS = eras.map((era) => assetUrl(era.model));
const MOODS = eras.map((era) => era.mood.saturation);
const TONES = eras.map((era) => era.mood.tone);
const SCENERY = assetUrl('scenery/scenery.glb');
const container = document.getElementById('xr');
let scene = null;
let cameraShape = null; // AR only: restarts MindAR when the phone is turned

const state = createEraState(eras.length);
// F5 sound: one manager; what plays is driven by the train and the cars (src/audio/).
const sound = createSound();
const voiceCaption = createVoiceCaption(document.getElementById('voice-caption'));
const sceneAudio = createSceneAudio({
  sound,
  getScene: () => scene,
  era: () => state.index,
  isQuiet: () => inspect.isOpen || card.isOpen,
  onVoice: (name, seconds) => voiceCaption.show(name, seconds),
});
const timeline = createTimeline({ eras, state });
// AR onboarding: while the target isn't found, the scan guide shows what to point at.
const scanGuide = createScanGuide({
  root: document.getElementById('scan-guide'),
  preview: TARGET.preview,
  label: TARGET.label,
});
// UX concept, AR: Scan (scan guide only) → Travel in time (timeline) → back to Scan when the
// ticket has been lost for over 1 s. The timeline only shows while there is a train to control.
const trackingHint = createTrackingHint({
  show: (text) => {
    sound.setPresent(!text); // quiet while the ticket is lost
    if (text) {
      sceneAudio.cancel(); // no announcement for a train nobody sees
      showHint(null);
      scanGuide.show(text === HINTS.lost ? 'lost' : 'searching');
      timeline.stop(); // nobody sees the train now
      timeline.hide();
    } else {
      scanGuide.hide();
      if (!inspect.isOpen) {
        timeline.show();
        offerWeatherTip();
      }
    }
  },
});
const DEBUG = new URLSearchParams(location.search).has('debug');
const card = createInfoCard({
  eras,
  state,
  sourceUrl,
  // Inspect opens once the card's history entry is gone, so it can push its own.
  onLookCloser: () => afterCardBack(() => inspect.open()),
  // The train waits while its card is read; Play stops too, so the era stays put.
  onToggle: (open) => {
    trainOf(scene)?.setPaused(open);
    if (open) timeline.stop();
    cardHistory(open);
    // 3D view: the island moves up into the space above the card, so the train stays in sight.
    // (Not in AR, where the picture has to stay on the camera image.)
    const sheet = document.getElementById('info-card');
    container.style.setProperty('--reading-shift', `${-Math.round(sheet.offsetHeight / 2)}px`);
    container.classList.toggle('is-reading', open);
    hud.classList.toggle('is-reading', open); // the hint steps aside
  },
});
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

// Mute: remembered on this device. aria-pressed = sound on.
const soundButton = document.getElementById('sound-toggle');
const showMute = (muted) => {
  soundButton.setAttribute('aria-pressed', String(!muted));
  soundButton.classList.toggle('is-muted', muted);
};
showMute(sound.muted);
sound.onMuteChange(showMute);
soundButton.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
});

// Weather and sound sit top right (#scene-controls) and come and go with the timeline: hidden
// while scanning for the ticket and in inspect mode, like the timeline itself.
const sceneControls = document.getElementById('scene-controls');
const timelineRoot = document.getElementById('timeline');
function followTimeline() {
  const shown = !timelineRoot.hidden && !timelineRoot.classList.contains('is-leaving');
  sceneControls.hidden = !shown;
  hud.classList.toggle('has-controls', shown);
  if (!shown) {
    weatherMenu.hidden = true;
    hud.classList.remove('has-menu');
    weatherButton.setAttribute('aria-expanded', 'false');
    hideWeatherTip();
  }
}
new MutationObserver(followTimeline).observe(timelineRoot, { attributes: true, attributeFilter: ['hidden', 'class'] });

// Weather (15.12.2026): a small menu below the button; the button shows the current weather.
let weather = WEATHERS.includes(new URLSearchParams(location.search).get('weather')) ? new URLSearchParams(location.search).get('weather') : 'clear';
const weatherButton = document.getElementById('weather-toggle');
const weatherMenu = document.getElementById('weather-menu');
const weatherOptions = [...weatherMenu.querySelectorAll('[data-weather]')];
const WEATHER_NAMES = { clear: 'Clear', rain: 'Rain', snow: 'Snow', fog: 'Fog' };
function showWeather() {
  weatherButton.dataset.weather = weather;
  weatherButton.setAttribute('aria-label', `Weather: ${WEATHER_NAMES[weather]}`);
  for (const option of weatherOptions) {
    const on = option.dataset.weather === weather;
    option.setAttribute('aria-checked', String(on));
    option.tabIndex = on ? 0 : -1;
  }
}
// Phone test 15.12.2026: nobody found the weather. The button pulses and, once a visit, a tip
// points at it a few seconds after the scene appears, until the menu has been opened once.
const weatherTip = document.getElementById('weather-tip');
const WEATHER_SEEN = 'endless-line.weather-seen';
const weatherSeen = () => {
  try {
    return localStorage.getItem(WEATHER_SEEN) === '1';
  } catch {
    return false;
  }
};
let weatherTipTimer = 0;
if (!weatherSeen()) weatherButton.classList.add('is-new');
function hideWeatherTip() {
  clearTimeout(weatherTipTimer);
  weatherTip.hidden = true;
  hud.classList.remove('has-tip');
}
function offerWeatherTip() {
  if (weatherSeen() || weatherTip.dataset.shown) return;
  clearTimeout(weatherTipTimer);
  weatherTipTimer = setTimeout(() => {
    if (!timeline.isShown || inspect.isOpen || !weatherMenu.hidden) return;
    weatherTip.dataset.shown = '1';
    weatherTip.hidden = false;
    hud.classList.add('has-tip');
    weatherTipTimer = setTimeout(hideWeatherTip, 10000);
  }, 4000);
}
weatherTip.addEventListener('click', () => setWeatherMenu(true));
function setWeatherMenu(open) {
  if (open) {
    hideWeatherTip();
    weatherButton.classList.remove('is-new');
    try {
      localStorage.setItem(WEATHER_SEEN, '1');
    } catch {
      // private mode: the tip may come again next visit
    }
  }
  weatherMenu.hidden = !open;
  hud.classList.toggle('has-menu', open);
  weatherButton.setAttribute('aria-expanded', String(open));
  if (open) weatherOptions.find((o) => o.dataset.weather === weather)?.focus();
}
function setWeather(mode) {
  weather = mode;
  showWeather();
  scene?.setAttribute('weather', 'mode', mode);
  sound.setWeather(mode);
}
showWeather();
sound.setWeather(weather);
weatherButton.addEventListener('click', () => setWeatherMenu(weatherMenu.hidden));
weatherOptions.forEach((option, i) => {
  option.addEventListener('click', () => {
    sound.unlock();
    setWeather(option.dataset.weather);
    setWeatherMenu(false);
    weatherButton.focus();
  });
  option.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      weatherOptions[(i + step + weatherOptions.length) % weatherOptions.length].focus();
    }
  });
});
document.addEventListener('pointerdown', (event) => {
  if (!weatherMenu.hidden && !weatherMenu.contains(event.target) && !weatherButton.contains(event.target)) setWeatherMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !weatherMenu.hidden) {
    setWeatherMenu(false);
    weatherButton.focus();
  }
});

// Back gesture (Android) while the card is open closes the card. Before, it left the app,
// leaving the camera and the island behind (phone test 13.12.2026). Inside inspect mode the card
// pushes nothing: inspect's own entry closes the card first (beforeBack above).
let cardEntry = false;
let ignoreCardPop = false;
let pendingAfterBack = null;
function cardHistory(open) {
  if (open && !inspect.isOpen && !cardEntry) {
    history.pushState({ card: true }, '');
    cardEntry = true;
  } else if (!open && cardEntry) {
    cardEntry = false;
    ignoreCardPop = true;
    history.back();
  }
}
function afterCardBack(next) {
  if (ignoreCardPop) pendingAfterBack = next;
  else next();
}
window.addEventListener('popstate', () => {
  if (ignoreCardPop) {
    ignoreCardPop = false;
    const next = pendingAfterBack;
    pendingAfterBack = null;
    next?.();
    return;
  }
  if (cardEntry && card.isOpen) {
    cardEntry = false; // the entry is already gone
    card.close();
  }
});

// The current era's landmark pin: tap for a fact. Not while something else is in front.
createLandmarkPin({
  getScene: () => scene,
  era: () => state.index,
  blocked: () => card.isOpen || inspect.isOpen || Boolean(scanGuide.state) || hud.hidden,
}).start();

const trainTag = createTrainTag({
  getScene: () => scene,
  blocked: () => card.isOpen || inspect.isOpen || Boolean(scanGuide.state) || hud.hidden || document.getElementById('timeline').hidden,
  onTap: () => inspect.open(),
});
trainTag.start();

inspect.onOpen(() => {
  trainTag.done();
  sound.stopEffects();
  sceneAudio.cancel(); // also hides a voice's caption
  timeline.stop();
  timeline.hide();
  hud.classList.add('is-inspecting'); // the hint steps aside
});
inspect.onClose(() => {
  hud.classList.remove('is-inspecting');
  if (scene?.dataset.mode === 'ar') rescan();
  else if (scene && !scanGuide.state) {
    timeline.show();
    offerWeatherTip();
  }
  cameraShape?.check(); // the phone may have been turned while inspecting
});

/**
 * AR, back from inspect (demo day 16.12.2026): the island stayed on screen at its old place.
 * Back to Scan instead: MindAR forgets the ticket, the island hides, the scan guide shows, and
 * the island returns when the ticket is found again.
 */
function rescan() {
  const controller = scene.systems['mindar-image-system']?.controller;
  for (const state of controller?.trackingStates ?? []) {
    Object.assign(state, { showing: false, isTracking: false, currentModelViewTransform: null, trackCount: 0, trackMiss: 0 });
    state.filter?.reset?.();
  }
  const target = scene.querySelector('[mindar-image-target]');
  if (target) target.object3D.visible = false; // MindAR emits targetFound again when it sees it
  trackingHint.ready();
}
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
    if (hitsTrain(s, event)) {
      tapRipple(event.clientX, event.clientY);
      navigator.vibrate?.(8); // a light tick on Android; iPhone ignores it
      inspect.open();
    } else if (s.dataset.mode === 'ar') focusHere(s, event);
  });
}

/** A short ripple where the train was tapped (ui.css .tap-ripple). */
function tapRipple(x, y) {
  const ripple = document.createElement('span');
  ripple.className = 'tap-ripple';
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  hud.append(ripple);
  setTimeout(() => ripple.remove(), 800);
}

/** AR: tap to focus the camera there, like the camera app. */
function focusHere(s, event) {
  const video = s.systems['mindar-image-system']?.video;
  if (!zoom?.focusAt(focusPoint(event.clientX, event.clientY, video?.getBoundingClientRect()))) return;
  const ring = document.getElementById('focus-ring');
  ring.hidden = true;
  ring.style.left = `${event.clientX}px`;
  ring.style.top = `${event.clientY}px`;
  void ring.offsetWidth; // restart the animation
  ring.hidden = false;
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

// One era change → train, colour mood and island.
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

/** First reveal of a scene: the island builds itself up (src/components/track-scenery.js). */
let builtUp = null; // the scene that already had it
function buildUp() {
  if (!scene || builtUp === scene) return;
  builtUp = scene;
  const env = { webdriver: navigator.webdriver, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
  if (!wantsBuildUp(location.search, env)) return;
  scene.querySelector('#scenery')?.components['track-scenery']?.buildUp();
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
  sound.setPresent(false); // leaving AR or the 3D view: everything fades out
  sound.stopEffects(0.3);
  sceneAudio.cancel();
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
    targetUrl: mode === 'ar' ? assetUrl(TARGET.mind) : undefined,
    trackingFilter: readTrackingFilter(location.search),
    trainScale: readTrainScale(location.search),
    weather,
    onProgress: (fraction) => setProgress('train', fraction),
  });
  watchTrain(scene);
  watchTaps(scene);
  scene.addEventListener('weather-thunder', () => sound.thunder());
  setReady(true);
}

// AR camera: keeps the camera focusing and focuses where tapped (src/ar/camera-zoom.js).
// Pinch to zoom was removed after the phone test of 13.12.2026; the camera stays at 1×.
let zoom = null;

function setUpZoom() {
  zoom = createCameraZoom({ surface: scene.canvas, enabled: () => false, pinch: false });
}


function startAr() {
  sound.unlock(); // in the tap itself: browsers only allow audio after a user gesture
  sceneAudio.start();
  showXr();
  showHint('Starting camera…');
  // Don't compete with the camera start-up: preload once the ticket has been found.
  const target = scene.querySelector('[mindar-image-target]');
  target?.addEventListener('targetFound', preloadOtherTrains, { once: true });
  target?.addEventListener('targetFound', buildUp, { once: true });
  target?.addEventListener('targetFound', () => trackingHint.found());
  target?.addEventListener('targetLost', () => trackingHint.lost());
  setUpZoom();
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
    // Lose the target when too few of its points match (not MindAR's fixed 4): src/ar/track-guard.js
    guardTracker(scene.systems['mindar-image-system'].controller, {
      onPoints: DEBUG ? showPoints : undefined,
      zoom: () => (zoom ? zoom.value / zoom.range.min : 1), // steadier when zoomed in
      keepShare: readKeepShare(location.search),
    });
    // A new camera stream each (re)start: ask it for focus and the zoom again.
    zoom.attach(scene.systems['mindar-image-system'].video?.srcObject?.getVideoTracks?.()[0]);
  });
  cameraShape = watchCameraShape({
    scene,
    canRestart: () => !inspect.isOpen, // inspect holds MindAR paused; checked again on close
    onRestart: () => {
      trackingHint.stop();
      scanGuide.hide();
      timeline.hide({ animate: false }); // back to Scan once the camera runs again
      showHint('Starting camera…');
      // Hide the island until the new tracker finds the ticket (MindAR then emits targetFound).
      if (target) target.object3D.visible = false;
    },
  });
  scene.systems['mindar-image-system'].start();
}

async function openFallback() {
  sound.unlock(); // in the tap itself (before any await)
  trackingHint.stop();
  scanGuide.hide();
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
  offerWeatherTip();
  showHint('Drag to look around');
  buildUp();
  sound.setPresent(true);
  sceneAudio.start();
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
    registerWeather(window.AFRAME);
    await prepare(support.mode === 'ar' ? 'ar' : 'fallback');
    sound.preload(); // fetched now, played once the user has tapped
  } catch (error) {
    console.error(error);
    showLoadFailed();
  }
}

/** ?debug: how many target points match right now, and how many are needed to keep tracking. */
let pointsReadout = null;
function showPoints(matched, needed) {
  if (!pointsReadout) {
    pointsReadout = document.createElement('p');
    pointsReadout.className = 'debug-points';
    document.getElementById('hud').append(pointsReadout);
  }
  pointsReadout.textContent = `points ${matched} / ${needed}`;
}

if (DEBUG) {
  window.__endless = { loadLibraries, state, card, inspect, scanGuide, sound, get zoom() { return zoom; }, get scene() { return scene; } };
}

boot();
