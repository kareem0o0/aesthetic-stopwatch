// Plays the visitor's own Spotify in this page. Two ways in:
// 1. Paste a playlist link: Spotify's own small player, no setup.
// 2. Connect Spotify: Spotify's own sign-in page, then back here (needs Premium). The app's Client ID is public
//    and sits in data/site.json. While that is empty, visitors can use the ID of an app of their own.
// There is no client secret: sign-in uses PKCE, and the tokens stay in this browser.
import { load, save, drop } from './store.js?v=c9034e6e';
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
  const was = load(name, null); return { keep, now, was: was?.uri ? { ...was, playing: false, old: true } : null };
}
const say = (text, more) => Object.assign(new Error(text), more);
// Network trouble and ad blockers look the same to a page, so the message names both.
const reach = (...a) => fetch(...a).catch(() => { throw say('Spotify could not be reached. Check your connection, and that no ad blocker is stopping it.', { offline: true }); });
const pause = ms => new Promise(ok => setTimeout(ok, ms));

export function createSpotify({ onstate, onplay, onfail }) {
  let token = load('spotify-token', null), player = null, device = null, last = null;
  const mem = memory('spotify-last', () => last); last = mem.was;
  let site = '';
  let mixed = load('spotify-shuffle', null); const sizes = new Map(), note = on => { if (on !== mixed) save('spotify-shuffle', mixed = on); }; // null: never chosen here, so Spotify's own setting stays
  const id = () => site || load('spotify-client', '');
  const setToken = t => { token = t && { access: t.access_token, refresh: t.refresh_token || token?.refresh, until: Date.now() + (t.expires_in - 60) * 1000 }; token ? save('spotify-token', token) : drop('spotify-token'); };
  async function exchange(body) {
    const r = await reach(AUTH + '/api/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id(), ...body }) });
    if (r.ok) return setToken(await r.json());
    const why = await r.json().catch(() => ({})), again = body.grant_type === 'refresh_token';
    if (r.status >= 500 || r.status === 429) throw say('Spotify is not answering right now. Try again in a minute.');
    if (again) setToken(null);
    if (why.error === 'invalid_client') throw say('Spotify does not know this Client ID. Copy it again from your Spotify app, and take the Client ID, not the Client secret.');
    throw say(again ? 'Your Spotify sign-in ran out. Press Connect Spotify to sign in again.' : `Spotify did not accept the sign-in${why.error_description ? ' (' + why.error_description + ')' : ''}. Press Connect Spotify once more.`);
  }
  // A sign-in key can be renewed only once, so everyone waits for the same renewal, and another tab's newer key is taken over.
  let renewing = null;
  async function access() {
    if (!token) throw say(last ? 'Your Spotify sign-in ran out. Press Connect Spotify to sign in again.' : 'Spotify is not connected. Press Connect Spotify first.');
    if (Date.now() > token.until) { const kept = load('spotify-token', null); if (kept?.until > token.until) token = kept; }
    if (Date.now() > token.until) await (renewing ||= exchange({ grant_type: 'refresh_token', refresh_token: token.refresh }).finally(() => { renewing = null; }));
    return token.access;
  }
  async function call(path, method = 'GET', body, again) {
    const r = await reach(API + path, { method, headers: { authorization: 'Bearer ' + await access(), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* some answers are plain words */ }
    if (r.ok) return j;
    const why = String(j?.error?.message || t || '').slice(0, 160);
    if (r.status === 401 && !again && token) { token.until = 0; return call(path, method, body, true); }
    if (r.status === 401) throw say('Your Spotify sign-in ran out. Press Connect Spotify to sign in again.', { status: 401 });
    if (r.status === 403 && /premium/i.test(why)) throw say('Spotify says this needs Premium, on your account and on the account that made the Spotify app.', { status: 403 });
    if (r.status === 403 && /regist|allow/i.test(why)) throw say('This Spotify account is not on your Spotify app\u2019s user list. Add its email under User Management in the app\u2019s settings.', { status: 403 });
    if (r.status === 403) throw say(`Spotify refused this${why ? ': ' + why : '.'}`, { status: 403 });
    if (r.status === 429) throw say('Spotify asks for a short pause. Try again in a minute.', { status: 429 });
    throw say(`Spotify answered with an error (${r.status}${why ? ', ' + why : ''}).`, { status: r.status });
  }
  let starting = null;
  async function boot() {
    await access();
    if (!window.Spotify) await new Promise((ok, no) => { const t = setTimeout(() => no(say('Spotify\u2019s player is taking too long to load. Reload the page and try again.')), 15000); window.onSpotifyWebPlaybackSDKReady = () => { clearTimeout(t); ok(); }; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => { clearTimeout(t); s.remove(); no(say('Spotify\u2019s player could not load. An ad blocker may be stopping it.')); }; document.head.append(s); });
    player?.disconnect(); let bad = '';
    const p = player = new window.Spotify.Player({ name: 'Aesthetic Stopwatch', getOAuthToken: cb => access().then(cb).catch(e => { bad = e.message; }), volume: load('spotify-volume', 0.5) });
    return new Promise((ok, no) => {
      const t = setTimeout(() => no(say(bad || 'Spotify\u2019s player did not start. Reload the page and try again.')), 15000);
      p.addListener('ready', e => { clearTimeout(t); device = e.device_id; ok(device); });
      p.addListener('not_ready', () => { device = null; });
      for (const [k, m] of [['initialization_error', 'This browser cannot play Spotify inside a page. Chrome, Edge or Firefox on a computer can.'], ['authentication_error', 'Spotify did not accept the sign-in for its player. Disconnect Spotify, then connect again.'], ['account_error', 'Playing inside the page needs Spotify Premium on the account you signed in with.']]) p.addListener(k, () => { clearTimeout(t); device = null; no(say(m)); onfail?.(m); });
      p.addListener('playback_error', () => onfail?.('Spotify could not play this song. Try another one.'));
      p.addListener('autoplay_failed', () => onfail?.('Your browser held the sound back. Press play once more.'));
      p.addListener('player_state_changed', s => { const c = s?.track_window?.current_track; if (!c) { if (last) { last = { ...last, at: mem.now(last), playing: false, old: true }; onstate?.(last); } return; } // moved to another device, say: the song stays here, one press away
        last = { playing: !s.paused, at: s.position, when: Date.now(), uri: c.linked_from?.uri || c.uri, context: s.context?.uri || '', shuffle: !!s.shuffle, name: c.name, by: c.artists.map(a => a.name).join(', '), image: c.album.images?.[0]?.url, url: 'https://open.spotify.com/track/' + (c.linked_from?.id || c.id), loop: s.repeat_mode === 2 }; note(last.shuffle); mem.keep(); if (last?.playing) onplay?.(); onstate?.(last); });
      p.connect();
    });
  }
  // A player that has only just started can need a second before Spotify knows it.
  async function start(body) {
    player?.activateElement?.(); const d = await api.ready(); player.activateElement?.(); const go = () => call('/me/player/play?device_id=' + d, 'PUT', body);
    try { await go(); } catch (e) { if (e.status !== 404) throw e; await pause(1200); await go(); }
  }
  const order = on => call(`/me/player/shuffle?state=${!!on}&device_id=${device}`, 'PUT'), again = on => call(`/me/player/repeat?state=${on ? 'track' : 'off'}&device_id=${device}`, 'PUT');
  const api = {
    get connected() { return !!token; }, get hasApp() { return !!site; }, get ownId() { return site ? '' : id(); }, use(clientId) { if (/^[0-9a-f]{32}$/i.test(clientId || '')) site = clientId; }, get state() { return last; },
    async connect(clientId = id()) {
      if (!/^[0-9a-f]{32}$/i.test(clientId.trim())) throw say('That does not look like a Client ID. It is 32 characters, only the digits 0 to 9 and the letters a to f.');
      if (!site) save('spotify-client', clientId.trim());
      const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), st = b64(crypto.getRandomValues(new Uint8Array(12)));
      save('spotify-pkce', { verifier, st, at: Date.now() }); // kept for a few minutes, also if Spotify comes back in another tab
      const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      location.assign(AUTH + '/authorize?' + new URLSearchParams({ client_id: clientId.trim(), response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, state: st, code_challenge_method: 'S256', code_challenge: challenge }));
    },
    // Runs on load, when Spotify sends the visitor back here.
    async finish() {
      const q = new URLSearchParams(location.search), kept = load('spotify-pkce', null), young = kept && Date.now() - kept.at < 9e5;
      if (!q.has('state') || !(q.has('code') || q.has('error'))) return young ? api.unfinished() : null;
      drop('spotify-pkce'); history.replaceState(null, '', redirectUri()); const no = q.get('error');
      if (no) return { error: { access_denied: 'You did not allow the connection, so nothing changed.', invalid_scope: 'Spotify did not allow what this page asks for. In your Spotify app, tick Web API and Web Playback SDK.', server_error: 'Spotify had a problem of its own. Try again in a minute.', temporarily_unavailable: 'Spotify is busy. Try again in a minute.' }[no] || `Spotify could not connect (${no}).` };
      if (!young || kept.st !== q.get('state')) return { error: 'That Spotify sign-in had expired. Press Connect Spotify again.' };
      try { await exchange({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: kept.verifier }); return { ok: true }; } catch (e) { return { error: e.message }; }
    },
    // Spotify shows its own error page, and sends nobody back, when the ID or the address is wrong. So the way back here says what to check.
    unfinished() {
      if (!load('spotify-pkce', null)) return null; drop('spotify-pkce');
      return { error: `The Spotify sign-in was not finished. If Spotify showed an error, check two things in your Spotify app. The Redirect URI must be exactly ${redirectUri()} with the slash at the end. The ID you pasted here must be the Client ID, not the Client secret.` };
    },
    disconnect() { player?.disconnect(); player = device = last = null; setToken(null); drop('spotify-client'); drop('spotify-last'); drop('spotify-shuffle'); mixed = null; drop('spotify-pkce'); onstate?.(null); },
    playlists: async () => ((await call('/me/playlists?limit=50'))?.items || []).filter(Boolean).map(p => (sizes.set(p.uri, p.tracks?.total ?? p.items?.total ?? 0), { uri: p.uri, name: p.name, image: p.images?.at(-1)?.url, url: p.external_urls?.spotify })),
    ready: () => device ? Promise.resolve(device) : starting ||= boot().finally(() => { starting = null; }),
    // Shuffled, a playlist also begins at a random song. Spotify can refuse a place it doesn't have, then it begins at the top.
    async play(uri) {
      const on = mixed, n = sizes.get(uri) || 0, any = on && n > 1 ? { offset: { position: Math.floor(Math.random() * n) } } : null;
      try { await start({ context_uri: uri, ...any }); } catch (e) { if (!any || !e.status || e.status >= 500 || e.status === 401 || e.status === 429) throw e; await start({ context_uri: uri }); }
      if (on !== null) await order(on).catch(() => {});
    },
    get shuffled() { return !!(last ? last.shuffle : mixed); },
    async shuffle(on) { if (last && !last.old) await order(on); if (last) last.shuffle = on; note(on); if (last) save('spotify-last', last); },
    // From where it stopped, inside the playlist or album it came from, so the next songs follow. If that list is gone, just the song.
    async resume() {
      const s = last, at = Math.max(0, Math.round(s.at || 0));
      const alone = () => start({ uris: [s.uri], position_ms: at });
      if (!s.context) return alone();
      try { await start({ context_uri: s.context, offset: { uri: s.uri }, position_ms: at }); } catch (e) { if (!e.status || e.status >= 500) throw e; return alone(); }
      await order(!!s.shuffle).catch(() => {}); if (s.loop || s.unloop) await again(!!s.loop).catch(() => {});
    },
    async loop(on) { if (last && !last.old) await again(on); if (last) { last.loop = on; if (last.old) last.unloop = !on; save('spotify-last', last); } },
    toggle: () => last?.old ? api.resume() : player?.togglePlay(), next: async () => { if (last?.old) { await api.resume(); await pause(400); } return player?.nextTrack(); }, prev: () => last?.old ? api.resume() : player?.previousTrack(), pause: () => player?.pause(),
    volume(v) { save('spotify-volume', v); player?.setVolume(v); },
  };
  return api;
}

// Spotify's own small player for a pasted link. Its interface tells which song is on and where, and can start one song at a given second,
// but it can't start a playlist from its middle. So the last song is offered by itself, and the playlist follows when it ends.
export function createEmbed({ host, onstate, onplay }) {
  const toUri = link => { const m = /embed\/(\w+)\/(\w+)/.exec(embedUrl(link) || ''); return m ? `spotify:${m[1]}:${m[2]}` : ''; };
  let ctl = null, list = toUri(load('spotify-link', '')), last = null, alone = false, making = null;
  const mem = memory('spotify-embed', () => last); last = mem.was;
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
  // It sits in a small page of its own, link.html, because Spotify's script needs looser security rules than this page has.
  // The player only gets ready while it can be seen, so the page shows its place first.
  async function make(uri) {
    const f = document.createElement('iframe'); f.title = 'Spotify player'; f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'; f.src = 'link.html'; host.replaceChildren(f);
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('Spotify\u2019s small player did not start. Reload the page and try again.')), 15000);
      f.onload = () => f.contentWindow.interfaceReady.then(A => A.createController(f.contentDocument.getElementById('player'), { uri, width: '100%', height: '100%' }, c => { ctl = c; c.addListener('ready', () => { clearTimeout(t); ok(); }); c.addListener('playback_update', heard); }), no);
    });
  }
  const show = (uri = list) => uri ? making ||= make(uri).catch(e => { making = null; ctl = null; host.innerHTML = `<iframe title="Spotify player" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" src="https://open.spotify.com/embed/${uri.split(':')[1]}/${uri.split(':')[2]}?theme=0"></iframe>`; throw e; }) : null;
  const api = {
    get state() { return last; }, get list() { return list; }, show: () => show()?.catch(() => {}),
    load(link) { save('spotify-link', link); list = toUri(link); last = null; alone = false; drop('spotify-embed'); if (ctl) ctl.loadEntity(list); else making = null; },
    async resume() { const s = last; await show(s.uri); alone = s.uri !== list; ctl.loadEntity(s.uri, false, Math.floor((s.at || 0) / 1000)); ctl.play(); },
    toggle: () => last?.old ? api.resume() : ctl?.togglePlay(), pause: () => ctl?.pause(),
    next: async () => { throw new Error('Use Next inside Spotify\u2019s small player for this one.'); }, loop: async () => { throw new Error('Spotify\u2019s small player has no repeat.'); },
    shuffle: async () => { throw new Error('Spotify\u2019s small player can\u2019t be shuffled from here. Connect Spotify in the Sound panel to shuffle your playlists.'); },
  };
  return api;
}
