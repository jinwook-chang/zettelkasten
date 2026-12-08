import site from '../dist/server/index.js';
import { githubEditor, handleGithubAuth } from './github-auth.js';
import { createQuotation } from './github-quotations.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/login' && request.method === 'GET') {
      const session = await handleGithubAuth(request, env, new URL('/api/session', url));
      const { loginUrl } = await session.json();
      if (!loginUrl) return new Response('GitHub login is not configured.', { status: 503 });
      return Response.redirect(loginUrl, 302);
    }
    if (url.pathname === '/api/session' || url.pathname.startsWith('/auth/')) {
      return handleGithubAuth(request, env, url);
    }

    if (url.pathname === '/api/quotations') {
      if (!await githubEditor(request, env)) return Response.json({ error: 'GitHub sign-in required.' }, { status: 403 });
      return createQuotation(request, env, url);
    }

    if (url.pathname !== '/api/highlights') return site.fetch(request, env);

    const headers = new Headers(request.headers);
    headers.delete('oai-authenticated-user-id');
    headers.delete('oai-authenticated-user-email');
    const canEdit = await githubEditor(request, env);
    if ((request.method === 'PUT' || request.method === 'DELETE') && !canEdit) {
      return Response.json({ error: 'Only the signed-in archive owner can edit.' }, { status: 403 });
    }
    if (url.searchParams.has('card') && canEdit) {
      headers.set('oai-authenticated-user-id', 'github-owner');
      headers.set('oai-authenticated-user-email', 'owner@internal.invalid');
      return site.fetch(new Request(request, { headers }), { ...env, HIGHLIGHT_EDITOR_EMAIL: 'owner@internal.invalid' });
    }
    return site.fetch(new Request(request, { headers }), env);
  }
};
