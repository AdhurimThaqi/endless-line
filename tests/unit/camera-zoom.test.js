import { describe, expect, it, vi } from 'vitest';
import {
  clampZoom,
  createCameraZoom,
  focusConstraints,
  focusPoint,
  tapFocusConstraints,
  isZoomed,
  ISLAND_RANGE,
  pinchZoom,
  zoomLabel,
  zoomRange,
  ZOOM,
} from '../../src/ar/camera-zoom.js';

describe('zoomRange', () => {
  it('uses the camera range, capped at 4×', () => {
    expect(zoomRange({ zoom: { min: 1, max: 10, step: 0.1 } })).toEqual({ min: 1, max: ZOOM.maxCamera, step: 0.1 });
    expect(zoomRange({ zoom: { min: 1, max: 2.5, step: 0 } })).toEqual({ min: 1, max: 2.5, step: 0 });
  });

  it('is null when the camera cannot zoom', () => {
    expect(zoomRange(undefined)).toBeNull();
    expect(zoomRange({})).toBeNull();
    expect(zoomRange({ zoom: { min: 1, max: 1, step: 0 } })).toBeNull();
  });
});

describe('pinchZoom', () => {
  const range = { min: 1, max: 4, step: 0 };

  it('grows with the finger distance', () => {
    expect(pinchZoom(1, 100, 200, range)).toBe(2);
    expect(pinchZoom(2, 100, 50, range)).toBe(1);
  });

  it('stays inside the range and on its steps', () => {
    expect(pinchZoom(1, 100, 1000, range)).toBe(4);
    expect(pinchZoom(1, 100, 10, range)).toBe(1);
    expect(clampZoom(1.234, { min: 1, max: 4, step: 0.1 })).toBeCloseTo(1.2);
  });

  it('ignores a zero distance', () => {
    expect(pinchZoom(1.5, 0, 100, range)).toBe(1.5);
  });
});

describe('labels and focus', () => {
  it('shows the zoom relative to the start', () => {
    expect(zoomLabel(2)).toBe('2.0×');
    expect(zoomLabel(3, 1.5)).toBe('2.0×');
    expect(isZoomed(1.02)).toBe(false);
    expect(isZoomed(1.3)).toBe(true);
  });

  it('asks for continuous focus only where the camera has it', () => {
    expect(focusConstraints({ focusMode: ['manual', 'continuous'] })).toEqual([{ focusMode: 'continuous' }]);
    expect(focusConstraints({ focusMode: ['manual'] })).toEqual([]);
    expect(focusConstraints({})).toEqual([]);
  });
});

describe('createCameraZoom', () => {
  function setup(capabilities) {
    const surface = new EventTarget();
    const track = {
      getCapabilities: () => capabilities,
      applyConstraints: vi.fn(() => Promise.resolve()),
    };
    const setIslandScale = vi.fn();
    const zoom = createCameraZoom({ surface, enabled: () => true, setIslandScale });
    const fire = (type, pointerId, clientX) => {
      const event = new Event(type);
      Object.assign(event, { pointerId, clientX, clientY: 0 });
      surface.dispatchEvent(event);
    };
    return { surface, track, setIslandScale, zoom, fire };
  }

  it('pinching zooms the camera when it can', async () => {
    const { track, zoom, fire } = setup({ zoom: { min: 1, max: 8, step: 0 }, focusMode: ['continuous'] });
    zoom.attach(track);
    expect(zoom.mode).toBe('camera');
    expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ focusMode: 'continuous' }] });
    fire('pointerdown', 1, 100);
    fire('pointerdown', 2, 200);
    fire('pointermove', 2, 300);
    expect(zoom.value).toBe(2);
    await new Promise((resolve) => setTimeout(resolve)); // the 1× call finishes, then 2× is sent
    expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 2 }] });
  });

  it('scales the island when the camera cannot zoom', () => {
    const { track, setIslandScale, zoom, fire } = setup({});
    zoom.attach(track);
    expect(zoom.mode).toBe('island');
    expect(zoom.range).toEqual(ISLAND_RANGE);
    fire('pointerdown', 1, 100);
    fire('pointerdown', 2, 200);
    fire('pointermove', 2, 400);
    expect(setIslandScale).toHaveBeenLastCalledWith(3);
    zoom.reset();
    expect(setIslandScale).toHaveBeenLastCalledWith(1);
  });

  it('one finger does not zoom; the zoom survives a camera restart', () => {
    const { track, zoom, fire } = setup({ zoom: { min: 1, max: 8, step: 0 } });
    zoom.attach(track);
    fire('pointerdown', 1, 100);
    fire('pointermove', 1, 400);
    expect(zoom.value).toBe(1);
    fire('pointerdown', 2, 200); // finger 1 is at 400: distance 200
    fire('pointermove', 2, 800); // distance 400
    fire('pointerup', 1, 400);
    fire('pointerup', 2, 800);
    expect(zoom.value).toBe(2);
    zoom.attach(track);
    expect(zoom.value).toBe(2);
  });
});

describe('tap to focus', () => {
  it('measures the tap on the camera picture, not the screen', () => {
    const rect = { left: -100, top: 0, width: 600, height: 800 }; // picture wider than the screen
    expect(focusPoint(200, 400, rect)).toEqual({ x: 0.5, y: 0.5 });
    expect(focusPoint(-500, 900, rect)).toEqual({ x: 0, y: 1 });
    expect(focusPoint(1, 1, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });

  it('focuses once on the point, then keeps focusing there', () => {
    vi.useFakeTimers();
    const surface = new EventTarget();
    const track = { getCapabilities: () => ({}), applyConstraints: vi.fn(() => Promise.resolve()) };
    const zoom = createCameraZoom({ surface, enabled: () => true, setIslandScale: () => {} });
    expect(zoom.focusAt({ x: 0.3, y: 0.6 })).toBe(false); // no camera yet
    zoom.attach(track);
    expect(zoom.focusAt({ x: 0.3, y: 0.6 })).toBe(true);
    expect(track.applyConstraints).toHaveBeenLastCalledWith({ advanced: tapFocusConstraints({ x: 0.3, y: 0.6 }) });
    vi.advanceTimersByTime(3000);
    expect(track.applyConstraints).toHaveBeenLastCalledWith({
      advanced: [{ pointsOfInterest: [{ x: 0.3, y: 0.6 }], focusMode: 'continuous' }],
    });
    vi.useRealTimers();
  });
});
