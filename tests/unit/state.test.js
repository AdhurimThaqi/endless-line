import { describe, expect, it, vi } from 'vitest';
import { createEraState } from '../../src/state.js';

describe('era state', () => {
  it('starts at the first era', () => {
    const state = createEraState(5);
    expect(state.index).toBe(0);
    expect(state.isLast).toBe(false);
    expect(state.seenLast).toBe(false);
  });

  it('setEra changes the era and tells the listeners', () => {
    const state = createEraState(5);
    const listener = vi.fn();
    state.onChange(listener);
    expect(state.setEra(2)).toBe(true);
    expect(state.index).toBe(2);
    expect(listener).toHaveBeenCalledWith({ index: 2, previous: 0, token: state.token });
  });

  it('setting the same era again does nothing', () => {
    const state = createEraState(5);
    const listener = vi.fn();
    state.onChange(listener);
    expect(state.setEra(0)).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it('clamps and rounds out-of-range values', () => {
    const state = createEraState(5);
    state.setEra(9);
    expect(state.index).toBe(4);
    state.setEra(-3);
    expect(state.index).toBe(0);
    state.setEra('2');
    expect(state.index).toBe(2);
  });

  it('latest wins: every change gets a new token, only the newest is current', () => {
    const state = createEraState(5);
    state.setEra(1);
    const first = state.token;
    state.setEra(2);
    state.setEra(3);
    expect(state.isLatest(first)).toBe(false);
    expect(state.isLatest(state.token)).toBe(true);
    expect(state.token).toBe(first + 2);
  });

  it('remembers once the last era has been reached', () => {
    const state = createEraState(5);
    state.setEra(4);
    expect(state.isLast).toBe(true);
    state.setEra(1);
    expect(state.isLast).toBe(false);
    expect(state.seenLast).toBe(true);
  });

  it('rideAgain goes back to the first era and clears the end state', () => {
    const state = createEraState(5);
    state.setEra(4);
    state.rideAgain();
    expect(state.index).toBe(0);
    expect(state.seenLast).toBe(false);
  });

  it('onChange returns an unsubscribe function', () => {
    const state = createEraState(5);
    const listener = vi.fn();
    const off = state.onChange(listener);
    off();
    state.setEra(1);
    expect(listener).not.toHaveBeenCalled();
  });
});
