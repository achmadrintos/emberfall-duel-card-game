// Every sound in Emberfall Duel is synthesized with WebAudio — card slaps,
// ember crackle, a low court drone. No audio files, nothing to download.

let ctx = null;
let muted = false;
let drone = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (muted && drone) { drone.gain.gain.value = 0; }
  if (!muted && drone) { drone.gain.gain.value = 0.035; }
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, freq = 900, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  draw() { noise(0.12, 0.05, 2400); },
  play() { noise(0.16, 0.14, 700); tone(180, 0.14, 'triangle', 0.1, 90); },
  summon() { tone(220, 0.25, 'triangle', 0.1, 440); noise(0.2, 0.05, 1600); },
  attack() { noise(0.14, 0.12, 500); tone(140, 0.16, 'sawtooth', 0.05, 70); },
  hit() { tone(90, 0.2, 'square', 0.09, 45); noise(0.12, 0.1, 350); },
  shield() { tone(880, 0.22, 'sine', 0.08, 1320); },
  death() { tone(320, 0.45, 'sawtooth', 0.06, 60); noise(0.35, 0.07, 400); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.07, null, i * 0.09)); },
  freeze() { tone(1400, 0.35, 'sine', 0.06, 700); noise(0.25, 0.04, 4000); },
  spell() { tone(660, 0.3, 'triangle', 0.09, 990); noise(0.25, 0.05, 2000); },
  turn() { tone(392, 0.18, 'triangle', 0.08); tone(587, 0.22, 'triangle', 0.08, null, 0.12); },
  error() { tone(160, 0.16, 'square', 0.05, 120); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.1, null, i * 0.14)); },
  lose() { [392, 370, 311, 262].forEach((f, i) => tone(f, 0.6, 'triangle', 0.09, null, i * 0.2)); },
};

export function startDrone() {
  if (!ensure() || drone) return;
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 320;
  for (const freq of [73.4, 110, 146.8]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    osc.connect(filter); osc.start();
  }
  filter.connect(gain).connect(ctx.destination);
  drone = { gain };
}
