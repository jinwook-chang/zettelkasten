import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import app from '../worker/cloudflare.js';

test('preview assets and authenticated highlight lifecycle with an isolated GitHub fixture', async t => {
  const origin = 'https://archive.example';
  const iss = 'https://preview-demo.cloudflareaccess.com';
  const aud = 'test-audience';
  const email = 'editor@example.org';
  const card = 'ted-chiang-catching-crumbs-from-the-table';
  const path = '/api/highlights?card=' + card;
  const env = { ACCESS_AUDIENCE: aud, ACCESS_ISSUER: iss, HIGHLIGHT_EDITOR_EMAIL: email,
    GITHUB_HIGHLIGHTS_TOKEN: 'fixture-only', HIGHLIGHTS_GITHUB_BRANCH: 'highlight-staging' };

  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...await exportJWK(publicKey), kid: 'fixture', alg: 'RS256', use: 'sig' };
  async function sign(mail, audience = aud) {
    return new SignJWT({ email: mail }).setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setIssuer(iss).setAudience(audience).setSubject('owner-id').setExpirationTime('5m').sign(privateKey);
  }

  let markdown = await readFile(new URL('../dist/cards/' + card + '.md', import.meta.url), 'utf8');
  let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url);
    if (target.origin === iss) return Response.json({ keys: [jwk] });
    if (target.hostname === 'raw.githubusercontent.com') {
      assert.match(target.pathname, /\/highlight-staging\/dist\/cards\//);
      return new Response(markdown);
    }
    assert.equal(target.hostname, 'api.github.com');
    if (options?.method === 'PUT') {
      const fields = JSON.parse(options.body);
      assert.equal(fields.branch, 'highlight-staging');
      markdown = Buffer.from(fields.content, 'base64').toString('utf8');
      writes++;
      return Response.json({});
    }
    assert.equal(target.searchParams.get('ref'), 'highlight-staging');
    return Response.json({ sha: 'test', content: Buffer.from(markdown).toString('base64') });
  });

  const send = (route, options) => app.fetch(new Request(origin + route, options), env);
  const home = await send('/');
  assert.equal(home.status, 200);
  const html = await home.text();
  const asset = html.match(/src="(archive\.[^"]+\.js)"/)?.[1];
  if (asset) assert.equal((await send('/' + asset)).status, 200);
  const cover = await send('/img/ted-chiang-stories-of-your-life-cover.svg');
  assert.equal(cover.headers.get('content-type').split(';')[0], 'image/svg+xml');
  assert.equal((await (await send(path)).json()).canEdit, false);
  const write = (method, auth) => send(path, { method, headers: {
    origin, 'content-type': 'application/json', ...auth
  }, body: JSON.stringify({ part: 'english-0', phrase: 'Some left the field altogether' }) });
  assert.equal((await write('PUT', {})).status, 403);
  assert.equal((await write('PUT', { 'cf-access-jwt-assertion': await sign('another@example.org') })).status, 403);
  assert.equal((await write('PUT', { 'cf-access-jwt-assertion': await sign(email, 'other-audience') })).status, 403);
  const auth = { 'cf-access-jwt-assertion': await sign(email) };
  assert.equal((await (await send(path, { headers: auth })).json()).canEdit, true);
  assert.equal((await write('PUT', auth)).status, 200);
  assert.match(markdown, /\*\*Some left the field altogether\*\*/);
  assert.equal((await write('DELETE', auth)).status, 200);
  assert.match(markdown, /\*\*they would probably never make an original contribution to science again\.\*\*/);
  assert.equal(writes, 2);
});
