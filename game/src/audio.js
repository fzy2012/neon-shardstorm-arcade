// Procedural sound effects from oscillators: no audio files, no network.
// The context is created lazily on the first user gesture, as browsers ask.

let audioContext = null;
let muted = false;

function ensureContext() {
  if (audioContext) return audioContext;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audioContext = new Ctor();
  return audioContext;
}

function blip(frequency, duration, type, volume, slideTo) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state === 'suspended') return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function playShoot() { blip(880, 0.07, 'square', 0.045, 320); }
export function playExplosion(big) { blip(big ? 160 : 240, big ? 0.4 : 0.2, 'sawtooth', 0.12, 40); }
export function playGraze() { blip(1560, 0.05, 'sine', 0.05, 2100); }
export function playPickup() { blip(660, 0.12, 'triangle', 0.09, 1180); }
export function playHurt() { blip(220, 0.3, 'sawtooth', 0.14, 55); }
export function playWaveClear() { blip(523, 0.18, 'triangle', 0.09, 1046); }
