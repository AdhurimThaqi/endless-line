import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HINTS, createTrackingHint } from '../../src/ui/tracking-hint.js';

describe('tracking hint', () => {
  let show;
  let hint;

  beforeEach(() => {
    vi.useFakeTimers();
    show = vi.fn();
    hint = createTrackingHint({ show });
  });

  it('asks for the ticket once the camera is ready', () => {
    hint.ready();
    expect(show).toHaveBeenLastCalledWith(HINTS.searching);
  });

  it('hides the hint when the ticket is found', () => {
    hint.ready();
    hint.found();
    expect(show).toHaveBeenLastCalledWith(null);
  });

  it('shows "ticket lost" only after 1 s without the ticket', () => {
    hint.ready();
    hint.found();
    hint.lost();
    vi.advanceTimersByTime(999);
    expect(show).toHaveBeenLastCalledWith(null);
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith(HINTS.lost);
  });

  it('a brief loss never flickers the hint', () => {
    hint.ready();
    hint.found();
    const calls = show.mock.calls.length;
    hint.lost();
    vi.advanceTimersByTime(500);
    hint.found();
    vi.advanceTimersByTime(2000);
    expect(show.mock.calls.slice(calls).every(([text]) => text === null)).toBe(true);
  });

  it('hides "ticket lost" again when the ticket is back', () => {
    hint.ready();
    hint.found();
    hint.lost();
    vi.advanceTimersByTime(1000);
    hint.found();
    expect(show).toHaveBeenLastCalledWith(null);
  });

  it('stop() cancels a pending "ticket lost"', () => {
    hint.ready();
    hint.found();
    hint.lost();
    const calls = show.mock.calls.length;
    hint.stop();
    vi.advanceTimersByTime(2000);
    expect(show.mock.calls.length).toBe(calls);
  });
});
