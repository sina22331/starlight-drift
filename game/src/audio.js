// audio.js — slow ambient music, synthesized live with WebAudio. No audio
// files, no network: two detuned pad oscillators drift through a low-pass
// filter, a slow LFO breathes the filter open and closed, and a soft chime
// answers each discovery. Starts only after the first gesture, as browsers
// require, and a mute toggle silences it.

let audioContext = null;
let masterGain = null;
let padNodes = null;
let musicOn = true;
let started = false;

function ensureContext() {
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = musicOn ? 0.5 : 0;
    masterGain.connect(audioContext.destination);
  } catch {
    audioContext = null;
  }
  return audioContext;
}

/** Start the ambient pad. Safe to call repeatedly; only starts once. */
export function startAmbientMusic() {
  if (started) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;
  started = true;
  try {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    filter.connect(masterGain);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Two slow voices a fifth apart, each slightly detuned for warmth.
    const voices = [
      { freq: 110.0, type: 'sine', gain: 0.10 },
      { freq: 110.0, type: 'triangle', gain: 0.05 },
      { freq: 164.81, type: 'sine', gain: 0.07 },
      { freq: 220.0, type: 'sine', gain: 0.04 },
    ];
    padNodes = [];
    for (const voice of voices) {
      const osc = ctx.createOscillator();
      osc.type = voice.type;
      osc.frequency.value = voice.freq;
      osc.detune.value = (Math.random() - 0.5) * 7;
      const gain = ctx.createGain();
      gain.gain.value = voice.gain;
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      padNodes.push(osc);
    }
  } catch {
    // Silence is fine: the game never depends on sound.
  }
}

/** A soft two-note chime when a discovery lands. */
export function playDiscoveryChime() {
  const ctx = ensureContext();
  if (!ctx || !masterGain || !musicOn) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    [523.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const start = now + i * 0.22;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 1.7);
    });
  } catch {
    // Chime is decoration; ignore audio failures.
  }
}

/** A quiet blip when a button or upgrade is used. */
export function playUiBlip() {
  const ctx = ensureContext();
  if (!ctx || !masterGain || !musicOn) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 660;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    // Ignore audio failures.
  }
}

/** Toggle music on/off. Returns the new state. */
export function toggleMusic() {
  musicOn = !musicOn;
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(musicOn ? 0.5 : 0, audioContext.currentTime, 0.1);
  }
  return musicOn;
}

export function isMusicOn() {
  return musicOn;
}
