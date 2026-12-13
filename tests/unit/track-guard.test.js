import { describe, expect, it, vi } from 'vitest';
import { guardTracker, minTrackedPoints, readKeepShare, smoothedFilter, zoomSmoothing } from '../../src/ar/track-guard.js';

describe('minTrackedPoints', () => {
  it('is 14 % of the tracked points, at least MindAR’s 4', () => {
    expect(minTrackedPoints(71)).toBe(10); // illustrated ticket, near scale
    expect(minTrackedPoints(46)).toBe(7); // illustrated ticket, far scale
    expect(minTrackedPoints(16)).toBe(4);
    expect(minTrackedPoints(0)).toBe(4);
  });

  it('takes another share when given one', () => {
    expect(minTrackedPoints(71, 0.2)).toBe(15);
  });
});

describe('readKeepShare', () => {
  it('reads ?keepShare= within 0.05–0.5, else the default', () => {
    expect(readKeepShare('?keepShare=0.2')).toBe(0.2);
    expect(readKeepShare('')).toBe(0.14);
    expect(readKeepShare('?keepShare=2')).toBe(0.14);
    expect(readKeepShare('?keepShare=abc')).toBe(0.14);
  });
});

describe('guardTracker', () => {
  function controllerWith(matched, keyframePoints = 57) {
    const coords = Array.from({ length: matched }, (_, i) => [i, i]);
    return {
      tracker: {
        trackingKeyframeList: [{ points: new Array(keyframePoints) }],
        track: vi.fn(() => ({ worldCoords: coords, screenCoords: coords, debugExtra: 1 })),
      },
    };
  }

  it('reports too few matches as none, so MindAR loses the target', () => {
    const controller = controllerWith(6);
    const onPoints = vi.fn();
    expect(guardTracker(controller, { onPoints })).toBe(true);
    const result = controller.tracker.track('input', 'pose', 0);
    expect(result.worldCoords).toEqual([]);
    expect(result.screenCoords).toEqual([]);
    expect(onPoints).toHaveBeenCalledWith(6, 8);
  });

  it('passes enough matches through unchanged', () => {
    const controller = controllerWith(20);
    guardTracker(controller);
    expect(controller.tracker.track('input', 'pose', 0).worldCoords).toHaveLength(20);
  });

  it('wraps once, and does nothing before MindAR has a tracker', () => {
    const controller = controllerWith(20);
    expect(guardTracker(controller)).toBe(true);
    expect(guardTracker(controller)).toBe(false);
    expect(guardTracker({})).toBe(false);
    expect(guardTracker(undefined)).toBe(false);
  });
});

describe('smoothing grows with the zoom', () => {
  it('is unchanged at 1×, 4× steadier at 2×, at most 6×', () => {
    expect(zoomSmoothing(1)).toBe(1);
    expect(zoomSmoothing(0.5)).toBe(1);
    expect(zoomSmoothing(2)).toBe(4);
    expect(zoomSmoothing(4)).toBe(6);
    expect(smoothedFilter({ minCutOff: 0.0001, beta: 0.01 }, 2)).toEqual({ minCutOff: 0.000025, beta: 0.0025 });
  });

  it('sets MindAR’s filter for the current zoom on every frame', () => {
    const filter = { minCutOff: 0.0001, beta: 0.01 };
    const controller = {
      filterMinCF: 0.0001,
      filterBeta: 0.01,
      trackingStates: [{ filter }],
      tracker: {
        trackingKeyframeList: [{ points: new Array(20) }],
        track: () => ({ worldCoords: new Array(10), screenCoords: new Array(10) }),
      },
    };
    let zoom = 1;
    guardTracker(controller, { zoom: () => zoom });
    controller.tracker.track('input', 'pose', 0);
    expect(filter).toEqual({ minCutOff: 0.0001, beta: 0.01 });
    zoom = 2;
    controller.tracker.track('input', 'pose', 0);
    expect(filter).toEqual({ minCutOff: 0.000025, beta: 0.0025 });
  });
});
