import { library, loadLibrary, resolveCommons, credit } from './library.js?v=3603b480';
const el = (t, x, h) => { const e = document.createElement(t); if (x) e.textContent = x; if (h && /^https:\/\//.test(h)) { e.href = h; e.target = '_blank'; e.rel = 'noopener'; } return e; };
const line = (name, page, by, lic, licUrl, site) => { const li = document.createElement('li'); const b = el('b'); b.append(page ? el('a', name, page) : name); li.append(b, ` by ${by}`); if (lic) li.append(', ', licUrl ? el('a', lic, licUrl) : lic); if (site) li.append(`, ${site}`); return li; };
const ccUrl = l => /^CC BY-SA (\d\.\d)/.test(l) ? `https://creativecommons.org/licenses/by-sa/${RegExp.$1}/` : /^CC BY (\d\.\d)/.test(l) ? `https://creativecommons.org/licenses/by/${RegExp.$1}/` : l === 'CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : '';
await loadLibrary(); await resolveCommons(library.scenes);
document.getElementById('scenes').replaceChildren(...library.scenes.filter(s => s.src !== 'code' && (s.src === 'pixabay' || s.by)).map(s => { const c = credit(s); return line(s.name, c.page, c.by, c.licence, c.licenceUrl, c.site); }));
document.getElementById('tracks').replaceChildren(...library.tracks.map(t => line(t.name, t.page, t.by, t.licence, ccUrl(t.licence), /archive\.org/.test(t.url) ? 'Internet Archive' : 'Wikimedia Commons')));
