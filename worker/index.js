import { syncGithubHighlight } from './github-highlights.js';

function highlightResponse(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function readHighlights(bucket, prefix, pattern) {
  const entries = [];
  let cursor;

  do {
    const page = await bucket.list({ prefix, cursor });

    const objects = await Promise.all(page.objects.map(async ({ key }) => {
      const part = key.slice(prefix.length);

      if (pattern && !pattern.test(part)) return null;

      const object = await bucket.get(key);

      return object ? [part, await object.text()] : null;
    }));

    for (const object of objects) {
      if (object) entries.push(object);
    }

    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return entries;
}

async function handleHighlights(request, env, url) {
  const user = request.headers.get('oai-authenticated-user-id');
  const card = url.searchParams.get('card');

  if (!user) return highlightResponse({ error: 'Sign-in required' }, 401);

  if (!env.BUCKET) return highlightResponse({ error: 'Highlight storage is unavailable' }, 503);

  const userPrefix = 'highlights/v1/' + encodeURIComponent(user) + '/';

  if (request.method === 'GET' && card === null) {
    const entries = await readHighlights(env.BUCKET, userPrefix, /^[a-z0-9-]{1,80}\/(?:english|korean|full)-[01]$/);
    const cards = new Map();

    for (const [key, phrase] of entries) {
      const [id, part] = key.split('/');
      const saved = cards.get(id) ?? {};
      saved[part] = phrase;
      cards.set(id, saved);
    }

    return highlightResponse(Object.fromEntries(cards));
  }

  if (!card || !/^[a-z0-9-]{1,80}$/.test(card)) return highlightResponse({ error: 'Invalid card' }, 400);

  const prefix = userPrefix + card + '/';

  if (request.method === 'GET') {
    return highlightResponse(Object.fromEntries(await readHighlights(env.BUCKET, prefix)));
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
  const reset = request.method === 'DELETE';
  const phrase = reset ? '' : input.phrase;

  if (Object(phrase) === phrase || String(phrase) !== phrase || phrase.length > 3000) {
    return highlightResponse({ error: 'Invalid highlight' }, 400);
  }

  if (env.GITHUB_HIGHLIGHTS_TOKEN) {
    const result = await syncGithubHighlight(env.GITHUB_HIGHLIGHTS_TOKEN, card, input.part, phrase, reset);

    if (result.error) return highlightResponse({ error: result.error }, result.status);
  }

  if (reset) {
    await env.BUCKET.delete(key);
  } else {
    await env.BUCKET.put(key, phrase);
  }

  return highlightResponse({ saved: true, githubSynced: Boolean(env.GITHUB_HIGHLIGHTS_TOKEN) });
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
    const cache = type.startsWith('text/html') ? 'private, no-store' : 'private, no-cache';
    const headers = { 'Content-Type': type, 'Cache-Control': cache };
    const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(encoded), byte => byte.charCodeAt(0));

    return new Response(body, { headers });
  }
};
