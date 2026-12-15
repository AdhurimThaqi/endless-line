import { describe, expect, it } from 'vitest';
import { STOP, stopFactor } from '../../src/components/era-train.js';
import { walkAt, CLOTHES } from '../../src/scenery/people.js';
import { injectMood } from '../../src/scene/mood-shader.js';
import { WEATHER_MIX } from '../../src/audio/sound.js';
import { LANDMARKS, PINS, STATION_AT, clearedByLandmark, distanceToPath, landmarkShown } from '../../src/scenery/landmarks.js';

describe('station stop', () => {
  it('brakes evenly to the stop and never quite to 0 before it', () => {
    expect(stopFactor(STOP.brake)).toBe(1);
    expect(stopFactor(STOP.brake * 4)).toBe(1);
    expect(stopFactor(STOP.brake / 4)).toBeCloseTo(0.5);
    expect(stopFactor(0)).toBe(STOP.crawl);
  });

  it('a passenger station stands in every era', () => {
    for (let era = 0; era < 5; era++) {
      const stations = LANDMARKS.filter((l) => l.kind.startsWith('station') && landmarkShown(l, era));
      expect(stations).toHaveLength(1);
      expect(stations[0].at).toEqual(STATION_AT);
      const passengers = LANDMARKS.filter((l) => l.kind === 'passengers' && landmarkShown(l, era));
      expect(passengers).toHaveLength(1);
    }
  });
});

describe('people', () => {
  const path = [[0, 0], [0.1, 0]];
  it('walk back and forth along a path, pausing at each end', () => {
    const there = walkAt(path, 0.05 / 0.01, { speed: 0.01, pause: 2 });
    expect(there.x).toBeCloseTo(0.05);
    expect(there.walking).toBe(true);
    expect(there.dx).toBeGreaterThan(0);
    const end = walkAt(path, 11, { speed: 0.01, pause: 2 });
    expect(end.x).toBeCloseTo(0.1);
    expect(end.walking).toBe(false);
    const back = walkAt(path, 17, { speed: 0.01, pause: 2 });
    expect(back.x).toBeCloseTo(0.05);
    expect(back.dx).toBeLessThan(0);
  });

  it('dress for each of the five eras', () => {
    expect(CLOTHES).toHaveLength(5);
    expect(CLOTHES[0].hats).toBeGreaterThan(0.5); // most wear a hat in 1902
    expect(CLOTHES[4].hats).toBe(0);
  });

  it('keep grass off the footpaths', () => {
    const lake = LANDMARKS.find((l) => l.id === 'villagers-lake') ?? LANDMARKS.find((l) => l.kind === 'walkers' && l.footpath !== false);
    const [a, b] = lake.paths[0];
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    expect(clearedByLandmark(middle, lake.from ?? 0)).toBe(true);
    expect(distanceToPath([0, 0], [[-1, 0.1], [1, 0.1]])).toBeCloseTo(0.1);
  });

  it('walk only on paths inside the island', () => {
    for (const l of LANDMARKS.filter((l) => l.kind === 'walkers')) {
      for (const point of l.paths.flat()) {
        expect(Math.abs(point[0])).toBeLessThan(0.5);
        expect(Math.abs(point[1])).toBeLessThan(0.28);
      }
    }
  });
});

describe('power plant pin', () => {
  it('explains how water drives the train', () => {
    const pin = PINS.find((p) => p.landmark === 'power-plant');
    expect(pin.title).toBe('Water drives the train');
    expect(pin.text).toMatch(/turbines/);
    expect(pin.text).toMatch(/overhead wire/);
  });
});

describe('weather', () => {
  const LIT = 'varying vec3 vViewPosition;\nvoid main() {\n  #include <normal_fragment_begin>\n  gl_FragColor = vec4(1.0);\n  #include <dithering_fragment>\n}';
  const UNLIT = 'void main() {\n  gl_FragColor = vec4(1.0);\n  #include <dithering_fragment>\n}';

  it('adds snow, wet and fog to lit materials, before the era mood', () => {
    const out = injectMood(LIT);
    expect(out).toContain('uniform float weatherSnow;');
    expect(out.indexOf('weatherFogColor, weatherFog')).toBeLessThan(out.indexOf('mix(eraSepia'));
  });

  it('leaves materials without a surface normal to the era mood only', () => {
    const out = injectMood(UNLIT);
    expect(out).not.toContain('weather');
    expect(out).toContain('mix(eraSepia');
  });

  it('mixes rain and wind by weather and keeps fewer birds in bad weather', () => {
    expect(WEATHER_MIX.clear).toEqual({ rain: 0, wind: 0, birds: 1 });
    expect(WEATHER_MIX.rain.rain).toBeGreaterThan(0);
    expect(WEATHER_MIX.snow.wind).toBeGreaterThan(WEATHER_MIX.fog.wind);
    for (const mode of ['rain', 'snow', 'fog']) expect(WEATHER_MIX[mode].birds).toBeLessThan(1);
  });
});
