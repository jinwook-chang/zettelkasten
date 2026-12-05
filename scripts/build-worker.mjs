import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const directory = new URL('../dist/', import.meta.url);
const paths = ['index.html', 'style.css', 'archive.js', 'generated-cards.js'];

for (const folder of ['img', 'cards']) {
  for (const file of readdirSync(new URL(folder + '/', directory)).sort()) {
    paths.push(folder + '/' + file);
  }
}

const contentTypes = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  html: 'text/html; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  webp: 'image/webp'
};

const assets = paths.map(path => {
  const type = contentTypes[path.split('.').at(-1)];
  const source = readFileSync(new URL(path, directory));

  if (!type) throw new Error('Unrecognized asset type: ' + path);

  return ['/' + path, [type, source.toString('base64')]];
});

const worker = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8');

mkdirSync(new URL('server/', directory), { recursive: true });

writeFileSync(new URL('server/index.js', directory), 'const assets = new Map(' + JSON.stringify(assets) + ');\n' + worker);
