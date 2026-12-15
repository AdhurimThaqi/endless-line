// Builds the <a-scene> for one of two modes. The content (track + train) is the same in both;
// only the frame around it differs.
//   ar       – MindAR image tracking, camera starts later via startAr()
//   fallback – fixed camera, dark background, drag to orbit (no camera permission)

import { DEFAULT_TRAIN_SCALE } from '../train-scale.js';

/**
 * AR: the island is drawn this much bigger than the ticket (ticket width = 1), so it covers the
 * whole card, its corners included, with a margin for tracking jitter: no paper edge shows.
 * The island's rounded corners only cover the card's corners from 1.08 on.
 */
export const AR_COVER = 1.12;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/** The shared content (∞ track, scenery, train), built Y-up with the ticket lying in the XZ plane. */
function buildContent({ scenery, era, trainScale }) {
  const children = [
    el('a-entity', { id: 'track', 'infinity-track': `trainScale: ${trainScale}` }),
    el('a-entity', { id: 'scenery', 'track-scenery': `src: ${scenery}; era: ${era}; trainScale: ${trainScale}` }),
    // The train; era-train is set once the scene is attached (see buildScene).
    el('a-entity', { id: 'train', class: 'train' }),
  ];
  return el('a-entity', { id: 'content' }, children);
}

/**
 * Creates the scene inside `container` and resolves once it and the first train have loaded.
 * @param {{ container: HTMLElement, mode: 'ar' | 'fallback', models: string[], moods: number[], tones: number[],
 *           scenery: string, era?: number, mood: { saturation: number, tone: number, light: string },
 *           targetUrl?: string, trackingFilter?: string, trainScale?: number,
 *           onProgress?: (fraction: number | null) => void }} options
 *   era: current era; its train is the one loaded first, and the island is shown as in that era.
 * @returns {Promise<HTMLElement>} the <a-scene>
 */
export function buildScene({
  container, mode, models, moods, tones = [], scenery, era = 0, mood, targetUrl, trackingFilter = '',
  trainScale = DEFAULT_TRAIN_SCALE, onProgress = () => {}, weather = 'clear',
}) {
  const trainUrl = models[era];
  // Only for the loading bar's progress events. era-train reads the same file from three.js's
  // cache (A-Frame turns it on), so it is downloaded once.
  const trainAsset = el('a-asset-item', { id: 'train-model', src: trainUrl });
  // Long timeout: the loading screen should wait for the real model, not give up after 3 s.
  const assets = el('a-assets', { timeout: '60000' }, [trainAsset]);
  const lights = [
    el('a-entity', { light: 'type: ambient; intensity: 0.9; color: #ffffff' }),
    // Its colour follows the era (era-mood).
    el('a-entity', {
      light: `type: directional; intensity: 1.6; color: ${mood.light}`,
      position: '0.5 1.5 1',
      'data-mood-light': '',
    }),
  ];

  const scene = el('a-scene', {
    embedded: '',
    renderer: 'antialias: true; colorManagement: true',
    'xr-mode-ui': 'enabled: false', // A-Frame 1.6 name; the old 'vr-mode-ui' no longer hides the VR button
    'device-orientation-permission-ui': 'enabled: false',
    'loading-screen': 'enabled: false',
    'data-mode': mode,
    'era-mood': `saturation: ${mood.saturation}; tone: ${mood.tone ?? 1}; light: ${mood.light}`,
    weather: `mode: ${weather}`,
  });

  if (mode === 'ar') {
    scene.setAttribute(
      'mindar-image',
      [`imageTargetSrc: ${targetUrl}; autoStart: false; uiLoading: no; uiScanning: no; uiError: no`, trackingFilter]
        .filter(Boolean)
        .join('; '),
    );
    const content = buildContent({ scenery, era, trainScale });
    // MindAR's target lies in the XY plane facing the camera; tip our Y-up content onto it.
    content.setAttribute('rotation', '90 0 0');
    // Bigger than the card, so the island hides it.
    const cover = el('a-entity', { id: 'ticket-cover', scale: `${AR_COVER} ${AR_COVER} ${AR_COVER}` }, [content]);
    scene.append(
      assets,
      el('a-camera', { position: '0 0 0', 'look-controls': 'enabled: false', 'wasd-controls': 'enabled: false' }),
      ...lights,
      el('a-entity', { 'mindar-image-target': 'targetIndex: 0' }, [cover]),
    );
  } else {
    scene.setAttribute('background', 'color: #0f1420');
    const content = buildContent({ scenery, era, trainScale });
    content.setAttribute('drag-orbit', 'yaw: -25; tilt: 0');
    scene.append(
      assets,
      el('a-entity', {
        camera: '',
        position: '0 0.55 1.15',
        rotation: '-25 0 0',
        'look-controls': 'enabled: false',
        'wasd-controls': 'enabled: false',
      }),
      ...lights,
      content,
    );
  }

  const train = scene.querySelector('#train');
  const fail = () => new Error(`Could not load ${trainUrl}`);

  // The scene's `loaded` fires before gltf-model has parsed the GLB, so wait for both.
  const sceneLoaded = new Promise((resolve) => scene.addEventListener('loaded', resolve, { once: true }));
  const trainLoaded = new Promise((resolve, reject) => {
    train.addEventListener('model-loaded', resolve, { once: true });
    train.addEventListener('model-error', () => reject(fail()), { once: true });
    trainAsset.addEventListener('error', () => reject(fail()), { once: true });
  });
  trainAsset.addEventListener('progress', (event) => {
    const { loadedBytes, totalBytes } = event.detail;
    onProgress(totalBytes > 0 ? loadedBytes / totalBytes : null);
  });

  container.append(scene);
  train.setAttribute('era-train', { models, moods, tones, era, scale: trainScale });
  return Promise.all([sceneLoaded, trainLoaded]).then(() => scene);
}

/** Stops MindAR safely and removes the scene. */
export function destroyScene(scene) {
  if (!scene) return;
  const system = scene.systems?.['mindar-image-system'];
  if (system) {
    try {
      system.stop();
    } catch {
      // stop() throws when the camera never started (e.g. permission denied).
    }
    system.video?.remove();
    // MindAR calls stop() again when its component is removed; make that a no-op.
    system.stop = () => {};
  }
  scene.remove();
}
