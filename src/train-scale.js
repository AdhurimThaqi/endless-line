// Size of the train on the ticket (ticket width = 1; every train model is 1.0 long).
//
// At 0.2 the train was longer than the ∞'s tightest curve is wide (radius 0.17), so it swung
// round the bends like a toy and towered over the chalets (second feedback, 02.12.2026).
// At 0.12 the curve radius is ≈ 1.4 train lengths. The track's rails, sleepers and ballast
// are sized from the same value, so the wheels stay on the rails at any size.
//
// ?trainScale=0.15 overrides it for comparing on a phone without a rebuild.

export const DEFAULT_TRAIN_SCALE = 0.12;
/** The scale the track's cross-section (TRACK_SIZE) was designed for. */
export const REFERENCE_TRAIN_SCALE = 0.2;
const MIN = 0.06;
const MAX = 0.25;

/** @returns {number} the train scale from the URL, or the default if missing or out of range */
export function readTrainScale(search) {
  const raw = new URLSearchParams(search).get('trainScale');
  if (raw === null || !/^\d*\.?\d+$/.test(raw)) return DEFAULT_TRAIN_SCALE;
  const value = Number(raw);
  return value >= MIN && value <= MAX ? value : DEFAULT_TRAIN_SCALE;
}
