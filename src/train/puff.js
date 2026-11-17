// The life of one steam puff: born small at the chimney, rising, growing and drifting back
// while it fades. Distances in ticket units, time in seconds.

export const PUFF_LIFE = 1.5;

const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * @param {number} age seconds since the puff left the chimney
 * @returns {{ rise: number, width: number, opacity: number, drift: number } | null} null once gone
 */
export function puffState(age, life = PUFF_LIFE) {
  const a = Number.isFinite(age) ? Math.max(0, age) : 0;
  if (a >= life) return null;
  const t = a / life;
  const fadeIn = Math.min(1, a / 0.12);
  const fadeOut = (1 - t) ** 2;
  return {
    rise: 0.09 * easeOut(t),
    width: 0.018 + 0.057 * easeOut(t),
    opacity: 0.85 * fadeIn * fadeOut,
    drift: 0.02 * t,
  };
}
