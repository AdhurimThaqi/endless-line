// Loading progress (F1). Two stages share one bar:
//   libs  – A-Frame + MindAR script tags (no byte progress, so counted per library)
//   train – the first era's GLB, from <a-asset-item> progress events

const LIBS_SHARE = 45; // % of the bar used by the libraries

/**
 * @param {'libs' | 'train' | 'done'} stage
 * @param {number | null} fraction 0..1 within the stage, null if unknown
 * @returns {number} whole percent 0..100
 */
export function progressPercent(stage, fraction) {
  const f = Number.isFinite(fraction) ? Math.min(Math.max(fraction, 0), 1) : 0;
  if (stage === 'done') return 100;
  if (stage === 'libs') return Math.round(f * LIBS_SHARE);
  return Math.round(LIBS_SHARE + f * (100 - LIBS_SHARE));
}

/** Byte progress → fraction, or null when the server sent no total size. */
export function byteFraction(loadedBytes, totalBytes) {
  return totalBytes > 0 ? loadedBytes / totalBytes : null;
}

export function progressLabel(stage, percent) {
  return stage === 'libs' ? `Loading… ${percent} %` : `Loading trains… ${percent} %`;
}
