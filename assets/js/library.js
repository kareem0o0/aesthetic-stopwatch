// Where the scenes and the music come from: the hand-picked list in this repo,
// one queued loop released each day, and whatever the daily job has gathered.
import { load, save, dayKey } from './store.js?v=b9119457';

export const SERVICE = 'https://aesthetic-stopwatch.pages.dev/api/catalog';
const plain = html => { const d = new DOMParser().parseFromString(html || '', 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
const get = async (url, ms = 9000) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status); return r.json(); };

export const library = { categories: [], scenes: [], tracks: [], updated: null, fresh: new Set() };

export async function loadLibrary() {
  const [own, music, daily] = await Promise.allSettled([get('data/scenes.json?v=b9119457'), get('data/tracks.json?v=b9119457'), get(SERVICE)]);
  if (daily.status === 'fulfilled' && daily.value.updated) save('daily', daily.value);
  const day = daily.status === 'fulfilled' && daily.value.updated ? daily.value : load('daily', { scenes: [], tracks: [] });
  const base = own.status === 'fulfilled' ? own.value : { categories: [], scenes: [{ id: 'xsilk', src: 'code', shader: 'silk', cat: 'light', name: 'Slow silk' }] };
  const today = dayKey();
  const dayNo = Math.round((Date.parse(today) - Date.parse(base.queueStart || today)) / 864e5) + 1;
  library.categories = base.categories;
  library.fresh = new Set();
  library.scenes = base.scenes.filter(s => !s.q || s.q <= dayNo);
  for (const s of library.scenes) if (s.q === dayNo) library.fresh.add(s.id);
  const plainName = f => f.replace(/^File:/, '').replace(/_/g, ' '), known = new Set(library.scenes.flatMap(s => s.file ? [s.id, plainName(s.file)] : [s.id]));
  for (const s of day.scenes || []) if (!known.has(s.id) && !(s.page && known.has(plainName(decodeURIComponent(s.page.split('/wiki/').pop())))) && isSharp(s)) { library.scenes.push(s); if (Date.now() - Date.parse(s.added) < 36 * 36e5) library.fresh.add(s.id); }
  const tracks = [...(day.tracks || []), ...(music.status === 'fulfilled' ? music.value.tracks : [])], seen = new Set();
  library.tracks = tracks.filter(t => !seen.has(t.url) && seen.add(t.url));
  for (const t of library.tracks) if (t.added && Date.now() - Date.parse(t.added) < 36 * 36e5) library.fresh.add(t.id);
  library.updated = day.updated || null;
  return library;
}

// Wikimedia Commons clips are listed by file name. Their addresses, authors and licences
// are read from Commons itself, so the credit is always the current one.
let commons = null;
export async function resolveCommons(scenes) {
  commons ||= load('commons2', { at: 0, files: {} });
  if (Date.now() - commons.at > 7 * 864e5) commons = { at: Date.now(), files: {} };
  const need = [...new Set(scenes.filter(s => s.src === 'commons' && !s.sources && !commons.files[s.file]).map(s => s.file))];
  for (let i = 0; i < need.length; i += 25) {
    const u = new URL('https://commons.wikimedia.org/w/api.php');
    const q = { action: 'query', format: 'json', formatversion: 2, origin: '*', prop: 'videoinfo', viprop: 'url|size|mime|extmetadata|derivatives', viurlwidth: 500, viextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist', titles: need.slice(i, i + 25).map(t => 'File:' + t).join('|') };
    for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    try {
      const j = await get(u);
      const back = Object.fromEntries((j.query.normalized || []).map(n => [n.to, n.from]));
      for (const p of j.query.pages) { const info = fromCommons(p); if (info) commons.files[(back[p.title] || p.title).slice(5)] = info; }
      if (!commons.at) commons.at = Date.now();
      save('commons2', commons);
    } catch { /* offline or busy: those scenes stay out of the grid for now */ }
  }
  for (const s of scenes) if (s.src === 'commons' && !s.sources && commons.files[s.file]) Object.assign(s, commons.files[s.file]);
}
export function fromCommons(page) {
  const v = page.videoinfo?.[0]; if (!v) return null;
  const meta = v.extmetadata || {};
  const sources = (v.derivatives || []).filter(d => /webm|mp4/.test(d.type) && d.height).map(d => ({ url: d.src, w: d.width, h: d.height, mbps: +((d.bandwidth || 0) / 1e6).toFixed(1) }));
  const rate = v.size * 8 / (v.duration || 1) / 1e6;
  if (/webm/.test(v.mime) && rate < 32 && !sources.some(s => s.h >= v.height && s.mbps >= rate * 0.8)) sources.push({ url: v.url, w: v.width, h: v.height, mbps: +rate.toFixed(1) });
  if (!sources.length) return null;
  return { sources, poster: v.thumburl, by: plain(meta.Artist?.value) || 'Unknown author', licence: meta.LicenseShortName?.value || '', licenceUrl: meta.LicenseUrl?.value || '', page: v.descriptionurl };
}

// Every size a scene comes in, smallest first.
export function sizes(s) {
  const all = s.src === 'pixabay' ? Object.entries(s.sizes || {}).map(([q, [w, h]]) => ({ url: `https://cdn.pixabay.com/video/${s.path}_${q}.mp4`, w, h })) : (s.sources || []).map(x => ({ ...x, w: x.w || Math.round(x.h * 16 / 9) }));
  return all.sort((a, b) => a.h * a.w - b.h * b.w || (a.mbps || 0) - (b.mbps || 0));
}
const FULL_HD = 1920 * 1080 * 0.97;
export const isSharp = s => s.src === 'code' || sizes(s).some(x => x.w * x.h >= FULL_HD);

// Always the largest file there is. "skip" is only for a device that can't open that one at all:
// it goes to the next size down, and never under full HD.
export function sceneSource(s, skip = 0) {
  const list = sizes(s).filter((x, _, all) => x.w * x.h >= FULL_HD || x === all.at(-1)).reverse();
  return list[skip]?.url || null;
}
// A sharp still of the scene, there in a moment while the big video loads. The smallest one that covers
// the screen comes first, then the others in case it is missing.
export function stills(s, screen = { w: innerWidth * (devicePixelRatio || 1), h: innerHeight * (devicePixelRatio || 1) }) {
  const top = sizes(s).at(-1); if (!top) return [];
  const list = s.src === 'pixabay' ? sizes(s).map(x => ({ ...x, url: x.url.replace(/mp4$/, 'jpg') }))
    : /\/\d+px-/.test(s.poster || '') ? [1920, 3840].filter(w => w <= top.w).map(w => ({ url: s.poster.replace(/\/\d+px-/, `/${w}px-`), w, h: w * top.h / top.w })) : [];
  const first = list.find(x => x.w >= screen.w && x.h >= screen.h) || list.at(-1);
  return first ? [first, ...list.filter(x => x !== first).reverse()].map(x => x.url) : [];
}
// Only for the small moving tiles in the panel.
export const smallSource = s => s.src === 'pixabay' ? `https://cdn.pixabay.com/video/${s.path}_tiny.mp4` : sizes(s)[0]?.url;
export function credit(s) {
  if (s.src === 'pixabay') return { by: s.by, licence: 'Pixabay licence', page: `https://pixabay.com/videos/id-${s.id.slice(1)}/`, licenceUrl: 'https://pixabay.com/service/license-summary/', site: 'Pixabay' };
  if (s.src === 'commons') return { by: s.by, licence: s.licence, licenceUrl: s.licenceUrl, page: s.page, site: 'Wikimedia Commons' };
  return { by: 'Aesthetic Stopwatch', licence: '', page: '', site: '' };
}
