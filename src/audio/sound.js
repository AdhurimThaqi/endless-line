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
// Only one loud sound at a time (station, whistle, train); a car under a loud sound is ducked.
// Sources (Pixabay, free to use): README "Sound". Cut and normalised with ffmpeg.
import ambienceUrl from '../assets/sounds/ambience.mp3?url';
import stationUrl from '../assets/sounds/station-intro.mp3?url';
import passUrl from '../assets/sounds/train-pass.mp3?url';
import whistleUrl from '../assets/sounds/whistle.mp3?url';
import carUrl from '../assets/sounds/car.mp3?url';

export const SOUND_URLS = { ambience: ambienceUrl, station: stationUrl, pass: passUrl, whistle: whistleUrl, car: carUrl };

const MUTE_KEY = 'endless-line:muted';
// Levels (the files are normalised to about the same loudness).
export const LEVEL = { ambience: 0.12, station: 0.45, pass: 0.5, whistle: 0.5, car: 0.2 };
const LOUD = new Set(['station', 'pass', 'whistle']);
const FADE_S = 0.5;

/** Playback rate of the passing train per era: the Krokodil (1919) deeper and slower. */
export const passRate = (index) => [1, 0.86, 0.94, 1, 1.05][index] ?? 1;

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
  let muted = readMuted(storage);
  let present = false; // the scene is on screen (AR: the ticket is found) and the page visible
  let files = null; // name → Promise<ArrayBuffer>, fetched before the first tap
  let buffers = null; // name → AudioBuffer, once decoded
  let ambience = null;
  let introPlayed = false;
  const voices = new Set(); // one-shots still playing
  const listeners = new Set();

  const at = () => ctx.currentTime;
  function ramp(param, value, seconds = FADE_S) {
    param.cancelScheduledValues(at());
    param.setValueAtTime(param.value, at());
    param.linearRampToValueAtTime(value, at() + seconds);
  }
  const audible = () => !muted && present && !document.hidden;

  function updateMaster(seconds) {
    if (master) ramp(master.gain, audible() ? 1 : 0, seconds);
  }

  async function decode() {
    const entries = await Promise.all(
      Object.entries(sound.preload()).map(async ([name, file]) => [name, await ctx.decodeAudioData((await file).slice(0))]),
    );
    buffers = Object.fromEntries(entries);
    if (present) startAmbience();
  }

  function startAmbience() {
    if (!buffers || ambience) return;
    const source = ctx.createBufferSource();
    source.buffer = buffers.ambience;
    source.loop = true; // the file is crossfaded into itself: no seam
    source.loopStart = 0.05; // inside the MP3's padding at both ends
    source.loopEnd = buffers.ambience.duration - 0.05;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(master);
    source.start(0, 0.05);
    ramp(gain.gain, LEVEL.ambience, 2.5);
    ambience = { source, gain };
  }

  const loudPlaying = () => [...voices].some((v) => LOUD.has(v.name));

  /**
   * Plays a one-shot. `follow()` → { gain, pan } is asked every frame (sound.frame) so the sound
   * moves with what makes it. Returns false when it did not play.
   */
  function play(name, { gain = 1, pan = 0, rate = 1, follow = null } = {}) {
    if (!buffers || !audible()) return false;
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
    return true;
  }

  const duck = (voice) => (voice.name === 'car' && loudPlaying() ? 0.5 : 1);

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
      if (!ctx) {
        ctx = new AudioContextImpl();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        decode().catch((error) => console.warn('Sound not loaded', error));
        // Nothing plays with the app in the background or the phone locked.
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) ctx.suspend();
          else ctx.resume();
          updateMaster(0.3);
        });
      }
      ctx.resume();
      updateMaster(FADE_S);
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
      if (present && ctx) startAmbience();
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
      return play('pass', { follow, rate: passRate(era) });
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
        voice.gain.gain.setTargetAtTime(level, at(), 0.1);
        voice.pan.pan.setTargetAtTime(where.pan, at(), 0.1);
      }
    },
    /** Era change, inspect mode, a new scene: the effects fade out (the ambience stays). */
    stopEffects(seconds = FADE_S) {
      if (!ctx) return;
      for (const voice of voices) stop(voice, seconds);
    },
    get playing() {
      return [...voices].map((v) => v.name);
    },
  };
  return sound;
}
