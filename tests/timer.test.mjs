import test from 'node:test'; import assert from 'node:assert/strict';
import { createTimer, format } from '../assets/js/timer.js';
const M = 60000;
function rig(state, options) { let t = 1e12; const log = []; const T = createTimer({ now: () => t, state, options: () => options }); T.on('study', e => log.push(e.ms)).on('finish', e => log.push(e.finished)); return { T, log, go: ms => { t += ms; }, at: () => t }; }

test('stopwatch counts real time, pauses and laps', () => {
  const { T, go, log } = rig(); T.start(); go(5000); T.lap(); go(5000); T.pause(); go(60000);
  assert.equal(T.elapsed(), 10000); T.start(); go(2500); assert.equal(T.elapsed(), 12500);
  assert.deepEqual(T.state.laps, [5000]); T.pause(); assert.deepEqual(log, [10000, 2500]);
});
test('a saved state carries on after a reload', () => {
  const a = rig(); a.T.start(); a.go(7000); const saved = JSON.parse(JSON.stringify(a.T.state));
  const T = createTimer({ now: () => a.at() + 3000, state: saved }); assert.equal(T.elapsed(), 10000);
});
test('countdown ends once, at the right length, even when checked late', () => {
  const { T, go, log } = rig({ mode: 'countdown', length: 10 * M }); T.start(); go(9 * M); T.tick(); assert.ok(T.state.running);
  go(31 * M); T.tick(); T.tick(); assert.ok(!T.state.running); assert.equal(T.elapsed(), 10 * M); assert.deepEqual(log, [10 * M, 'countdown']);
  T.start(); assert.equal(T.elapsed(), 0);
});
test('pomodoro runs focus, short break, and a long break after the last round', () => {
  const { T, go, log } = rig({ mode: 'pomodoro' }, { focus: 25, short: 5, long: 15, rounds: 2, auto: true }); T.start(); const seen = [];
  for (const m of [25, 5, 25, 15]) { go(m * M); T.tick(); seen.push(T.state.phase + T.state.round); }
  assert.deepEqual(seen, ['short1', 'focus2', 'long2', 'focus1']); assert.ok(T.state.running);
  assert.deepEqual(log.filter(x => typeof x === 'number'), [25 * M, 25 * M]);
});
test('pomodoro waits when auto start is off or the laptop slept', () => {
  const a = rig({ mode: 'pomodoro' }, { auto: false }); a.T.start(); a.go(25 * M); a.T.tick(); assert.equal(a.T.state.phase, 'short'); assert.ok(!a.T.state.running);
  const b = rig({ mode: 'pomodoro' }, { auto: true }); b.T.start(); b.go(3 * 60 * M); b.T.tick(); assert.equal(b.T.state.phase, 'short'); assert.ok(!b.T.state.running); assert.equal(b.log[0], 25 * M);
});
test('skip moves on and keeps running', () => {
  const { T, go, log } = rig({ mode: 'pomodoro' }); T.start(); go(4 * M); T.skip(); assert.equal(T.state.phase, 'short'); assert.ok(T.state.running); assert.equal(T.elapsed(), 0); assert.deepEqual(log, [4 * M]);
});
test('no study time is counted for breaks', () => {
  const { T, go, log } = rig({ mode: 'pomodoro', phase: 'short' }); T.start(); go(2 * M); T.pause(); assert.deepEqual(log, []);
});
test('format', () => { assert.equal(format(3661000).main, '1:01:01'); assert.equal(format(59999, { up: true }).main, '01:00'); assert.equal(format(1234, { decimals: true }).dec, '.23'); });

test('study time is never counted twice while it is being reported', () => {
  let t = 1000; const seen = []; const timer = createTimer({ now: () => t });
  timer.on('study', ({ ms }) => seen.push([ms, timer.elapsed() - timer.state.logged]));
  timer.start(); t += 60000; timer.credit();
  assert.deepEqual(seen, [[60000, 0]]);
});
