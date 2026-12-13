// Era data and info card texts: the single source for both AR and 3D mode.
// Names and years come from the proposal. Facts, top speeds and "built for" checked on 13.12.2026
// against Wikipedia (SBB A 3/5, Ce 6/8 II, Re 420, Re 460, RABe 501), ASME's Krokodil landmark
// page, Stadler and SBB. topSpeedKmh = the speed allowed in service (the card says so), not what
// the engine could do: the Re 460 can reach 230 km/h but is allowed 200.
// mood.saturation drives the colour mood: old photo (0) → full colour (1).
// mood.tone is the old photo's tint: black and white (0) → sepia (1). 1902 is black and white.
// mood.light is the main light's colour: warm lamp-light in the old eras, neutral today.

export const eras = [
  {
    id: 'steam',
    year: 1902,
    name: 'A 3/5',
    nickname: null,
    topSpeedKmh: 100,
    builtFor: 'Express trains on the main lines',
    fact: 'The first two were delivered in 1902 to the Jura–Simplon Railway. A year later it became part of the new SBB, which kept ordering the class.',
    model: 'trains/steam.glb',
    sound: 'sounds/steam.mp3',
    mood: { saturation: 0, tone: 0, light: '#ffcf94' },
  },
  {
    id: 'krokodil',
    year: 1919,
    name: 'Ce 6/8 II',
    nickname: 'Krokodil',
    topSpeedKmh: 65,
    builtFor: 'Heavy freight trains over the Gotthard',
    fact: 'Its long, low bonnets earned it the name Krokodil. 33 were built from 1919 to 1922 and pulled Gotthard freight until the 1980s.',
    model: 'trains/krokodil.glb',
    sound: 'sounds/early-electric.mp3',
    mood: { saturation: 0.2, tone: 1, light: '#ffdcae' },
  },
  {
    id: 're44ii',
    year: 1964,
    name: 'Re 4/4 II',
    nickname: null,
    topSpeedKmh: 140,
    builtFor: 'Passenger and freight trains, all over Switzerland',
    fact: 'The first six arrived in 1964. About 275 were built until 1985, making it SBB’s workhorse for decades, later renamed Re 420.',
    model: 'trains/re44ii.glb',
    sound: 'sounds/electric.mp3',
    mood: { saturation: 0.6, tone: 1, light: '#ffeacc' },
  },
  {
    id: 're460',
    year: 1992,
    name: 'Re 460',
    nickname: null,
    topSpeedKmh: 200,
    builtFor: 'Fast InterCity trains for Bahn 2000',
    fact: 'SLM and ABB built 119 from 1991 to 1996. It can reach 230 km/h, but is allowed 200 km/h in service.',
    model: 'trains/re460.glb',
    sound: 'sounds/modern.mp3',
    mood: { saturation: 0.85, tone: 1, light: '#fff3e3' },
  },
  {
    id: 'giruno',
    year: 2019,
    name: 'Giruno',
    nickname: null,
    topSpeedKmh: 250,
    builtFor: 'High-speed trains through the Gotthard Base Tunnel to Italy',
    fact: 'Built by Stadler, it carried its first passengers in 2019. Giruno is Romansh for buzzard.',
    model: 'trains/giruno.glb',
    sound: 'sounds/modern-chime.mp3',
    mood: { saturation: 1, tone: 1, light: '#ffffff' },
  },
];

// Source link for the end state ("Ride again").
export const sourceUrl = 'https://www.sbbhistoric.ch/';
