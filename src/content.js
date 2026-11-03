// Era data and info card texts: the single source for both AR and 3D mode.
// Names and years come from the proposal. Facts, top speeds and "built for" are
// placeholders until Adhurim has checked them against SBB Historic / Wikipedia.
// mood.saturation drives the colour mood: sepia (low) → full colour (1).

export const eras = [
  {
    id: 'steam',
    year: 1902,
    name: 'A 3/5',
    nickname: null,
    topSpeedKmh: null,
    builtFor: 'Placeholder',
    fact: 'Placeholder – fact by Adhurim.',
    model: 'trains/steam.glb',
    sound: 'sounds/steam.mp3',
    mood: { saturation: 0.15 },
  },
  {
    id: 'krokodil',
    year: 1919,
    name: 'Ce 6/8 II',
    nickname: 'Krokodil',
    topSpeedKmh: null,
    builtFor: 'Placeholder',
    fact: 'Placeholder – fact by Adhurim.',
    model: 'trains/krokodil.glb',
    sound: 'sounds/early-electric.mp3',
    mood: { saturation: 0.35 },
  },
  {
    id: 're44ii',
    year: 1964,
    name: 'Re 4/4 II',
    nickname: null,
    topSpeedKmh: null,
    builtFor: 'Placeholder',
    fact: 'Placeholder – fact by Adhurim.',
    model: 'trains/re44ii.glb',
    sound: 'sounds/electric.mp3',
    mood: { saturation: 0.6 },
  },
  {
    id: 're460',
    year: 1992,
    name: 'Re 460',
    nickname: null,
    topSpeedKmh: null,
    builtFor: 'Placeholder',
    fact: 'Placeholder – fact by Adhurim.',
    model: 'trains/re460.glb',
    sound: 'sounds/modern.mp3',
    mood: { saturation: 0.85 },
  },
  {
    id: 'giruno',
    year: 2019,
    name: 'Giruno',
    nickname: null,
    topSpeedKmh: null,
    builtFor: 'Placeholder',
    fact: 'Placeholder – fact by Adhurim.',
    model: 'trains/giruno.glb',
    sound: 'sounds/modern-chime.mp3',
    mood: { saturation: 1 },
  },
];

// Placeholder: source link for the end state ("Ride again"), chosen by Adhurim.
export const sourceUrl = 'https://www.sbbhistoric.ch/';
