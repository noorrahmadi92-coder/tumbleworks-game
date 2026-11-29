// Tumbleworks — Crash Yard: every sound is synthesized with WebAudio —
// no audio files, no network. Thuds, creaks, booms and a win chime, all
// from oscillators and filtered noise. Safe to call before any user
// gesture: the context is created lazily and stays silent until it can run.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    lastThud: 0,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
  };
  return audio;
}

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function playThud(audio, strength = 0.5) {
  const ctx = audio.ensure();
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  if (now - audio.lastThud < 0.06) return; // one thud per 60 ms at most
  audio.lastThud = now;
  // Low sine drop + a short noise burst: a wooden knock.
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140 + strength * 60, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
  gain.gain.setValueAtTime(0.25 * strength + 0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.08);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.18 * strength, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  src.connect(filter).connect(ng).connect(ctx.destination);
  src.start(now);
}

export function playCreak(audio) {
  const ctx = audio.ensure();
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  // A short descending sawtooth squeak: a beam giving way.
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function playBoom(audio) {
  const ctx = audio.ensure();
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.7);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(900, now);
  filter.frequency.exponentialRampToValueAtTime(90, now + 0.6);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(90, now);
  osc.frequency.exponentialRampToValueAtTime(30, now + 0.4);
  og.gain.setValueAtTime(0.5, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  osc.connect(og).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);
}

export function playChime(audio) {
  const ctx = audio.ensure();
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  // Three rising notes: the goal is done.
  [523.25, 659.25, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const t = now + i * 0.12;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

export function playClick(audio) {
  const ctx = audio.ensure();
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}
