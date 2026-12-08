import { SignJWT, jwtVerify, base64url } from 'jose';

const sessionName = '__Host-zk_session';
const flowName = '__Host-zk_oauth';
const ownerId = '173550725';

function config(env) {
  if (!env.GITHUB_OAUTH_CLIENT_ID || !env.GITHUB_OAUTH_CLIENT_SECRET || !env.GITHUB_AUTH_ORIGIN ||
      typeof env.SESSION_SECRET !== 'string' || env.SESSION_SECRET.length < 32) return null;
  try {
    const origin = new URL(env.GITHUB_AUTH_ORIGIN);
    if (origin.protocol !== 'https:' || origin.origin !== env.GITHUB_AUTH_ORIGIN) return null;
    return { origin: origin.origin, key: new TextEncoder().encode(env.SESSION_SECRET) };
  } catch {
    return null;
  }
}

function cookie(request, name) {
  const entry = request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(name + '='));
  return entry?.slice(name.length + 1);
}

function setCookie(name, value, age) {
  return name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age;
}

function redirect(url, cookies = []) {
  const headers = new Headers({ Location: url, 'Cache-Control': 'no-store' });
  for (const item of cookies) headers.append('Set-Cookie', item);
  return new Response(null, { status: 303, headers });
}

async function verify(raw, cfg, purpose) {
  if (!raw || !cfg) return null;
  try {
    const { payload } = await jwtVerify(raw, cfg.key, {
      algorithms: ['HS256'], issuer: cfg.origin, audience: purpose, requiredClaims: ['exp']
    });
    return payload;
  } catch {
    return null;
  }
}

function sign(data, cfg, purpose, age) {
  return new SignJWT(data).setProtectedHeader({ alg: 'HS256' }).setIssuer(cfg.origin)
    .setAudience(purpose).setIssuedAt().setExpirationTime(age).sign(cfg.key);
}

export async function githubEditor(request, env) {
  const cfg = config(env);
  if (new URL(request.url).origin !== cfg?.origin) return false;
  return (await verify(cookie(request, sessionName), cfg, 'zettelkasten-editor'))?.sub === ownerId;
}

export async function handleGithubAuth(request, env, url) {
  const cfg = config(env);
  if (url.pathname === '/api/session') {
    return Response.json({ canEdit: Boolean(env.GITHUB_HIGHLIGHTS_TOKEN) && await githubEditor(request, env),
      loginUrl: cfg ? cfg.origin + '/auth/github' : null }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (!cfg) return new Response('GitHub login is not configured.', { status: 503 });
  if (url.origin !== cfg.origin) return new Response('Use the archive editor URL.', { status: 400 });

  if (url.pathname === '/auth/logout' && request.method === 'POST' && request.headers.get('origin') === cfg.origin) {
    return redirect('/', [setCookie(sessionName, '', 0)]);
  }

  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  const callback = cfg.origin + '/auth/github/callback';
  if (url.pathname === '/auth/github') {
    const state = base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
    const verifier = base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const flow = await sign({ state, verifier }, cfg, 'zettelkasten-login', '10m');
    const destination = new URL('https://github.com/login/oauth/authorize');
    destination.search = new URLSearchParams({ client_id: env.GITHUB_OAUTH_CLIENT_ID, redirect_uri: callback,
      state, code_challenge: challenge, code_challenge_method: 'S256' }).toString();
    return redirect(destination.href, [setCookie(flowName, flow, 600)]);
  }

  if (url.pathname !== '/auth/github/callback') return new Response('Not found', { status: 404 });

  const flow = await verify(cookie(request, flowName), cfg, 'zettelkasten-login');
  const code = url.searchParams.get('code');
  if (!flow || flow.state !== url.searchParams.get('state') || !code) {
    return new Response('Login expired. Start again from the archive.', { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  let step = 'token connection';
  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Zettelkasten' }, redirect: 'manual', signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        client_id: env.GITHUB_OAUTH_CLIENT_ID, client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
        code, code_verifier: flow.verifier, redirect_uri: callback
      })
    });
    step = 'token response';
    // Never forward an OAuth secret to a redirect destination.\n    if (tokenResponse.status >= 300 && tokenResponse.status < 400) throw new Error('Unexpected token redirect');\n    const raw = await tokenResponse.text();
    const result = raw.trim().startsWith('{') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
    const accessToken = result.access_token;
    if (!tokenResponse.ok || !accessToken) {
      const known = ['incorrect_client_credentials', 'redirect_uri_mismatch', 'bad_verification_code', 'unverified_user_email'];
      if (known.includes(result.error)) step = result.error;
      throw new Error('Token exchange refused');
    }

    step = 'identity request';
    const profile = await fetch('https://api.github.com/user', {
      headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/vnd.github+json', 'User-Agent': 'Zettelkasten' },
      redirect: 'manual', signal: AbortSignal.timeout(6000)
    });
    if (!profile.ok) {
      step = 'identity response ' + profile.status;
      throw new Error('Identity unavailable');
    }

    if (String((await profile.json()).id) !== ownerId) {
      return new Response('Only the archive owner can edit.', { status: 403, headers: {
        'Cache-Control': 'no-store', 'Set-Cookie': setCookie(flowName, '', 0)
      } });
    }

    step = 'session creation';
    const token = await sign({ sub: ownerId }, cfg, 'zettelkasten-editor', '4h');
    return redirect('/', [setCookie(flowName, '', 0), setCookie(sessionName, token, 14400)]);
  } catch {
    return new Response('GitHub login failed (' + step + '). Start again from the archive.', { status: 502, headers: {
      'Cache-Control': 'no-store', 'Set-Cookie': setCookie(flowName, '', 0)
    } });
  }
}
