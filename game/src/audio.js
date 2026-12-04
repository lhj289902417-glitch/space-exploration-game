// audio.js — every sound is synthesized with WebAudio; no audio files at all.
// The context starts on the first key press or click, as browsers require.

export function createSoundBank() {
  return { ctx: null, master: null, thrustGain: null, muted: false, scanPingAt: 0 };
}

export function ensureAudio(bank) {
  if (bank.ctx) {
    if (bank.ctx.state === 'suspended') bank.ctx.resume();
    return bank.ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  const ctx = new Ctor();
  bank.ctx = ctx;
  bank.master = ctx.createGain();
  bank.master.gain.value = bank.muted ? 0 : 0.5;
  bank.master.connect(ctx.destination);
  startThrustHum(bank);
  return ctx;
}

export function toggleMute(bank) {
  bank.muted = !bank.muted;
  if (bank.master) bank.master.gain.value = bank.muted ? 0 : 0.5;
  return bank.muted;
}

// A low filtered sawtooth whose gain follows the engine, so drift sounds quiet.
function startThrustHum(bank) {
  const ctx = bank.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 52;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  bank.thrustGain = ctx.createGain();
  bank.thrustGain.gain.value = 0;
  osc.connect(filter).connect(bank.thrustGain).connect(bank.master);
  osc.start();
  bank.thrustOsc = osc;
}

export function setThrustLevel(bank, level, boosting) {
  if (!bank.ctx || !bank.thrustGain) return;
  const t = bank.ctx.currentTime;
  bank.thrustGain.gain.setTargetAtTime(level * 0.16, t, 0.09);
  bank.thrustOsc.frequency.setTargetAtTime(boosting ? 84 : 56, t, 0.12);
}

function tone(bank, freq, delay, length, type, volume, glideTo) {
  if (!bank.ctx) return;
  const ctx = bank.ctx;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(bank.master);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

// A soft sonar ping while a scan is held, pitch rising with progress.
export function playScanPing(bank, progress, nowSeconds) {
  if (!bank.ctx || nowSeconds < bank.scanPingAt) return;
  bank.scanPingAt = nowSeconds + 0.34;
  tone(bank, 620 + progress * 520, 0, 0.22, 'sine', 0.16);
}

// The discovery chime: a small rising arpeggio that lands like a stamp in the log.
export function playDiscoveryChime(bank) {
  tone(bank, 523.25, 0, 0.5, 'sine', 0.22);
  tone(bank, 659.25, 0.09, 0.5, 'sine', 0.22);
  tone(bank, 783.99, 0.18, 0.7, 'sine', 0.24);
  tone(bank, 1046.5, 0.27, 0.9, 'triangle', 0.2);
}

export function playDockClunk(bank) {
  tone(bank, 140, 0, 0.28, 'triangle', 0.3, 72);
  tone(bank, 880, 0.12, 0.18, 'sine', 0.12);
}

export function playUpgradeChime(bank) {
  tone(bank, 440, 0, 0.3, 'triangle', 0.2);
  tone(bank, 660, 0.08, 0.4, 'triangle', 0.2);
}

export function playRockHit(bank) {
  tone(bank, 96, 0, 0.32, 'square', 0.16, 48);
}

export function playAlarm(bank) {
  tone(bank, 196, 0, 0.24, 'square', 0.1);
  tone(bank, 196, 0.3, 0.24, 'square', 0.1);
}

export function playSelectBlip(bank) {
  tone(bank, 740, 0, 0.12, 'sine', 0.12, 990);
}
