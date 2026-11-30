// EMBERFALL — all sound is synthesized on the spot.
//
// There are no audio assets and no network fetches: every effect below is
// a handful of WebAudio oscillators plus a burst of filtered noise shaped
// into an envelope. The whole layer is best-effort — if the browser refuses
// to hand us an AudioContext the game simply plays silent, and nothing in
// the simulation ever depends on a sound having played.
//
// How it is organized:
//   * one lazy AudioContext, created on first use and resumed if suspended,
//   * two low-level "voices" — a pitched blip and a noise burst — that know
//     how to fade themselves out,
//   * a recipe table (SOUNDS) that describes every effect as data: a list
//     of voice parts, each with its own timing, so adding a new effect is
//     one more row instead of one more function,
//   * the public `sfx` object, built mechanically from that table.

// ---------------------------------------------------------------------------
// Context + mute state
// ---------------------------------------------------------------------------

// The single shared context. Null until the first sound is requested, and
// it stays null forever on browsers that will not provide one.
let audioCtx = null;

// True while the player has silenced the game (M key). Checked inside every
// voice, so muting mid-effect silences whatever comes next.
let soundOff = false;

// Make sure a context exists and is running, then hand it back. Returns
// null when audio is unavailable; callers treat that as "stay quiet".
export function ensureAudio() {
  if (!audioCtx) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctor();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Flip the mute flag and report the new state.
export function toggleMute() {
  soundOff = !soundOff;
  return soundOff;
}

// Read the mute flag without changing it.
export function isMuted() {
  return soundOff;
}

// Set the mute flag explicitly (true = silent). Same flag toggleMute flips.
export function setMuted(value) {
  soundOff = Boolean(value);
  return soundOff;
}

// ---------------------------------------------------------------------------
// The two voices
// ---------------------------------------------------------------------------

// A single pitched note: one oscillator whose gain falls away exponentially
// over `dur` seconds, optionally gliding down (or up) to `glide` hertz.
// `wave` is any OscillatorType the browser accepts.
function blip({ freq, dur, wave, vol, glide }) {
  if (soundOff) return;
  const ac = ensureAudio();
  if (!ac) return;

  const start = ac.currentTime;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(vol, start);
  amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
  amp.connect(ac.destination);

  const osc = ac.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (glide) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, glide), start + dur);
  }
  osc.connect(amp);
  osc.start(start);
  // A hair past the envelope so the tail never clicks off mid-fade.
  osc.stop(start + dur + 0.02);
}

// A burst of white noise through a low-pass filter, fading out over `dur`
// seconds. The raw samples already slope down linearly, so the thock /
// crunch / rustle underneath a tone never ends abruptly. `cutoff` sets how
// bright the burst sounds: low for thuds, high for swishes.
function burst({ dur, vol, cutoff }) {
  if (soundOff) return;
  const ac = ensureAudio();
  if (!ac) return;

  const start = ac.currentTime;
  const frames = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }

  const source = ac.createBufferSource();
  source.buffer = buffer;

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;

  const amp = ac.createGain();
  amp.gain.setValueAtTime(vol, start);
  amp.gain.exponentialRampToValueAtTime(0.001, start + dur);

  amp.connect(ac.destination);
  filter.connect(amp);
  source.connect(filter);
  source.start(start);
}

// Run `fn` after `ms` milliseconds. A tiny alias so recipes can read as
// "play this part a beat later" instead of raw setTimeout calls.
function after(ms, fn) {
  setTimeout(fn, ms);
}

// ---------------------------------------------------------------------------
// The recipe table
// ---------------------------------------------------------------------------
//
// Each effect is a list of parts. A part is either:
//   { voice: 'tone', freq, dur, wave, vol, glide? }
//   { voice: 'noise', dur, vol, cutoff }
// plus an optional `delay` in milliseconds — the part is scheduled that
// much later, which is how two-note chimes (dawn, game over) are written.
//
// The numbers below are the game's whole sound design: keep them in sync
// with what the player hears, but feel free to retune by editing rows.

const SOUNDS = {
  // Axe into wood: a low thud that slides down, under a woody knock.
  chop: [
    { voice: 'tone', freq: 140, dur: 0.08, wave: 'triangle', vol: 0.2, glide: 70 },
    { voice: 'noise', dur: 0.09, vol: 0.25, cutoff: 900 },
  ],
  // Pickaxe on stone: a short bright ping and a gritty scrape.
  rock: [
    { voice: 'tone', freq: 220, dur: 0.06, wave: 'square', vol: 0.08, glide: 160 },
    { voice: 'noise', dur: 0.07, vol: 0.2, cutoff: 1400 },
  ],
  // Picking something up: one clean rising sine blip.
  pickup: [
    { voice: 'tone', freq: 660, dur: 0.09, wave: 'sine', vol: 0.16, glide: 990 },
  ],
  // Something built: a deep wooden knock and a soft thump of settling.
  build: [
    { voice: 'tone', freq: 90, dur: 0.14, wave: 'triangle', vol: 0.25, glide: 60 },
    { voice: 'noise', dur: 0.12, vol: 0.28, cutoff: 500 },
  ],
  // Campfire catching: a warm swell with a long airy crackle over it.
  fire: [
    { voice: 'tone', freq: 320, dur: 0.3, wave: 'sine', vol: 0.05, glide: 520 },
    { voice: 'noise', dur: 0.4, vol: 0.08, cutoff: 2400 },
  ],
  // Axe swing through empty air: just the swish.
  swing: [
    { voice: 'noise', dur: 0.08, vol: 0.12, cutoff: 2600 },
  ],
  // Axe connecting: a harsh bite and a dull impact.
  hit: [
    { voice: 'tone', freq: 180, dur: 0.1, wave: 'sawtooth', vol: 0.12, glide: 90 },
    { voice: 'noise', dur: 0.1, vol: 0.3, cutoff: 700 },
  ],
  // The player getting hurt: a scrape, then a low sawtooth groan.
  hurt: [
    { voice: 'noise', dur: 0.15, vol: 0.2, cutoff: 600 },
    { voice: 'tone', freq: 220, dur: 0.25, wave: 'sawtooth', vol: 0.2, glide: 70 },
  ],
  // Eating: two quick happy chirps, the second a little lower.
  eat: [
    { voice: 'tone', freq: 700, dur: 0.08, wave: 'sine', vol: 0.12, glide: 880 },
    { voice: 'tone', freq: 520, dur: 0.08, wave: 'sine', vol: 0.14, glide: 700 },
  ],
  // "No": a single flat buzz, deliberately dull.
  deny: [
    { voice: 'tone', freq: 160, dur: 0.16, wave: 'square', vol: 0.1, glide: 120 },
  ],
  // Dawn breaking: a low note, then a bright fifth a beat later.
  dawn: [
    { voice: 'tone', freq: 523, dur: 0.35, wave: 'sine', vol: 0.14 },
    { voice: 'tone', freq: 784, dur: 0.4, wave: 'sine', vol: 0.12, delay: 140 },
  ],
  // Night falling: two low tones sinking together.
  night: [
    { voice: 'tone', freq: 98, dur: 0.6, wave: 'sine', vol: 0.14, glide: 65 },
    { voice: 'tone', freq: 196, dur: 0.5, wave: 'triangle', vol: 0.16, glide: 130 },
  ],
  // A wolf somewhere close: one long low sawtooth growl.
  growl: [
    { voice: 'tone', freq: 75, dur: 0.7, wave: 'sawtooth', vol: 0.1, glide: 55 },
  ],
  // Game over: a falling pair, the second note arriving a beat later.
  over: [
    { voice: 'tone', freq: 330, dur: 0.4, wave: 'triangle', vol: 0.18, glide: 165 },
    { voice: 'tone', freq: 220, dur: 0.7, wave: 'triangle', vol: 0.16, glide: 110, delay: 300 },
  ],
};

// Play one part of a recipe right now (or later, when it carries a delay).
function playPart(part) {
  const run = () => {
    if (part.voice === 'tone') blip(part);
    else burst(part);
  };
  if (part.delay) after(part.delay, run);
  else run();
}

// Play every part of the named recipe, in the order listed.
function playRecipe(name) {
  for (const part of SOUNDS[name]) playPart(part);
}

// ---------------------------------------------------------------------------
// Public sound board
// ---------------------------------------------------------------------------

// One method per recipe, so game code keeps calling `sfx.chop()` and the
// like. Built from the table so the method list can never drift from the
// recipes: a recipe with no method (or vice versa) is impossible.
export const sfx = Object.fromEntries(
  Object.keys(SOUNDS).map((name) => [name, () => playRecipe(name)]),
);
