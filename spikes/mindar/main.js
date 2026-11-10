// Spike: MindAR tracking test page (card, track, train and a measurement overlay).
// Optional filter tuning via the URL, e.g. ./?minCF=0.0001&beta=0.001 (MindAR's defaults when omitted).

import { assetUrl } from '../../src/asset-urls.js';
import { registerTrack } from '../../src/components/track.js';
import { loadLibraries } from '../../src/load-libs.js';
import { createHud, viewingAngle } from '../shared/hud.js';

const params = new URLSearchParams(location.search);
const filters = ['minCF:filterMinCF', 'beta:filterBeta', 'miss:missTolerance', 'warmup:warmupTolerance']
  .map((pair) => pair.split(':'))
  .filter(([query]) => params.has(query))
  .map(([query, option]) => `${option}: ${Number(params.get(query))}`);

const hud = createHud({
  title: `MindAR 1.2.5${filters.length ? ' · tuned' : ''}`,
  footer: filters.length ? filters.join(' · ') : 'MindAR default filters',
});

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

await loadLibraries();
const { AFRAME } = window;
const { THREE } = AFRAME;
registerTrack(AFRAME);

AFRAME.registerComponent('spike-angle', {
  init() {
    this.tracking = false;
    this.el.addEventListener('targetFound', () => {
      this.tracking = true;
      hud.found();
    });
    this.el.addEventListener('targetLost', () => {
      this.tracking = false;
      hud.lost();
    });
  },
  tick() {
    if (this.tracking) hud.angle(viewingAngle(THREE, this.el.object3D, this.el.sceneEl.camera));
  },
});

const scene = el('a-scene', {
  'mindar-image': [
    `imageTargetSrc: ${assetUrl('targets/placeholder.mind')}`,
    'uiScanning: no',
    'uiLoading: no',
    ...filters,
  ].join('; '),
  renderer: 'colorManagement: true',
  'vr-mode-ui': 'enabled: false',
  'device-orientation-permission-ui': 'enabled: false',
}, [
  el('a-camera', { position: '0 0 0', 'look-controls': 'enabled: false' }),
  el('a-entity', { light: 'type: ambient; intensity: 0.9' }),
  el('a-entity', { light: 'type: directional; intensity: 1.6; color: #fff4e6', position: '0.5 1.5 1' }),
  el('a-entity', { 'mindar-image-target': 'targetIndex: 0', 'spike-angle': '' }, [
    el('a-entity', { rotation: '90 0 0' }, [
      el('a-entity', { id: 'track', 'infinity-track': '' }),
      el('a-entity', {
        'gltf-model': assetUrl('trains/steam.glb'),
        scale: '0.2 0.2 0.2',
        'follow-track': 'track: #track',
      }),
    ]),
  ]),
]);
scene.addEventListener('arReady', () => hud.cameraReady(), { once: true });
document.body.append(scene);
