// No audio files, no network: every sound is a few WebAudio oscillators
// and a burst of shaped noise. All of it is best-effort — if the browser
// will not give us a context, the game simply stays quiet.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// One oscillator, fading out over dur seconds, sliding pitch if asked.
function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const gain = ac.createGain();
  const osc = ac.createOscillator();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  gain.connect(ac.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  }
  osc.connect(gain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Filtered noise, fading out — the thock, crunch and rustle underneath.
function noise(dur, vol, filterFreq) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  gain.connect(ac.destination);
  filter.connect(gain);
  src.connect(filter);
  src.start(t);
}

export const sfx = {
  chop() {
    tone(140, 0.08, 'triangle', 0.2, 70);
    noise(0.09, 0.25, 900);
  },
  rock() {
    tone(220, 0.06, 'square', 0.08, 160);
    noise(0.07, 0.2, 1400);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.16, 990);
  },
  build() {
    tone(90, 0.14, 'triangle', 0.25, 60);
    noise(0.12, 0.28, 500);
  },
  fire() {
    tone(320, 0.3, 'sine', 0.05, 520);
    noise(0.4, 0.08, 2400);
  },
  swing() {
    noise(0.08, 0.12, 2600);
  },
  hit() {
    tone(180, 0.1, 'sawtooth', 0.12, 90);
    noise(0.1, 0.3, 700);
  },
  hurt() {
    noise(0.15, 0.2, 600);
    tone(220, 0.25, 'sawtooth', 0.2, 70);
  },
  eat() {
    tone(700, 0.08, 'sine', 0.12, 880);
    tone(520, 0.08, 'sine', 0.14, 700);
  },
  deny() {
    tone(160, 0.16, 'square', 0.1, 120);
  },
  dawn() {
    setTimeout(() => tone(784, 0.4, 'sine', 0.12), 140);
    tone(523, 0.35, 'sine', 0.14);
  },
  night() {
    tone(98, 0.6, 'sine', 0.14, 65);
    tone(196, 0.5, 'triangle', 0.16, 130);
  },
  growl() {
    tone(75, 0.7, 'sawtooth', 0.1, 55);
  },
  over() {
    setTimeout(() => tone(220, 0.7, 'triangle', 0.16, 110), 300);
    tone(330, 0.4, 'triangle', 0.18, 165);
  },
};
