// All sound is synthesized with WebAudio: no audio files, no network.
// Thuds, creaks, booms and a win chime, each a couple of oscillators.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function setMuted(m) {
  muted = m;
}

function tone(freq, dur, type, vol, slideTo = 0, delay = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Headless or blocked audio must never break the game.
  }
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  } catch {
    // ignore
  }
}

export function playThud(strength) {
  tone(90 + strength * 40, 0.12, 'sine', Math.min(0.25, 0.08 + strength * 0.12), 45);
  noise(0.08, 0.08, 400);
}

export function playCreak() {
  tone(320, 0.18, 'sawtooth', 0.05, 140);
}

export function playBoom() {
  noise(0.7, 0.5, 300);
  tone(70, 0.6, 'sine', 0.4, 28);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.16, 0, i * 0.11));
}

export function playClick() {
  tone(660, 0.06, 'square', 0.05, 440);
}

export function playPlace() {
  tone(220, 0.08, 'triangle', 0.1, 180);
}
