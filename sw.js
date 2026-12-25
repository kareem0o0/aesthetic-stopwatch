// Keeps the page itself on the device, so the timer opens without a connection.
// Always asks the network first, so a new version shows at the next visit.
const NAME = 'stopwatch-5201039c';
const SHELL = ['./', 'assets/css/app.css', 'data/scenes.json', 'data/tracks.json', 'data/site.json', 'assets/img/icon.svg', 'assets/fonts/fraunces-latin-soft-normal.woff2', 'assets/fonts/figtree-latin-wght-normal.woff2', 'assets/fonts/nunito-latin-wght-normal.woff2', ...['app', 'store', 'timer', 'library', 'stage', 'shaders', 'weather', 'ambient', 'spotify', 'pick', 'tick'].map(n => `assets/js/${n}.js`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || (u.search && !u.searchParams.has('v'))) return;
  e.respondWith((async () => {
    const kept = await caches.open(NAME);
    try { const r = await fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(6000) }); if (r.ok) kept.put(u.origin + u.pathname, r.clone()); return r; }
    catch (x) { const old = await kept.match(e.request, { ignoreSearch: true }); if (old) return old; throw x; }
  })());
});
