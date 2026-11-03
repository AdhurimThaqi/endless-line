import './styles/tokens.css';
import './styles/ui.css';
import { loadLibraries } from './load-libs.js';

if (new URLSearchParams(location.search).has('debug')) {
  window.__endless = { loadLibraries };
}

// Temporary until the loading screen (F1) is built.
document.getElementById('status').textContent = 'Ready';
