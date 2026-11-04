// Start screen, message (error) screen and the in-scene HUD. Plain DOM, no framework.
import { progressLabel, progressPercent } from './progress.js';

const $ = (id) => document.getElementById(id);

const MODE_NOTES = {
  ar: 'The camera is used to find the ticket.',
  'not-https': 'AR needs a secure (https) connection. You can still explore the trains in 3D.',
  'no-camera': "This browser can't use the camera for AR. You can still explore the trains in 3D.",
};

/** Sets up the start screen for AR mode or 3D-only mode. */
export function setStartMode(mode, reason) {
  $('start-screen').dataset.mode = mode;
  $('mode-note').textContent = mode === 'ar' ? MODE_NOTES.ar : MODE_NOTES[reason];
  $('start-ar').hidden = mode !== 'ar';
  $('view-3d-link').hidden = mode !== 'ar';
  $('view-3d').hidden = mode === 'ar';
}

export function setProgress(stage, fraction) {
  const percent = progressPercent(stage, fraction);
  $('loader').hidden = false;
  $('loader-fill').style.width = `${percent}%`;
  $('loader').querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(percent));
  $('status').textContent = progressLabel(stage, percent);
}

export function setReady(ready) {
  $('loader').hidden = ready;
  for (const id of ['start-ar', 'view-3d', 'view-3d-link']) $(id).disabled = !ready;
}

export function showStart() {
  $('start-screen').hidden = false;
  $('message-screen').hidden = true;
}

/** Hides the overlays and shows the 3D / AR view. */
export function showXr() {
  $('start-screen').hidden = true;
  $('message-screen').hidden = true;
  $('hud').hidden = false;
  document.body.classList.add('is-xr');
}

export function showHint(text) {
  $('hint').textContent = text ?? '';
  $('hint').hidden = !text;
}

/**
 * @param {{ title: string, body: string, steps?: string[], actions?: { label: string, onClick: () => void, secondary?: boolean }[] }} message
 */
export function showMessage({ title, body, steps = [], actions = [] }) {
  $('message-title').textContent = title;
  $('message-body').textContent = body;
  $('message-steps').replaceChildren(
    ...steps.map((html) => {
      const li = document.createElement('li');
      li.innerHTML = html; // only our own fixed strings, see MESSAGES
      return li;
    }),
  );
  $('message-actions').replaceChildren(
    ...actions.map(({ label, onClick, secondary }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = secondary ? 'btn btn--secondary' : 'btn';
      button.textContent = label;
      button.addEventListener('click', onClick);
      return button;
    }),
  );
  $('start-screen').hidden = true;
  $('hud').hidden = true;
  $('message-screen').hidden = false;
  document.body.classList.remove('is-xr');
  $('message-actions').querySelector('button')?.focus();
}

export const MESSAGES = {
  noWebGL: {
    title: "This browser can't show 3D",
    body: 'Endless Line needs WebGL. Try a recent version of Safari, Chrome or Firefox.',
  },
  loadFailed: {
    title: "Couldn't load the trains",
    body: 'Check your internet connection and try again.',
  },
  cameraBlocked: {
    title: 'Camera access is blocked',
    body: 'Endless Line needs the camera to find the ticket. The images stay on your phone.',
    steps: [
      '<strong>iPhone (Safari):</strong> tap <strong>aA</strong> in the address bar → Website Settings → Camera → Allow.',
      '<strong>Android (Chrome):</strong> tap the icon left of the address → Permissions → Camera → Allow.',
      'Then tap <strong>Try again</strong>.',
    ],
  },
};
