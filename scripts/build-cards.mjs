import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const directory = new URL('../dist/cards/', import.meta.url);
const entries = [];

for (const file of readdirSync(directory).sort()) {
  if (!file.endsWith('.md')) continue;

  const markdown = readFileSync(new URL(file, directory), 'utf8').replace(/\r\n/g, '\n');
  const frontMatter = markdown.match(/^---\n([\s\S]+?)\n---\n/);

  if (!frontMatter) throw new Error(file + ' has no front matter');

  const metadata = Object.fromEntries(frontMatter[1].split('\n').map(line => {
    const separator = line.indexOf(': ');

    return [line.slice(0, separator), JSON.parse(line.slice(separator + 2))];
  }));

  const sections = markdown.slice(frontMatter[0].length).split(/^## /m).slice(1);
  const quotes = [];
  const full = {};

  for (const section of sections) {
    const newline = section.indexOf('\n');
    const heading = section.slice(0, newline).trim();
    const body = section.slice(newline + 1).trim();

    if (heading !== '인용문') {
      full[heading] = body.split(/\n\n+/);
      continue;
    }

    const excerpt = body.match(/^> (.+(?:\n> .+)*)/m);

    if (!excerpt) throw new Error(file + ' has an empty quotation');

    const text = excerpt[0].replace(/^> /gm, '');

    const notes = Object.fromEntries([...body.matchAll(/^### (.+)\n\n([\s\S]*?)(?=\n\n(?:### |>)|(?![\s\S]))/gm)]
      .map(match => [match[1], match[2].trim()]));

    const preview = notes['목록에 표시할 구절'];

    const quote = {
      text: preview || text,
      excerpt: preview ? text : undefined,
      before: notes['앞 맥락'],
      note: notes['번역 · 주석'],
      after: notes['뒤 맥락']
    };

    quotes.push(quote);
  }

  if (!quotes.length) throw new Error(file + ' has no quotations');

  const entry = { ...metadata, markdown: 'cards/' + file, quotes };

  if (Object.keys(full).length) entry.full = full;

  entries.push(entry);
}

entries.sort((first, second) => first.order - second.order);

writeFileSync(
  new URL('../dist/generated-cards.js', import.meta.url),
  '// Generated from dist/cards/*.md by npm run build.\nexport const initial = ' + JSON.stringify(entries, null, 2) + ';\n'
);
