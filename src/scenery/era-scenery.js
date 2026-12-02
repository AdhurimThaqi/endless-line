// Which parts of the island are there in which era (second feedback, 02.12.2026: "when the
// train changes, the trees, houses … change too"). Pure rules on the Blender objects' names,
// so they are unit-tested and need no new model:
//
//   1902  forest, one chalet, no gardens            (black and white)
//   1919  a second chalet; the line is electrified: overhead-line masts appear (the Krokodil)
//   1964  third chalet, the first trees cleared, gardens bloom
//   1992  all four chalets, more trees gone
//   2019  the full village in colour
//
// Everything not named here (island, hills, lake, bushes, rocks) is there in every era.

export const CATENARY_FROM = 1; // era index from which the overhead line stands (1919)

const CHALET_FROM = [0, 1, 2, 3]; // chalet_00 … chalet_03: first era it stands in
const TREES_CLEARED = [0, 0.1, 0.25, 0.38, 0.42]; // share of the trees cut down by each era
const FLOWERS_SHOWN = [0, 0.15, 0.5, 0.85, 1]; // share of the flower patches in bloom

const NAME = /^(chalet|tree|flowers)_(\d+)$/;

/** Spreads object numbers evenly over [0, 1) (golden ratio), so cleared trees aren't all in one spot. */
export function rank(n, offset = 0) {
  return (n * 0.6180339887 + offset) % 1;
}

const clampEra = (era) => Math.min(TREES_CLEARED.length - 1, Math.max(0, Math.round(Number(era) || 0)));

/**
 * @param {string} name Blender object name, e.g. "tree_12"
 * @param {number} era  era index (0 = 1902)
 * @returns {boolean} whether the object is there in that era
 */
export function shownInEra(name, era) {
  const match = NAME.exec(name);
  if (!match) return true;
  const e = clampEra(era);
  const n = Number(match[2]);
  if (match[1] === 'chalet') return e >= (CHALET_FROM[n] ?? 0);
  if (match[1] === 'tree') return rank(n) >= TREES_CLEARED[e];
  return rank(n, 0.37) < FLOWERS_SHOWN[e];
}

/** Whether the overhead line stands in that era. */
export function catenaryInEra(era) {
  return clampEra(era) >= CATENARY_FROM;
}

/** Objects that may be cleared to make room for a mast (a chalet never is: the mast goes). */
export function clearableForMast(name) {
  return /^(tree|bush|flowers|rock)_\d+$/.test(name);
}
