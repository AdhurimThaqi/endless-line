// The current era, shared by the timeline, the train, the colour mood and (later) the sound.
// Plain JS with no DOM, so it is unit-tested directly.
//
// Every change gets a new token. Anything slow that reacts to a change (loading a model,
// a transition) checks isLatest(token) before it commits, so fast dragging never leaves
// an older era on screen.

/**
 * @param {number} count number of eras
 */
export function createEraState(count) {
  let index = 0;
  let token = 0;
  let seenLast = false;
  const listeners = new Set();

  const clamp = (value) => Math.min(count - 1, Math.max(0, Math.round(Number(value) || 0)));

  return {
    get index() {
      return index;
    },
    get token() {
      return token;
    },
    get isLast() {
      return index === count - 1;
    },
    /** True once the last era has been reached (for the F6 end state). */
    get seenLast() {
      return seenLast;
    },

    /** Changes the era. Returns false (and does nothing) if it is already the current one. */
    setEra(value) {
      const next = clamp(value);
      if (next === index) return false;
      const previous = index;
      index = next;
      token += 1;
      if (index === count - 1) seenLast = true;
      for (const listener of listeners) listener({ index, previous, token });
      return true;
    },

    isLatest(candidate) {
      return candidate === token;
    },

    /** "Ride again": back to the first era, end state cleared. */
    rideAgain() {
      seenLast = false;
      this.setEra(0);
    },

    /** @returns {() => void} unsubscribe */
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
