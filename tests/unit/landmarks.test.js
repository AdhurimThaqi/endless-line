import { describe, expect, it } from 'vitest';
import { LANDMARKS, PINS, ROAD, carX, clearedByLandmark, landmarkShown, pinOfEra } from '../../src/scenery/landmarks.js';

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
    expect(clearedByLandmark([-0.3, 0.29], 1)).toBe(false);
    expect(clearedByLandmark([-0.3, 0.29], 2)).toBe(true);
    expect(clearedByLandmark([-0.3, 0.2], 2)).toBe(false);
  });

  it('cars stay on the road and wrap round', () => {
    for (const t of [0, 3.3, 17, 120]) {
      for (const lane of [0, 1]) {
        const x = carX(t, 0.3, lane);
        expect(x).toBeGreaterThanOrEqual(ROAD.from);
        expect(x).toBeLessThanOrEqual(ROAD.to);
      }
    }
    expect(carX(1, 0, 0)).toBeGreaterThan(carX(0, 0, 0)); // lane 0 drives right
    expect(carX(1, 0, 1)).toBeLessThan(carX(0.5, 0, 1)); // lane 1 drives left
  });
});
