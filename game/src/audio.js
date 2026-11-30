// Every sound is synthesised with WebAudio — no audio files, no network.
// Each effect is a few oscillators and a noise burst shaped by an envelope.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.2, 70); },
  rock() { noise(0.07, 0.2, 1400); tone(220, 0.06, 'square', 0.08, 160); },
  pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
  build() { noise(0.12, 0.28, 500); tone(90, 0.14, 'triangle', 0.25, 60); },
  fire() { noise(0.4, 0.08, 2400); tone(320, 0.3, 'sine', 0.05, 520); },
  swing() { noise(0.08, 0.12, 2600); },
  hit() { noise(0.1, 0.3, 700); tone(180, 0.1, 'sawtooth', 0.12, 90); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.2, 70); noise(0.15, 0.2, 600); },
  eat() { tone(520, 0.08, 'sine', 0.14, 700); tone(700, 0.08, 'sine', 0.12, 880); },
  deny() { tone(160, 0.16, 'square', 0.1, 120); },
  dawn() { tone(523, 0.35, 'sine', 0.14); setTimeout(() => tone(784, 0.4, 'sine', 0.12), 140); },
  night() { tone(196, 0.5, 'triangle', 0.16, 130); tone(98, 0.6, 'sine', 0.14, 65); },
  growl() { tone(75, 0.7, 'sawtooth', 0.1, 55); },
  over() { tone(330, 0.4, 'triangle', 0.18, 165); setTimeout(() => tone(220, 0.7, 'triangle', 0.16, 110), 300); },
};
