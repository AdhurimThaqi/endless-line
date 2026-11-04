// Resolves asset paths used in content.js (e.g. 'trains/steam.glb') to the hashed build URLs.
// Only URLs are collected here; the files themselves load on demand.
const urls = import.meta.glob('./assets/**/*.{glb,mind}', { query: '?url', import: 'default', eager: true });

export function assetUrl(path) {
  const url = urls[`./assets/${path}`];
  if (!url) throw new Error(`Unknown asset: ${path}`);
  return url;
}
