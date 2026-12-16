// F5 sound, back on 14.12.2026 with recorded clips (the synthesised version of 08.12 sounded
// artificial and was dropped). The central audio manager: loading, playback, the ambience loop,
// volume, stereo position, mute, and stopping everything when the scene is not active.
// What plays when is decided by the movement in the scene (src/audio/scene-audio.js), not by
// timers:
// - countryside ambience, a quiet seamless loop, fades in once the scene is shown;
// - station arrival, once, as the railway first appears;
// - 1902: the whistle as the train passes the old station, every second lap;
// - 1919–2019: an electric train passing as the locomotive comes towards the viewer; its volume
//   and pan follow the train while it plays;
// - a car passing as a car on the village road comes near; quieter than the train.
// - (15.12.2026) the station stop: the train brakes, stands and pulls away to a recording of a
//   train entering and leaving a station; the gong, door beeps or a conductor's whistle;
//   1902: the steam engine's chuffs, synced to its wheels, a hiss when it stands, the whistle
//   as it leaves; later trains: the rumble of the wheels and the clack of rail joints;
// - weather: rain, wind under snow and fog, distant thunder (src/audio/synth.js).
// Only one loud sound at a time (station, whistle, train); a car under a loud sound is ducked.
// Sources (Pixabay, free to use): README "Sound". Cut and normalised with ffmpeg.
import ambienceUrl from '../assets/sounds/ambience.mp3?url';
import stationUrl from '../assets/sounds/station-intro.mp3?url';
import passUrl from '../assets/sounds/train-pass.mp3?url';
import whistleUrl from '../assets/sounds/whistle.mp3?url';
import carUrl from '../assets/sounds/car.mp3?url';
import arriveUrl from '../assets/sounds/station-arrive.mp3?url';
import departUrl from '../assets/sounds/station-depart.mp3?url';
import announceArriveUrl from '../assets/sounds/announce-arrive.mp3?url';
import announceDepartUrl from '../assets/sounds/announce-depart.mp3?url';
import conductorUrl from '../assets/sounds/conductor-call.mp3?url';
import gongUrl from '../assets/sounds/station-gong.mp3?url';
import doorsUrl from '../assets/sounds/door-chime.mp3?url';
import steamPassUrl from '../assets/sounds/steam-pass.mp3?url';
import crowdUrl from '../assets/sounds/crowd.mp3?url';
import * as synth from './synth.js';

export const SOUND_URLS = {
  ambience: ambienceUrl,
  station: stationUrl,
  pass: passUrl,
  whistle: whistleUrl,
  car: carUrl,
  arrive: arriveUrl,
  depart: departUrl,
  // 15.12.2026: station voices (made with ElevenLabs) and recorded station sounds.
  announceArrive: announceArriveUrl,
  announceDepart: announceDepartUrl,
  conductor: conductorUrl,
  gong: gongUrl,
  doors: doorsUrl,
  steamPass: steamPassUrl,
  crowd: crowdUrl,
};

/** Weather sound: rain and wind levels, and how much the birds of the ambience are kept. */
export const WEATHER_MIX = {
  clear: { rain: 0, wind: 0, birds: 1 },
  rain: { rain: 0.22, wind: 0.05, birds: 0.3 },
  snow: { rain: 0, wind: 0.16, birds: 0.45 },
  fog: { rain: 0, wind: 0.07, birds: 0.65 },
};

const MUTE_KEY = 'endless-line:muted';
// Levels (the files are normalised to about the same loudness).
export const LEVEL = {
  ambience: 0.12,
  station: 0.45,
  pass: 0.5,
  whistle: 0.5,
  car: 0.2,
  arrive: 0.42,
  depart: 0.42,
  rumble: 0.22, // the train rolling, at full speed and nearest
  chuff: 0.2,
  clack: 0.12,
  signal: 0.16, // gong, hand bell, door beeps, conductor's whistle
  thunder: 0.35,
  announceArrive: 0.75, // over loudspeakers: clearly above the trains
  announceDepart: 0.75,
  conductor: 0.9, // a short shout: loud and clear over the platform
  gong: 0.3,
  doors: 0.25,
  steamPass: 0.5,
  crowd: 0.14, // on the platform, while people wait or board
};
const LOUD = new Set(['station', 'pass', 'whistle', 'arrive', 'depart', 'steamPass']);
const VOICES = new Set(['announceArrive', 'announceDepart', 'conductor']);
const FADE_S = 0.5;

/** Playback rate of the passing train per era: the Krokodil (1919) deeper and slower. */
export const passRate = (index) => [1, 0.86, 0.94, 1, 1.05][index] ?? 1;

/** decodeAudioData as a promise, also on older Safari (callback form only). */
function decodeFile(ctx, data) {
  return new Promise((resolve, reject) => {
    const result = ctx.decodeAudioData(data, resolve, reject);
    result?.then?.(resolve, reject);
  });
}

let silentKeeper = null;
/**
 * iPhones mute web audio while the ring/silent switch is on silent. Asking for a 'playback'
 * audio session (iOS 17+), and on older iOS a looping silent <audio> started in the tap, make
 * the sound play like a video's does: heard with the switch on silent.
 */
function playThroughSilentSwitch() {
  try {
    if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'playback';
  } catch {
    // not supported: the silent <audio> below does it
  }
  if (silentKeeper || typeof globalThis.Audio !== 'function' || typeof globalThis.Blob !== 'function') return;
  try {
    silentKeeper = new globalThis.Audio(URL.createObjectURL(silentWav()));
    silentKeeper.loop = true;
    silentKeeper.setAttribute?.('playsinline', '');
    Promise.resolve(silentKeeper.play?.()).catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) silentKeeper.pause?.();
      else Promise.resolve(silentKeeper.play?.()).catch(() => {});
    });
  } catch {
    // no <audio>: nothing to do
  }
}

/** Half a second of silence as a WAV file (8 kHz, 8 bit, mono). */
function silentWav() {
  const samples = 4000;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, 'data');
  view.setUint32(40, samples, true);
  bytes.fill(128, 44); // 8-bit silence is the middle value
  return new Blob([bytes], { type: 'audio/wav' });
}

export function readMuted(storage) {
  try {
    return storage?.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {{ storage?: Storage, fetchImpl?: typeof fetch, AudioContextImpl?: typeof AudioContext }} [options]
 */
export function createSound({
  storage = globalThis.localStorage,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  AudioContextImpl = globalThis.AudioContext ?? globalThis.webkitAudioContext,
} = {}) {
  let ctx = null;
  let master = null;
  let under = null; // everything but one-shots goes through here, so it can dip under a voice
  let muted = readMuted(storage);
  let present = false; // the scene is on screen (AR: the ticket is found) and the page visible
  let files = null; // name → Promise<ArrayBuffer>, fetched before the first tap
  let buffers = null; // name → AudioBuffer, once decoded
  let ambience = null;
  let introPlayed = false;
  let noise = null; // synthesised noise buffers (synth.makeNoise)
  let beds = null; // { rain, wind, rumble }: looping beds, faded by setWeather / train
  let weather = 'clear';
  const voices = new Set(); // one-shots still playing
  const listeners = new Set();

  const at = () => ctx.currentTime;
  /** Eases param towards value; a non-finite value (a bad frame in AR) is skipped, never thrown. */
  function glide(param, value, seconds) {
    if (Number.isFinite(value)) param.setTargetAtTime(value, at(), seconds);
  }
  function ramp(param, value, seconds = FADE_S) {
    if (!Number.isFinite(value)) return;
    param.cancelScheduledValues(at());
    param.setValueAtTime(param.value, at());
    param.linearRampToValueAtTime(value, at() + seconds);
  }
  const audible = () => !muted && present && !document.hidden;
  function wake() {
    if (ctx && ctx.state !== 'running' && !document.hidden) Promise.resolve(ctx.resume?.()).catch(() => {});
  }

  function updateMaster(seconds) {
    if (master) ramp(master.gain, audible() ? 1 : 0, seconds);
  }

  async function decode() {
    const entries = await Promise.all(
      Object.entries(sound.preload()).map(async ([name, file]) => {
        try {
          return [name, await decodeFile(ctx, (await file).slice(0))];
        } catch (error) {
          console.warn('Sound not loaded:', name, error); // one bad file must not silence the rest
          return [name, null];
        }
      }),
    );
    buffers = Object.fromEntries(entries.filter(([, buffer]) => buffer));
    if (present) startAmbience();
    startCrowd();
  }

  /** The platform crowd: a quiet loop whose level and pan follow the station (sound.crowd). */
  function startCrowd() {
    if (!beds || beds.crowd || !buffers?.crowd) return;
    const source = ctx.createBufferSource();
    source.buffer = buffers.crowd;
    source.loop = true;
    source.loopStart = 0.05;
    source.loopEnd = buffers.crowd.duration - 0.05;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    source.connect(gain).connect(pan).connect(under);
    source.start(0, Math.random() * 10);
    beds.crowd = { source, gain, pan };
  }

  function startBeds() {
    if (beds || !ctx) return;
    noise = synth.makeNoise(ctx);
    const rumblePan = ctx.createStereoPanner();
    rumblePan.connect(under);
    beds = {
      rain: synth.rainBed(ctx, under, noise),
      wind: synth.windBed(ctx, under, noise),
      rumble: { ...synth.rumbleBed(ctx, rumblePan, noise), pan: rumblePan },
    };
    applyWeather(0.1);
    startCrowd();
  }

  function applyWeather(seconds = 2) {
    if (!beds) return;
    const mix = WEATHER_MIX[weather] ?? WEATHER_MIX.clear;
    ramp(beds.rain.gain.gain, mix.rain, seconds);
    ramp(beds.wind.gain.gain, mix.wind, seconds);
    if (ambience) ramp(ambience.gain.gain, LEVEL.ambience * mix.birds, seconds);
  }

  /** A synthesised one-shot at a place in the mix: synth function(ctx, out, noise, ...args). */
  function blip(make, level, where, ...args) {
    if (!ctx || !noise || !audible()) return false;
    const g = ctx.createGain();
    g.gain.value = level * (where?.gain ?? 1);
    const p = ctx.createStereoPanner();
    p.pan.value = where?.pan ?? 0;
    g.connect(p).connect(under); // hiss, bell, chuffs, thunder: they dip under a voice too
    make(ctx, g, noise, ...args);
    setTimeout(() => {
      g.disconnect();
      p.disconnect();
    }, 6000);
    return true;
  }

  function startAmbience() {
    if (!buffers?.ambience || ambience) return;
    const source = ctx.createBufferSource();
    source.buffer = buffers.ambience;
    source.loop = true; // the file is crossfaded into itself: no seam
    source.loopStart = 0.05; // inside the MP3's padding at both ends
    source.loopEnd = buffers.ambience.duration - 0.05;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(under);
    source.start(0, 0.05);
    ramp(gain.gain, LEVEL.ambience * (WEATHER_MIX[weather] ?? WEATHER_MIX.clear).birds, 2.5);
    ambience = { source, gain };
  }

  const loudPlaying = () => [...voices].some((v) => LOUD.has(v.name));

  /**
   * Plays a one-shot. `follow()` → { gain, pan } is asked every frame (sound.frame) so the sound
   * moves with what makes it. Returns false when it did not play.
   */
  function play(name, { gain = 1, pan = 0, rate = 1, follow = null } = {}) {
    if (!buffers?.[name] || !audible()) return false;
    if (LOUD.has(name) && loudPlaying()) return false; // never two loud sounds at once
    if (name === 'car' && [...voices].some((v) => v.name === 'car')) return false; // one car at a time
    const source = ctx.createBufferSource();
    source.buffer = buffers[name];
    source.playbackRate.value = rate;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    const voice = { name, source, gain: g, pan: p, follow, base: LEVEL[name] };
    const start = follow?.() ?? { gain, pan };
    g.gain.value = 0;
    p.pan.value = start.pan;
    source.connect(g).connect(p).connect(master);
    source.start();
    ramp(g.gain, voice.base * start.gain * duck(voice), 0.08); // short fade-in, no click
    source.onended = () => voices.delete(voice);
    voices.add(voice);
    if (VOICES.has(name)) dipUnder(buffers[name].duration / rate);
    return true;
  }

  const voicePlaying = () => [...voices].some((v) => VOICES.has(v.name));

  /** While a voice speaks, the ambience, crowd, weather and small effects dip, so it is heard. */
  function dipUnder(seconds) {
    const g = under.gain;
    g.cancelScheduledValues(at());
    g.setValueAtTime(g.value, at());
    g.linearRampToValueAtTime(0.3, at() + 0.15);
    g.setValueAtTime(0.3, at() + seconds);
    g.linearRampToValueAtTime(1, at() + seconds + 0.6);
  }
  // Cars give way to the trains; the trains' recordings give way to an announcement.
  const duck = (voice) => {
    if (voice.name === 'car' && loudPlaying()) return 0.5;
    if (LOUD.has(voice.name) && voicePlaying()) return 0.4;
    return 1;
  };

  function stop(voice, seconds = FADE_S) {
    ramp(voice.gain.gain, 0, seconds);
    voice.source.stop(at() + seconds + 0.05);
    voice.follow = null;
  }

  const sound = {
    get muted() {
      return muted;
    },
    get ready() {
      return Boolean(buffers);
    },
    /** Fetches the files early (no audio is made yet): the first sound is then ready at once. */
    preload() {
      files ??= Object.fromEntries(
        Object.entries(SOUND_URLS).map(([name, url]) => [name, fetchImpl(url).then((r) => r.arrayBuffer())]),
      );
      for (const file of Object.values(files)) file.catch(() => {});
      return files;
    },
    /** In the tap that starts AR or the 3D view: browsers (iOS above all) only allow audio then. */
    unlock() {
      if (!AudioContextImpl) return;
      playThroughSilentSwitch();
      if (!ctx) {
        ctx = new AudioContextImpl();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        under = ctx.createGain();
        under.connect(master);
        decode().catch((error) => console.warn('Sound not loaded', error));
        // Nothing plays with the app in the background or the phone locked.
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) ctx.suspend();
          else wake();
          updateMaster(0.3);
        });
        // iOS can pause the audio when the camera starts or a call comes in ('interrupted'),
        // and only lets it run again in a tap: try again on every touch while it is not running.
        ctx.addEventListener?.('statechange', () => {
          if (ctx.state === 'interrupted' && !document.hidden) wake();
        });
        for (const type of ['pointerdown', 'touchend', 'click']) document.addEventListener(type, wake, true);
      }
      wake();
      startBeds();
      updateMaster(FADE_S);
    },
    /** 'clear', 'rain', 'snow' or 'fog': the weather's sound fades in over two seconds. */
    setWeather(mode) {
      weather = WEATHER_MIX[mode] ? mode : 'clear';
      applyWeather();
    },
    get weather() {
      return weather;
    },
    /**
     * Every frame: the train's rolling sound. `where` { gain, pan } from its place, `speed` its
     * share of full speed (0 standing); null: no train to hear.
     */
    rolling(where, speed) {
      if (!beds) return;
      const level = where ? LEVEL.rumble * where.gain * where.gain * Math.min(1, speed) * (loudPlaying() ? 0.45 : 1) : 0;
      glide(beds.rumble.gain.gain, level, 0.15);
      if (where) glide(beds.rumble.pan.pan, where.pan, 0.15);
    },
    /** A steam exhaust beat, synced to the wheels by scene-audio. */
    chuff(where, accent) {
      return blip((c, out, n) => synth.chuff(c, out, n, accent), LEVEL.chuff, where);
    },
    /** A bogie over a rail joint. */
    clack(where, speed) {
      return blip((c, out, n) => synth.clack(c, out, n, 0.075 / Math.max(0.3, speed)), LEVEL.clack * Math.min(1, speed + 0.2), where);
    },
    /** The steam engine standing: it lets off steam. */
    hiss(where) {
      return blip(synth.hiss, LEVEL.chuff, where);
    },
    /** Station signals: 'gong' (1964 on), 'bell' (old station), 'doors', 'whistle' (conductor). */
    signal(kind, where) {
      if (kind === 'gong' && sound.station('gong', () => where)) return true;
      if (kind === 'doors' && sound.station('doors', () => where)) return true;
      const make = { gong: synth.gong, bell: synth.handBell, doors: synth.doorBeeps, whistle: synth.conductorWhistle }[kind];
      return make ? blip(make, LEVEL.signal, where) : false;
    },
    thunder() {
      return blip(synth.thunder, LEVEL.thunder, { gain: 1, pan: Math.random() * 1.2 - 0.6 });
    },
    /** The recorded train braking into the station, following it. */
    arrive(follow) {
      return play('arrive', { follow });
    },
    /** The recorded train pulling out of the station, following it. */
    depart(follow) {
      return play('depart', { follow });
    },
    setMuted(value) {
      muted = Boolean(value);
      try {
        storage?.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        /* private mode: just not remembered */
      }
      updateMaster(0.25);
      for (const listener of listeners) listener(muted);
    },
    onMuteChange(listener) {
      listeners.add(listener);
    },
    /** The scene is on screen (AR: while the ticket is found). The first time: the ambience. */
    setPresent(value) {
      present = Boolean(value);
      updateMaster(present ? FADE_S : 0.8);
      if (present && ctx) {
        startAmbience();
        startBeds();
      }
    },
    /** Once per visit, as the railway first appears. */
    intro() {
      if (introPlayed || !buffers || !present) return;
      introPlayed = true; // tried once: muted now means no intro later either
      play('station');
    },
    whistle(follow) {
      return play('whistle', { follow });
    },
    pass(follow, era) {
      return era === 0 ? play('steamPass', { follow }) : play('pass', { follow, rate: passRate(era) });
    },
    /** Length of a loaded sound in seconds (0 until decoded). */
    duration(name) {
      return buffers?.[name]?.duration ?? 0;
    },
    /** A recorded station sound or voice: 'gong', 'doors', 'conductor', 'announceArrive', 'announceDepart'. */
    station(name, follow) {
      if (!buffers?.[name]) return false;
      if (VOICES.has(name) && voicePlaying()) return false; // one voice at a time
      return play(name, { follow });
    },
    /** Every frame: the platform crowd. `where` from the station; `busy` 0 … 1 (people about). */
    crowd(where, busy) {
      if (!beds?.crowd) return;
      const level = where ? LEVEL.crowd * where.gain * busy : 0;
      glide(beds.crowd.gain.gain, level, 0.4);
      if (where) glide(beds.crowd.pan.pan, where.pan, 0.4);
    },
    car(follow) {
      return play('car', { follow });
    },
    /** Every frame: sounds that follow something move with it; `pace` 0 (standing) … 1. */
    frame(pace = 1) {
      if (!ctx) return;
      for (const voice of voices) {
        if (!voice.follow) continue;
        const where = voice.follow();
        if (!where) {
          stop(voice); // what made it is gone (hidden in a tunnel, or another era)
          continue;
        }
        const level = voice.base * where.gain * duck(voice) * (voice.name === 'pass' ? pace : 1);
        glide(voice.gain.gain, level, 0.1);
        glide(voice.pan.pan, where.pan, 0.1);
      }
    },
    /** Fades out every playing one-shot of that name (e.g. 'pass' when the train brakes). */
    stopSound(name, seconds = FADE_S) {
      if (!ctx) return;
      for (const voice of voices) if (voice.name === name) stop(voice, seconds);
      for (const voice of voices) if (voice.name === name) voices.delete(voice); // no longer counts as loud
    },
    /** Era change, inspect mode, a new scene: the effects fade out (the ambience stays). */
    stopEffects(seconds = FADE_S) {
      if (!ctx) return;
      // A station voice already speaking finishes its sentence, also across an era change.
      for (const voice of voices) if (!VOICES.has(voice.name)) stop(voice, seconds);
    },
    get playing() {
      return [...voices].map((v) => v.name);
    },
  };
  return sound;
}
