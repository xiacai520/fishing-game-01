// Tideledger — tiny WebAudio synth: splashes, plinks, reel clicks and a
// soft pentatonic pluck for catches. No audio files, no network.

let ctx = null;
let muted = false;
let master = null;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function ensure() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.2, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.15, freq = 900, delay = 0) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.25, 0.08, 1600); tone(520, 0.18, "sine", 0.05, 900); },
  splash(big = false) { noise(big ? 0.5 : 0.3, big ? 0.3 : 0.16, 700); tone(220, 0.2, "sine", 0.06, 110); },
  nibble() { tone(880, 0.07, "triangle", 0.1); },
  bite() { tone(1180, 0.1, "triangle", 0.16); tone(1560, 0.14, "triangle", 0.16, null, 0.08); noise(0.2, 0.14, 900); },
  hook() { tone(660, 0.12, "square", 0.06, 990); },
  reelTick() { tone(1900 + Math.random() * 400, 0.03, "square", 0.025); },
  strain() { tone(140, 0.16, "sawtooth", 0.05, 110); },
  snap() { noise(0.12, 0.25, 2400); tone(900, 0.2, "sawtooth", 0.08, 180); },
  escape() { tone(500, 0.35, "sine", 0.1, 240); noise(0.3, 0.12, 600, 0.05); },
  coin() { tone(1320, 0.09, "square", 0.05); tone(1760, 0.16, "square", 0.05, null, 0.07); },
  buy() { tone(880, 0.08, "triangle", 0.1); tone(1174, 0.12, "triangle", 0.1, null, 0.06); },
  deny() { tone(220, 0.16, "square", 0.06, 185); },
  levelUp() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.12, null, i * 0.09)); },
  quest() { [784, 988, 1318].forEach((f, i) => tone(f, 0.2, "triangle", 0.11, null, i * 0.08)); },
  catchJingle(rarity = 0) {
    const scale = [523, 587, 659, 784, 880, 1046, 1174, 1318];
    const notes = 3 + rarity;
    for (let i = 0; i < notes; i++) {
      tone(scale[Math.min(scale.length - 1, i + rarity)], 0.3, "triangle", 0.13, null, i * 0.1);
    }
    if (rarity >= 3) tone(1568, 0.5, "sine", 0.1, null, notes * 0.1);
  },
  ui() { tone(740, 0.05, "triangle", 0.06); },
};
