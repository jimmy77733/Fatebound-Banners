// Procedural WebAudio: sword, bow, fire, shield, miss, victory. No audio files.
let ctx = null, muted = false;
export const toggleMute = () => { muted = !muted; return muted; };

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { noise(0.12, 0.04); tone(220, 0.1, 'sine', 0.04, 180); },
  sword: () => { noise(0.16, 0.14); tone(1400, 0.12, 'sawtooth', 0.05, 300); },
  bow: () => { tone(900, 0.14, 'triangle', 0.08, 240); noise(0.08, 0.05); },
  fire: () => { noise(0.4, 0.16); tone(160, 0.4, 'sawtooth', 0.07, 60); },
  shield: () => { tone(520, 0.25, 'sine', 0.1); tone(780, 0.3, 'sine', 0.07, null, 0.06); },
  miss: () => tone(500, 0.18, 'sine', 0.07, 220),
  crit: () => { tone(1180, 0.2, 'square', 0.07, 1760); noise(0.2, 0.12); },
  death: () => tone(320, 0.5, 'triangle', 0.1, 70),
  fate: () => { tone(880, 0.16, 'sine', 0.07); tone(1320, 0.22, 'sine', 0.06, null, 0.09); },
  turn: () => tone(440, 0.14, 'triangle', 0.07, 587),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)),
};
