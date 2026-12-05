function highlightResponse(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function handleHighlights(request, env, url) {
  const user = request.headers.get('oai-authenticated-user-id');
  const card = url.searchParams.get('card');

  if (!user) return highlightResponse({ error: 'Sign-in required' }, 401);

  if (!card || !/^[a-z0-9-]{1,80}$/.test(card)) return highlightResponse({ error: 'Invalid card' }, 400);

  if (!env.BUCKET) return highlightResponse({ error: 'Highlight storage is unavailable' }, 503);

  const prefix = 'highlights/v1/' + encodeURIComponent(user) + '/' + card + '/';

  if (request.method === 'GET') {
    const { objects } = await env.BUCKET.list({ prefix });

    const data = await Promise.all(objects.map(async item => {
      const object = await env.BUCKET.get(item.key);

      return object ? [item.key.slice(prefix.length), await object.text()] : null;
    }));

    return highlightResponse(Object.fromEntries(data.flatMap(item => item ? [item] : [])));
  }

  if (request.method !== 'PUT' && request.method !== 'DELETE') {
    return highlightResponse({ error: 'Method not allowed' }, 405);
  }

  if (request.headers.get('origin') !== url.origin) return highlightResponse({ error: 'Invalid origin' }, 403);

  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return highlightResponse({ error: 'Expected JSON' }, 415);
  }

  const input = await request.json().catch(() => null);

  if (!input || !(/^(english|original|korean|full)-[0-9]{1,2}$/).test(input.part)) {
    return highlightResponse({ error: 'Invalid passage' }, 400);
  }

  const key = prefix + input.part;

  if (request.method === 'DELETE') {
    await env.BUCKET.delete(key);
  } else {
    const phrase = input.phrase;

    if (Object(phrase) === phrase || String(phrase) !== phrase || phrase.length > 3000) {
      return highlightResponse({ error: 'Invalid highlight' }, 400);
    }

    await env.BUCKET.put(key, phrase);
  }

  return highlightResponse({ saved: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/highlights') {
      try {
        return await handleHighlights(request, env, url);
      } catch (error) {
        console.error('Highlight storage request failed', error);

        return highlightResponse({ error: 'Highlight storage is unavailable' }, 503);
      }
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405 });
    }

    const file = assets.get(url.pathname === '/' ? '/index.html' : url.pathname);

    if (!file) return new Response('Not found', { status: 404 });

    const [type, encoded] = file;
    const headers = { 'Content-Type': type, 'Cache-Control': 'private, no-cache' };
    const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(encoded), byte => byte.charCodeAt(0));

    return new Response(body, { headers });
  }
};
