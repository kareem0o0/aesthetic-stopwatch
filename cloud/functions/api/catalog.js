// The list of scenes and music the daily refresh has gathered.
export async function onRequestGet({ env }) {
  const text = (await env.KV.get('catalog')) || '{"updated":null,"scenes":[],"tracks":[]}';
  return new Response(text, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
    },
  });
}
