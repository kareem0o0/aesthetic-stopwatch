// Where the scenes and the music come from: the hand-picked list in this repo,
// one queued loop released each day, and whatever the daily job has gathered.
import { load, save, dayKey } from './store.js';

export const SERVICE = 'https://aesthetic-stopwatch.pages.dev/api/catalog';
const plain = html => { const d = new DOMParser().parseFromString(html || '', 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
const get = async (url, ms = 9000) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status); return r.json(); };

export const library = { categories: [], scenes: [], tracks: [], updated: null, fresh: new Set() };

export async function loadLibrary() {
  const [own, music, daily] = await Promise.allSettled([get('data/scenes.json'), get('data/tracks.json'), get(SERVICE)]);
  if (daily.status === 'fulfilled' && daily.value.updated) save('daily', daily.value);
  const day = daily.status === 'fulfilled' && daily.value.updated ? daily.value : load('daily', { scenes: [], tracks: [] });
  const base = own.status === 'fulfilled' ? own.value : { categories: [], scenes: [{ id: 'xsilk', src: 'code', shader: 'silk', cat: 'light', name: 'Slow silk' }] };
  const today = dayKey();
  const dayNo = Math.round((Date.parse(today) - Date.parse(base.queueStart || today)) / 864e5) + 1;
  library.categories = base.categories;
  library.fresh = new Set();
  library.scenes = base.scenes.filter(s => !s.q || s.q <= dayNo);
  for (const s of library.scenes) if (s.q === dayNo) library.fresh.add(s.id);
  const known = new Set(library.scenes.map(s => s.id));
  for (const s of day.scenes || []) if (!known.has(s.id)) { library.scenes.push(s); if (Date.now() - Date.parse(s.added) < 36 * 36e5) library.fresh.add(s.id); }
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
  commons ||= load('commons', { at: 0, files: {} });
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
      save('commons', commons);
    } catch { /* offline or busy: those scenes stay out of the grid for now */ }
  }
  for (const s of scenes) if (s.src === 'commons' && !s.sources && commons.files[s.file]) Object.assign(s, commons.files[s.file]);
}
export function fromCommons(page) {
  const v = page.videoinfo?.[0]; if (!v) return null;
  const meta = v.extmetadata || {};
  const sources = (v.derivatives || []).filter(d => /webm|mp4/.test(d.type) && d.height).map(d => ({ url: d.src, h: d.height, mbps: +((d.bandwidth || 0) / 1e6).toFixed(1) }));
  const rate = v.size * 8 / (v.duration || 1) / 1e6;
  if (/webm/.test(v.mime) && rate < 8 && !sources.some(s => s.h >= Math.min(v.height, 1080))) sources.push({ url: v.url, h: v.height, mbps: +rate.toFixed(1) });
  if (!sources.length) return null;
  return { sources, poster: v.thumburl, by: plain(meta.Artist?.value) || 'Unknown author', licence: meta.LicenseShortName?.value || '', licenceUrl: meta.LicenseUrl?.value || '', page: v.descriptionurl };
}

export function sceneSource(s, quality) {
  if (s.src === 'pixabay') return `https://cdn.pixabay.com/video/${s.path}_${quality === 'low' ? 'tiny' : quality === 'mid' ? 'small' : 'medium'}.mp4`;
  if (!s.sources) return null;
  const want = quality === 'low' ? 480 : quality === 'mid' ? 720 : 1080;
  const list = [...s.sources].sort((a, b) => a.h - b.h);
  return (list.find(x => x.h >= want) || list.at(-1)).url;
}
export function credit(s) {
  if (s.src === 'pixabay') return { by: s.by, licence: 'Pixabay licence', page: `https://pixabay.com/videos/id-${s.id.slice(1)}/`, licenceUrl: 'https://pixabay.com/service/license-summary/', site: 'Pixabay' };
  if (s.src === 'commons') return { by: s.by, licence: s.licence, licenceUrl: s.licenceUrl, page: s.page, site: 'Wikimedia Commons' };
  return { by: 'Aesthetic Stopwatch', licence: '', page: '', site: '' };
}
