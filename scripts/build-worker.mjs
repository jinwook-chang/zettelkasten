import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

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

const frontend = ['archive.js', 'generated-cards.js', 'style.css'];
const hash = createHash('sha256');
const sources = new Map(frontend.map(path => [path, readFileSync(new URL(path, directory), 'utf8')]));

for (const source of sources.values()) hash.update(source);

const version = hash.digest('hex').slice(0, 16);
const versioned = path => path.replace(/\.(js|css)$/, '.' + version + '.$1');
let html = readFileSync(new URL('index.html', directory), 'utf8');

for (const path of frontend) {
  html = html.replaceAll('"' + path + '"', '"' + versioned(path) + '"');
}

sources.set('index.html', html);

sources.set(versioned('archive.js'), sources.get('archive.js').replace('./generated-cards.js', './' + versioned('generated-cards.js')));

sources.set(versioned('generated-cards.js'), sources.get('generated-cards.js'));

sources.set(versioned('style.css'), sources.get('style.css'));

const assets = [...paths, ...frontend.map(versioned)].map(path => {
  const type = contentTypes[path.split('.').at(-1)];
  const source = sources.has(path) ? Buffer.from(sources.get(path)) : readFileSync(new URL(path, directory));

  if (!type) throw new Error('Unrecognized asset type: ' + path);

  return ['/' + path, [type, source.toString('base64')]];
});

const github = readFileSync(new URL('../worker/github-highlights.js', import.meta.url), 'utf8').replace('export async function syncGithubHighlight', 'async function syncGithubHighlight');
const worker = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8').replace(/^import .*\n/, '');

mkdirSync(new URL('server/', directory), { recursive: true });

writeFileSync(new URL('server/index.js', directory), 'const assets = new Map(' + JSON.stringify(assets) + ');\n' + github + '\n' + worker);
