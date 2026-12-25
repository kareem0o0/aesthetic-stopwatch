// Background sounds made on the spot with Web Audio: nothing to download, no licences, no loops to notice.
export const SOUNDS = [['rain', 'Rain'], ['waves', 'Waves'], ['wind', 'Wind'], ['fire', 'Fire'], ['stream', 'Stream'], ['night', 'Night crickets'], ['brown', 'Deep noise']];
let ctx, out, noise; const live = {};
export function audio() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); const lim = ctx.createDynamicsCompressor(); out.connect(lim); lim.connect(ctx.destination);
    noise = ctx.createBuffer(2, ctx.sampleRate * 7, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = noise.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const f = ctx.sampleRate * 0.05 | 0; for (let i = 0; i < f; i++) { const m = i / f; d[i] = d[i] * Math.sqrt(m) + d[d.length - f + i] * Math.sqrt(1 - m); } } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const hiss = (rate = 1) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopEnd = noise.duration - 0.05; s.playbackRate.value = rate; s.start(0, Math.random() * 5); return s; };
const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const vol = v => { const x = ctx.createGain(); x.gain.value = v; return x; };
const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n.at(-1); };
function sway(param, depth, hz) { const o = ctx.createOscillator(), a = vol(depth); o.frequency.value = hz; o.connect(a); a.connect(param); o.start(); return o; }

const make = {
  brown(g) { const s = hiss(0.6); chain(s, filt('lowpass', 170, 0.3), filt('lowpass', 420, 0.3), vol(2.6), g); return [s]; },
  rain(g) {
    const a = hiss(), b = hiss(1.3), c = hiss(0.8); chain(a, filt('highpass', 900), filt('lowpass', 7500), vol(0.16), g); chain(c, filt('lowpass', 480), vol(0.24), g);
    const pat = vol(0.05); chain(b, filt('bandpass', 2600, 1.2), pat, g); return [a, b, c, sway(pat.gain, 0.025, 0.13)];
  },
  waves(g) { const a = hiss(0.7), b = hiss(1.1), s1 = vol(0.3), s2 = vol(0.06); chain(a, filt('lowpass', 520), s1, g); chain(b, filt('highpass', 1100), filt('lowpass', 5200), s2, g); return [a, b, sway(s1.gain, 0.2, 0.085), sway(s2.gain, 0.055, 0.085), sway(s1.gain, 0.08, 0.031)]; },
  wind(g) { const a = hiss(0.8), f = filt('bandpass', 420, 1.1), v = vol(0.5); chain(a, f, v, g); return [a, sway(f.frequency, 190, 0.07), sway(f.frequency, 90, 0.19), sway(v.gain, 0.22, 0.05)]; },
  stream(g) { const a = hiss(1.2), b = hiss(0.9), f = filt('bandpass', 1500, 0.9), f2 = filt('bandpass', 640, 1.4); chain(a, f, vol(0.2), g); chain(b, f2, vol(0.3), g); return [a, b, sway(f.frequency, 340, 0.43), sway(f2.frequency, 130, 0.71), sway(f.frequency, 200, 1.13)]; },
  fire(g) {
    const a = hiss(0.6), v = vol(0.5); chain(a, filt('lowpass', 260), v, g);
    const t = setInterval(() => { if (Math.random() < 0.55 && ctx.state === 'running') { const n = ctx.createBufferSource(); n.buffer = noise; const e = vol(0), at = ctx.currentTime + Math.random() * 0.1, d = 0.008 + Math.random() * 0.05; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(0.1 + Math.random() * 0.5, at + 0.002); e.gain.exponentialRampToValueAtTime(0.001, at + d); chain(n, filt('bandpass', 900 + Math.random() * 3200, 1.5), e, g); n.start(at, Math.random() * 5, d + 0.02); } }, 90);
    return [a, sway(v.gain, 0.15, 0.4), { stop: () => clearInterval(t) }];
  },
  night(g) {
    const parts = []; for (const [f, r, p] of [[4300, 15, -0.6], [4720, 17.5, 0.5], [3900, 13, 0.1]]) { const o = ctx.createOscillator(); o.frequency.value = f; const chirp = vol(0.5), slow = vol(0.5), pan = ctx.createStereoPanner(); pan.pan.value = p; chain(o, chirp, slow, vol(0.018), pan, g); o.start(); parts.push(o, sway(chirp.gain, 0.5, r), sway(slow.gain, 0.5, 0.3 + Math.abs(p) * 0.3)); }
    const a = hiss(0.7); chain(a, filt('lowpass', 300), vol(0.18), g); parts.push(a); return parts;
  },
};
export function setSound(name, level) {
  if (level > 0) audio();
  let x = live[name];
  if (!x && level > 0) { const g = vol(0); g.connect(out); x = live[name] = { g, parts: make[name](g) }; }
  if (!x) return;
  x.g.gain.setTargetAtTime((level / 100) ** 1.6, ctx.currentTime, 0.4);
  clearTimeout(x.end);
  if (!level) x.end = setTimeout(() => { x.parts.forEach(p => p.stop()); x.g.disconnect(); delete live[name]; }, 2500);
}
export function hush(quiet) { if (out) out.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, 0.3); }

// A soft bell, wooden tap or bowl when a session ends.
export function chime(kind = 'bell', level = 60) {
  if (kind === 'none') return;
  const c = audio(), t = c.currentTime + 0.05, master = vol((level / 100) ** 1.5 * 0.5); master.connect(ctx.destination);
  const tone = (f, at, len, v, type = 'sine') => { const o = c.createOscillator(), e = vol(0); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0, t + at); e.gain.linearRampToValueAtTime(v, t + at + 0.012); e.gain.exponentialRampToValueAtTime(0.0008, t + at + len); chain(o, e, master); o.start(t + at); o.stop(t + at + len + 0.1); };
  if (kind === 'bell') [[659.3, 0], [880, 0.32], [1108.7, 0.64]].forEach(([f, a]) => { tone(f, a, 2.6, 0.32); tone(f * 2.01, a, 1.2, 0.07); });
  if (kind === 'wood') [0, 0.24, 0.8, 1.04].forEach(a => { tone(740, a, 0.16, 0.5, 'triangle'); tone(1480, a, 0.07, 0.2); });
  if (kind === 'bowl') { tone(220, 0, 6, 0.4); tone(221.4, 0, 6, 0.25); tone(601, 0, 4, 0.14); tone(1170, 0, 2.4, 0.05); }
}

// "Endless drift": slow notes chosen as it goes, for when there is no connection or no wish for tracks.
let drift = null;
export function startDrift(level) {
  if (drift) return; const c = audio(), g = vol(0), wet = c.createDelay(2), fb = vol(0.45), lp = filt('lowpass', 1500); wet.delayTime.value = 0.62;
  g.connect(out); g.connect(wet); wet.connect(lp); lp.connect(fb); fb.connect(wet); lp.connect(out);
  const chords = [[130.8, 196, 246.9, 329.6], [110, 164.8, 220, 261.6], [87.3, 174.6, 220, 329.6], [98, 146.8, 246.9, 293.7]], top = [523.3, 587.3, 659.3, 784, 880, 987.8]; let i = 0;
  const pad = (f, at, len, v) => { for (const det of [-3, 4]) { const o = c.createOscillator(), e = vol(0); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(v, at + len * 0.4); e.gain.linearRampToValueAtTime(0, at + len); chain(o, filt('lowpass', 900), e, g); o.start(at); o.stop(at + len + 0.1); } };
  const key = (f, at) => { const o = c.createOscillator(), e = vol(0); o.frequency.value = f; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(0.09, at + 0.02); e.gain.exponentialRampToValueAtTime(0.0006, at + 3.2); chain(o, e, g); o.start(at); o.stop(at + 3.4); };
  const bar = () => { if (c.state !== 'running') return; const at = c.currentTime + 0.1; chords[i++ % 4].forEach(f => pad(f, at, 11, 0.045)); for (let n = 0; n < 5; n++) if (Math.random() < 0.65) key(top[Math.random() * top.length | 0] / (Math.random() < 0.4 ? 2 : 1), at + n * 1.6 + Math.random() * 0.5); };
  bar(); drift = { g, t: setInterval(bar, 8000), stop() { clearInterval(this.t); g.gain.setTargetAtTime(0, c.currentTime, 0.5); setTimeout(() => { g.disconnect(); lp.disconnect(); }, 4000); } };
  driftLevel(level);
}
export function driftLevel(v) { drift?.g.gain.setTargetAtTime((v / 100) ** 1.4 * 1.5, ctx.currentTime, 0.4); }
export function stopDrift() { drift?.stop(); drift = null; }
