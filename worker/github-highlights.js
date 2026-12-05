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

export async function syncGithubHighlight(token, card, part, phrase, reset) {
  const path = 'cards/' + card + '.md';
  const local = assets.get('/' + path);

  if (!local) return { error: 'This card is not managed in GitHub.', status: 400 };

  if (reset) {
    const original = decodeGithubText(local[1]);
    const range = highlightRange(original, part);

    if (!range) return { error: 'This passage is not managed in GitHub.', status: 400 };

    phrase = original.slice(...range).match(/\*\*(.+?)\*\*/s)?.[1] ?? '';
  }

  const url = 'https://api.github.com/repos/jinwook-chang/zettelkasten/contents/dist/' + path;

  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'Zettelkasten'
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const read = await fetch(url + '?ref=main', { headers });

    if (!read.ok) break;

    const { content, sha } = await read.json();
    const current = decodeGithubText(content);
    const updated = changeMarkdownHighlight(current, part, phrase);

    if (updated === null) return { error: 'The selected text no longer matches the GitHub card.', status: 409 };

    if (updated === current) return {};

    const encoded = new TextEncoder().encode(updated);
    const binary = encoded.reduce((result, byte) => result + String.fromCharCode(byte), '');

    const write = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ message: 'Update highlight: ' + card, content: btoa(binary), sha, branch: 'main' })
    });

    if (write.ok) return {};

    if (write.status !== 409) break;
  }

  return { error: 'GitHub could not save the highlight. Check the repository connection and retry.', status: 502 };
}
