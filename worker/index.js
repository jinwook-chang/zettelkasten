import { getPublicHighlights, syncGithubHighlight } from './github-highlights.js';

function highlightResponse(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function canEditHighlights(request, env) {
  const user = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email')?.toLowerCase();
  return Boolean(user && env.HIGHLIGHT_EDITOR_EMAIL && email === env.HIGHLIGHT_EDITOR_EMAIL.toLowerCase());
}

async function handleHighlights(request, env, url) {
  const card = url.searchParams.get('card');
  const branch = env.HIGHLIGHTS_GITHUB_BRANCH || 'main';

  if (request.method === 'GET' && card === null) {
    const cards = [...assets.keys()].flatMap(path => {
      const match = path.match(/^\/cards\/([a-z0-9-]+)\.md$/);
      return match ? [match[1]] : [];
    });
    const entries = await Promise.all(cards.map(async id => [id, await getPublicHighlights(id, branch)]));
    return highlightResponse(Object.fromEntries(entries));
  }

  if (!card || !/^[a-z0-9-]{1,80}$/.test(card) || !assets.has('/cards/' + card + '.md')) {
    return highlightResponse({ error: 'Invalid card' }, 400);
  }

  if (request.method === 'GET') {
    return highlightResponse({
      highlights: await getPublicHighlights(card, branch),
      canEdit: Boolean(env.GITHUB_HIGHLIGHTS_TOKEN) && canEditHighlights(request, env)
    });
  }

  if (request.method !== 'PUT' && request.method !== 'DELETE') {
    return highlightResponse({ error: 'Method not allowed' }, 405);
  }

  if (!canEditHighlights(request, env)) return highlightResponse({ error: 'Editor sign-in required' }, 403);
  if (!env.GITHUB_HIGHLIGHTS_TOKEN) return highlightResponse({ error: 'GitHub publishing is unavailable' }, 503);
  if (request.headers.get('origin') !== url.origin) return highlightResponse({ error: 'Invalid origin' }, 403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return highlightResponse({ error: 'Expected JSON' }, 415);
  }

  const input = await request.json().catch(() => null);
  if (!input || !/^(english|korean|full)-[0-9]{1,2}$/.test(input.part)) {
    return highlightResponse({ error: 'Invalid passage' }, 400);
  }

  const reset = request.method === 'DELETE';
  const phrase = reset ? '' : input.phrase;
  if (typeof phrase !== 'string' || phrase.length > 3000) {
    return highlightResponse({ error: 'Invalid highlight' }, 400);
  }

  const result = await syncGithubHighlight(env.GITHUB_HIGHLIGHTS_TOKEN, card, input.part, phrase, reset, branch);
  if (result.error) return highlightResponse({ error: result.error }, result.status);
  return highlightResponse({ phrase: result.phrase });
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
