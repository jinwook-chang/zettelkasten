function highlightRange(markdown, part) {
  const [, language, position] = part.match(/^(english|korean|full)-(\d+)$/) ?? [];

  if (!language) return null;

  const headings = [...markdown.matchAll(/^## (.+)\n\n/gm)];
  const name = language === 'full' ? /^한국어 번역 전문/ : /^인용문$/;
  const heading = headings.filter(item => name.test(item[1]))[Number(position)];

  if (!heading) return null;

  const start = heading.index + heading[0].length;
  const end = headings[headings.indexOf(heading) + 1]?.index ?? markdown.length;
  const body = markdown.slice(start, end);

  if (language === 'english') {
    const reference = body.indexOf('\n[이 대목 원문]');
    const scope = reference === -1 ? body : body.slice(0, reference);
    const excerpt = [...scope.matchAll(/^>[^\n]*(?:\n>[^\n]*)*/gm)].at(-1);

    return excerpt ? [start + excerpt.index, start + excerpt.index + excerpt[0].length] : null;
  }

  if (language === 'korean') {
    const translation = body.match(/^### 한국어 번역\n\n/gm)?.[0];

    if (!translation) return null;

    const offset = start + body.indexOf(translation) + translation.length;

    return [offset, end];
  }

  return [start, end];
}

function changeMarkdownHighlight(markdown, part, phrase) {
  const range = highlightRange(markdown, part);

  if (!range) return null;

  const [start, end] = range;
  const passage = markdown.slice(start, end).replace(/\*\*(.+?)\*\*/gs, '$1');
  const offset = passage.indexOf(phrase);

  if (offset === -1 || /[\r\n]|\*\*/.test(phrase)) return null;

  const updated = phrase
    ? passage.slice(0, offset) + '**' + phrase + '**' + passage.slice(offset + phrase.length)
    : passage;

  return markdown.slice(0, start) + updated + markdown.slice(end);
}

function decodeGithubText(encoded) {
  return new TextDecoder().decode(Uint8Array.from(atob(encoded.replace(/\s/g, '')), byte => byte.charCodeAt(0)));
}

const publicHighlightCache = new Map();
const highlightCacheMs = 60_000;

export function getPublicHighlights(card, branch) {
  const file = assets.get('/cards/' + card + '.md');
  if (!file) return {};

  const now = Date.now();
  const key = branch + "/" + card;
  const cached = publicHighlightCache.get(key);
  if (cached?.pending) return cached.pending;
  if (cached && cached.expires > now) return cached.value;

  const entry = { value: cached?.value ?? {} };
  entry.pending = fetchPublicHighlights(card, file[1], now, branch).then(value => {
    entry.value = value;
    entry.expires = Date.now() + highlightCacheMs;
    return value;
  }).catch(() => {
    entry.expires = Date.now() + 10_000;
    return entry.value;
  }).finally(() => {
    delete entry.pending;
  });
  publicHighlightCache.set(key, entry);
  return entry.pending;
}

async function fetchPublicHighlights(card, encoded, now, branch) {
  const path = 'https://raw.githubusercontent.com/jinwook-chang/zettelkasten/' + encodeURIComponent(branch) + '/dist/cards/' + card + '.md';
  const response = await fetch(path + '?minute=' + Math.floor(now / highlightCacheMs), {
    signal: AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error('GitHub card is unavailable');

  const current = (await response.text()).replace(/\r\n/g, '\n');
  const deployed = decodeGithubText(encoded).replace(/\r\n/g, '\n');
  const changes = {};
  const sections = [...deployed.matchAll(/^## (인용문|한국어 번역 전문[^\n]*)$/gm)];
  let quote = 0;
  let full = 0;

  for (const [, heading] of sections) {
    const parts = heading === '인용문' ? ['english-' + quote, 'korean-' + quote] : ['full-' + full];
    if (heading === '인용문') quote++;
    else full++;

    for (const part of parts) {
      const oldRange = highlightRange(deployed, part);
      const newRange = highlightRange(current, part);
      if (!oldRange || !newRange) continue;

      const before = deployed.slice(...oldRange).trim();
      const after = current.slice(...newRange).trim();
      // Only move highlight markers on text that exists in this deployment.
      if (before.replaceAll('**', '') !== after.replaceAll('**', '')) continue;
      const markers = [...after.matchAll(/\*\*(.+?)\*\*/gs)];
      if (markers.length === 1) changes[part] = markers[0][1];
      else if (!markers.length && before !== after) changes[part] = '';
    }
  }

  return changes;
}

export async function syncGithubHighlight(token, card, part, phrase, reset, branch) {
  const path = 'cards/' + card + '.md';
  const local = assets.get('/' + path);

  if (!local) return { error: 'This card is not managed in GitHub.', status: 400 };

  if (reset) {
    const original = decodeGithubText(local[1]).replace(/\r\n/g, '\n');
    const range = highlightRange(original, part);

    if (!range) return { error: 'This passage is not managed in GitHub.', status: 400 };

    const metadata = original.match(/^---\n([\s\S]+?)\n---\n/)?.[1];
    const baseline = metadata?.match(/^resetHighlights: (.+)$/m)?.[1];
    const baselinePhrase = baseline ? JSON.parse(baseline)[part] : undefined;
    phrase = baselinePhrase ?? original.slice(...range).match(/\*\*(.+?)\*\*/s)?.[1] ?? '';
  }

  const url = 'https://api.github.com/repos/jinwook-chang/zettelkasten/contents/dist/' + path;

  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'Zettelkasten'
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const read = await fetch(url + '?ref=' + encodeURIComponent(branch), { headers });

    if (!read.ok) break;

    const { content, sha } = await read.json();
    const current = decodeGithubText(content);
    const updated = changeMarkdownHighlight(current, part, phrase);

    if (updated === null) return { error: 'The selected text no longer matches the GitHub card.', status: 409 };

    if (updated === current) return { phrase };

    const encoded = new TextEncoder().encode(updated);
    const binary = encoded.reduce((result, byte) => result + String.fromCharCode(byte), '');

    const write = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ message: 'Update highlight: ' + card, content: btoa(binary), sha, branch })
    });

    if (write.ok) {
      const key = branch + "/" + card;
      const cached = publicHighlightCache.get(key);
      publicHighlightCache.set(key, {
        value: { ...cached?.value, [part]: phrase },
        expires: Date.now() + highlightCacheMs
      });
      return { phrase };
    }

    if (write.status !== 409) break;
  }

  return { error: 'GitHub could not save the highlight. Check the repository connection and retry.', status: 502 };
}
