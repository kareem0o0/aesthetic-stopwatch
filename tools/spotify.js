// Checks that Spotify's small player loads under this site's security rules, and lists what it reports.
const o = document.getElementById('o'), t0 = performance.now(), say = x => { o.textContent += `\n${((performance.now() - t0) / 1000).toFixed(1)} ${x}`; };
addEventListener('securitypolicyviolation', e => say(`blocked ${e.violatedDirective} ${e.blockedURI}`));
addEventListener('error', e => say('error ' + (e.message || e.target?.src || '')), true); addEventListener('unhandledrejection', e => say('rejected ' + e.reason));
window.onSpotifyIframeApiReady = A => { say('interface ready'); const d = document.createElement('div'); document.getElementById('h').append(d);
  A.createController(d, { uri: 'spotify:playlist:37i9dQZF1DWWQRwui0ExPn', width: '100%', height: 152 }, c => { say('controller'); for (const n of ['ready', 'playback_started', 'playback_update', 'error']) c.addListener(n, e => say(n + ' ' + JSON.stringify(e?.data || ''))); window.c = c; }); };
const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.onload = () => say('first script loaded'); s.onerror = () => say('first script failed'); document.head.append(s);
setTimeout(() => say('Done: ' + document.querySelectorAll('iframe').length + ' frames, scripts ' + [...document.scripts].map(x => x.src).join(' ')), 9000);
