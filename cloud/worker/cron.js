// Wakes the nightly job in cloud/functions/api/refresh.js. Schedule: */10 22,23,0 * * * (UTC).
export default {
  async scheduled(event, env) {
    const r = await fetch('https://aesthetic-stopwatch.pages.dev/api/refresh', { method: 'POST', headers: { 'x-refresh-key': env.REFRESH_KEY } });
    console.log(r.status, (await r.text()).slice(0, 300));
  },
};
