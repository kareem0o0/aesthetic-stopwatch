// The clock. It works from timestamps, never from counting ticks, so it stays right
// in a background tab, on a sleeping laptop and after a reload.
export const MODES = ['stopwatch', 'countdown', 'pomodoro'];
const MIN = 60000;

export function createTimer({ now = Date.now, state, options } = {}) {
  const s = {
    mode: 'stopwatch', running: false, startedAt: 0, banked: 0, laps: [],
    length: 45 * MIN, phase: 'focus', round: 1, done: false, logged: 0, ...state,
  };
  const opt = () => ({ focus: 25, short: 5, long: 15, rounds: 4, auto: true, ...(options?.() || {}) });
  const listeners = {};
  const emit = (name, detail) => (listeners[name] || []).forEach(f => f(detail));

  const target = () => s.mode === 'stopwatch' ? Infinity : s.mode === 'countdown' ? s.length : opt()[s.phase] * MIN;
  const elapsed = (t = now()) => Math.max(0, s.banked + (s.running ? t - s.startedAt : 0));
  const isStudy = () => s.mode !== 'pomodoro' || s.phase === 'focus';

  // Report study time that has not been counted yet, up to moment t.
  function credit(t = now()) {
    const total = Math.min(elapsed(t), target());
    const fresh = total - s.logged;
    s.logged = total; // before telling anyone, so nobody counts it twice
    if (fresh > 0 && isStudy()) emit('study', { ms: fresh, at: t });
  }
  function clear() { s.banked = 0; s.startedAt = 0; s.running = false; s.laps = []; s.done = false; s.logged = 0; }

  const api = {
    state: s, target, elapsed, isStudy,
    on(name, f) { (listeners[name] ||= []).push(f); return api; },
    start() {
      if (s.running) return;
      if (s.done) clear();
      s.running = true; s.startedAt = now(); emit('change');
    },
    pause() {
      if (!s.running) return;
      const t = now(); credit(t); s.banked = Math.min(elapsed(t), target()); s.running = false; emit('change');
    },
    toggle() { s.running ? api.pause() : api.start(); },
    reset() {
      if (s.running) credit();
      clear();
      if (s.mode === 'pomodoro') { s.phase = 'focus'; s.round = 1; }
      emit('change');
    },
    lap() {
      if (s.mode !== 'stopwatch' || !elapsed()) return;
      s.laps.unshift(elapsed()); emit('change');
    },
    setMode(mode) {
      if (!MODES.includes(mode) || mode === s.mode) return;
      if (s.running) credit();
      clear(); s.mode = mode; s.phase = 'focus'; s.round = 1; emit('change');
    },
    setLength(ms) {
      s.length = Math.min(24 * 60 * MIN - 1000, Math.max(1000, ms));
      if (s.mode === 'countdown') { const run = s.running; if (run) credit(); clear(); if (run) api.start(); }
      emit('change');
    },
    // Pomodoro only: go to the next part now.
    skip() { if (s.mode === 'pomodoro') { if (s.running) credit(); next(now(), false); } },
    // Call often. Moves on when a part has ended, even if that was a while ago.
    tick() {
      if (!s.running || s.mode === 'stopwatch') return;
      const over = elapsed() - target();
      if (over < 0) return;
      const endedAt = now() - over;
      credit(endedAt);
      const finished = s.mode === 'countdown' ? 'countdown' : s.phase;
      if (s.mode === 'countdown') { s.banked = target(); s.running = false; s.done = true; emit('finish', { finished, endedAt, late: over }); emit('change'); return; }
      // If the page was closed or asleep for long, wait for the person instead of running on alone.
      const carryOn = opt().auto && over < 90000;
      next(endedAt, carryOn, { finished, endedAt, late: over });
    },
    credit,
  };
  function next(at, run, info) {
    const o = opt();
    if (s.phase === 'focus') s.phase = s.round >= o.rounds ? 'long' : 'short';
    else { s.round = s.phase === 'long' ? 1 : s.round + 1; s.phase = 'focus'; }
    const wasRunning = s.running; clear();
    if (run) { s.running = true; s.startedAt = at; } else if (!info && wasRunning) { s.running = true; s.startedAt = now(); }
    if (info) emit('finish', { ...info, next: s.phase });
    emit('change');
  }
  return api;
}

export function format(ms, { decimals = false, up = false } = {}) {
  const t = up ? Math.ceil(ms / 1000) * 1000 : ms;
  const h = Math.floor(t / 3600000), m = Math.floor(t / 60000) % 60, s = Math.floor(t / 1000) % 60;
  const two = n => String(n).padStart(2, '0');
  return { main: (h ? h + ':' : '') + two(m) + ':' + two(s), dec: decimals ? '.' + two(Math.floor(ms / 10) % 100) : '' };
}
