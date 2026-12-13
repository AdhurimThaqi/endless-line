// The island stayed on screen after the phone moved away from a detailed target (08.12.2026).
//
// MindAR keeps tracking as long as at least 4 points of the target still match the camera
// picture, whatever the target. Detailed targets are full of small dots and ticks that look like
// ordinary texture, so a table or floor kept 4 points "matching" and the target was never lost.
// Here the limit grows with the target: a share of the points of the image scale MindAR tracks,
// at least 4.
// 13.12.2026, new illustrated ticket (71 points): at 20 % it needed 15, but leaning in with half
// the ticket in view keeps only 13-14 (synthetic test), so the island would vanish exactly then.
// At 14 % it needs 10 of 71 (7 of 46 at the far scale); other surfaces matched 0-1 points in the
// same test, and a real table about 4 (08.12.2026). ?keepShare=0.2 compares on a phone.

// Zoomed in, the island shook (08.12.2026): zoom magnifies every small error of the pose along
// with the picture, while MindAR's smoothing (a One Euro filter) was tuned for 1×. So the
// smoothing grows with the zoom: filter values ÷ zoom², at most ÷ 6. At 1× nothing changes;
// at 2× it's 4× steadier, with a little more lag (zoomed in, people mostly hold still).

export const KEEP_SHARE = 0.14;
export const MAX_SMOOTHING = 6;

/** How much steadier to make the filter at this zoom (relative to 1×). */
export function zoomSmoothing(zoom) {
  return Math.min(MAX_SMOOTHING, Math.max(1, zoom) ** 2);
}

/** Filter values for MindAR's One Euro filter at this zoom. */
export function smoothedFilter({ minCutOff, beta }, zoom) {
  const factor = zoomSmoothing(zoom);
  return { minCutOff: minCutOff / factor, beta: beta / factor };
}

export const MIN_POINTS = 4; // MindAR's own limit

/** Points that must still match for MindAR to keep tracking. */
export function minTrackedPoints(keyframePoints, share = KEEP_SHARE) {
  return Math.max(MIN_POINTS, Math.ceil(keyframePoints * share));
}

/** @returns {number} ?keepShare= from the URL (0.05–0.5), else KEEP_SHARE */
export function readKeepShare(search) {
  const raw = new URLSearchParams(search).get('keepShare');
  const value = raw !== null && /^\d*\.?\d+$/.test(raw) ? Number(raw) : NaN;
  return value >= 0.05 && value <= 0.5 ? value : KEEP_SHARE;
}

/**
 * Wraps the tracker of a started MindAR controller (call after every arReady: a restart makes a
 * new controller).
 * @param {object} controller MindAR's controller (mindar-image-system .controller)
 * @param {{ onPoints?: (matched: number, needed: number) => void, zoom?: () => number, keepShare?: number }} options
 *   zoom: the current zoom relative to 1× (smoothing grows with it)
 * @returns {boolean} whether the tracker was wrapped
 */
export function guardTracker(controller, { onPoints, zoom = () => 1, keepShare = KEEP_SHARE } = {}) {
  const tracker = controller?.tracker;
  if (!tracker || typeof tracker.track !== 'function' || tracker.guarded) return false;
  const needed = (tracker.trackingKeyframeList ?? []).map((keyframe) => minTrackedPoints(keyframe.points.length, keepShare));
  const track = tracker.track.bind(tracker);
  const base = { minCutOff: controller.filterMinCF, beta: controller.filterBeta };
  tracker.track = (input, modelViewTransform, targetIndex) => {
    // MindAR makes the filters when it starts processing; set them for the current zoom each frame.
    const filter = controller.trackingStates?.[targetIndex]?.filter;
    if (filter && Number.isFinite(base.minCutOff) && Number.isFinite(base.beta)) {
      Object.assign(filter, smoothedFilter(base, zoom()));
    }
    const result = track(input, modelViewTransform, targetIndex);
    const matched = result?.worldCoords?.length ?? 0;
    const min = needed[targetIndex] ?? MIN_POINTS;
    onPoints?.(matched, min);
    // Too few: report none, so MindAR counts this frame as lost (and hides after missTolerance).
    return matched < min ? { ...result, worldCoords: [], screenCoords: [] } : result;
  };
  tracker.guarded = true;
  return true;
}
