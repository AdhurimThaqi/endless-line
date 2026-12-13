import { describe, expect, it } from 'vitest';
import {
  LANDMARKS,
  PINS,
  ROAD,
  carDistance,
  clearedByLandmark,
  distanceToRoad,
  landmarkShown,
  pinOfEra,
  roadPath,
} from '../../src/scenery/landmarks.js';

const byId = (id) => LANDMARKS.find((l) => l.id === id);
const shownIn = (era) => LANDMARKS.filter((l) => landmarkShown(l, era)).map((l) => l.id);

describe('landmarks', () => {
  it('every era brings something new', () => {
    for (let era = 1; era < 5; era++) {
      const added = shownIn(era).filter((id) => !shownIn(era - 1).includes(id));
      expect(added.length, `era ${era}`).toBeGreaterThan(0);
    }
  });

  it('the steam-age water tower is gone once steam is', () => {
    expect(landmarkShown(byId('water-tower'), 1)).toBe(true);
    expect(landmarkShown(byId('water-tower'), 2)).toBe(false);
  });

  it('the old station gives way to the new one in 1992', () => {
    expect(shownIn(2)).toContain('station-old');
    expect(shownIn(3)).not.toContain('station-old');
    expect(shownIn(3)).toContain('station-new');
  });

  it('every era has a pin on a landmark that stands in that era, with a short fact', () => {
    expect(PINS).toHaveLength(5);
    PINS.forEach((pin, era) => {
      expect(landmarkShown(byId(pin.landmark), era), pin.landmark).toBe(true);
      expect(pin.title.length).toBeLessThanOrEqual(24);
      expect(pin.text.split(/\s+/).length).toBeLessThanOrEqual(25);
    });
    expect(pinOfEra(9)).toBe(PINS[4]);
  });

  it('clears trees in the left loop for the 1992 blocks, not before', () => {
    const inForest = [-0.26, 0.0];
    expect(clearedByLandmark(inForest, 2)).toBe(false);
    expect(clearedByLandmark(inForest, 3)).toBe(true);
  });

  it('clears a band along the road from 1964', () => {
    expect(clearedByLandmark([-0.3, 0.224], 1)).toBe(false);
    expect(clearedByLandmark([-0.3, 0.224], 2)).toBe(true);
    expect(clearedByLandmark([-0.3, 0.15], 2)).toBe(false);
  });

  it('the road stays on the flat top, off the rim at the ticket edge, and passes the chalets', () => {
    const path = roadPath();
    for (const [x, z] of path.points) {
      expect(Math.abs(z), `z at x=${x.toFixed(2)}`).toBeLessThanOrEqual(0.255);
      expect(Math.abs(x)).toBeLessThanOrEqual(0.46);
    }
    for (const chalet of [[-0.06, 0.245], [0.02, 0.235]]) {
      expect(distanceToRoad(chalet)).toBeGreaterThan(ROAD.width / 2 + 0.02);
    }
  });

  it('walks the road evenly', () => {
    const path = roadPath();
    const a = path.at(0.1);
    const b = path.at(0.11);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(0.01, 3);
    expect(Math.hypot(a.dx, a.dz)).toBeCloseTo(1, 5);
  });

  it('cars stay on the road and wrap round, the two lanes in opposite directions', () => {
    const { length } = roadPath();
    for (const t of [0, 3.3, 17, 120]) {
      for (const lane of [0, 1]) {
        const d = carDistance(t, 0.3, lane, length);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(length);
      }
    }
    expect(carDistance(1, 0.1, 0, length)).toBeGreaterThan(carDistance(0, 0.1, 0, length));
    expect(carDistance(1, 0.1, 1, length)).toBeLessThan(carDistance(0, 0.1, 1, length));
  });

  it('the playground stands between the 1992 blocks, in 2019 only', () => {
    expect(shownIn(3)).not.toContain('playground');
    expect(shownIn(4)).toContain('playground');
    const ground = byId('playground').at;
    for (const block of LANDMARKS.filter((l) => l.kind === 'block')) {
      expect(Math.hypot(block.at[0] - ground[0], block.at[1] - ground[1])).toBeGreaterThan(0.06);
    }
  });
  it('the petrol station becomes a charging station in 2019, in the same place', () => {
    expect(shownIn(2)).toContain('fuel');
    expect(shownIn(4)).not.toContain('fuel');
    expect(shownIn(4)).toContain('charging');
    expect(byId('charging').at).toEqual(byId('fuel').at);
  });

  it('there is always exactly one boat on the lake, and the meadow gives way to the road', () => {
    for (let era = 0; era < 5; era++) {
      expect(shownIn(era).filter((id) => id.startsWith('boat-')), `era ${era}`).toHaveLength(1);
    }
    expect(shownIn(1)).toContain('meadow');
    expect(shownIn(2)).not.toContain('meadow');
  });

  it('roadside buildings keep off the road', () => {
    for (const id of ['fuel', 'station-new', 'station-old', 'playground']) {
      expect(distanceToRoad(byId(id).at), id).toBeGreaterThan(0.025);
    }
  });
});
