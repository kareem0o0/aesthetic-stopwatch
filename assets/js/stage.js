// The moving background. Two layers take turns, so a loop or a change of scene is a slow
// cross-fade and never a jump. Videos stop when the page is hidden.
import { sceneSource, smallSource } from './library.js?v=87435bbd';
import { createShader } from './shaders.js?v=87435bbd';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export function createStage(root, { quality, onfail, onready }) {
  let current = null, timer = 0, token = 0, easier = 0;
  const source = scene => sceneSource(scene, quality(), undefined, easier);

  function video(scene, first) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.disableRemotePlayback = true; v.preload = 'auto'; v.className = 'layer';
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.src = source(scene);
    const from = scene.start || 0;
    v.addEventListener('loadedmetadata', () => { if (from) v.currentTime = Math.min(from, v.duration / 2); v.playbackRate = v.defaultPlaybackRate = scene.rate || 1; }, { once: true });
    root.append(v);
    if (!first) v.load();
    return v;
  }
  const fadeIn = el => { el.getBoundingClientRect(); el.classList.add('on'); };
  function retire(el, ms) { el.classList.remove('on'); setTimeout(() => { el.pause?.(); el.stop?.(); el.removeAttribute('src'); el.load?.(); el.remove(); }, ms); }

  // Each clip gets a twin that waits at the start and takes over near the end.
  function runLoop(scene, a, b, my) {
    clearInterval(timer);
    const start = () => Math.min(scene.start || 0, a.duration / 2);
    timer = setInterval(() => {
      if (my !== token || document.hidden || still.matches || !a.duration) return;
      // The twin waits until the first has arrived whole, so a big file is downloaded once and not twice.
      if (!b) { const got = a.buffered.length ? a.buffered.end(a.buffered.length - 1) : 0; if (got < a.duration - 0.3 && a.currentTime < a.duration - 6) return; b = video(scene, false); current.twin = b; }
      const end = Math.min(scene.end || a.duration, a.duration), len = end - Math.min(scene.start || 0, a.duration / 2);
      const fade = Math.min(1.8, len / 4);
      if (a.currentTime < end - fade * (a.playbackRate || 1)) return;
      if (b.readyState < 3) { if (a.currentTime >= end - 0.15) { a.currentTime = start(); a.play().catch(() => {}); } return; }
      root.style.setProperty('--loop', fade + 's');
      root.append(b); b.classList.add('looping'); b.play().catch(() => {}); fadeIn(b);
      const old = a; [a, b] = [b, a]; current.el = a; current.twin = b;
      setTimeout(() => { if (my !== token) return; old.pause(); old.classList.remove('on', 'looping'); old.currentTime = Math.min(scene.start || 0, old.duration / 2); }, fade * 1000 + 60);
    }, 120);
  }

  // While the first big file loads, a soft out-of-focus version stands in for it.
  function blur(scene, my) {
    const small = scene.poster || smallSource(scene); if (!small) return;
    const el = document.createElement(scene.poster ? 'img' : 'video'); el.className = 'layer soft'; el.alt = ''; if (!scene.poster) { el.muted = true; el.playsInline = true; }
    el.addEventListener(scene.poster ? 'load' : 'loadeddata', () => { if (my === token && !current) fadeIn(el); }, { once: true });
    el.src = small; root.prepend(el); softs.push(el);
  }
  const softs = [];
  // If this device can't play the big file smoothly, take the next size down, never below full HD.
  function keepUp(scene, el, my) {
    let bad = 0, stalls = 0, seen = null;
    el.addEventListener('waiting', () => { stalls++; });
    const look = setInterval(() => {
      if (my !== token) return clearInterval(look);
      if (document.hidden || el.paused || !el.getVideoPlaybackQuality) { seen = null; return; }
      const q = el.getVideoPlaybackQuality(), now = [q.totalVideoFrames, q.droppedVideoFrames];
      if (seen) { const all = now[0] - seen[0], lost = now[1] - seen[1]; if ((all > 20 && lost / all > 0.3) || stalls > 2) bad++; else bad = Math.max(0, bad - 1); }
      seen = now; stalls = 0;
      if (bad >= 3) { clearInterval(look); const was = source(scene); easier++; if (source(scene) !== was) show(scene); else easier--; }
    }, 3000);
  }

  async function show(scene) {
    const my = ++token, before = current;
    clearInterval(timer);
    if (scene.src === 'code') {
      const el = createShader(scene.shader, still.matches);
      if (!el) return onfail?.(scene);
      el.className = 'layer'; root.append(el); fadeIn(el); el.start();
      current = { scene, el };
    } else {
      if (!source(scene)) return onfail?.(scene);
      if (!before) blur(scene, my);
      const el = video(scene, true);
      const ok = await new Promise(done => {
        const t = setTimeout(() => done(el.readyState >= 2), 15000);
        el.addEventListener('canplay', () => { clearTimeout(t); done(true); }, { once: true });
        el.addEventListener('error', () => { clearTimeout(t); done(false); }, { once: true });
      });
      if (my !== token) { el.remove(); return; }
      if (!ok) { el.remove(); onfail?.(scene); return; }
      if (!still.matches && !document.hidden) el.play().catch(() => {});
      fadeIn(el);
      current = { scene, el, twin: null };
      runLoop(scene, el, null, my); keepUp(scene, el, my);
    }
    if (before) { retire(before.el, 1700); if (before.twin) { before.twin.removeAttribute('src'); before.twin.load(); before.twin.remove(); } }
    while (softs.length) { const el = softs.pop(); setTimeout(() => el.remove(), 1700); }
    onready?.(scene);
  }
  const wake = () => {
    if (!current) return;
    const { el } = current;
    if (document.hidden || still.matches) { el.pause?.(); current.twin?.pause(); el.stop?.(); } else { el.play?.()?.catch?.(() => {}); el.start?.(); }
  };
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  return { show, get scene() { return current?.scene; }, get el() { return current?.el; } };
}
