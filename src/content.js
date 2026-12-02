// Era data and info card texts: the single source for both AR and 3D mode.
// Names and years come from the proposal. Facts, top speeds and "built for" are
// placeholders until Adhurim has checked them against SBB Historic / Wikipedia.
// mood.saturation drives the colour mood: old photo (0) → full colour (1).
// mood.tone is the old photo's tint: black and white (0) → sepia (1). 1902 is black and white.
// mood.light is the main light's colour: warm lamp-light in the old eras, neutral today.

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
    mood: { saturation: 0, tone: 0, light: '#ffcf94' },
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
    mood: { saturation: 0.2, tone: 1, light: '#ffdcae' },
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
    mood: { saturation: 0.6, tone: 1, light: '#ffeacc' },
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
    mood: { saturation: 0.85, tone: 1, light: '#fff3e3' },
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
    mood: { saturation: 1, tone: 1, light: '#ffffff' },
  },
];

// Placeholder: source link for the end state ("Ride again"), chosen by Adhurim.
export const sourceUrl = 'https://www.sbbhistoric.ch/';
