// Plays the visitor's own Spotify in this page. Two ways in:
// 1. Paste a playlist link: Spotify's own small player, no setup.
// 2. Connect Spotify: Spotify's own sign-in page, then back here (needs Premium). The app's Client ID is public
//    and sits in data/site.json. While that is empty, visitors can use the ID of an app of their own.
// There is no client secret: sign-in uses PKCE, and the tokens stay in this browser.
import { load, save, drop } from './store.js?v=43b140d4';
const AUTH = 'https://accounts.spotify.com', API = 'https://api.spotify.com/v1';
const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private';
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function embedUrl(link) {
  const m = /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{10,40})/.exec((link || '').trim());
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : null;
}
export function createSpotify({ onstate, onplay }) {
  let token = load('spotify-token', null), player = null, device = null, last = null;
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
    if (!r.ok && r.status !== 204) throw new Error('Spotify answered with an error (' + r.status + ').');
    const t = await r.text(); try { return t ? JSON.parse(t) : null; } catch { return null; }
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
    disconnect() { player?.disconnect(); player = device = last = null; setToken(null); drop('spotify-client'); drop('spotify-link'); onstate?.(null); },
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
        player.addListener('player_state_changed', s => { const c = s?.track_window?.current_track; last = c && { playing: !s.paused, name: c.name, by: c.artists.map(a => a.name).join(', '), image: c.album.images?.[0]?.url, url: 'https://open.spotify.com/track/' + (c.linked_from?.id || c.id), loop: s.repeat_mode === 2 }; if (last?.playing) onplay?.(); onstate?.(last); });
        player.connect();
      });
    },
    async play(uri) { const d = await api.ready(); await player.activateElement?.(); await call('/me/player/play?device_id=' + d, 'PUT', uri ? { context_uri: uri } : undefined); },
    async loop(on) { await call(`/me/player/repeat?state=${on ? 'track' : 'off'}&device_id=${device}`, 'PUT'); if (last) last.loop = on; },
    toggle: () => player?.togglePlay(), next: () => player?.nextTrack(), prev: () => player?.previousTrack(), pause: () => player?.pause(),
    volume(v) { save('spotify-volume', v); player?.setVolume(v); },
  };
  return api;
}
