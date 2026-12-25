// The moving background. Two layers take turns, so a loop or a change of scene is a slow
// cross-fade and never a jump. Videos stop when the page is hidden.
import { sceneSource, stills } from './library.js?v=3603b480';
import { createShader } from './shaders.js?v=3603b480';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export function createStage(root, { onfail, onready, onstill }) {
  let current = null, timer = 0, token = 0;
  const skips = {}; // scenes whose largest file this device can't open
  const source = scene => sceneSource(scene, skips[scene.id]);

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
      const end = Math.min(scene.end || a.duration, a.duration);
      if (!b) { const got = a.buffered.length ? a.buffered.end(a.buffered.length - 1) : 0; if (got < end - 0.3 && a.currentTime < end - 6) return; b = video(scene, false); current.twin = b; }
      const len = end - Math.min(scene.start || 0, a.duration / 2);
      const fade = Math.min(1.8, len / 4);
      if (a.currentTime < end - fade * (a.playbackRate || 1)) return;
      if (b.readyState < 3) { if (a.currentTime >= end - 0.15) { a.currentTime = start(); a.play().catch(() => {}); } return; }
      root.style.setProperty('--loop', fade + 's');
      root.append(b); b.classList.add('looping'); b.play().catch(() => {}); fadeIn(b);
      const old = a; [a, b] = [b, a]; current.el = a; current.twin = b;
      setTimeout(() => { if (my !== token) return; old.pause(); old.classList.remove('on', 'looping'); old.currentTime = Math.min(scene.start || 0, old.duration / 2); }, fade * 1000 + 60);
    }, 120);
  }

  // A sharp still picture shows at once and stays until the video can play without stopping.
  const covers = new Set();
  function cover(scene, my) {
    const urls = stills(scene), el = new Image(); el.className = 'layer'; el.alt = ''; el.decoding = 'async';
    const next = () => { const u = urls.shift(); if (u && my === token) el.src = u; else el.remove(); };
    el.onerror = next;
    el.onload = () => { if (my !== token || current?.scene === scene) return; root.append(el); covers.add(el); fadeIn(el); onstill?.(el); };
    next(); return el;
  }
  const buffered = (el, to) => { for (let i = 0; i < el.buffered.length; i++) if (el.buffered.start(i) <= el.currentTime + 0.1 && el.buffered.end(i) >= to - 0.3) return true; return false; };
  // Settles once the video has enough to run on: all of it, or enough by the browser's own estimate.
  function smooth(el, scene, my, pic) {
    return new Promise(done => {
      const t0 = Date.now(); let since = 0;
      const end = ok => { clearInterval(t); done(ok); };
      el.addEventListener('canplaythrough', () => end(true), { once: true });
      el.addEventListener('error', () => end(false), { once: true });
      const t = setInterval(() => {
        if (my !== token) return end(false);
        const wait = Date.now() - t0, seen = covers.has(pic);
        if (el.readyState >= 2) { since ||= Date.now(); if (buffered(el, Math.min(scene.end || el.duration, el.duration)) || Date.now() - since > (seen ? 12000 : 2000)) end(true); } else if (wait > (seen ? 90000 : 15000)) end(false);
      }, 250);
    });
  }
  // On a slow line, gather a good stretch before going on, so it doesn't stutter.
  function gather(el, my) {
    el.addEventListener('waiting', () => {
      if (my !== token || el.paused || el !== current?.el || buffered(el, el.duration)) return;
      el.pause(); let gone = false;
      const go = () => { if (gone) return; gone = true; if (my === token && el === current?.el && !document.hidden && !still.matches) el.play().catch(() => {}); };
      el.addEventListener('canplaythrough', go, { once: true }); setTimeout(go, 10000);
    });
  }

  // Loads the next scene out of sight while this one goes on, then fades to it slowly. False when it didn't load or something else was chosen.
  async function ease(scene, onturn) {
    const my = token; let el;
    if (scene.src !== 'code') {
      if (!source(scene)) return false;
      el = video(scene, true); const t0 = Date.now(); let seen = 0;
      const ok = await new Promise(done => { const t = setInterval(() => {
        const end = x => { clearInterval(t); done(x); };
        if (my !== token || el.error) return end(false);
        if (el.readyState >= 2) { seen ||= Date.now(); if (buffered(el, Math.min(scene.end || el.duration, el.duration)) || (el.readyState === 4 && Date.now() - seen > 20000)) return end(true); }
        if (Date.now() - t0 > 120000) end(el.readyState === 4 && my === token);
      }, 250); });
      if (!ok) { el.removeAttribute('src'); el.load(); el.remove(); return false; }
    }
    onturn?.(); await show(scene, el || true); return true;
  }
  async function show(scene, eased) {
    const my = ++token, before = current, slow = eased ? 3500 : 1700;
    if (eased) { root.style.setProperty('--turn', '3.4s'); root.classList.add('easing'); setTimeout(() => root.classList.remove('easing'), 3600); }
    let pic = null;
    if (scene.src === 'code') {
      const el = createShader(scene.shader, still.matches);
      if (!el) return onfail?.(scene);
      clearInterval(timer);
      el.className = 'layer'; root.append(el); fadeIn(el); el.start();
      current = { scene, el };
    } else {
      if (!source(scene)) return onfail?.(scene);
      const ready = eased instanceof Element; if (!ready) pic = cover(scene, my);
      const el = ready ? eased : video(scene, true), ok = ready || await smooth(el, scene, my, pic);
      if (my !== token) { el.removeAttribute('src'); el.load(); el.remove(); drop(pic); return; }
      if (!ok) { el.remove(); drop(pic); if (el.error && sceneSource(scene, (skips[scene.id] || 0) + 1)) { skips[scene.id] = (skips[scene.id] || 0) + 1; return show(scene); } return onfail?.(scene); }
      clearInterval(timer);
      if (!still.matches && !document.hidden) el.play().catch(() => {});
      root.append(el); fadeIn(el);
      current = { scene, el, twin: null };
      runLoop(scene, el, null, my); gather(el, my);
    }
    if (before) { retire(before.el, slow); if (before.twin) { before.twin.removeAttribute('src'); before.twin.load(); before.twin.remove(); } }
    for (const c of covers) drop(c, 1700);
    onready?.(scene);
  }
  function drop(el, ms = 1700) { covers.delete(el); el.onload = el.onerror = null; setTimeout(() => el.remove(), ms); }
  const wake = () => {
    if (!current) return;
    const { el } = current;
    if (document.hidden || still.matches) { el.pause?.(); current.twin?.pause(); el.stop?.(); } else { el.play?.()?.catch?.(() => {}); el.start?.(); }
  };
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  return { show, ease, get scene() { return current?.scene; }, get el() { return [...covers].at(-1) || current?.el; } };
}
