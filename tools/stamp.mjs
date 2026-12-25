// Run before a push that changes the page. Browsers keep files for ten minutes, so an old file could meet
// a new one; giving every file a fresh ?v= makes them always arrive as one set.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), js = readdirSync(new URL('assets/js/', root)).filter(f => f.endsWith('.js'));
const bare = s => s.replace(/(\.(?:js|css|json|svg|png|webmanifest))\?v=[0-9a-f]+/g, '$1');
const files = Object.fromEntries([...js.map(f => 'assets/js/' + f), 'assets/css/app.css', 'index.html', 'credits.html', 'link.html', 'sw.js', 'data/scenes.json', 'data/tracks.json', 'data/site.json'].map(f => [f, bare(readFileSync(new URL(f, root), 'utf8'))]));
const v = createHash('sha1').update(Object.values(files).join()).digest('hex').slice(0, 8);
for (const [f, s] of Object.entries(files)) {
  if (f.endsWith('.json')) continue;
  const out = f === 'sw.js' ? s.replace(/stopwatch-\w+/, 'stopwatch-' + v) : s
    .replace(/((?:from|import) '\.\/[\w-]+\.js)'/g, `$1?v=${v}'`).replace(/(['"]assets\/(?:js|css)\/[\w-]+\.(?:js|css))(['"])/g, `$1?v=${v}$2`).replace(/('data\/[\w-]+\.json)'/g, `$1?v=${v}'`);
  if (f.startsWith('assets/css')) continue;
  writeFileSync(new URL(f, root), out);
}
console.log(v);
