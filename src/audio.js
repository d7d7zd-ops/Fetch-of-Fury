// 全部音效用 WebAudio 实时合成，无外部素材
let ctx, master, noiseBuf;
export const audio = { muted: false };

export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = audio.muted ? 0 : 0.35;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ctx.resume().catch(() => {});
}
export function setMuted(m) { audio.muted = m; if (master) master.gain.value = m ? 0 : 0.35; }

function tone(type, f0, f1, dur, vol = 0.5, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq, dur, vol = 0.5, type = 'lowpass', at = 0) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.25), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}
const FX = {
  kick: () => { tone('sine', 190, 55, 0.14, 0.6); noise(1800, 0.06, 0.25); },
  super: () => { tone('sine', 260, 40, 0.28, 0.9); noise(3000, 0.18, 0.5); tone('square', 700, 180, 0.1, 0.12); },
  boing: () => { tone('triangle', 180, 520, 0.09, 0.4); tone('triangle', 520, 240, 0.18, 0.35, 0.08); },
  bonk: () => { tone('square', 420, 90, 0.16, 0.35); tone('sine', 120, 45, 0.35, 0.9); [0, 1, 2, 3].forEach((i) => tone('sine', 1500 + (i % 2) * 400, 1900, 0.09, 0.1, 0.35 + i * 0.13)); },
  boom: () => { noise(1400, 0.9, 1); tone('sine', 130, 26, 0.8, 1); },
  chomp: () => { noise(900, 0.07, 0.5, 'bandpass'); tone('square', 150, 70, 0.07, 0.2); },
  growl: () => { tone('sawtooth', 85, 48, 0.45, 0.3); noise(400, 0.4, 0.3); },
  bowl: () => { tone('triangle', 900, 300, 0.12, 0.2); },
  steam: () => noise(5000, 0.8, 0.45, 'highpass'),
  zap: () => { noise(6000, 0.5, 0.8); tone('sawtooth', 1200, 60, 0.4, 0.35); },
  punch: () => { tone('triangle', 120, 700, 0.12, 0.5); tone('sine', 220, 45, 0.3, 0.9, 0.1); },
  gear: () => { for (let i = 0; i < 6; i++) tone('square', 160 + i * 25, 120, 0.06, 0.13, i * 0.09); },
  beep: () => tone('square', 520, 520, 0.12, 0.16),
  go: () => tone('square', 1040, 1040, 0.35, 0.18),
  crash: () => { noise(2600, 1.2, 1); tone('sine', 90, 24, 1.1, 1); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone('square', f, f, 0.2, 0.14, i * 0.14); tone('triangle', f / 2, f / 2, 0.22, 0.25, i * 0.14); }),
};
const last = {};
export function sfx(name, gap = 0.05) {
  if (!ctx || audio.muted || ctx.state !== 'running') return;
  if (ctx.currentTime - (last[name] ?? -9) < gap) return;
  last[name] = ctx.currentTime;
  FX[name]();
}
