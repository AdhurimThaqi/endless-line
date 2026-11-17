// Layout and choreography of the coupled train (see Documentation/design-coupled-train.md).
// Distances are in ticket units (ticket width = 1); times in seconds.

export const CAR = {
  length: 0.2, // every model is 1.0 long, shown at scale 0.2
  gap: 0.008, // between two coupled cars
  joinLead: 0.3, // a new locomotive appears this far ahead of its slot
  leaveLead: 0.35, // a leaving one pulls this far ahead while it shrinks away
  hideBelow: 0.01, // size under which a leaving car is gone
  stagger: 0.12, // between cars joining together (fast drag)
  coupleDuration: 1.1,
  leaveDuration: 0.8,
  growDuration: 0.6, // a joining car is at full size well before it couples
  reducedDuration: 0.25, // prefers-reduced-motion
  bumpDelay: 0.04, // per car, front to back
};

/** Distance of a car's slot ahead of the anchor (slot 0, the 1902 engine). */
export function slotOffset(slot, carLength = CAR.length, gap = CAR.gap) {
  return slot * (carLength + gap);
}

/**
 * Which cars must join or leave so the train has `length` cars (eras 0 … length − 1).
 * @param {{ era: number, phase: 'joining' | 'coupled' | 'leaving' | 'gone' }[]} cars
 */
export function planCars(cars, length) {
  const join = [];
  const leave = [];
  const phaseOf = new Map(cars.map((car) => [car.era, car.phase]));
  const eras = new Set([...phaseOf.keys(), ...Array.from({ length }, (_, i) => i)]);
  for (const era of [...eras].sort((a, b) => a - b)) {
    const phase = phaseOf.get(era) ?? 'gone'; // no car yet = not on the train
    const wanted = era < length;
    const onTrain = phase === 'joining' || phase === 'coupled';
    if (wanted && !onTrain) join.push(era);
    if (!wanted && onTrain) leave.push(era);
  }
  return { join, leave };
}

/** Buffer bump after a coupling: a small damped wobble of the gaps, t seconds after contact. */
export function bumpAt(t) {
  if (t < 0 || t > 0.35) return 0;
  return 0.003 * Math.exp(-t / 0.09) * Math.sin((2 * Math.PI * t) / 0.12);
}
