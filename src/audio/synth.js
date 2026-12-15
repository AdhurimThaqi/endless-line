// Sounds made in the browser, for what noise does well: rain, wind, the rumble of wheels on
// rails, steam chuffs, rail-joint clacks, a brake hiss, plus the station's electronic signals
// (the three-tone gong, door beeps) and the conductor's whistle, which are simple tones in
// reality too. Recorded clips (src/assets/sounds) stay for everything with character.
// Every function takes the AudioContext and an output node; nothing here decides *when*.

/** Mono noise buffers, made once: white, pink (rain) and brown (rumble, wind). */
export function makeNoise(ctx, seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const make = (fill) => {
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    fill(buffer.getChannelData(0));
    return buffer;
  };
  const white = make((d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });
  const pink = make((d) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  });
  const brown = make((d) => {
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
  });
  // Rain drops: sparse short ticks, layered over the pink hiss.
  const drops = make((d) => {
    for (let n = 0; n < seconds * 90; n++) {
      const start = Math.floor(Math.random() * (d.length - 400));
      const size = 0.2 + Math.random() * 0.8;
      for (let i = 0; i < 300; i++) d[start + i] += (Math.random() * 2 - 1) * size * Math.exp(-i / 40);
    }
  });
  return { white, pink, brown, drops };
}

/** A looping noise bed through a filter; returns { gain, stop }. */
function bed(ctx, out, buffer, { type = 'lowpass', frequency = 1000, q = 0.7 } = {}) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(out);
  source.start(0, Math.random() * buffer.duration);
  return { source, filter, gain, stop: () => source.stop() };
}

/** Rain: a pink hiss and drop ticks. One gain controls both. */
export function rainBed(ctx, out, noise) {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const hiss = bed(ctx, gain, noise.pink, { type: 'bandpass', frequency: 2400, q: 0.35 });
  hiss.gain.gain.value = 0.9;
  const drops = bed(ctx, gain, noise.drops, { type: 'highpass', frequency: 1800, q: 0.5 });
  drops.gain.gain.value = 0.45;
  return { gain, stop: () => [hiss, drops].forEach((b) => b.stop()) };
}

/** Wind: brown noise whose filter and level drift slowly. */
export function windBed(ctx, out, noise) {
  const wind = bed(ctx, out, noise.brown, { frequency: 420, q: 1.2 });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const depth = ctx.createGain();
  depth.gain.value = 180;
  lfo.connect(depth).connect(wind.filter.frequency);
  lfo.start();
  return { gain: wind.gain, stop: () => (wind.stop(), lfo.stop()) };
}

/** The train rolling: a low rumble whose level and pan follow it (sound.frame). */
export function rumbleBed(ctx, out, noise) {
  const rumble = bed(ctx, out, noise.brown, { frequency: 260, q: 0.9 });
  return rumble;
}

/** A short shaped noise burst into `out`. */
function burst(ctx, out, buffer, { when, length, attack = 0.005, level = 1, type = 'bandpass', frequency = 1000, q = 1, sweepTo }) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(frequency, when);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, when + length);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(level, when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(when, Math.max(0, Math.random() * (buffer.duration - length - 0.1)));
  source.stop(when + length + 0.05);
}

/** One steam chuff (an exhaust beat): accented every fourth beat. */
export function chuff(ctx, out, noise, accent) {
  const when = ctx.currentTime;
  burst(ctx, out, noise.white, { when, length: 0.17, level: accent ? 1 : 0.65, frequency: 700, q: 0.8, sweepTo: 380 });
  burst(ctx, out, noise.brown, { when, length: 0.12, level: accent ? 0.7 : 0.4, type: 'lowpass', frequency: 300 });
}

/** A bogie over a rail joint: two wheelsets, clack-clack. */
export function clack(ctx, out, noise, gap = 0.075) {
  const t = ctx.currentTime;
  for (const when of [t, t + gap]) {
    burst(ctx, out, noise.white, { when, length: 0.045, attack: 0.002, level: 0.8, type: 'lowpass', frequency: 1600 });
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(95, when);
    thump.frequency.exponentialRampToValueAtTime(55, when + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.6, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    thump.connect(g).connect(out);
    thump.start(when);
    thump.stop(when + 0.08);
  }
}

/** Steam let off when the steam engine stands: a long hiss. */
export function hiss(ctx, out, noise) {
  burst(ctx, out, noise.white, { when: ctx.currentTime, length: 1.8, attack: 0.08, level: 0.5, type: 'highpass', frequency: 2500, q: 0.4 });
}

/** A bell-like tone: a few inharmonic partials with a long decay. */
function bell(ctx, out, frequency, when, level, decay = 1.6) {
  [
    [1, 1],
    [2.0, 0.35],
    [2.76, 0.22],
    [5.4, 0.08],
  ].forEach(([ratio, share]) => {
    const osc = ctx.createOscillator();
    osc.frequency.value = frequency * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(level * share, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay / ratio ** 0.4);
    osc.connect(g).connect(out);
    osc.start(when);
    osc.stop(when + decay + 0.1);
  });
}

/** The station gong before an announcement: three falling tones. */
export function gong(ctx, out) {
  const t = ctx.currentTime + 0.05;
  [784, 659, 523].forEach((f, i) => bell(ctx, out, f, t + i * 0.42, 0.5));
}

/** The old station's hand bell: a quick run of strikes. */
export function handBell(ctx, out) {
  const t = ctx.currentTime + 0.05;
  for (let i = 0; i < 6; i++) bell(ctx, out, 1480 + (i % 2) * 40, t + i * 0.16, 0.25, 0.6);
}

/** Doors closing: a run of short beeps. */
export function doorBeeps(ctx, out) {
  const t = ctx.currentTime + 0.05;
  for (let i = 0; i < 5; i++) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1250;
    const g = ctx.createGain();
    const when = t + i * 0.26;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.35, when + 0.01);
    g.gain.setValueAtTime(0.35, when + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
    osc.connect(g).connect(out);
    osc.start(when);
    osc.stop(when + 0.16);
  }
}

/** The conductor's whistle: a shrill trilled tone. */
export function conductorWhistle(ctx, out) {
  const t = ctx.currentTime + 0.05;
  const osc = ctx.createOscillator();
  osc.frequency.value = 2750;
  const trill = ctx.createOscillator();
  trill.frequency.value = 24;
  const trillDepth = ctx.createGain();
  trillDepth.gain.value = 60;
  trill.connect(trillDepth).connect(osc.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
  g.gain.setValueAtTime(0.18, t + 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  osc.connect(g).connect(out);
  [osc, trill].forEach((o) => {
    o.start(t);
    o.stop(t + 0.75);
  });
}

/** Distant thunder: a long low rumble. */
export function thunder(ctx, out, noise) {
  const t = ctx.currentTime;
  burst(ctx, out, noise.brown, { when: t, length: 3.2, attack: 0.25, level: 1, type: 'lowpass', frequency: 160, q: 0.5 });
  burst(ctx, out, noise.white, { when: t + 0.05, length: 1.2, attack: 0.05, level: 0.25, type: 'lowpass', frequency: 420, q: 0.5 });
}
