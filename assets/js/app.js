import { settings, set, load, save, favorites, hidden, dayKey } from './store.js?v=c9034e6e';
import { pick } from './pick.js?v=c9034e6e';
import { createTimer, format } from './timer.js?v=c9034e6e';
import { library, loadLibrary, resolveCommons, smallSource, isSharp, credit } from './library.js?v=c9034e6e';
import { createStage } from './stage.js?v=c9034e6e';
import { createWeather, WEATHER } from './weather.js?v=c9034e6e';
import { SOUNDS, audio, setSound, hush, chime, startDrift, stopDrift, driftLevel } from './ambient.js?v=c9034e6e';
import { createSpotify, createEmbed, embedUrl, redirectUri } from './spotify.js?v=c9034e6e';

const $ = id => document.getElementById(id), body = document.body;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safe = u => (/^https:\/\//.test(u || '') ? esc(u) : '');
const icon = n => `<svg><use href="#i-${n}"/></svg>`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const human = ms => { const m = Math.floor(ms / 60000); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + (m % 60 ? m % 60 + 'm' : ''); };
let toastTimer; function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3600); }

/* ---------- timer ---------- */
const timer = createTimer({ state: load('timer', { length: settings.countdown * 60000 }), options: () => settings.pomo });
const PHASE = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const log = load('log', {});
timer.on('study', ({ ms, at }) => { const d = dayKey(at); log[d] = (log[d] || 0) + ms; save('log', log); drawToday(); });
timer.on('change', () => { save('timer', timer.state); drawTimer(); awake(); });
timer.on('finish', ({ finished, next, late }) => {
  const away = late > 90000;
  const text = finished === 'countdown' ? 'Time is up. Nice work.' : finished === 'focus' ? `Focus done. Time for a ${next === 'long' ? 'long' : 'short'} break.` : 'Break over. Ready to focus?';
  toast(away ? text + ' It ended while you were away.' : text);
  if (away) return;
  if (settings.chime !== 'none') chime(settings.chime, settings.chimeVolume);
  if (settings.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') try { new Notification('Aesthetic Stopwatch', { body: text, icon: 'assets/img/icon-180.png' }); } catch { /* some phones only allow this from a service worker */ }
});

let shown = '';
function drawClock() {
  const s = timer.state, e = timer.elapsed(), t = timer.target();
  const ms = s.mode === 'stopwatch' ? e : Math.max(0, t - e);
  const f = format(ms, { decimals: settings.decimals && s.mode === 'stopwatch', up: s.mode !== 'stopwatch' });
  if (f.main !== shown) {
    shown = f.main;
    $('digits').innerHTML = [...f.main].map(c => `<i${c === ':' ? ' class="c"' : ''}>${c}</i>`).join('');
    body.classList.toggle('long', f.main.length > 5);
    document.title = s.running || e ? `${f.main} · ${s.mode === 'pomodoro' ? PHASE[s.phase] : 'Aesthetic Stopwatch'}` : 'Aesthetic Stopwatch: a calm study timer with lofi scenes and music';
  }
  $('dec').textContent = f.dec;
}
function drawTimer() {
  const s = timer.state, e = timer.elapsed();
  document.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === s.mode; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  $('goBtn').textContent = s.running ? 'Pause' : s.done ? 'Again' : e ? 'Resume' : 'Start';
  $('goBtn').classList.toggle('running', s.running);
  $('sideBtn').hidden = s.mode === 'countdown';
  $('sideBtn').textContent = s.mode === 'pomodoro' ? 'Skip' : 'Lap';
  $('sideBtn').disabled = s.mode === 'stopwatch' && !e && !s.running;
  $('resetBtn').disabled = !e && !s.running && s.phase === 'focus' && s.round === 1;
  $('note').innerHTML = s.mode === 'pomodoro' ? `${PHASE[s.phase]} <span class="dots" aria-label="Round ${s.round} of ${settings.pomo.rounds}">${Array.from({ length: settings.pomo.rounds }, (_, i) => `<b class="${i < s.round - (s.phase === 'focus' ? 1 : 0) ? 'on' : ''}"></b>`).join('')}</span>` : s.done ? 'Done. Take a breath.' : '';
  const fresh = !s.running && !e;
  if (s.mode === 'countdown' && (fresh || s.done)) {
    const m = Math.round(s.length / 60000);
    $('extra').innerHTML = `<span class="stepper"><button data-add="-5" aria-label="5 minutes less">−</button><input id="mins" type="number" inputmode="numeric" min="1" max="1439" value="${m}" aria-label="Minutes"><span>min</span><button data-add="5" aria-label="5 minutes more">+</button></span>` + [25, 45, 60, 90, 120].map(n => `<button class="chip" data-min="${n}" aria-pressed="${n === m}">${n < 60 ? n + 'm' : n % 60 ? '1h 30m' : n / 60 + 'h'}</button>`).join('');
  } else if (s.mode === 'pomodoro' && fresh && s.phase === 'focus' && s.round === 1) {
    const p = settings.pomo;
    $('extra').innerHTML = [[25, 5, 15], [50, 10, 20], [90, 20, 30]].map(([a, b, c]) => `<button class="chip" data-pomo="${a},${b},${c}" aria-pressed="${p.focus === a && p.short === b}">${a} / ${b}</button>`).join('') + '<button class="chip" data-panel="settings">Change times</button>';
  } else $('extra').innerHTML = '';
  $('laps').innerHTML = s.laps.slice(0, 40).map((x, i, all) => `<li><b>${s.laps.length - i}</b>${format(x - (s.laps[i + 1] || 0), { decimals: true }).main}${format(x - (s.laps[i + 1] || 0), { decimals: true }).dec}</li>`).join('');
  shown = ''; drawClock(); drawToday();
}
function frame() { drawClock(); if (settings.decimals && timer.state.running && timer.state.mode === 'stopwatch' && !document.hidden) requestAnimationFrame(frame); }
function beat() { timer.tick(); if (timer.state.running) { drawClock(); if (Date.now() - lastSave > 20000) { lastSave = Date.now(); timer.credit(); save('timer', timer.state); } } dayCheck(); shuffleTick(); }
let lastSave = Date.now();
try { new Worker('assets/js/tick.js?v=c9034e6e').onmessage = beat; } catch { setInterval(beat, 500); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { beat(); drawClock(); requestAnimationFrame(frame); awake(); } });
addEventListener('pagehide', () => { if (timer.state.running) timer.credit(); save('timer', timer.state); });

// With the setting on, the music stops with the timer and returns with it, unless you worked the music yourself in between.
let held = false;
function musicFollows() {
  if (!timer.state.running) { if (settings.pauseMusic && playing()) { pauseMusic(); held = true; keep(); } return; }
  if (held && !playing()) source === 'spotify' ? far(remote.toggle()) : play();
  held = false;
}
function go() { audio(); timer.toggle(); musicFollows(); requestAnimationFrame(frame); if (timer.state.running && settings.autoFocus) focus(true); }
$('goBtn').onclick = go;
$('resetBtn').onclick = () => timer.reset();
$('sideBtn').onclick = () => (timer.state.mode === 'pomodoro' ? timer.skip() : timer.lap());
document.querySelector('.modes').addEventListener('click', e => e.target.dataset.mode && timer.setMode(e.target.dataset.mode));
document.querySelector('.modes').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const all = [...e.currentTarget.children], n = all[(all.indexOf(e.target) + d + 3) % 3]; timer.setMode(n.dataset.mode); n.focus(); });
function length(m) { m = Math.min(1439, Math.max(1, Math.round(m) || 1)); set({ countdown: m }); timer.reset(); timer.setLength(m * 60000); }
$('extra').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.min) length(+b.dataset.min);
  if (b.dataset.add) { const m = +$('mins').value; length(m + +b.dataset.add < 1 ? 1 : m === 1 && +b.dataset.add > 0 ? 5 : m + +b.dataset.add); }
  if (b.dataset.pomo) { const [focusM, short, long] = b.dataset.pomo.split(',').map(Number); set({ pomo: { ...settings.pomo, focus: focusM, short, long } }); drawTimer(); }
});
$('extra').addEventListener('change', e => { if (e.target.id === 'mins') length(+e.target.value); });
$('extra').addEventListener('keydown', e => { if (e.target.id === 'mins' && e.key === 'Enter') { length(+e.target.value); go(); $('goBtn').focus(); } });

/* ---------- today: list and study time ---------- */
let tasks = load('tasks', []);
const pending = () => (timer.state.running && timer.isStudy() ? Math.max(0, Math.min(timer.elapsed(), timer.target()) - timer.state.logged) : 0);
function drawToday() { const t = (log[dayKey()] || 0) + pending(); $('todayTime').textContent = human(t); }
function drawTask() { const t = tasks.find(x => x.now && !x.done) || tasks.find(x => !x.done); $('taskLine').textContent = t ? t.text : tasks.length ? 'All done for today' : 'What are you studying?'; $('taskLine').classList.toggle('blank', !t); }
const saveTasks = () => { save('tasks', tasks); drawTask(); };

/* ---------- backgrounds ---------- */
const favScenes = favorites('scenes'), hideScenes = hidden('scenes');
let failures = 0;
const stage = createStage($('stage'), {
  onfail(scene) { // a source is down or offline: try another, then fall back to one painted by code
    if (scene.src === 'code') return; // no graphics here either: the plain dark page is calm enough
    failures++; const rest = usable().filter(s => s.id !== scene.id);
    show(failures > 2 || !rest.length ? { id: 'xaurora', src: 'code', shader: 'aurora', cat: 'light', name: 'Aurora, painted by code' } : pickFrom(rest), false);
  },
  onstill: snap,
  onready() { failures = 0; setTimeout(snap, 900); },
});
const portrait = () => innerHeight > innerWidth * 1.1;
const fits = s => !s.tall || portrait();
const usable = () => library.scenes.filter(s => fits(s) && !hideScenes.has(s.id) && (s.src !== 'commons' || (s.sources && isSharp(s))));
const pickFrom = a => a[Math.floor(Math.random() * a.length)];
let scene = null, recent = [];
async function show(s, keep = true, how) {
  if (!s) return;
  if (s.src === 'commons' && !s.sources) { await resolveCommons([s]); if (!s.sources) return stage.show({ src: 'commons' }); }
  if (!how) name(s, keep); // a shuffled one takes the name only when it is really on screen
  else return stage.ease(s, () => name(s, keep));
  return stage.show(s);
}
function name(s, keep) {
  since = Date.now(); scene = s; recent = [s.id, ...recent].slice(0, 12);
  if (keep) save('scene', { item: s, day: dayKey(), at: since });
  const cat = library.categories.find(c => c.id === s.cat); document.documentElement.style.setProperty('--accent', cat?.accent || '#ffc98a');
  const c = credit(s); $('sceneName').textContent = s.name; $('sceneBy').textContent = s.src === 'code' ? 'made here' : 'by ' + c.by;
  $('loveScene').setAttribute('aria-pressed', favScenes.has(s.id));
  document.querySelectorAll('.tile[data-id]').forEach(t => t.setAttribute('aria-current', t.dataset.id === s.id));
}
// Shuffle: a new background every so often. Anything you pick by hand stays for a whole turn, and none comes back before all have had one.
let since = Date.now(), easing = false;
function shufflePool() {
  const all = usable(), kinds = settings.shuffleKinds, favs = favScenes.all().filter(s => fits(s) && !hideScenes.has(s.id));
  return settings.shuffleFrom === 'favorites' ? favs : settings.shuffleFrom === 'kinds' && kinds.length ? all.filter(s => kinds.includes(s.cat)) : all;
}
async function shuffleTick() {
  if (!settings.shuffle || easing || document.hidden || !scene || Date.now() - since < settings.shuffleEvery * 60000) return;
  const t = timer.state; if (settings.shuffleWait && t.mode === 'pomodoro' && t.running && t.phase === 'focus') return;
  const pool = shufflePool().filter(s => s.id !== scene.id); if (!pool.length) return;
  const seen = new Set([...load('shuffled', []), scene.id]); let left = pool.filter(s => !seen.has(s.id)); if (!left.length) { seen.clear(); seen.add(scene.id); left = pool; }
  const next = pickFrom(left); easing = true; seen.add(next.id); save('shuffled', [...seen]);
  try { if (await show(next, true, 'ease') === false) since = Math.max(since, Date.now() - settings.shuffleEvery * 60000 + 60000); } finally { easing = false; } // one that doesn't load: another in a minute
}
function nextScene() {
  const inCat = usable().filter(s => sceneCat === 'fav' ? favScenes.has(s.id) : sceneCat === 'all' || sceneCat === 'new' ? true : s.cat === sceneCat);
  const pool = inCat.filter(s => !recent.includes(s.id)); show(pickFrom(pool.length ? pool : inCat.length ? inCat : usable()));
}
// Which picture to open with: something new on a new day, otherwise where you left off.
function firstScene() {
  const last = load('scene', null), favs = favScenes.all().filter(fits);
  if (settings.newScene === 'favorites' && favs.length) return pickFrom(favs);
  if (last?.item && fits(last.item) && (last.day === dayKey() || settings.newScene === 'never')) {
    const now = library.scenes.find(s => s.id === last.item.id); if (now) return now;
    if (library.scenes.length < 9 || favScenes.has(last.item.id)) return last.item; // offline, or theirs to keep
  }
  const fresh = usable().filter(s => library.fresh.has(s.id)), lofi = usable().filter(s => ['lofi', 'rain', 'pets'].includes(s.cat) && s.src === 'pixabay');
  if (!last) return lofi.find(s => s.id === (portrait() ? 'p363704' : 'p297863')) || lofi[0] || usable()[0];
  return fresh.length ? pickFrom(fresh) : pickFrom(usable().filter(s => s.id !== last.item?.id));
}
let day = dayKey();
async function dayCheck() { if (day === dayKey()) return; day = dayKey(); drawToday(); await loadLibrary(); await resolveCommons(library.scenes); if (settings.newScene === 'daily' && !timer.state.running) show(firstScene()); }
// The little print in the bar shows what is on screen now, taken from the moving picture itself.
function snap() {
  const el = stage.el, c = $('shot'); if (!el || document.hidden || body.classList.contains('focus')) return;
  const w = el.videoWidth || el.naturalWidth || el.width, h = el.videoHeight || el.naturalHeight || el.height; if (!w || !h) return;
  const g = c.getContext('2d'), k = Math.max(c.width / w, c.height / h);
  const take = () => { try { g.drawImage(el, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k); } catch { /* not ready yet */ } };
  el.tagName === 'CANVAS' ? requestAnimationFrame(take) : take();
}
setInterval(snap, 4000);
$('nextScene').onclick = nextScene;
$('loveScene').onclick = () => { if (!scene) return; const on = favScenes.toggle(scene); $('loveScene').setAttribute('aria-pressed', on); toast(on ? 'Saved to your favorite backgrounds' : 'Removed from favorites'); if (panel === 'scenes') redraw(); };
const weather = createWeather($('weather')), el = q => $('panelBody').querySelector(q);
function sky(next) { set({ weather: next, ...(Object.keys(next).length && { weatherMix: next }) }); weather.set(next); $('weatherBtn').setAttribute('aria-pressed', Object.keys(next).length > 0); }

/* ---------- music ---------- */
const favTracks = favorites('tracks'), hideTracks = hidden('tracks');
// Three players, so one song can fade away while the next fades in, even when Next is pressed quickly.
const decks = [0, 1, 2].map(() => Object.assign(new Audio(), { preload: 'none', url: '', from: 0, mark: null, gain: 0, timer: 0, rise: 0 }));
let player = decks[0];
const canFade = (player.volume = 0.5, player.volume === 0.5); // iPhones and iPads don't let a page change the volume
const FADE = { stop: 700, start: 900, end: 6 };
const loud = d => { d.volume = Math.sin(d.gain * Math.PI / 2) * (settings.musicVolume / 100) ** 1.5; }; decks.forEach(loud);
function fade(d, to, ms, then) {
  clearInterval(d.timer); const a = d.gain, t0 = performance.now(), len = canFade ? ms * Math.abs(to - a) : 0;
  const step = () => { const k = len ? Math.min(1, (performance.now() - t0) / len) : 1; d.gain = a + (to - a) * k; loud(d); if (k === 1) { clearInterval(d.timer); then?.(); } };
  d.timer = setInterval(step, 30); step();
}
// The place is noted when pause is pressed, so nothing sung during the fade is lost.
function rest(d, ms = FADE.stop) {
  if (d.paused) return; if (d === player && d.mark === null) d.mark = d.from || d.currentTime;
  fade(d, 0, ms, () => { d.pause(); if (d.mark !== null && !d.from && d.readyState) d.currentTime = d.mark; });
}
let track = null, queue = [], source = 'tracks', misses = 0;
const DRIFT = { id: 'drift', name: 'Endless drift', by: 'Made up as it plays, works offline', mood: 'ambient', url: 'drift' };
const tracksIn = mood => mood === 'fav' ? favTracks.all() : library.tracks.filter(t => (mood === 'all' || t.mood === mood) && !hideTracks.has(t.id));
// New ones first, as the Tracks list shows them. Without shuffle the songs follow that list from the one that plays.
const listed = () => { const l = tracksIn(settings.musicMood), isNew = t => library.fresh.has(t.id); return [...l.filter(isNew), ...l.filter(t => !isNew(t))]; };
function refill() {
  if (!settings.songShuffle) { const l = listed(), i = l.findIndex(t => t.id === track?.id); queue = [...l.slice(i + 1), ...l.slice(0, Math.max(0, i))]; return; }
  queue = tracksIn(settings.musicMood).slice(); for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; } queue = [...queue.filter(t => library.fresh.has(t.id)), ...queue.filter(t => !library.fresh.has(t.id))].filter(t => t.id !== track?.id);
}
let driftOn = false, wants = false, armed = null;
// The song and its place are kept every second or so, so a refresh carries on from there.
let kept = 0;
function keep() {
  if (!track || source === 'spotify') return;
  kept = Date.now(); save('song', { track, at: player.mark ?? (player.from || player.currentTime || 0), held });
  try { sessionStorage.setItem('music-on', wants ? '1' : ''); } catch { /* private mode */ } // only this tab starts by itself, not a new one
}
function put(d, url, at = 0) { clearInterval(d.timer); d.url = url; d.from = at; d.mark = null; d.gain = 0; loud(d); d.preload = 'auto'; d.src = url; }
// Browsers can keep a page silent until it is touched. Then the song waits at its place for the first click or key.
function arm() {
  if (armed) return;
  armed = e => { if (e.target.closest?.('#playBtn,#nextBtn,[data-play],[data-spot]') || e.key === 'm' || e.key === 'M') return; play(); };
  for (const n of ['pointerup', 'keydown']) addEventListener(n, armed, true);
  drawMusic();
}
function disarm() { if (!armed) return; for (const n of ['pointerup', 'keydown']) removeEventListener(n, armed, true); armed = null; }
function bringBack() {
  const last = load('song', null); if (!last?.track?.url) return;
  track = last.track; held = !!last.held; let on = false; try { on = !!sessionStorage.getItem('music-on'); } catch { /* private mode */ }
  if (track.url !== 'drift') put(player, track.url, last.at);
  if (!on) return drawMusic();
  wants = true; if (track.url === 'drift') arm(); else play();
}
const playing = () => source === 'spotify' ? !!remote.state?.playing : driftOn || (wants && !armed);
const spare = url => { const free = decks.filter(d => d !== player); return free.find(d => d.paused && d.url === url) || free.find(d => d.paused) || free.sort((a, b) => a.gain - b.gain)[0]; };
function play(t, o = {}) {
  disarm(); held = false; wants = true; leaveSpotify(); if (t) track = t; if (!track) { refill(); track = queue.shift() || DRIFT; }
  if (track.url === 'drift') { rest(player, o.out); audio(); startDrift(settings.musicVolume); driftOn = true; } else {
    stopDrift(); driftOn = false;
    if (player.url !== track.url || o.again) {
      const old = player; if (old.url) { player = spare(track.url); rest(old, o.out); old.mark = null; }
      if (player.url === track.url && player.paused && !player.error) { player.from = 0; player.mark = null; player.gain = 0; if (player.currentTime) player.currentTime = 0; } else { player.pause(); put(player, track.url); }
    }
    const d = player; d.mark = null; d.rise = o.rise || FADE.start; d.loop = settings.loop && !canFade;
    if (!d.paused && d.readyState > 2) fade(d, 1, d.rise); // still fading away, so it comes back from there
    d.play().catch(e => { if (e.name === 'NotAllowedError' && wants && d === player) arm(); });
  }
  keep(); drawMusic();
}
function pauseMusic() { wants = false; disarm(); if (source === 'spotify') remote.pause(); decks.forEach(d => rest(d)); stopDrift(); driftOn = false; keep(); drawMusic(); }
// Spotify's songs may not be blended with others, so everything here stops before one starts.
function silence() { wants = false; disarm(); keep(); decks.forEach(d => { if (d.paused) return; if (d === player) d.mark ??= d.from || d.currentTime; fade(d, 0, 0, () => { d.pause(); if (d.mark !== null && !d.from && d.readyState) d.currentTime = d.mark; }); }); stopDrift(); driftOn = false; }
function nextTrack(o) { if (source === 'spotify') return far(remote.next()); if (!queue.length) refill(); play(queue.shift() || track || DRIFT, { ...o, again: true }); }
// The last seconds of a song fade into the next one, or into its own start when it repeats. The next one is fetched a little ahead.
const follow = o => settings.loop ? play(track, { ...o, again: true }) : nextTrack(o);
function near(d) {
  const left = d.duration - d.currentTime; if (!canFade || !wants || driftOn || d.from || !(d.duration > 30) || !isFinite(left)) return;
  if (left < FADE.end) return follow({ out: Math.max(300, left * 1000 - 150), rise: 3000 });
  if (left < 40) { if (!settings.loop && !queue.length) refill(); const u = settings.loop ? track.url : queue[0]?.url; if (u && u !== 'drift' && !decks.some(x => x !== d && x.url === u)) { const x = decks.find(x => x !== d && x.paused); if (x) put(x, u); } }
}
let leaving = false; addEventListener('pagehide', () => { leaving = true; keep(); }); addEventListener('pageshow', () => { leaving = false; });
for (const d of decks) {
  d.onloadedmetadata = () => { const at = d.from; d.from = 0; if (at && (at < d.duration - 2 || !isFinite(d.duration))) d.currentTime = at; };
  d.onplaying = () => { if (d !== player || !wants) return; misses = 0; if (d.gain < 1) fade(d, 1, d.rise); };
  d.onended = () => { if (d === player && wants) follow(); };
  // Something outside the page paused it, such as unplugged headphones.
  d.onpause = () => { if (d !== player || !d.paused || d.ended || !wants || driftOn || leaving || armed) return; clearInterval(d.timer); d.gain = 0; loud(d); wants = false; keep(); drawMusic(); };
  d.ontimeupdate = () => { if (d !== player) return; if (!d.from && Date.now() - kept > 1000) keep(); near(d); };
  d.onerror = () => {
    if (!d.url) return; d.url = ''; d.from = 0; d.mark = null;
    if (d !== player || !wants || driftOn) return; // it was only waiting; pressing play tries again
    if (++misses > 4) { misses = 0; toast('The music sources are not answering, so here is some made on the spot.'); return play(DRIFT); } nextTrack();
  };
}
// Safari only lets a player start by itself after a touch has reached it once.
addEventListener('pointerup', () => decks.forEach(d => { if (!d.url) d.load(); }), { once: true });
function drawMusic() {
  const on = playing(), s = source === 'spotify' ? remote.state : null, t = s || track;
  $('playBtn').innerHTML = icon(on ? 'pause' : 'play'); $('playBtn').setAttribute('aria-label', on ? 'Pause music' : 'Play music');
  $('nowName').textContent = t ? t.name : 'Music'; $('nowBy').textContent = t ? (s ? (s.old ? 'Last played on Spotify' : s.by + ' · Spotify') : armed ? 'Click anywhere to carry on' : t.by) : 'Press play for something soft';
  $('loveTrack').style.visibility = !!s || !track || track.id === 'drift' ? 'hidden' : ''; $('loveTrack').setAttribute('aria-pressed', !!track && favTracks.has(track.id));
  $('loopBtn').setAttribute('aria-pressed', s ? !!s.loop : settings.loop); $('mixBtn').setAttribute('aria-pressed', s ? !!s.shuffle : settings.songShuffle);
  if ($('songShuffle')) $('songShuffle').checked = settings.songShuffle; if ($('spotShuffle')) $('spotShuffle').checked = spotify.shuffled;
  if ('mediaSession' in navigator && track && !s) { navigator.mediaSession.metadata = new MediaMetadata({ title: track.name, artist: track.by, album: 'Aesthetic Stopwatch' }); navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; }
  if (panel === 'sound') document.querySelectorAll('#panelBody [data-track]').forEach(li => li.classList.toggle('cur', li.dataset.track === track?.id));
}
$('playBtn').onclick = () => { held = false; if (source === 'spotify') return again(); playing() ? pauseMusic() : play(); };
if ('mediaSession' in navigator) for (const [k, f] of Object.entries({ nexttrack: () => nextTrack(), play: () => { if (!playing()) $('playBtn').click(); }, pause: () => { if (playing()) $('playBtn').click(); } })) try { navigator.mediaSession.setActionHandler(k, f); } catch { /* not offered here */ }
$('nextBtn').onclick = () => nextTrack();
$('loopBtn').onclick = async () => {
  const on = $('loopBtn').getAttribute('aria-pressed') !== 'true';
  if (source === 'spotify') try { await remote.loop(on); } catch (x) { return toast(x.message); }
  set({ loop: on }); player.loop = on && !canFade;
  drawMusic(); toast(on ? 'Repeating this track' : 'Repeat is off');
};
// Shuffle for the site's own songs, or Spotify's own shuffle. Each keeps its own choice. A repeating track still repeats; Next moves on in the shuffled order.
async function mix(on, spot) {
  if (spot) try { await (spot === true ? spotify : spot).shuffle(on); } catch (x) { drawMusic(); return toast(x.message); } else { set({ songShuffle: on }); queue = []; }
  drawMusic(); const loops = $('loopBtn').getAttribute('aria-pressed') === 'true';
  toast(on ? loops ? 'Shuffle is on. This track repeats until you press next.' : 'Shuffle is on' : 'Songs play in their own order');
}
$('mixBtn').onclick = () => mix($('mixBtn').getAttribute('aria-pressed') !== 'true', source === 'spotify' && remote);
$('loveTrack').onclick = () => { const on = favTracks.toggle(track); $('loveTrack').setAttribute('aria-pressed', on); toast(on ? 'Saved to your favorite tracks' : 'Removed from favorites'); if (panel === 'sound') redraw(); };

/* Spotify's rules do not allow its music to be mixed with other sound, so the rest goes quiet while it plays. */
const heard = who => ({
  onfail: oops,
  onplay() { if (trouble) { trouble = ''; drawSpotNow(); } if (source !== 'spotify' || remote !== who()) { if (source === 'spotify') remote.pause(); else silence(); remote = who(); source = 'spotify'; save('source', who() === embed ? 'link' : 'account'); } hush(true); },
  onstate(s) { if (remote === who()) { if (!s) leaveSpotify(true); else if (source === 'spotify') hush(s.playing); } drawMusic(); if (panel === 'sound') soundTab === 'spotify' ? drawSpotNow() : drawAsk(); },
});
const spotify = createSpotify(heard(() => spotify)), embed = createEmbed({ host: $('embedDock'), ...heard(() => embed) });
let remote = spotify; // whichever of the two played last
// What went wrong stays readable in the Spotify tab, because a passing message is easy to miss.
let trouble = '';
function oops(text) { trouble = text; if (panel === 'sound' && soundTab === 'spotify') { if (spotify.connected === !!$('spotOff')) drawSpotNow(); else redraw(); $('panelBody').scrollTop = 0; } else toast(text); }
const far = p => Promise.resolve(p).catch(x => oops(x.message));
// Play or pause; after a refresh it brings the last Spotify song back.
async function again() {
  const old = remote.state?.old; if (old) { silence(); hush(true); toast('Starting Spotify…'); if (remote === embed) { soundTab = 'spotify'; panel === 'sound' ? redraw() : open('sound'); } }
  try { await remote.toggle(); } catch (x) { hush(false); soundTab = 'spotify'; if (panel !== 'sound') open('sound'); oops(x.message); }
}
function bringSpotify() {
  const was = load('source', ''), who = was === 'link' ? embed : was === 'account' ? spotify : null; if (!who?.state) return;
  remote = who; source = 'spotify'; held = false; drawMusic(); if (who === spotify && spotify.connected) spotify.ready().catch(() => {});
}
function leaveSpotify(silent) { if (source === 'spotify') { source = 'tracks'; save('source', ''); if (!silent) remote.pause(); hush(false); } }

/* ---------- panels ---------- */
let panel = null, opener = null, sceneCat = load('sceneCat', 'all'), sceneTab = 'scenes', soundTab = 'music';
const shuffleNote = () => { const n = shufflePool().length; return settings.shuffleFrom === 'favorites' && n < 2 ? 'Add at least two favorites with the heart' : settings.shuffleFrom === 'kinds' && !settings.shuffleKinds.length ? 'None picked yet, so all of them take turns' : `${n} backgrounds take turns`; };
const TITLE = { scenes: 'Backgrounds', sound: 'Sound', settings: 'Settings', tasks: 'Today' };
function open(name, from, tab) {
  if (panel === name && !tab) return close();
  panel = name; opener = from || document.activeElement;
  if (name === 'scenes') sceneTab = tab || 'scenes';
  $('panelTitle').textContent = TITLE[name]; $('panel').classList.toggle('wide', name === 'scenes'); $('panel').classList.toggle('mid', name === 'sound'); $('panel').hidden = false;
  document.querySelectorAll('[data-panel][aria-expanded]').forEach(b => b.setAttribute('aria-expanded', b.dataset.panel === name));
  redraw(); $('panelBody').scrollTop = 0; $('panelBody').focus({ preventScroll: true });
}
function close() { if (!panel) return; panel = null; $('panel').hidden = true; document.querySelectorAll('[data-panel][aria-expanded]').forEach(b => b.setAttribute('aria-expanded', false)); $('panelBody').innerHTML = ''; // the small Spotify player stays, so its music goes on
  opener?.focus?.({ preventScroll: true }); }
const redraw = () => { draw[panel]?.($('panelBody')); const on = panel === 'sound' && soundTab === 'spotify' && !spotify.connected && !!embed.list; $('embedDock').hidden = !on; if (on) embed.show(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-panel]'); if (b) open(b.dataset.panel, b, b.dataset.tab); });
$('closePanel').onclick = close;
$('stage').parentElement.addEventListener('pointerdown', e => { if (panel && !e.target.closest('.panel,.dock,.top,[data-panel],button,input')) close(); });
const chips = (name, list, current) => `<div class="chips" role="group">${list.map(([id, text]) => `<button class="chip" data-${name}="${id}" aria-pressed="${id === current}">${esc(text)}</button>`).join('')}</div>`;
// Tabs sit on top of one framed page, and each group inside it has its own frame.
const tabset = (attr, list, now, inside) => `<div class="tabset"><div class="tabbar" role="tablist">${list.map(([id, text, ic]) => `<button role="tab" data-${attr}="${id}" aria-selected="${id === now}">${icon(ic)}${text}</button>`).join('')}</div><div class="pane" role="tabpanel">${inside}</div></div>`;
const box = (title, inside, extra = '') => `<section class="box">${title ? `<h3>${title}${extra}</h3>` : ''}${inside}</section>`;
const slider = (id, value, label, max = 100) => `<input type="range" id="${id}" min="0" max="${max}" value="${value}" style="--v:${value / max * 100}%" aria-label="${esc(label)}">`;
document.addEventListener('input', e => { if (e.target.type === 'range') e.target.style.setProperty('--v', e.target.value / e.target.max * 100 + '%'); });

const draw = {
  scenes(el) {
    const TABS = [['scenes', 'Background pictures', 'pic'], ['weather', 'Weather effects', 'snow']], page = x => { el.innerHTML = tabset('tabto', TABS, sceneTab, x); };
    if (sceneTab === 'weather') {
      const on = settings.weather, any = Object.keys(on).length;
      page(box('Choose as many as you like', `<p>They fall over any background, together or alone. Move the mouse or your finger and they answer.</p><div class="mix">${WEATHER.map(([id, n]) => `<div class="${on[id] ? 'on' : ''}"><button data-weather="${id}" aria-pressed="${!!on[id]}"><i>${icon('check')}</i>${n}</button>${on[id] ? `<input type="range" data-much="${id}" min="5" max="100" value="${on[id]}" style="--v:${on[id]}%" aria-label="How much: ${n}">` : ''}</div>`).join('')}</div>`) + (any ? '<button class="btn plain" id="clearSky">Clear the sky</button>' : '') + (weather.blocked() ? '<p class="fine">Your device asks for less motion, so the effects stay off.</p>' : ''));
      return;
    }
    const all = usable(), count = c => all.filter(s => s.cat === c).length;
    const cats = [['all', 'All'], ['fav', 'Favorites'], ...(all.some(s => library.fresh.has(s.id)) ? [['new', 'New today']] : []), ...library.categories.filter(c => count(c.id)).map(c => [c.id, c.name])];
    if (!cats.some(c => c[0] === sceneCat)) sceneCat = 'all';
    let list = sceneCat === 'fav' ? favScenes.all() : sceneCat === 'new' ? all.filter(s => library.fresh.has(s.id)) : sceneCat === 'all' ? mixed(all) : all.filter(s => s.cat === sceneCat);
    list = [...list.filter(s => library.fresh.has(s.id)), ...list.filter(s => !library.fresh.has(s.id))];
    const c = scene && credit(scene);
    page(box('Kind', chips('cat', cats, sceneCat)) + box(esc(cats.find(c => c[0] === sceneCat)[1]), list.length ? `<div class="grid">${list.map(s => `<div class="cell"><button class="tile" data-id="${esc(s.id)}" aria-current="${s.id === scene?.id}"><span class="pic" data-pic="${esc(s.id)}"></span><b>${esc(s.name)}</b><small>${esc(library.categories.find(x => x.id === s.cat)?.name || '')}</small></button>${library.fresh.has(s.id) ? '<span class="new">New</span>' : ''}<button class="ico heart" data-love="${esc(s.id)}" aria-pressed="${favScenes.has(s.id)}" aria-label="Favorite: ${esc(s.name)}">${icon('heart')}</button></div>`).join('')}</div>` : `<p class="empty">${sceneCat === 'fav' ? 'Press the heart on a background and it waits for you here.' : 'Nothing here right now. Check your connection.'}</p>`, ` <span>${list.length}</span>`) +
      box('', `<div class="row"><span class="lab">Darken the picture<small>Makes the clock easier to read</small></span>${slider('dim', settings.dim, 'Darken the picture', 70)}</div>`) + (scene && c.page ? `<p class="fine">Now showing <a href="${safe(c.page)}" target="_blank" rel="noopener">${esc(scene.name)}</a> by ${esc(c.by)}, ${c.licenceUrl ? `<a href="${safe(c.licenceUrl)}" target="_blank" rel="noopener">${esc(c.licence)}</a>` : esc(c.licence)}, from ${esc(c.site)}. <button class="chip" id="hideScene">Don’t show it again</button></p>` : '') + '<p class="fine"><a href="credits.html">All credits and licences</a></p>');
    const pool = new Map(list.map(s => [s.id, s])); eyes?.disconnect();
    eyes = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { eyes.unobserve(x.target); preview(x.target, pool.get(x.target.dataset.pic)); } }), { root: el, rootMargin: '180px' });
    el.querySelectorAll('[data-pic]').forEach(p => eyes.observe(p));
  },
  sound(el) {
const TABS = [['music', 'Music', 'note'], ['nature', 'Nature sounds', 'drop'], ['spotify', 'Spotify', 'spot']], page = x => { el.innerHTML = tabset('stab', TABS, soundTab, x); };
    if (soundTab === 'nature') {
      const lv = load('sounds', {});
      page('<div id="soundAsk"></div>' + box('Mix your own', `<p>They play along with the site\u2019s music, or alone.</p>${SOUNDS.map(([id, n]) => `<div class="row"><span class="lab">${n}</span><input type="range" data-sound="${id}" min="0" max="100" value="${lv[id] || 0}" style="--v:${lv[id] || 0}%" aria-label="${n}"></div>`).join('')}<p style="margin-top:14px"><button class="btn plain" id="quietAll">Turn all off</button></p>`)); drawAsk(); return;
    }
    if (soundTab === 'spotify') { drawSpotify(page); return; }
    const list = tracksIn(settings.musicMood), isNew = t => library.fresh.has(t.id);
    page(box('Mood', `${chips('mood', [['all', 'All'], ['fav', 'Favorites'], ['beats', 'Soft beats'], ['piano', 'Quiet piano'], ['ambient', 'Ambient']], settings.musicMood)}<div class="row"><span class="lab">Volume</span>${slider('mVol', settings.musicVolume, 'Music volume')}</div>`) + box('Tracks', `<div class="row"><label for="songShuffle">Shuffle<small>Off plays them in the order below</small></label><input type="checkbox" class="switch" role="switch" id="songShuffle"${settings.songShuffle ? ' checked' : ''}></div><ul class="list">${[...listed(), ...(settings.musicMood === 'fav' ? [] : [DRIFT])].map(t => `<li data-track="${esc(t.id)}" class="${t.id === track?.id ? 'cur' : ''}"><button class="name" data-play="${esc(t.id)}"><b>${esc(t.name)}${isNew(t) ? ' · new' : ''}</b><small>${esc(t.by)}</small></button>${t.id === 'drift' ? '' : `<button class="ico heart" data-lovet="${esc(t.id)}" aria-pressed="${favTracks.has(t.id)}" aria-label="Favorite: ${esc(t.name)}">${icon('heart')}</button><button class="ico" data-hidet="${esc(t.id)}" aria-label="Never play ${esc(t.name)}" title="Never play this">${icon('close')}</button>`}</li>`).join('')}</ul>${list.length ? '' : `<p class="empty">${settings.musicMood === 'fav' ? 'Press the heart on a track and it waits for you here.' : 'No tracks here right now.'}</p>`}`, ` <span>${list.length}</span>`) + `<p class="fine">${track?.page && source === 'tracks' ? `Playing <a href="${safe(track.page)}" target="_blank" rel="noopener">${esc(track.name)}</a> by ${esc(track.by)}, ${esc(track.licence)}. ` : ''}<a href="credits.html">All credits and licences</a></p>`);
  },
  settings(el) {
    const s = settings, p = s.pomo, sel = pick, sw = (id, v) => `<input type="checkbox" class="switch" role="switch" id="${id}"${v ? ' checked' : ''}>`;
    const row = (id, label, ctl, small = '') => `<div class="row"><label for="${id}">${label}${small ? `<small>${small}</small>` : ''}</label>${ctl}</div>`, num = (id, v, max) => `<span class="stepper"><button type="button" data-step="-1" aria-label="Less">−</button><input type="number" inputmode="numeric" min="1" max="${max}" id="${id}" value="${v}"><button type="button" data-step="1" aria-label="More">+</button></span>`;
    el.innerHTML = `<h3>Clock</h3>${row('clockFace', 'Numbers', sel('clockFace', s.clockFace, [['soft', 'Soft serif'], ['bold', 'Bold serif'], ['round', 'Round']]))}${row('clockSize', 'Size', sel('clockSize', s.clockSize, [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']]))}${row('clockPlace', 'Place', sel('clockPlace', s.clockPlace, [['middle', 'Middle'], ['corner', 'Bottom left']]), 'The corner leaves the picture clear')}${row('decimals', 'Show hundredths on the stopwatch', sw('decimals', s.decimals))}
    <h3>Pomodoro</h3>${row('pFocus', 'Focus minutes', num('pFocus', p.focus, 180))}${row('pShort', 'Short break', num('pShort', p.short, 60))}${row('pLong', 'Long break', num('pLong', p.long, 120))}${row('pRounds', 'Rounds before the long break', num('pRounds', p.rounds, 12))}${row('pAuto', 'Start the next part by itself', sw('pAuto', p.auto))}
    <h3>When time is up</h3>${row('chime', 'Sound', sel('chime', s.chime, [['bell', 'Soft bells'], ['bowl', 'Singing bowl'], ['wood', 'Wood taps'], ['none', 'No sound']]))}<div class="row"><span class="lab">Loudness</span>${slider('chimeVolume', s.chimeVolume, 'Bell loudness')}</div>${row('notify', 'Also send a notification', sw('notify', s.notify), 'When this tab is in the background')}
    <h3>Focus</h3>${row('autoFocus', 'Enter focus mode when I press Start', sw('autoFocus', s.autoFocus))}${row('awake', 'Keep the screen on while the timer runs', sw('awake', s.awake))}${row('pauseMusic', 'Pause the music when I pause the timer', sw('pauseMusic', s.pauseMusic), 'It comes back when you resume')}
    <h3>Background</h3>${row('newScene', 'Open with', sel('newScene', s.newScene, [['daily', 'Something new each day'], ['favorites', 'One of my favorites'], ['never', 'The last one I used']]))}
    ${row('shuffle', 'Shuffle the backgrounds', sw('shuffle', s.shuffle), 'A new one fades in by itself')}${s.shuffle ? row('shuffleEvery', 'Change', sel('shuffleEvery', String(s.shuffleEvery), [5, 10, 15, 30, 60].map(n => [String(n), n === 60 ? 'Every hour' : `Every ${n} minutes`]))) + row('shuffleFrom', 'Choose from', sel('shuffleFrom', s.shuffleFrom, [['all', 'All backgrounds'], ['favorites', 'My favorites'], ['kinds', 'Kinds I pick']]), shuffleNote()) + (s.shuffleFrom === 'kinds' ? `<div class="chips" role="group" aria-label="Kinds to shuffle">${library.categories.filter(c => usable().some(x => x.cat === c.id)).map(c => `<button class="chip" data-kind="${esc(c.id)}" aria-pressed="${s.shuffleKinds.includes(c.id)}">${esc(c.name)}</button>`).join('')}</div>` : '') + row('shuffleWait', 'Wait for the break', sw('shuffleWait', s.shuffleWait), 'In Pomodoro, a study round keeps its picture') : ''}
    <div class="row"><span class="lab">Hidden backgrounds and tracks<small>${hideScenes.count() + hideTracks.count()} hidden</small></span><button class="btn plain" id="unhide">Bring back</button></div>
    <h3>Keys</h3><p>Space start or pause · L lap · R reset · F focus · Shift F or a double click full screen · N next background · M music · W weather · T today · Esc close</p>
    <p class="fine">Your times, lists and favorites stay in this browser. There are no accounts, ads or trackers. <a href="credits.html">Credits and privacy</a></p>`;
  },
  tasks(el) {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; }), v = days.map(d => (log[dayKey(+d)] || 0) + (dayKey(+d) === dayKey() ? pending() : 0)), max = Math.max(...v, 36e5);
    el.innerHTML = `<form id="taskForm" style="display:flex;gap:8px;margin-bottom:10px"><input class="field" id="taskIn" maxlength="120" placeholder="Add something to study" aria-label="Add something to study" autocomplete="off"><button class="btn">Add</button></form><ul class="list">${tasks.map((t, i) => `<li class="${t.done ? 'done' : ''} ${t.now ? 'cur' : ''}"><button class="tick" data-done="${i}" aria-label="${t.done ? 'Not done' : 'Done'}: ${esc(t.text)}">${icon('check')}</button><button class="name" data-now="${i}" title="Show under the clock"><b style="white-space:normal">${esc(t.text)}</b></button><button class="ico" data-del="${i}" aria-label="Remove ${esc(t.text)}">${icon('close')}</button></li>`).join('')}</ul>${tasks.length ? '<p class="fine">Press a line to show it above the clock.</p>' : ''}
    <h3>Study time</h3><div class="week" role="img" aria-label="${days.map((d, i) => d.toLocaleDateString('en', { weekday: 'long' }) + ' ' + human(v[i])).join(', ')}">${days.map((d, i) => `<div class="${i === 6 ? 't' : ''}"><span>${v[i] ? human(v[i]) : ''}</span><i style="height:${Math.round(v[i] / max * 74)}px"></i>${d.toLocaleDateString('en', { weekday: 'short' })}</div>`).join('')}</div><p class="fine">${human(v.reduce((a, b) => a + b, 0))} in the last seven days. Breaks are not counted.</p>`;
  },
};
let eyes = null;
// "All" shows one from each kind in turn, so the first screen already has variety.
function mixed(list) { const by = {}; list.forEach(s => (by[s.cat] ||= []).push(s)); const out = [], rows = library.categories.map(c => by[c.id] || []); for (let i = 0; out.length < list.length && i < 200; i++) rows.forEach(r => r[i] && out.push(r[i])); return out; }
function preview(el, s) {
  if (!s) return;
  if (s.src === 'code') { el.style.background = { aurora: 'linear-gradient(#0b1426,#1d8f6c 55%,#0a1420)', silk: 'linear-gradient(130deg,#2a2140,#a4627e,#e7a489)', glass: 'radial-gradient(circle at 30% 60%,#e59a4b 6%,transparent 18%),radial-gradient(circle at 70% 45%,#7aa7e6 5%,transparent 17%),#141526', dusk: 'linear-gradient(#201f35,#5e4155,#b57c67)' }[s.shader]; return; }
  if (s.poster) { const im = new Image(); im.alt = ''; im.onload = () => im.classList.add('ok'); im.src = s.poster; el.append(im); return; }
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.onloadeddata = () => v.classList.add('ok'); v.src = smallSource(s) + '#t=1'; el.append(v);
  const t = el.closest('.tile'); t.onpointerenter = () => v.play().catch(() => {}); t.onpointerleave = () => v.pause();
}

const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
function drawSpotNow() {
  const n = $('spotNow'); if (!n) return; const own = spotify.connected, s = (own ? spotify : embed).state, bad = trouble ? `<section class="box bad" role="alert"><h3>What went wrong</h3><p>${esc(trouble)}</p></section>` : ''; if (!s || (!own && !s.old)) { n.innerHTML = bad; return; }
  const pic = s.image ? `<img src="${safe(s.image)}" alt="" width="64" height="64" style="border-radius:4px">` : '', name = `<a href="${safe(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`;
  if (s.old) { n.innerHTML = bad + box('Last played', `<div class="row">${pic}<span class="lab">${name}<small>${own ? esc(s.by) + ' · ' : ''}stopped at ${clock(s.at)}</small></span><button class="btn spotbtn lastbtn" data-sp="again">${icon('play')}Play again</button></div>`); return; }
  n.innerHTML = bad + `<div class="row">${pic}<span class="lab">${name}<small>${esc(s.by)} · on Spotify</small></span><button class="ico" data-sp="prev" aria-label="Previous">${icon('prev')}</button><button class="ico" data-sp="toggle" aria-label="Play or pause">${icon(s.playing ? 'pause' : 'play')}</button><button class="ico" data-sp="next" aria-label="Next">${icon('next')}</button></div><div class="row"><span class="lab">Volume</span>${slider('spVol', load('spotify-volume', 0.5) * 100, 'Spotify volume')}</div>`;
}
async function drawSpotify(page) {
  const link = load('spotify-link', ''), quiet = '<p class="fine">Spotify’s rules do not let its music mix with other sound, so the site’s own music and rain go quiet while it plays.</p>';
  if (!spotify.connected) {
    const last = '<div id="spotNow"></div>', done = own => { page(last + (embed.list ? paste + own : own + paste)); drawSpotNow(); };
    const paste = box(embed.list ? 'Playing from a link' : 'Or play one link without connecting', `<p>Paste a playlist or album link. You hear full songs if this browser is signed in to Spotify. It keeps playing when you close this panel.</p><form id="embedForm" class="ask"><input class="field" id="embedIn" placeholder="https://open.spotify.com/playlist/..." aria-label="Spotify link" value="${esc(link)}"><button class="btn plain">Load</button></form>`);
    if (spotify.hasApp) { done(box('Your own Spotify', `<p>Sign in on Spotify’s own page and your playlists appear here. Needs Spotify Premium.</p><button class="btn spotbtn" id="spotGo">${icon('spot')}Connect Spotify</button>${quiet}`)); return; }
    done(box('Your own Spotify', `<p>Your playlists appear here and play from this page. It needs Spotify Premium and a two-minute setup, once.</p><ol class="steps"><li>Open <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Spotify’s developer dashboard</a>, sign in and press <b>Create app</b>. Any name and description will do.</li><li>As the Redirect URI, paste this with its last slash, then press Add: <code>${esc(redirectUri())}</code></li><li>Tick <b>Web API</b> and <b>Web Playback SDK</b>, then save.</li><li>Copy the <b>Client ID</b> and paste it here. Leave the Client secret alone, it is not needed.</li></ol><form id="spotForm" class="ask"><input class="field" id="spotIn" placeholder="Client ID" aria-label="Spotify Client ID" autocomplete="off" spellcheck="false" value="${esc(spotify.ownId)}"><button class="btn spotbtn">${icon('spot')}Connect Spotify</button></form>${quiet}`));
    return;
  }
  page('<div id="spotNow"></div>' + box('Your playlists', `<div class="row"><label for="spotShuffle">Shuffle<small>Spotify’s own shuffle, for the playlist you play</small></label><input type="checkbox" class="switch" role="switch" id="spotShuffle"${spotify.shuffled ? ' checked' : ''}></div>` + '<div class="spot" id="spotGrid"><p>Loading…</p></div>') + '<button class="btn plain" id="spotOff">Disconnect Spotify</button>'); drawSpotNow();
  try { const list = await spotify.playlists(); const g = $('spotGrid'); if (g) g.innerHTML = list.map(p => `<button data-spot="${esc(p.uri)}">${p.image ? `<img src="${safe(p.image)}" alt="" loading="lazy">` : '<span class="x"></span>'}${esc(p.name)}</button>`).join('') || '<p>No playlists in your library yet.</p>'; } catch (e) { if (!spotify.connected) return oops(e.message); const g = $('spotGrid'); if (g) g.innerHTML = `<p>${esc(e.message)}</p>`; }
}

$('panelBody').addEventListener('submit', async e => {
  e.preventDefault(); const id = e.target.id;
  if (id === 'taskForm') { const t = $('taskIn').value.trim(); if (!t) return; tasks.push({ text: t }); saveTasks(); redraw(); $('taskIn').focus(); }
  if (id === 'embedForm') { const v = $('embedIn').value.trim(); if (!embedUrl(v)) return toast('That is not a Spotify link. Copy it from Share in Spotify.'); trouble = ''; embed.load(v); redraw(); }
  if (id === 'spotForm') try { await spotify.connect($('spotIn').value); } catch (x) { oops(x.message); }
});
$('panelBody').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tabto) { sceneTab = d.tabto; redraw(); }
  if (d.cat) { sceneCat = d.cat; save('sceneCat', sceneCat); redraw(); }
  if (d.id) { const s = [...library.scenes, ...favScenes.all()].find(x => x.id === d.id); show(s); if (innerWidth < 760) close(); }
  if (d.love) { const s = [...library.scenes, ...favScenes.all()].find(x => x.id === d.love); const on = favScenes.toggle(s); b.setAttribute('aria-pressed', on); if (scene?.id === s.id) $('loveScene').setAttribute('aria-pressed', on); if (sceneCat === 'fav') redraw(); }
  if (b.id === 'hideScene') { hideScenes.add(scene.id); nextScene(); redraw(); toast('Hidden. Settings can bring it back.'); }
  if (d.weather) { const now = { ...settings.weather }; if (now[d.weather]) delete now[d.weather]; else now[d.weather] = 50; sky(now); redraw(); el(`[data-weather="${d.weather}"]`)?.focus({ preventScroll: true }); }
  if (b.id === 'clearSky') { sky({}); redraw(); }
  if (d.stab) { soundTab = d.stab; redraw(); }
  if (d.mood) { set({ musicMood: d.mood }); queue = []; redraw(); }
  if (d.play) { const t = d.play === 'drift' ? DRIFT : [...library.tracks, ...favTracks.all()].find(x => x.id === d.play); if (t.id === track?.id && playing()) pauseMusic(); else { play(t); queue = settings.songShuffle ? queue.filter(x => x.id !== t.id) : []; } redraw(); }
  if (d.lovet) { const t = [...library.tracks, ...favTracks.all()].find(x => x.id === d.lovet); b.setAttribute('aria-pressed', favTracks.toggle(t)); drawMusic(); if (settings.musicMood === 'fav') redraw(); }
  if (d.hidet) { if (!queue.length) refill(); hideTracks.add(d.hidet); queue = queue.filter(t => t.id !== d.hidet); if (track?.id === d.hidet && playing()) nextTrack(); redraw(); }
  if (b.id === 'quietAll') { SOUNDS.forEach(([k]) => setSound(k, 0)); save('sounds', {}); redraw(); }
  if (d.kind) { const k = settings.shuffleKinds; set({ shuffleKinds: k.includes(d.kind) ? k.filter(x => x !== d.kind) : [...k, d.kind] }); redraw(); $('panelBody').querySelector(`[data-kind="${d.kind}"]`)?.focus(); }
  if (b.id === 'unhide') { hideScenes.clear(); hideTracks.clear(); redraw(); toast('Everything is back.'); }
  if (d.done) { const t = tasks[d.done]; t.done = !t.done; if (t.done) t.now = false; saveTasks(); redraw(); }
  if (d.now) { tasks.forEach((t, i) => { t.now = i === +d.now; }); tasks[d.now].done = false; saveTasks(); redraw(); }
  if (d.del) { tasks.splice(d.del, 1); saveTasks(); redraw(); }
  if (d.step) { const i = b.parentElement.querySelector('input'); i.value = Math.min(+i.max, Math.max(1, +i.value + +d.step)); i.dispatchEvent(new Event('change', { bubbles: true })); }
  if (d.spot) { toast('Starting Spotify…'); try { await spotify.play(d.spot); if (settings.loop) await spotify.loop(true); } catch (x) { oops(x.message); } }
  if (b.id === 'toSound' && asked) { const { id, v } = asked; asked = null; remote.pause(); hush(false); putSound(id, v); redraw(); toast('Spotify is paused. Press play in the music bar to go back to it.'); }
  if (d.sp) { if (d.sp === 'again') { remote = spotify.connected ? spotify : embed; source = 'spotify'; again(); } else far(spotify[d.sp]()); }
  if (b.id === 'spotGo') try { b.disabled = true; await spotify.connect(); } catch (x) { b.disabled = false; oops(x.message); }
  if (b.id === 'spotOff') { trouble = ''; spotify.disconnect(); redraw(); toast('Spotify is disconnected and its details are gone from this browser.'); }
});
let asked = null;
function putSound(id, v) { setSound(id, v); const s = load('sounds', {}); s[id] = v; save('sounds', s); }
function drawAsk() {
  const n = $('soundAsk'); if (!n) return; const on = source === 'spotify' && playing(); if (!on) asked = null;
  n.innerHTML = !on ? '' : asked ? `<section class="box ask2" role="alert"><p>Spotify doesn\u2019t allow its songs to play together with other sounds, so it\u2019s one or the other here.</p><button class="btn" id="toSound">Switch to ${esc((SOUNDS.find(x => x[0] === asked.id)?.[1] || '').toLowerCase())}</button></section>` : '<p class="fine hushed">These stay quiet while Spotify plays.</p>';
}
$('panelBody').addEventListener('input', e => {
  const t = e.target, v = +t.value;
  if (t.dataset.sound) {
    // Spotify's rules bar mixing, so while it plays a nature sound only asks. Nothing else starts or stops.
    if (v && source === 'spotify' && playing()) { asked = { id: t.dataset.sound, v }; const was = load('sounds', {})[asked.id] || 0; t.value = was; t.style.setProperty('--v', was + '%'); return drawAsk(); }
    putSound(t.dataset.sound, v);
  }
  if (t.id === 'mVol') { set({ musicVolume: v }); decks.forEach(loud); if (driftOn) driftLevel(v); }
  if (t.dataset.much) { sky({ ...settings.weather, [t.dataset.much]: v }); t.style.setProperty('--v', v + '%'); }
  if (t.id === 'dim') { set({ dim: v }); look(); }
  if (t.id === 'spVol') spotify.volume(v / 100);
});
$('panelBody').addEventListener('change', async e => {
  const t = e.target, id = t.id, v = t.type === 'checkbox' ? t.checked : t.value;
  if (['clockFace', 'clockSize', 'clockPlace', 'decimals', 'chime', 'autoFocus', 'awake', 'pauseMusic', 'newScene'].includes(id)) { set({ [id]: v }); look(); drawTimer(); awake(); requestAnimationFrame(frame); }
  if (['shuffle', 'shuffleEvery', 'shuffleFrom', 'shuffleWait'].includes(id)) { set({ [id]: id === 'shuffleEvery' ? +v : v }); if (id === 'shuffle' && v) since = Date.now(); if (id !== 'shuffleWait') { redraw(); $(id)?.focus(); } }
  if (id === 'songShuffle') mix(v); if (id === 'spotShuffle') mix(v, true);
  if (id === 'chime') chime(v, settings.chimeVolume);
  if (id === 'chimeVolume') { set({ chimeVolume: +v }); chime(settings.chime, +v); }
  const P = { pFocus: 'focus', pShort: 'short', pLong: 'long', pRounds: 'rounds', pAuto: 'auto' }[id];
  if (P) { const n = P === 'auto' ? v : Math.min(+t.max, Math.max(1, Math.round(+v) || 1)); if (P !== 'auto') t.value = n; set({ pomo: { ...settings.pomo, [P]: n } }); drawTimer(); }
  if (id === 'notify') { if (v && 'Notification' in window && await Notification.requestPermission() !== 'granted') { t.checked = false; toast('Your browser is blocking notifications for this site.'); } set({ notify: t.checked }); }
});

/* ---------- looks, focus, full screen ---------- */
function look() {
  body.className = [...body.classList].filter(c => !/^(face|size|place)-/.test(c)).join(' ');
  body.classList.add('face-' + settings.clockFace, 'size-' + settings.clockSize, 'place-' + settings.clockPlace);
  document.documentElement.style.setProperty('--dim', settings.dim / 100);
}
function focus(on = !body.classList.contains('focus')) { body.classList.toggle('focus', on); $('focusBtn').setAttribute('aria-pressed', on); if (on) { close(); toast('Focus mode. Press Esc or F to leave.'); } wake(); }
$('focusBtn').onclick = () => focus(); $('leaveFocus').onclick = () => focus(false);
const fullOn = () => document.fullscreenElement || document.webkitFullscreenElement;
function full() { const r = document.documentElement; if (fullOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (r.requestFullscreen || r.webkitRequestFullscreen)?.call(r, { navigationUI: 'hide' })?.catch?.(() => toast('This browser did not allow full screen.')); }
if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) $('fullBtn').hidden = true;
$('fullBtn').onclick = full;
// Two quick clicks on the picture do the same. Buttons, panels and boxes are left alone.
const bare = e => !e.target.closest('button,a,input,label,textarea,.panel,.picks,.bar,.print,.modes,.controls,.extra,.laps,.toast');
document.addEventListener('dblclick', e => { if (bare(e) && !$('fullBtn').hidden) full(); });
document.addEventListener('mousedown', e => { if (e.detail > 1 && bare(e)) e.preventDefault(); }); // no text gets selected
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => $('fullBtn').setAttribute('aria-pressed', !!fullOn()));
// Buttons fade when nothing moves: quickly in focus mode, later while a timer runs.
let idle; function wake() { body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (!panel && (body.classList.contains('focus') || timer.state.running) && !body.classList.contains('kbd')) body.classList.add('idle'); }, body.classList.contains('focus') ? 3200 : 12000); }
for (const n of ['pointermove', 'pointerdown', 'wheel', 'touchstart']) addEventListener(n, () => { body.classList.remove('kbd'); wake(); }, { passive: true });
let lock = null; async function awake() { try { if (settings.awake && timer.state.running && !document.hidden) lock ||= await navigator.wakeLock?.request('screen').then(l => { l.addEventListener('release', () => { lock = null; }); return l; }); else if (lock) { await lock.release(); lock = null; } } catch { lock = null; } }

addEventListener('keydown', e => {
  wake(); if (e.key === 'Tab') body.classList.add('kbd');
  if (e.key === 'Escape') { if (panel) close(); else if (body.classList.contains('focus')) focus(false); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === ' ') { if (e.target.closest('button,a') && body.classList.contains('kbd')) return; e.preventDefault(); return e.repeat || go(); }
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  const act = { l: () => timer.lap(), r: () => timer.reset(), f: () => (e.shiftKey ? full() : focus()), n: nextScene, m: () => $('playBtn').click(), w: () => { const off = Object.keys(settings.weather).length > 0; sky(off ? {} : settings.weatherMix); toast(off ? 'Clear sky' : WEATHER.filter(x => settings.weather[x[0]]).map(x => x[1]).join(', ')); if (panel === 'scenes') redraw(); }, t: () => open('tasks'), s: () => open('scenes'), '?': () => open('settings') }[k];
  if (act) { e.preventDefault(); act(); }
});

/* ---------- start ---------- */
look(); drawTimer(); drawTask(); drawMusic(); bringBack(); bringSpotify(); wake(); if (timer.state.running) requestAnimationFrame(frame);
sky(settings.weather);
// Browsers only allow sound after a touch or a key, so saved rain starts with the first one.
const saved = load('sounds', {}); if (Object.values(saved).some(Boolean)) addEventListener('pointerdown', () => Object.entries(load('sounds', {})).forEach(([k, v]) => v && setSound(k, v)), { once: true });
(async () => {
  try { spotify.use((await (await fetch('data/site.json?v=c9034e6e')).json()).spotifyClientId); } catch { /* offline: the rest works without it */ }
  addEventListener('pageshow', e => { const b = e.persisted && spotify.unfinished(); if (b) { soundTab = 'spotify'; trouble = b.error; panel === 'sound' ? redraw() : open('sound'); } }); // the Back button from Spotify
  const back = await spotify.finish(); if (back?.error) { soundTab = 'spotify'; trouble = back.error; if (panel !== 'sound') open('sound'); else redraw(); } if (back?.ok) { trouble = ''; soundTab = 'spotify'; open('sound'); toast('Spotify is connected.'); }
  const last = load('scene', null); if (last?.item && last.day === dayKey() && settings.newScene !== 'favorites' && fits(last.item)) { show(last.item); if (last.at) { since = last.at; save('scene', last); } } // a refresh doesn't start the turn over
  await loadLibrary(); if (panel) redraw();
  // A scene taken off the list since (too soft for a big screen, or gone from its source) isn't kept.
  const listed = library.scenes.some(s => s.id === scene?.id) || favScenes.has(scene?.id) || library.scenes.length < 9;
  if (!scene || !listed) show(firstScene());
  await resolveCommons(library.scenes); if (panel === 'scenes') redraw();
})();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
