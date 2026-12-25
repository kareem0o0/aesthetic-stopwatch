// Everything personal stays in this browser. Nothing is sent anywhere.
const KEY = 'aesthetic-stopwatch:';
export function load(name, fallback) {
  try { const v = JSON.parse(localStorage.getItem(KEY + name)); return v ?? fallback; } catch { return fallback; }
}
export function save(name, value) {
  try { localStorage.setItem(KEY + name, JSON.stringify(value)); } catch { /* private mode or full */ }
}
export function drop(name) { try { localStorage.removeItem(KEY + name); } catch { /* same */ } }

const defaults = {
  clockFace: 'soft', clockSize: 'm', clockPlace: 'middle', decimals: false, dim: 28,
  chime: 'bell', chimeVolume: 60, notify: false, awake: true, autoFocus: false,
  newScene: 'daily', shuffle: false, shuffleEvery: 15, shuffleFrom: 'all', shuffleKinds: [], shuffleWait: true, weather: {}, weatherMix: { snow: 50 },
  pomo: { focus: 25, short: 5, long: 15, rounds: 4, auto: true }, countdown: 45,
  musicMood: 'all', musicVolume: 55, loop: false, songShuffle: true, pauseMusic: false,
};
export const settings = { ...defaults, ...load('settings', {}) };
settings.pomo = { ...defaults.pomo, ...settings.pomo };
if (typeof settings.weather === 'string') settings.weather = settings.weather === 'none' ? {} : { [settings.weather]: settings.weatherAmount || 50 }; // from before effects could mix
delete settings.quality; // there used to be a choice; pictures now always come at their largest
export function set(patch) { Object.assign(settings, patch); save('settings', settings); }

// Favorites keep the whole item, so one you love stays even after the daily list has moved on.
export function favorites(kind) {
  let items = load('fav-' + kind, []);
  return {
    all: () => items,
    has: id => items.some(x => x.id === id),
    toggle(item) {
      items = items.some(x => x.id === item.id) ? items.filter(x => x.id !== item.id) : [item, ...items];
      save('fav-' + kind, items);
      return items.some(x => x.id === item.id);
    },
  };
}
export function hidden(kind) {
  let ids = load('hide-' + kind, []);
  return { has: id => ids.includes(id), add(id) { if (!ids.includes(id)) { ids.push(id); save('hide-' + kind, ids); } }, clear() { ids = []; save('hide-' + kind, ids); }, count: () => ids.length };
}
export function dayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
