// MindAR smoothing (a One Euro filter on the ticket pose). MindAR's own defaults
// (filterMinCF 0.001, filterBeta 1000) barely smooth at all, so the island shakes.
// Lower filterMinCF / filterBeta → steadier but laggier. URL parameters override the
// defaults for tuning on a phone without a rebuild (e.g. ?filterMinCF=0.0001&filterBeta=0.001);
// record the final values in Documentation/device-testing.md.

// missTolerance: frames MindAR keeps tracking from the last pose before it gives up (its
// default 5 ≈ 0.2 s). 15 ≈ 0.5 s lets short drops (blur, leaning in) recover without the
// island vanishing and a slow full re-detection.
export const DEFAULT_FILTER = { filterMinCF: '0.0001', filterBeta: '0.01', missTolerance: '15' };
const KEYS = ['filterMinCF', 'filterBeta', 'missTolerance', 'warmupTolerance'];
const POSITIVE_NUMBER = /^\d*\.?\d+(e-?\d+)?$/i;

/** @returns {string} extra `mindar-image` options, e.g. "filterMinCF: 0.0001; filterBeta: 0.01" */
export function readTrackingFilter(search) {
  const params = new URLSearchParams(search);
  const values = { ...DEFAULT_FILTER };
  for (const key of KEYS) {
    const value = params.get(key);
    if (value !== null && POSITIVE_NUMBER.test(value) && Number(value) > 0) values[key] = value;
  }
  return Object.entries(values).map(([key, value]) => `${key}: ${value}`).join('; ');
}
