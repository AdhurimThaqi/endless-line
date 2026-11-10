// Measurement overlay for the MindAR tracking test page.
//
// Shows live:
//   - tracking state (searching / tracking / lost)
//   - viewing angle: 0° = looking straight down at the card, 90° = looking along its surface
//   - steepest angle at which the card was still tracked, and the angle at the last loss
//   - time from camera start to first detection, and the number of losses
// "Reset" clears the numbers between test runs.

const STYLE = `
  .hud{position:fixed;left:8px;right:8px;top:8px;z-index:20;font:14px/1.35 system-ui,sans-serif;color:#fff;
    background:rgba(15,20,32,.82);border-radius:10px;padding:8px 10px;pointer-events:auto}
  .hud h1{font-size:14px;margin:0 0 4px;display:flex;justify-content:space-between;gap:8px;align-items:center}
  .hud dl{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin:0}
  .hud dt{opacity:.7}.hud dd{margin:0;font-variant-numeric:tabular-nums}
  .hud .state{font-weight:700}.hud .ok{color:#7ee787}.hud .bad{color:#ff7b72}
  .hud button{font:inherit;border:0;border-radius:6px;padding:4px 10px;background:#d52b1e;color:#fff}
  .hud nav{margin-top:6px;display:flex;gap:10px;flex-wrap:wrap}.hud a{color:#9ecbff}
  .hud .fine{font-size:11px;opacity:.65;margin-top:6px}
`;

export function createHud({ title, links = [], footer = '' }) {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);

  const root = document.createElement('div');
  root.className = 'hud';
  root.innerHTML = `
    <h1><span>${title}</span><button type="button">Reset</button></h1>
    <dl>
      <dt>State</dt><dd class="state">starting camera…</dd>
      <dt>Viewing angle</dt><dd data-k="angle">–</dd>
      <dt>Steepest tracked</dt><dd data-k="max">–</dd>
      <dt>Angle at last loss</dt><dd data-k="lossAngle">–</dd>
      <dt>First detection</dt><dd data-k="first">–</dd>
      <dt>Losses</dt><dd data-k="losses">0</dd>
    </dl>
    <nav>${links.map(({ href, label }) => `<a href="${href}">${label}</a>`).join('')}</nav>
    ${footer ? `<p class="fine">${footer}</p>` : ''}`;
  document.body.append(root);

  const field = (k) => root.querySelector(`[data-k="${k}"]`);
  const stateEl = root.querySelector('.state');
  let stats;
  const reset = () => {
    stats = { cameraAt: stats?.cameraAt ?? null, firstAt: null, max: 0, losses: 0, lastAngle: null };
    for (const k of ['max', 'lossAngle', 'first']) field(k).textContent = '–';
    field('losses').textContent = '0';
  };
  reset();
  root.querySelector('button').addEventListener('click', () => {
    stats.cameraAt = performance.now();
    reset();
  });

  const setState = (text, kind) => {
    stateEl.textContent = text;
    stateEl.className = `state ${kind}`;
  };

  return {
    cameraReady() {
      stats.cameraAt = performance.now();
      setState('searching…', 'bad');
    },
    found() {
      stats.settle = 5; // the first frames after "found" can still carry the old pose
      if (stats.firstAt === null && stats.cameraAt !== null) {
        stats.firstAt = performance.now();
        field('first').textContent = `${((stats.firstAt - stats.cameraAt) / 1000).toFixed(1)} s`;
      }
      setState('tracking', 'ok');
    },
    lost() {
      stats.losses += 1;
      field('losses').textContent = String(stats.losses);
      if (stats.lastAngle !== null) field('lossAngle').textContent = `${stats.lastAngle.toFixed(0)}°`;
      setState('lost', 'bad');
    },
    /** Call every frame while the card is tracked. */
    angle(degrees) {
      if (stats.settle > 0) {
        stats.settle -= 1;
        return;
      }
      stats.lastAngle = degrees;
      stats.max = Math.max(stats.max, degrees);
      field('angle').textContent = `${degrees.toFixed(0)}°`;
      field('max').textContent = `${stats.max.toFixed(0)}°`;
    },
  };
}

/**
 * Viewing angle between the camera's line of sight and the card's surface normal, in degrees.
 * Both libraries put the card in the anchor's local XY plane, so the normal is local +Z.
 */
export function viewingAngle(THREE, anchor, camera) {
  const cardPos = new THREE.Vector3().setFromMatrixPosition(anchor.matrixWorld);
  const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(anchor.matrixWorld);
  const toCamera = camPos.sub(cardPos).normalize();
  return THREE.MathUtils.radToDeg(Math.acos(Math.min(1, Math.abs(normal.dot(toCamera)))));
}
