// Loads Spotify's interface for its small player. The main page reaches in for it.
window.interfaceReady = new Promise((ok, no) => {
  window.onSpotifyIframeApiReady = ok; const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1';
  s.onerror = () => no(new Error('Spotify\u2019s player could not load. An ad blocker may be stopping it.')); document.head.append(s);
});
