import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import app from '../worker/cloudflare.js';

test('authorized owner can create, append and edit GitHub quotations; anonymous visitors cannot', async t => {
  const origin = 'https://archive.example';
  const card = 'ted-chiang-catching-crumbs-from-the-table';
  const path = '/api/highlights?card=' + card;
  const env = { GITHUB_OAUTH_CLIENT_ID: 'fixture', GITHUB_OAUTH_CLIENT_SECRET: 'fixture-secret',
    GITHUB_AUTH_ORIGIN: origin, SESSION_SECRET: 'x'.repeat(48), GITHUB_HIGHLIGHTS_TOKEN: 'test-writer',
    HIGHLIGHTS_GITHUB_BRANCH: 'highlight-staging' };
  const files = new Map([[card, await readFile(new URL('../dist/cards/' + card + '.md', import.meta.url), 'utf8')]]);
  let account = 173550725, writes = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url);
    if (target.hostname === 'github.com') {
      assert.ok(options.body.get('code_verifier'));
      return Response.json({ access_token: 'fixture' });
    }
    if (target.pathname === '/user') return Response.json({ id: account });
    const slug = target.pathname.split('/').at(-1).slice(0, -3);
    const content = files.get(slug);
    if (target.hostname === 'raw.githubusercontent.com') return content ? new Response(content) : new Response(null, { status: 404 });
    assert.equal(target.hostname, 'api.github.com');
    if (options?.method === 'PUT') {
      const fields = JSON.parse(options.body);
      assert.equal(fields.branch, 'highlight-staging');
      assert.equal(Boolean(fields.sha), Boolean(content));
      files.set(slug, Buffer.from(fields.content, 'base64').toString('utf8'));
      writes++;
      return Response.json({});
    }
    assert.equal(target.searchParams.get('ref'), 'highlight-staging');
    return content ? Response.json({ sha: 'test', content: Buffer.from(content).toString('base64') }) : new Response(null, { status: 404 });
  });

  const req = (route, opts) => app.fetch(new Request(origin + route, opts), env);
  const alias = await req('/login');
  assert.equal(alias.status, 302);
  assert.equal(alias.headers.get('Location'), origin + '/auth/github');
  const login = await req('/auth/github');
  const state = new URL(login.headers.get('Location')).searchParams.get('state');
  const flowCookie = login.headers.get('Set-Cookie').split(';')[0];
  const callback = value => req('/auth/github/callback?code=fixture&state=' + value, { headers: { cookie: flowCookie } });
  assert.equal((await callback('wrong')).status, 400);
  account = 1;
  const denied = await callback(state);
  assert.equal(denied.status, 403);
  assert.ok(!denied.headers.getSetCookie().some(value => value.startsWith('__Host-zk_session=')));
  account = 173550725;
  const success = await callback(state);
  assert.equal(success.status, 303);
  const session = success.headers.getSetCookie().find(x => x.startsWith('__Host-zk_session=')).split(';')[0];
  const write = (route, data, method = 'POST', cookie = session, from = origin) => req(route, { method, headers: {
    origin: from, 'content-type': 'application/json', cookie
  }, body: JSON.stringify(data) });

  const page = await (await req('/')).text();
  assert.match(page, /id="sign-in" href="\/login" hidden/);
  assert.match(page, /id="add"[^>]*\bhidden\b/);
  assert.equal((await write(path, { part: 'english-0' }, 'DELETE', '')).status, 403);
  assert.equal((await write(path, { part: 'english-0', phrase: 'Some left the field altogether' }, 'PUT', '')).status, 403);
  assert.equal(writes, 0);
  const cover = await req('/img/ted-chiang-stories-of-your-life-cover.svg');
  assert.equal(cover.headers.get('content-type').split(';')[0], 'image/svg+xml');
  assert.equal((await (await req('/api/session')).json()).canEdit, false);
  assert.equal((await (await req('/api/session', { headers: { cookie: session } })).json()).canEdit, true);
  const newCard = { source: 'Test source', author: 'Example', kind: 'book', quote: 'Test quotation', translation: '테스트 인용' };
  assert.equal((await write('/api/quotations', newCard, 'POST', '')).status, 403);
  assert.equal((await write('/api/quotations', newCard, 'POST', session, 'https://different.example')).status, 403);
  const created = await write('/api/quotations', newCard);
  assert.equal(created.status, 201);
  const entry = await created.json();
  assert.match(files.get(entry.slug), /## 인용문\n\n> Test quotation/);
  assert.equal((await write('/api/quotations', newCard)).status, 200);
  assert.equal(writes, 1);
  const repeat = { existing: card, quote: 'Additional quotation' };
  assert.equal((await write('/api/quotations', repeat)).status, 201);
  assert.match(files.get(card), /## 인용문\n\n> Additional quotation/);
  assert.equal((await write(path, { part: 'english-0', phrase: 'Some left the field altogether' }, 'PUT')).status, 200);
  assert.match(files.get(card), /\*\*Some left the field altogether\*\*/);
  assert.equal((await write(path, { part: 'english-0' }, 'DELETE')).status, 200);
  assert.match(files.get(card), /\*\*they would probably never make an original contribution to science again\.\*\*/);
  assert.equal(writes, 4);
});
