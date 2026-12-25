// Plays the visitor's own Spotify in this page. Two ways in:
// 1. Paste a playlist link: Spotify's own small player, no setup.
// 2. Connect Spotify: Spotify's own sign-in page, then back here (needs Premium). The app's Client ID is public
//    and sits in data/site.json. While that is empty, visitors can use the ID of an app of their own.
// There is no client secret: sign-in uses PKCE, and the tokens stay in this browser.
import { load, save, drop } from './store.js?v=9141eb4e';
const AUTH = 'https://accounts.spotify.com', API = 'https://api.spotify.com/v1';
const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private';
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function embedUrl(link) {
  const m = /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{10,40})/.exec((link || '').trim());
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : null;
}
// The last song is kept with its place and its playlist, so a refresh can offer it again. `old` means it isn't loaded yet.
function memory(name, get) {
  const now = s => s.at + (s.playing ? Date.now() - s.when : 0);
  const keep = () => { const s = get(); if (s && !s.old) save(name, { ...s, at: now(s) }); };
  setInterval(() => { if (get()?.playing) keep(); }, 2000); addEventListener('pagehide', keep);
  const was = load(name, null); return { keep, was: was?.uri ? { ...was, playing: false, old: true } : null };
}
const pause = ms => new Promise(ok => setTimeout(ok, ms));

export function createSpotify({ onstate, onplay }) {
  let token = load('spotify-token', null), player = null, device = null, last = null;
  const mem = memory('spotify-last', () => last); if (token) last = mem.was;
  let site = '';
  const id = () => site || load('spotify-client', '');
  const setToken = t => { token = t && { access: t.access_token, refresh: t.refresh_token || token?.refresh, until: Date.now() + (t.expires_in - 60) * 1000 }; token ? save('spotify-token', token) : drop('spotify-token'); };
  async function exchange(body) {
    const r = await fetch(AUTH + '/api/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id(), ...body }) });
    if (!r.ok) { if (r.status === 400 || r.status === 401) setToken(null); throw new Error('Spotify did not accept the sign-in. Connect again.'); }
    setToken(await r.json());
  }
  async function access() {
    if (!token) throw new Error('Spotify is not connected.');
    if (Date.now() > token.until) await exchange({ grant_type: 'refresh_token', refresh_token: token.refresh });
    return token.access;
  }
  async function call(path, method = 'GET', body) {
    const r = await fetch(API + path, { method, headers: { authorization: 'Bearer ' + await access(), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
    if (r.status === 403) throw new Error('Spotify refused this. The app owner needs Premium, and your account must be on the app\u2019s user list.');
    if (r.status === 429) throw new Error('Spotify asks for a short pause. Try again in a minute.');
    if (!r.ok && r.status !== 204) throw Object.assign(new Error('Spotify answered with an error (' + r.status + ').'), { status: r.status });
    const t = await r.text(); try { return t ? JSON.parse(t) : null; } catch { return null; }
  }
  // A player that has only just started can need a second before Spotify knows it.
  async function start(body) {
    player?.activateElement?.(); const d = await api.ready(); player.activateElement?.(); const go = () => call('/me/player/play?device_id=' + d, 'PUT', body);
    try { await go(); } catch (e) { if (e.status !== 404) throw e; await pause(1200); await go(); }
  }
  const api = {
    get connected() { return !!token; }, get hasApp() { return !!id(); }, use(clientId) { if (/^[0-9a-f]{32}$/i.test(clientId || '')) site = clientId; }, get state() { return last; },
    async connect(clientId = id()) {
      if (!/^[0-9a-f]{32}$/i.test(clientId.trim())) throw new Error('That does not look like a Client ID. It is 32 letters and numbers.');
      if (!site) save('spotify-client', clientId.trim());
      const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), st = b64(crypto.getRandomValues(new Uint8Array(12)));
      sessionStorage.setItem('spotify-pkce', JSON.stringify({ verifier, st }));
      const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      location.assign(AUTH + '/authorize?' + new URLSearchParams({ client_id: clientId.trim(), response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, state: st, code_challenge_method: 'S256', code_challenge: challenge }));
    },
    // Runs once on load, when Spotify sends the visitor back here.
    async finish() {
      const q = new URLSearchParams(location.search); if (!q.has('state') || !(q.has('code') || q.has('error'))) return null;
      const kept = JSON.parse(sessionStorage.getItem('spotify-pkce') || 'null'); sessionStorage.removeItem('spotify-pkce');
      history.replaceState(null, '', redirectUri());
      if (q.has('error')) return { error: q.get('error') === 'access_denied' ? 'You did not allow the connection, so nothing changed.' : 'Spotify could not connect. Check the redirect address in your Spotify app.' };
      if (!kept || kept.st !== q.get('state')) return { error: 'That Spotify sign-in had expired. Connect again.' };
      try { await exchange({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: kept.verifier }); return { ok: true }; } catch (e) { return { error: e.message }; }
    },
    disconnect() { player?.disconnect(); player = device = last = null; setToken(null); drop('spotify-client'); drop('spotify-last'); onstate?.(null); },
    playlists: async () => ((await call('/me/playlists?limit=50'))?.items || []).filter(Boolean).map(p => ({ uri: p.uri, name: p.name, image: p.images?.at(-1)?.url, url: p.external_urls?.spotify })),
    async ready() {
      if (device) return device;
      await access();
      if (!window.Spotify) await new Promise((ok, no) => { window.onSpotifyWebPlaybackSDKReady = ok; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => no(new Error('Spotify\u2019s player could not load. An ad blocker may be stopping it.')); document.head.append(s); });
      player = new window.Spotify.Player({ name: 'Aesthetic Stopwatch', getOAuthToken: cb => access().then(cb).catch(() => {}), volume: load('spotify-volume', 0.5) });
      return new Promise((ok, no) => {
        const t = setTimeout(() => no(new Error('Spotify\u2019s player did not start. Reload the page and try again.')), 15000);
        player.addListener('ready', e => { clearTimeout(t); device = e.device_id; ok(device); });
        player.addListener('not_ready', () => { device = null; });
        for (const [k, m] of [['initialization_error', 'This browser cannot play Spotify inside a page.'], ['authentication_error', 'Spotify signed you out. Connect again.'], ['account_error', 'Playing inside the page needs Spotify Premium.']]) player.addListener(k, () => { clearTimeout(t); no(new Error(m)); });
        player.addListener('player_state_changed', s => { const c = s?.track_window?.current_track; last = c && { playing: !s.paused, at: s.position, when: Date.now(), uri: c.linked_from?.uri || c.uri, context: s.context?.uri || '', shuffle: !!s.shuffle, name: c.name, by: c.artists.map(a => a.name).join(', '), image: c.album.images?.[0]?.url, url: 'https://open.spotify.com/track/' + (c.linked_from?.id || c.id), loop: s.repeat_mode === 2 }; mem.keep(); if (last?.playing) onplay?.(); onstate?.(last); });
        player.connect();
      });
    },
    play: uri => start(uri ? { context_uri: uri } : undefined),
    // From where it stopped, inside the playlist or album it came from, so the next songs follow. If that list is gone, just the song.
    async resume() {
      const s = last, at = Math.max(0, Math.round(s.at || 0));
      const alone = () => start({ uris: [s.uri], position_ms: at });
      if (!s.context) return alone();
      try { await start({ context_uri: s.context, offset: { uri: s.uri }, position_ms: at }); } catch (e) { if (!e.status || e.status >= 500) throw e; return alone(); }
      if (s.shuffle) await call('/me/player/shuffle?state=true&device_id=' + device, 'PUT').catch(() => {});
    },
    async loop(on) { if (last?.old) return; await call(`/me/player/repeat?state=${on ? 'track' : 'off'}&device_id=${device}`, 'PUT'); if (last) last.loop = on; },
    toggle: () => last?.old ? api.resume() : player?.togglePlay(), next: async () => { if (last?.old) { await api.resume(); await pause(400); } return player?.nextTrack(); }, prev: () => last?.old ? api.resume() : player?.previousTrack(), pause: () => player?.pause(),
    volume(v) { save('spotify-volume', v); player?.setVolume(v); },
  };
  return api;
}

// Spotify's own small player for a pasted link. Its interface tells which song is on and where, and can start one song at a given second,
// but it can't start a playlist from its middle. So the last song is offered by itself, and the playlist follows when it ends.
export function createEmbed({ host, onstate, onplay }) {
  const toUri = link => { const m = /embed\/(\w+)\/(\w+)/.exec(embedUrl(link) || ''); return m ? `spotify:${m[1]}:${m[2]}` : ''; };
  let ctl = null, list = toUri(load('spotify-link', '')), last = null, alone = false, waiting = null, making = null;
  const mem = memory('spotify-embed', () => last); last = mem.was;
  const lib = () => waiting ||= new Promise((ok, no) => {
    window.onSpotifyIframeApiReady = ok; const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.onerror = () => { waiting = null; no(new Error('Spotify\u2019s player could not load. An ad blocker may be stopping it.')); }; document.head.append(s);
  });
  async function look(s) {
    try { const o = await (await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/track/' + s.uri.split(':')[2]))).json(); s.name = o.title || s.name; s.image = o.thumbnail_url || ''; if (s === last) { mem.keep(); onstate?.(last); } } catch { /* the name is a nicety */ }
  }
  function heard({ data: d }) {
    if (!d?.playingURI || (d.isPaused && !(last && !last.old))) return;
    const was = last, over = alone && d.isPaused && was?.playing && (d.position >= d.duration - 1500 || (d.position === 0 && was.at > d.duration - 4000));
    const same = last && !last.old && last.uri === d.playingURI;
    const next = same ? last : { uri: d.playingURI, name: was?.uri === d.playingURI ? was.name : 'A song on Spotify', image: was?.uri === d.playingURI ? was.image : '', by: 'Playlist player', url: 'https://open.spotify.com/track/' + d.playingURI.split(':')[2] };
    const turned = !same || next.playing !== !d.isPaused; Object.assign(next, { playing: !d.isPaused, at: d.position, when: Date.now(), old: false }); last = next;
    if (turned) { mem.keep(); if (!same) look(next); if (next.playing) onplay?.(); onstate?.(last); }
    if (over && list && list !== d.playingURI) { alone = false; ctl.loadEntity(list); ctl.play(); }
  }
  async function make(uri) {
    const A = await lib(); host.innerHTML = '<div></div>';
    ctl = await new Promise(ok => A.createController(host.firstChild, { uri, width: '100%', height: '100%' }, c => { c.addListener('ready', () => ok(c)); c.addListener('playback_update', heard); }));
  }
  const show = (uri = list) => uri ? making ||= make(uri).catch(e => { making = null; host.innerHTML = `<iframe title="Spotify player" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" src="https://open.spotify.com/embed/${uri.split(':')[1]}/${uri.split(':')[2]}?theme=0"></iframe>`; throw e; }) : null;
  const api = {
    get state() { return last; }, get list() { return list; }, show: () => show()?.catch(() => {}),
    async load(link) { save('spotify-link', link); list = toUri(link); last = null; alone = false; drop('spotify-embed'); if (ctl) ctl.loadEntity(list); else { making = null; await api.show(); } },
    async resume() { const s = last; await show(s.uri); alone = s.uri !== list; ctl.loadEntity(s.uri, false, Math.floor((s.at || 0) / 1000)); ctl.play(); },
    toggle: () => last?.old ? api.resume() : ctl?.togglePlay(), pause: () => ctl?.pause(),
    next: async () => { throw new Error('Use Next inside Spotify\u2019s small player for this one.'); }, loop: async () => { throw new Error('Spotify\u2019s small player has no repeat.'); },
  };
  return api;
}
