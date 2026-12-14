// Whether the island builds itself up on its first reveal (track-scenery buildUp).
// ?intro=0 / ?intro=1 decide. Otherwise yes, except with "reduce motion", and in automated
// browsers (the tests), which would otherwise wait 3 s for the train each time.

/** @param {string} search  location.search @param {{ webdriver?: boolean, reducedMotion?: boolean }} env */
export function wantsBuildUp(search, { webdriver = false, reducedMotion = false } = {}) {
  const asked = new URLSearchParams(search).get('intro');
  if (asked === '0') return false;
  if (asked === '1') return true;
  return !reducedMotion && !webdriver;
}
