// Serves the painted scenes that the daily refresh stores in KV.
export async function onRequestGet({ params, env, request, waitUntil }) {
  const key = params.key;
  if (!/^[a-z0-9-]{3,80}\.(jpg|png|webp)$/.test(key)) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const body = await env.KV.get('media:' + key, 'arrayBuffer');
  if (!body) return new Response('Not found', { status: 404, headers: { 'access-control-allow-origin': '*' } });
  const res = new Response(body, {
    headers: {
      'content-type': key.endsWith('.png') ? 'image/png' : key.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'cross-origin-resource-policy': 'cross-origin',
      'x-content-type-options': 'nosniff',
    },
  });
  waitUntil(cache.put(request, res.clone()));
  return res;
}
