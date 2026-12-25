// The nightly job. A small scheduled Worker (cloud/worker/cron.js) calls this every ten minutes
// between midnight and 3 AM Cairo time, with a shared key that only the two of them hold.
// Each wake does one small step: look for one new scene or a few new tracks, check them, add them.
// If a source is down that step is skipped and yesterday's list simply stays.
const SITE = 'https://kareem0o0.github.io/aesthetic-stopwatch/';
const UA = { headers: { 'user-agent': `AestheticStopwatch/1.0 (+${SITE})`, accept: 'application/json' } };
const EYES = '@cf/google/gemma-4-26b-a4b-it';
const FREE = /^(cc0|cc by(-sa)? \d|public domain|pdm)/i;
const NOT_CALM = /\b(war|protest|crash|accident|hurricane|tornado|fire ?fight|military|trains?|cars?|race|interview|news|lecture|tutorial|animation of|simulation|satellite|microscop|insect|spider|snake|surgery|flood|rocket|launch|epic|battle|horror|halloween|dark|trailer|noise|harsh|metal|punk)\b/i;
const get = async (u, o = UA) => { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(new URL(u).host + ' ' + r.status); return r; };
const plain = h => (h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
const pick = a => a[Math.floor(Math.random() * a.length)];
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tag = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].slice(0, 5).map(b => b.toString(16).padStart(2, '0')).join('');

export async function onRequestPost({ request, env }) {
  if (!env.REFRESH_KEY || request.headers.get('x-refresh-key') !== env.REFRESH_KEY) return new Response('Not found', { status: 404 });
  let did;
  try { did = await run(env); } catch (e) { did = 'stopped: ' + e.message; }
  await env.KV.put('last', JSON.stringify({ at: new Date().toISOString(), did }));
  return Response.json({ did });
}

async function run(env) {
  const now = new Date(), day = now.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const cfg = await (await get(SITE + 'data/refresh.json')).json();
  const steps = [...cfg.commons.map(x => ['commons', x]), ...mix([...cfg.archive]).slice(0, 3).map(x => ['archive', x]), ...(env.PIXABAY_KEY ? cfg.pixabay.map(x => ['pixabay', x]) : [])];
  const job = (await env.KV.get('job', 'json')) || {};
  if (job.day !== day) Object.assign(job, { day, step: 0, log: [] });
  if (job.step >= steps.length) return 'done for today';
  const [kind, what] = steps[job.step++];
  await env.KV.put('job', JSON.stringify(job)); // counted before the work, so a step that breaks is not tried forever
  const cat = (await env.KV.get('catalog', 'json')) || { scenes: [], tracks: [] };
  cat.scenes = cat.scenes.filter(x => x.src === 'pixabay' ? x.sizes : x.sources?.some(f => f.w >= 1900)); // nothing under full HD stays
  const seen = new Set((await env.KV.get('seen', 'json')) || []);
  let note;
  try {
    const found = await ({ commons, archive, pixabay })[kind](what, env, seen);
    found.items.forEach(x => { x.added = now.toISOString(); });
    if (kind === 'archive') cat.tracks = [...found.items, ...cat.tracks].slice(0, cfg.keepTracks);
    else cat.scenes = [...found.items, ...cat.scenes].slice(0, cfg.keepScenes);
    note = `${kind} ${what.cat || what.mood}: added ${found.items.map(x => x.name).join(', ') || 'nothing'} (${found.note})`;
  } catch (e) { note = `${kind} ${what.cat || what.mood}: skipped, ${e.message}`; }
  cat.updated = now.toISOString();
  job.log.push(note);
  await env.KV.put('catalog', JSON.stringify(cat));
  await env.KV.put('seen', JSON.stringify([...seen].slice(-3000)));
  await env.KV.put('job', JSON.stringify(job));
  return note;
}

const wiki = async q => { const u = new URL('https://commons.wikimedia.org/w/api.php'); for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: 2, ...q })) u.searchParams.set(k, v); const j = await (await get(u)).json(); if (j.error) throw new Error('Commons says ' + j.error.code); return j.query || {}; };

// File names first (from a Commons category, or a search where no category fits), then details for thirty of them.
async function commons(what, env, seen) {
  const mine = await (await get(SITE + 'data/scenes.json')).json(); // hand-picked or turned down already
  for (const t of [...mine.scenes.map(x => x.file).filter(Boolean), ...(mine.leftOut || [])]) seen.add('File:' + t.replace(/_/g, ' '));
  const q = pick([...(what.in || []), ...(what.q || [])]), shelf = (what.in || []).includes(q);
  let names = [];
  for (let i = 0; i < 4 && !names.length; i++) try {
    names = shelf ? (await wiki({ list: 'categorymembers', cmtitle: 'Category:' + q, cmtype: 'file', cmlimit: 500 })).categorymembers : (await wiki({ list: 'search', srnamespace: 6, srlimit: 100, srsearch: 'filetype:video ' + q, srprop: '' })).search;
  } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 2500 * (i + 1))); }
  names = mix((names || []).map(x => x.title).filter(t => /\.(webm|ogv|mpe?g)$/i.test(t) && !seen.has(t) && !NOT_CALM.test(t)));
  if (!names.length) return { note: `${q}, nothing left there`, items: [] };
  const pages = (await wiki({ titles: names.slice(0, 30).join('|'), prop: 'videoinfo', viprop: 'url|size|mime|extmetadata|derivatives', viurlwidth: 500, viextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist' })).pages || [];
  const list = mix(pages.filter(p => { const v = p.videoinfo?.[0], ok = v && FREE.test(v.extmetadata?.LicenseShortName?.value || '') && v.width >= 1920 && v.height >= 1080 && v.width > v.height && v.duration >= 8 && v.duration < 900 && (v.derivatives || []).some(d => /webm/.test(d.type) && d.width >= 1900 && d.bandwidth > 9e5); if (!ok) seen.add(p.title); return ok; }));
  let looked = 0;
  for (const p of list.slice(0, 5)) {
    seen.add(p.title); looked++;
    const v = p.videoinfo[0], d = v.duration, thumb = v.thumburl.split('?')[0];
    const frames = await Promise.all([0.08, 0.5, 0.92].map(f => get(thumb.replace(/\/(\d+px)-/, `/${f === 0.5 ? 1280 : 330}px-seek%3D${Math.max(1, Math.round(d * f))}-`)).then(r => r.arrayBuffer()).catch(() => null)));
    if (frames.some(f => !f)) continue;
    const seenBy = await look(env, frames);
    if (!seenBy || !(seenBy.calm >= 8 && seenBy.beauty >= 7 && seenBy.sharp >= 7 && seenBy.same_view && !seenBy.people && !seenBy.text)) continue;
    const lapse = /lapse|zeitraffer/i.test(p.title);
    return { note: `${q}, looked at ${looked}`, items: [{ id: 'd' + await tag(p.title), src: 'commons', cat: what.cat, name: label(seenBy.name), start: Math.min(1, d / 10), end: +(d - 0.6).toFixed(1), rate: lapse ? 0.6 : 0.9,
      sources: files(v),
      poster: thumb, by: plain(v.extmetadata?.Artist?.value) || 'Unknown author', licence: v.extmetadata.LicenseShortName.value, licenceUrl: v.extmetadata?.LicenseUrl?.value || '', page: v.descriptionurl }] };
  }
  return { note: `${q}, looked at ${looked} of ${list.length}, ${names.length} there`, items: [] };
}
// Every full HD or larger file, with the original too when a browser can play it as it is.
function files(v) {
  const one = (url, w, h, bits) => ({ url: url.split('?')[0], w, h, mbps: +(bits / 1e6).toFixed(1) }), rate = v.size * 8 / v.duration;
  const list = v.derivatives.filter(x => /webm/.test(x.type) && x.width >= 1900).map(x => one(x.src, x.width, x.height, x.bandwidth || 0));
  if (/webm/.test(v.mime) && rate < 32e6) list.push(one(v.url, v.width, v.height, rate));
  return list;
}
const label = s => (String(s || '').replace(/[^\p{L}\p{N} ,'-]/gu, '').trim().slice(0, 38) || 'A calm place').replace(/^./, c => c.toUpperCase());

// A small vision model looks at three frames, the way a person would skim a contact sheet.
async function look(env, frames) {
  const ask = 'These are the start, middle and end of one silent video. It may become a calm moving background for studying. Reply with JSON only: {"calm":0-10,"beauty":0-10,"sharp":0-10,"people":true if a person or crowd is clearly visible,"text":true if there is any text, logo, title, border or diagram,"same_view":true if the camera shows the same view in all three (light may change),"name":"a plain 2 to 4 word name for the place or weather"}. Score calm low for machines, traffic, animals close up, shaking or disaster. Score sharp by the largest picture: 9 or 10 is crisp fine detail, 5 is soft, 3 or less is blurry, grainy, blocky or an old camera. Score beauty low for dull, blurry, empty or badly lit pictures.';
  const late = new Promise((_, no) => setTimeout(() => no(new Error('the picture check took too long')), 40000));
  const r = await Promise.race([late, env.AI.run(EYES, { max_tokens: 900, temperature: 0, messages: [{ role: 'user', content: [{ type: 'text', text: ask }, ...frames.map(f => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64(f) } }))] }] })]);
  const t = r.choices?.[0]?.message?.content ?? r.response ?? '';
  try { return typeof t === 'object' ? t : JSON.parse(/\{[\s\S]*\}/.exec(t)[0]); } catch { return null; }
}
function b64(buf) { const a = new Uint8Array(buf); if (a.toBase64) return a.toBase64(); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); }

async function archive(what, env, seen) {
  const licence = 'licenseurl:(*creativecommons.org\\/licenses\\/by\\/4.0* OR *creativecommons.org\\/licenses\\/by\\/3.0* OR *publicdomain\\/zero*)';
  const page = 1 + Math.floor(Math.random() * 3), url = p => 'https://archive.org/advancedsearch.php?' + new URLSearchParams([['q', `mediatype:audio AND ${what.q} AND ${licence}`], ['fl[]', 'identifier'], ['sort[]', 'downloads desc'], ['rows', '30'], ['page', p], ['output', 'json']]);
  let docs = (await (await get(url(page))).json()).response?.docs || [];
  if (!docs.length) docs = (await (await get(url(1))).json()).response?.docs || [];
  const items = []; let looked = 0;
  // The same song often sits in several albums: skip the ones the site already plays.
  const bare = t => String(t).replace(/\(.*?\)/g, '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
  const kept = (await env.KV.get('catalog', 'json'))?.tracks || [], own = (await (await get(SITE + 'data/tracks.json')).json()).tracks;
  const have = [...own, ...kept].map(t => bare(t.name)).filter(t => t.length > 5);
  for (const d of mix(docs)) {
    if (items.length >= 2 || looked >= 6) break;
    if (seen.has('ia:' + d.identifier + ':all')) continue;
    looked++;
    const m = await (await get('https://archive.org/metadata/' + d.identifier)).json();
    const lic = m.metadata?.licenseurl || '', words = [m.metadata?.title, m.metadata?.subject].flat().join(' ');
    if (!/licenses\/by\/[34]|publicdomain\/zero/.test(lic) || NOT_CALM.test(words)) { seen.add('ia:' + d.identifier + ':all'); continue; }
    const songs = (m.files || []).filter(f => /mp3/i.test(f.format) && +f.length >= 90 && +f.length <= 2400 && !NOT_CALM.test(f.name) && !have.some(n => bare((f.title || '') + f.name).includes(n)) && !seen.has('ia:' + d.identifier + '/' + f.name));
    if (!songs.length) { seen.add('ia:' + d.identifier + ':all'); continue; }
    const f = pick(songs); seen.add('ia:' + d.identifier + '/' + f.name);
    const by = plain([m.metadata.creator].flat()[0]) || 'Unknown artist';
    const song = (f.title || f.name.replace(/\.mp3$/i, '').replace(/_/g, ' ')).split(by).pop().replace(/^[\s\-–\d.]+/, '').trim() || m.metadata.title;
    items.push({ id: 'm' + await tag(d.identifier + f.name), url: `https://archive.org/download/${d.identifier}/${f.name.split('/').map(encodeURIComponent).join('/')}`, name: plain(song), by, mood: what.mood, licence: /zero/.test(lic) ? 'CC0' : 'CC BY ' + (/by\/([34]\.0)/.exec(lic)?.[1] || ''), page: 'https://archive.org/details/' + d.identifier });
  }
  return { note: `${docs.length} albums, looked at ${looked}`, items };
}

// Runs only when a free Pixabay key is saved as the secret PIXABAY_KEY.
async function pixabay(what, env, seen) {
  const url = p => 'https://pixabay.com/api/videos/?' + new URLSearchParams({ key: env.PIXABAY_KEY, q: what.q, video_type: what.type || 'all', safesearch: 'true', order: p % 2 ? 'latest' : 'popular', per_page: '50', page: String(1 + (p >> 1)) });
  const r = await fetch(url(Math.floor(Math.random() * 6)), { signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('Pixabay ' + r.status); // never put the address in a log, it holds the key
  const hits = mix(((await r.json()).hits || []).filter(h => Math.max(h.videos?.large?.width || 0, h.videos?.medium?.width || 0) >= 1900 && h.videos.medium.width > h.videos.medium.height && h.duration >= 5 && !seen.has('px' + h.id) && !NOT_CALM.test(h.tags) && !/lofi girl|bikini|sexy|christmas/i.test(h.tags)));
  let looked = 0;
  for (const h of hits.slice(0, 4)) {
    seen.add('px' + h.id); looked++;
    const path = /video\/(.+)_(?:tiny|small|medium|large)\.mp4/.exec(h.videos.medium.url)?.[1]; if (!path) continue;
    const frame = await get(h.videos.small.thumbnail || h.videos.medium.thumbnail, {}).then(x => x.arrayBuffer()).catch(() => null);
    const s = frame && await look(env, [frame]);
    if (!s || !(s.calm >= 7 && s.beauty >= 7 && !s.text)) continue;
    return { note: `looked at ${looked}`, items: [{ id: 'p' + h.id, src: 'pixabay', path, cat: what.cat, name: label(s.name), by: plain(h.user), len: h.duration, sizes: Object.fromEntries(['large', 'medium'].filter(q => h.videos[q]?.width).map(q => [q, [h.videos[q].width, h.videos[q].height]])) }] };
  }
  return { note: `looked at ${looked}`, items: [] };
}
