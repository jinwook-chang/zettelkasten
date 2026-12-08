import { initial } from '../dist/generated-cards.js';

const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const normalize = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const clean = value => typeof value === 'string' ? value.trim().replace(/\r\n?/g, '\n') : '';
const base64 = value => {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
};
function decode(data) {
  return new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), x => x.charCodeAt(0)));
}

function validImage(image) {
  if (!image) return true;
  if (image.length > 450_000 || !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) return false;
  try {
    const raw = atob(image.slice(23));
    return raw.length >= 16 && raw.startsWith('RIFF') && raw.slice(8, 12) === 'WEBP' &&
      new DataView(Uint8Array.from(raw.slice(4, 8), ch => ch.charCodeAt(0)).buffer).getUint32(0, true) === raw.length - 8;
  } catch {
    return false;
  }
}

export async function createQuotation(request, env, url) {
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  if (request.headers.get('origin') !== url.origin) return reply({ error: 'Invalid origin.' }, 403);
  if (!env.GITHUB_HIGHLIGHTS_TOKEN) return reply({ error: 'GitHub publishing is not configured.' }, 503);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({ error: 'Expected JSON.' }, 415);

  const reader = request.body?.getReader();
  if (!reader) return reply({ error: 'Missing quotation.' }, 400);
  const decoder = new TextDecoder();
  let length = 0;
  let raw = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 470_000) {
      reader.cancel().catch(() => {});
      return reply({ error: 'The image is too large.' }, 413);
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  let data;
  try { data = JSON.parse(raw); } catch { return reply({ error: 'Invalid JSON.' }, 400); }
  if (!data || typeof data !== 'object') return reply({ error: 'Missing quotation.' }, 400);
  const quote = clean(data.quote), translation = clean(data.translation), source = clean(data.source), author = clean(data.author);
  const sourceUrl = clean(data.url), image = clean(data.image), kind = clean(data.kind), existing = clean(data.existing);
  if (!quote || quote.length > 6000 || translation.length > 6000 || /^(?:#{1,6}\s|\[이 대목 원문\])/m.test(translation)) {
    return reply({ error: 'Check the quotation and translation text.' }, 400);
  }
  if (!/^[a-z0-9-]{0,80}$/.test(existing) || /[\r\n]/.test(source + author) || source.length > 140 || author.length > 100 ||
      (sourceUrl && (sourceUrl.length > 400 || !/^https?:\/\/[^\s()]+$/i.test(sourceUrl))) || !validImage(image)) {
    return reply({ error: 'Check the source, link or image.' }, 400);
  }

  const matched = initial.find(x => existing ? x.markdown === 'cards/' + existing + '.md' :
    source && normalize(x.source) === normalize(source) && normalize(x.author || '') === normalize(author));
  if (existing && !matched) return reply({ error: 'That source is no longer in the archive.' }, 409);
  if (!matched && (!source || !['book','social','screen','other'].includes(kind))) {
    return reply({ error: 'Enter a source and its type.' }, 400);
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalize(source) + '\0' + normalize(author))));
  const slug = matched ? matched.markdown.slice(6, -3) : 'quote-' + [...digest.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
  const passage = '## 인용문\n\n' + quote.split('\n').map(l => l ? '> ' + l : '>').join('\n') +
    (sourceUrl.startsWith('https://') ? '\n\n[이 대목 원문](' + sourceUrl + ')' : '') +
    (translation ? '\n\n### 한국어 번역\n\n' + translation : '');
  const branch = env.HIGHLIGHTS_GITHUB_BRANCH || 'main';
  const api = 'https://api.github.com/repos/jinwook-chang/zettelkasten/contents/dist/cards/' + slug + '.md';
  const headers = { Authorization: 'Bearer ' + env.GITHUB_HIGHLIGHTS_TOKEN, Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json', 'User-Agent': 'Zettelkasten' };
  const registeredOn = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  const meta = { registeredOn, kind, author, source, ...(sourceUrl ? { url: sourceUrl } : {}),
    ...(image ? { image } : {}), order: Date.now() };
  const front = Object.entries(meta).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\n');
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const lookup = await fetch(api + '?ref=' + encodeURIComponent(branch), { headers, signal: AbortSignal.timeout(7000) });
      if (!lookup.ok && (lookup.status !== 404 || matched)) break;
      const prev = lookup.ok ? await lookup.json() : null;
      const original = prev ? decode(prev.content).replace(/\r\n/g, '\n').trimEnd() : '';
      if (original.split(/^## /m).some((_, i, sections) => i > 0 && ('## ' + sections[i]).trim() === passage)) {
        return reply({ saved: true, slug, existing: true });
      }
      const body = original ? original + '\n\n' : '---\n' + front + '\n---\n\n# ' + source + '\n\n';
      const written = await fetch(api, { method: 'PUT', headers, signal: AbortSignal.timeout(9000), body: JSON.stringify({
        message: (original ? 'Add quotation to ' : 'Create quotation card ') + slug,
        content: base64(body + passage + '\n'), branch, ...(prev ? { sha: prev.sha } : {})
      }) });
      if (written.ok) return reply({ saved: true, slug, existing: Boolean(original) }, 201);
      if (![409, 422].includes(written.status)) break;
    }
  } catch {
    return reply({ error: 'GitHub save could not be confirmed. The same quotation can be retried safely.' }, 502);
  }
  return reply({ error: 'GitHub could not save the quotation.' }, 502);
}
