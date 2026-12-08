import { describe, expect, it } from 'vitest';
import { cameraStopped, shapeChanged } from '../../src/ar/camera-shape.js';

const video = (w, h) => ({ videoWidth: w, videoHeight: h });
const tracker = (w, h) => ({ inputWidth: w, inputHeight: h });

describe('camera shape', () => {
  it('no change while the phone keeps its orientation', () => {
    expect(shapeChanged(video(720, 1280), tracker(720, 1280))).toBe(false);
    expect(shapeChanged(video(1280, 720), tracker(1280, 720))).toBe(false);
  });

  it('portrait ↔ landscape is a change', () => {
    expect(shapeChanged(video(1280, 720), tracker(720, 1280))).toBe(true);
    expect(shapeChanged(video(720, 1280), tracker(1280, 720))).toBe(true);
  });

  it('nothing to compare before the camera or tracker is ready', () => {
    expect(shapeChanged(video(0, 0), tracker(720, 1280))).toBe(false);
    expect(shapeChanged(video(720, 1280), null)).toBe(false);
    expect(shapeChanged(undefined, tracker(720, 1280))).toBe(false);
  });
});

describe('camera stopped (back from another app)', () => {
  const video = (readyState) => ({ srcObject: { getVideoTracks: () => [{ readyState }] } });

  it('is true only when the camera stream has ended', () => {
    expect(cameraStopped(video('ended'))).toBe(true);
    expect(cameraStopped(video('live'))).toBe(false);
  });

  it('is false before the camera has started', () => {
    expect(cameraStopped(undefined)).toBe(false);
    expect(cameraStopped({ srcObject: null })).toBe(false);
  });
});
