// The moving background. Two layers take turns, so a loop or a change of scene is a slow
// cross-fade and never a jump. Videos stop when the page is hidden.
import { sceneSource } from './library.js';
import { createShader } from './shaders.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export function createStage(root, { quality, onfail, onready }) {
  let current = null, timer = 0, token = 0;

  function video(scene, first) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.disableRemotePlayback = true; v.preload = 'auto'; v.className = 'layer';
    v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.src = sceneSource(scene, quality());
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
    timer = setInterval(() => {
      if (my !== token || document.hidden || still.matches || !a.duration) return;
      const end = Math.min(scene.end || a.duration, a.duration), len = end - Math.min(scene.start || 0, a.duration / 2);
      const fade = Math.min(1.8, len / 4);
      if (a.currentTime < end - fade * (a.playbackRate || 1)) return;
      if (b.readyState < 3) { if (a.currentTime >= end - 0.15) a.currentTime = Math.min(scene.start || 0, a.duration / 2); return; }
      root.style.setProperty('--loop', fade + 's');
      root.append(b); b.classList.add('looping'); b.play().catch(() => {}); fadeIn(b);
      const old = a; [a, b] = [b, a]; current.el = a; current.twin = b;
      setTimeout(() => { if (my !== token) return; old.pause(); old.classList.remove('on', 'looping'); old.currentTime = Math.min(scene.start || 0, old.duration / 2); }, fade * 1000 + 60);
    }, 120);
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
      if (!sceneSource(scene, quality())) return onfail?.(scene);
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
      const twin = still.matches ? null : video(scene, false);
      current = { scene, el, twin };
      if (twin) runLoop(scene, el, twin, my);
    }
    if (before) { retire(before.el, 1700); if (before.twin) { before.twin.removeAttribute('src'); before.twin.load(); before.twin.remove(); } }
    onready?.(scene);
  }
  const wake = () => {
    if (!current) return;
    const { el } = current;
    if (document.hidden || still.matches) { el.pause?.(); current.twin?.pause(); el.stop?.(); } else { el.play?.()?.catch?.(() => {}); el.start?.(); }
  };
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  return { show, get scene() { return current?.scene; } };
}
