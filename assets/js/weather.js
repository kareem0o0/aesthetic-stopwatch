// Snow, rain, petals, fireflies and dust over any background.
// Move the pointer and they answer: snow blows aside and can be swept off the ledge,
// rain parts as if you held an umbrella, petals swirl, fireflies come closer.
import { load, save } from './store.js?v=3603b480';
export const WEATHER = [['snow', 'Snow'], ['rain', 'Rain'], ['petals', 'Petals'], ['leaves', 'Leaves'], ['fireflies', 'Fireflies'], ['dust', 'Dust light']];

export function createWeather(canvas) {
  const g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let mix = {}, w = 0, h = 0, k = 1, raf = 0, last = 0, bits = [], pile = [],
    layers = {}, slow = 0, thin = 1, time = 0;
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, on: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const STEP = 8, ORDER = ['dust', 'fireflies', 'rain', 'leaves', 'petals', 'snow'];

  // A new window size, like going in or out of full screen: everything in the air and the snow that
  // has settled stretch along, nothing starts over.
  const stretch = (from, n) => Float32Array.from({ length: n }, (_, i) => { const at = i / (n - 1) * (from.length - 1), a = Math.floor(at), b = Math.min(from.length - 1, a + 1); return from[a] + (from[b] - from[a]) * (at - a) || 0; });
  function fit() {
    const w0 = w, h0 = h; if (!innerWidth || !innerHeight) return;
    k = Math.min(devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight;
    canvas.width = w * k; canvas.height = h * k; g.setTransform(k, 0, 0, k, 0, 0);
    const n = Math.ceil(w / STEP) + 2; pile = pile.length > 1 ? stretch(pile, n) : new Float32Array(n);
    if (w0) for (const kind in layers) for (const b of layers[kind]) { b.x *= w / w0; b.y *= h / h0; }
  }
  // The settled snow is kept on this device, so it is still there after a reload.
  let keptAt = 0;
  function keepSnow() { keptAt = Date.now(); if (mix.snow) save('snow', Array.from(pile, x => Math.round(x * 10) / 10)); else save('snow', []); }
  const base = { snow: 340, rain: 280, petals: 60, leaves: 46, fireflies: 38, dust: 90 };
  // Several kinds together share the sky, so each one thins out a little.
  function count(kind) { const n = Object.keys(mix).length; return Math.round((base[kind] || 0) * (0.25 + mix[kind] / 66) * Math.min(1, Math.max(0.4, w / 1300)) * (kind === 'leaves' || kind === 'petals' ? 1 : thin) * (n > 1 ? 1.15 / Math.sqrt(n) : 1)); }
  function born(kind, first) {
    const b = { x: rnd(-40, w + 40), y: first ? rnd(-h * 0.1, h) : -20, z: Math.random(), a: rnd(0, 6.28), s: rnd(0.4, 1.4), vx: 0, vy: 0 };
    if (kind === 'fireflies' || kind === 'dust') b.y = rnd(kind === 'dust' ? 0 : h * 0.3, h);
    return b;
  }
  function fill() { for (const kind in layers) if (!mix[kind]) delete layers[kind]; for (const kind in mix) { const l = layers[kind] ||= [], n = count(kind); while (l.length < n) l.push(born(kind, true)); l.length = n; } }

  function frame(at) {
    raf = requestAnimationFrame(frame);
    if (at - last < 15) return;
    const gap = Math.min(50, at - last), dt = gap / 16.7; if (at - last > 34) { if (++slow > 40 && thin > 0.35) { thin -= 0.15; slow = 0; fill(); } } last = at; time += gap / 1000;
    if (mix.snow && Date.now() - keptAt > 5000) keepSnow();
    g.clearRect(0, 0, w, h);
    ptr.vx *= 0.9; ptr.vy *= 0.9; ptr.on = Math.max(0, ptr.on - 0.01 * dt);
    const breeze = Math.sin(time * 0.21) * 0.35 + Math.sin(time * 0.07 + 2) * 0.3;
    for (const kind of ORDER) if (layers[kind]) { bits = layers[kind]; draw[kind](dt, breeze); }
  }
  // How strongly the pointer pushes something at x, y. 0 when it is far or idle.
  function near(b, r) { const dx = b.x - ptr.x, dy = b.y - ptr.y, d = Math.hypot(dx, dy) || 1; return d < r && ptr.on > 0 ? { f: (1 - d / r) * Math.min(1, ptr.on * 1.5), dx: dx / d, dy: dy / d } : null; }

  // One soft flake, drawn once and stamped: near ones are blurred like they would be in a photo.
  const flake = document.createElement('canvas'); flake.width = flake.height = 64;
  { const c = flake.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }
  const draw = {
    snow(dt, breeze) {
      for (const b of bits) {
        const r = 1.6 + b.z ** 3 * 8.5; const p = near(b, 130);
        if (p) { b.vx += (p.dx * 0.7 + ptr.vx * 0.05) * p.f * dt; b.vy += (p.dy * 0.35 + ptr.vy * 0.03) * p.f * dt; }
        b.vx *= 0.96; b.vy *= 0.96; b.a += 0.012 * b.s * dt;
        b.x += (Math.sin(b.a) * 0.35 + breeze * (0.5 + b.z) + b.vx) * dt; b.y += (0.35 + b.z * 1.05 + b.vy) * dt;
        const i = Math.max(0, Math.min(pile.length - 1, Math.round(b.x / STEP)));
        if (b.y > h - pile[i]) { if (b.z > 0.35 && pile[i] < 46) { pile[i] += 0.5 * b.z; if (i) pile[i - 1] += 0.25 * b.z; if (i < pile.length - 1) pile[i + 1] += 0.25 * b.z; } Object.assign(b, born('snow')); }
        if (b.x < -50) b.x = w + 40; if (b.x > w + 50) b.x = -40;
        g.globalAlpha = b.z > 0.9 ? 0.55 : 0.45 + b.z * 0.5; g.drawImage(flake, b.x - r, b.y - r, r * 2, r * 2);
      }
      // The snow that has settled, slowly evening out. Sweep it with the pointer.
      if (ptr.on > 0.2 && ptr.y > h - 90) for (let i = 0; i < pile.length; i++) { const d = Math.abs(i * STEP - ptr.x); if (d < 46 && h - pile[i] < ptr.y + 26) { const take = pile[i] * 0.22 * dt; pile[i] -= take; const j = i + (ptr.vx >= 0 ? 7 : -7); if (pile[j] !== undefined && pile[j] < 60) pile[j] += take * 0.8; } }
      for (let i = 1; i < pile.length - 1; i++) pile[i] += ((pile[i - 1] + pile[i + 1]) / 2 - pile[i]) * 0.02 * dt;
      g.globalAlpha = 0.9; const shade = g.createLinearGradient(0, h - 50, 0, h); shade.addColorStop(0, '#fff'); shade.addColorStop(1, '#cfdcf2'); g.fillStyle = shade;
      g.beginPath(); g.moveTo(0, h + 2); for (let i = 0; i < pile.length; i++) g.lineTo(i * STEP, h + 1 - pile[i]); g.lineTo(w + STEP, h + 2); g.fill(); g.globalAlpha = 1;
    },
    rain(dt, breeze) {
      g.strokeStyle = '#d5e4ff'; g.lineCap = 'round'; const lean = -0.1 + breeze * 0.12;
      for (const b of bits) {
        const v = (9 + b.z * 11) * dt; let push = 0;
        // Drops that would land on the pointer slide off an invisible umbrella.
        if (ptr.on > 0) { const dx = b.x - ptr.x, dy = b.y - (ptr.y - 26); if (Math.abs(dx) < 74 && dy > -34 && dy < 170 && dy > -34 + dx * dx / 130) push = Math.sign(dx || 1) * (76 - Math.abs(dx)) * 0.3; }
        b.x += lean * v + push * dt; b.y += v;
        g.globalAlpha = 0.2 + b.z * 0.42; g.lineWidth = 0.7 + b.z * 1.1; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - lean * 1.6 * (6 + b.z * 14), b.y - (6 + b.z * 14)); g.stroke();
        if (b.y > h - 4 - b.z * 26) { g.globalAlpha = 0.22 * b.z; g.lineWidth = 0.8; g.beginPath(); g.ellipse(b.x, h - 4 - b.z * 26, 3 + b.z * 5, 1.4, 0, 0, 6.283); g.stroke(); Object.assign(b, born('rain')); b.y = rnd(-120, -10); }
      }
      g.globalAlpha = 1;
    },
    petals(dt, breeze) { drift(dt, breeze, ['#ffc9d9', '#ffb3c9', '#ffe1ea'], (s) => { g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.7, 0, s); g.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.6, 0, -s); g.fill(); }, 0.55); },
    leaves(dt, breeze) { drift(dt, breeze, ['#d98a3d', '#c4622d', '#e2b04a', '#a8502c'], (s) => { g.beginPath(); g.moveTo(0, -s * 1.3); g.quadraticCurveTo(s, -s * 0.2, 0, s * 1.2); g.quadraticCurveTo(-s, -s * 0.2, 0, -s * 1.3); g.fill(); g.strokeStyle = 'rgba(60,25,10,.35)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.6); g.stroke(); }, 0.75); },
    fireflies(dt) {
      g.globalCompositeOperation = 'lighter';
      for (const b of bits) {
        b.a += 0.02 * dt * b.s; b.vx += (Math.cos(b.a * 1.3 + b.z * 9) * 0.02) * dt; b.vy += (Math.sin(b.a + b.z * 20) * 0.02) * dt;
        if (ptr.on > 0) { const dx = ptr.x - b.x, dy = ptr.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 260) { const f = d > 60 ? 0.018 : -0.03; b.vx += dx / d * f * dt; b.vy += dy / d * f * dt; } }
        b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < -20) b.x = w + 20; if (b.x > w + 20) b.x = -20; if (b.y < h * 0.15) b.vy += 0.02; if (b.y > h + 10) b.vy -= 0.04;
        const glow = Math.max(0, Math.sin(b.a * 1.7 + b.z * 30)) ** 2, r = 7 + b.z * 12; const c = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        c.addColorStop(0, `rgba(255,246,170,${0.95 * glow})`); c.addColorStop(0.2, `rgba(226,240,120,${0.45 * glow})`); c.addColorStop(1, 'rgba(190,220,90,0)'); g.fillStyle = c; g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
    },
    dust(dt) {
      g.fillStyle = '#fff3d6';
      for (const b of bits) {
        const p = near(b, 120); if (p) { b.vx += (ptr.vx * 0.02 + p.dx * 0.1) * p.f * dt; b.vy += (ptr.vy * 0.02 + p.dy * 0.1) * p.f * dt; }
        b.a += 0.01 * dt * b.s; b.vx *= 0.97; b.vy *= 0.97; b.x += (Math.sin(b.a) * 0.16 + 0.06 + b.vx) * dt; b.y += (Math.cos(b.a * 0.8) * 0.1 - 0.07 + b.vy) * dt;
        if (b.y < -10) b.y = h + 8; if (b.y > h + 12) b.y = -8; if (b.x > w + 10) b.x = -8; if (b.x < -10) b.x = w + 8;
        g.globalAlpha = (0.12 + 0.4 * b.z) * (0.55 + 0.45 * Math.sin(b.a * 2.2)); g.beginPath(); g.arc(b.x, b.y, 0.5 + b.z * 1.6, 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
    },
  };
  function drift(dt, breeze, colors, shape, weight) {
    bits.forEach((b, i) => {
      const p = near(b, 170); if (p) { b.vx += (p.dx * 0.35 + ptr.vx * 0.07 - p.dy * 0.35) * p.f * dt; b.vy += (p.dy * 0.2 + ptr.vy * 0.05 + p.dx * 0.35) * p.f * dt; b.a += p.f * 0.08 * dt; }
      b.vx *= 0.97; b.vy *= 0.97; b.a += 0.012 * b.s * dt;
      b.x += (0.5 + breeze + Math.sin(b.a * 1.7) * 0.7 + b.vx) * dt; b.y += ((0.45 + b.z * 0.7) * (weight + 0.35) + Math.cos(b.a * 1.7) * 0.25 + b.vy) * dt;
      if (b.y > h + 24) Object.assign(b, born('petals')); if (b.x > w + 50) b.x = -40; if (b.x < -60) b.x = w + 40;
      const s = 4 + b.z * 6; g.save(); g.translate(b.x, b.y); g.rotate(b.a * 1.4); g.scale(0.35 + 0.65 * Math.abs(Math.cos(b.a * 2.3)), 1); g.globalAlpha = 0.45 + b.z * 0.5; g.fillStyle = colors[i % colors.length]; shape(s); g.restore();
    });
  }

  addEventListener('pointermove', e => { if (ptr.x > -900) { ptr.vx = Math.max(-40, Math.min(40, e.clientX - ptr.x)); ptr.vy = Math.max(-40, Math.min(40, e.clientY - ptr.y)); } ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = 1.4; }, { passive: true });
  addEventListener('pointerdown', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = 2; for (const kind in layers) if (kind !== 'rain') for (const b of layers[kind]) { const p = near(b, 230); if (p) { b.vx += p.dx * p.f * 6; b.vy += p.dy * p.f * 5; } } }, { passive: true });
  addEventListener('resize', () => { if (!w) return; fit(); fill(); if (on() && !raf) run(); });
  addEventListener('pagehide', () => { if (w) keepSnow(); });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  const on = () => Object.keys(mix).length > 0;
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (!on() || document.hidden || still.matches) { if (!on() || still.matches) g.clearRect(0, 0, canvas.width, canvas.height); return; }
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  return {
    // next is what to show and how much of each, like { snow: 50, leaves: 30 }.
    set(next) { const before = Object.keys(mix).join(); mix = Object.fromEntries(Object.entries(next).filter(([kind]) => draw[kind])); if (!w) { const old = load('snow', []); if (mix.snow && old.length > 1) pile = old; fit(); } if (Object.keys(mix).join() !== before) { thin = 1; if (!mix.snow) { pile.fill(0); keepSnow(); } } fill(); run(); },
    blocked: () => still.matches,
  };
}
