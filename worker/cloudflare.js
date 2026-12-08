import { createRemoteJWKSet, jwtVerify } from 'jose';
import site from '../dist/server/index.js';

const keySets = new Map();

async function accessIdentity(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  const issuer = env.ACCESS_ISSUER;
  const audience = env.ACCESS_AUDIENCE;

  if (!token || !audience || !env.HIGHLIGHT_EDITOR_EMAIL) return null;
  if (typeof issuer !== 'string' || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) return null;

  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), { timeoutDuration: 3000 });
    keySets.set(issuer, keys);
  }

  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer,
      audience,
      requiredClaims: ['exp', 'sub', 'email']
    });

    if (typeof payload.email !== 'string') return null;
    if (payload.email.toLowerCase() !== env.HIGHLIGHT_EDITOR_EMAIL.toLowerCase()) return null;

    return { id: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/highlights') return site.fetch(request, env);

    const headers = new Headers(request.headers);
    headers.delete('oai-authenticated-user-id');
    headers.delete('oai-authenticated-user-email');
    if (url.searchParams.has('card')) {
      const identity = await accessIdentity(request, env);
      if (identity) {
        headers.set('oai-authenticated-user-id', identity.id);
        headers.set('oai-authenticated-user-email', identity.email);
      }
    }
    return site.fetch(new Request(request, { headers }), env);
  }
};
