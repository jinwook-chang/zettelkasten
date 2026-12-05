import { initial } from "./generated-cards.js";

const kinds = {
  book: ['책 · 글', 'PRINT'],
  social: ['트윗 · 게시물', 'SOCIAL'],
  screen: ['영화 · 애니', 'SCREEN'],
  other: ['기타', 'OTHER']
};

const key = 'yeobaek.entries.v1';
let localEntries = [];

try {
  localEntries = JSON.parse(localStorage.getItem(key) || '[]');
} catch {
  localEntries = [];
}

let active = 'all';
let current = null;
const grid = document.querySelector('#grid');
const filters = document.querySelector('#filters');
const search = document.querySelector('#search');
const count = document.querySelector('#count');
const detail = document.querySelector('#detail');
const details = document.querySelector('#detail-body');
const editor = document.querySelector('#editor');
const form = document.querySelector('#entry-form');
const error = document.querySelector('#form-error');
const kindInput = form.elements.kind;

function node(tag, className, value) {
  const el = document.createElement(tag);

  if (className) el.className = className;

  if (value) el.textContent = value;

  return el;
}

function normalize(text) {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function groupKey(entry) {
  return JSON.stringify([entry.kind, normalize(entry.source), normalize(entry.author)]);
}

function groups() {
  const result = new Map();

  for (const entry of [...initial, ...localEntries]) {
    const id = groupKey(entry);
    const previous = result.get(id);

    if (previous) {
      previous.quotes.push(...entry.quotes);

      if (!previous.image) previous.image = entry.image;

      if (!previous.url) previous.url = entry.url;
    } else {
      result.set(id, { ...entry, quotes: [...entry.quotes] });
    }
  }

  return [...result.values()];
}

function artwork(entry) {
  const art = node('div', 'art' + (entry.image ? '' : ' generic'));

  if (entry.image) {
    const image = node('img');
    image.src = entry.image;
    image.alt = '';
    image.decoding = 'async';
    art.append(image);
  } else {
    art.append(node('strong', '', entry.cover || entry.source));
  }

  return art;
}

function entryLine(entry) {
  return [entry.author, entry.source].filter(Boolean).join(' · ');
}

function markedText(element, value) {
  const parts = value.split(/\*\*(.+?)\*\*/gs);

  for (const [index, part] of parts.entries()) {
    element.append(index % 2 ? node('mark', '', part) : part);
  }

  return element;
}

function show(entry) {
  details.replaceChildren(artwork(entry), node('h2', 'detail-heading', entry.source));
  details.querySelector('h2').id = 'detail-title';
  details.append(node('p', 'detail-meta', [entry.author, entry.meta].filter(Boolean).join(' · ')));

  for (const item of entry.quotes) {
    const passage = node('section', 'passage');
    const quote = node('blockquote', 'detail-quote', item.excerpt ? '' : item.text);
    passage.append(item.excerpt ? markedText(quote, item.excerpt) : quote);

    if (item.note) passage.append(node('p', 'detail-note', item.note));

    details.append(passage);
  }

  if (entry.full) {
    const full = node('div', 'full');

    for (const [label, paragraphs] of Object.entries(entry.full)) {
      const section = node('details', 'full-section');
      section.append(node('summary', '', label), ...paragraphs.map(text => markedText(node('p'), text)));
      full.append(section);
    }

    details.append(full);
  }

  const actions = node('div', 'actions');

  if (entry.url) {
    const link = node('a', 'secondary', '원문 · 출처 보기');
    link.href = entry.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    actions.append(link);
  }

  if (entry.markdown) {
    const markdown = node('a', 'secondary', 'Markdown 다운로드');
    markdown.href = entry.markdown;
    markdown.download = '';
    actions.append(markdown);
  }

  const add = node('button', 'secondary', '이 출처에 문장 추가');
  add.addEventListener('click', () => openEditor(entry));
  actions.append(add);
  details.append(actions);
  detail.showModal();
  detail.scrollTop = 0;
}

function render() {
  const query = normalize(search.value);

  const entries = groups().filter(entry => {
    if (active !== 'all' && entry.kind !== active) return false;

    return !query || normalize([
      entryLine(entry), entry.meta, entry.cover,
      ...entry.quotes.flatMap(quote => [quote.text, quote.excerpt, quote.note]),
      ...Object.values(entry.full || {}).flat()
    ].join(' ').replaceAll('**', '')).includes(query);
  });

  count.textContent = '출처 ' + entries.length + '개';
  grid.replaceChildren();

  if (!entries.length) grid.append(node('p', 'empty', '이 조건에 맞는 문장이 없습니다.'));

  for (const entry of entries) {
    const article = node('article', 'entry');
    const card = node('button', 'card');
    const caption = kinds[entry.kind][0] + (entry.full ? ' / 전문' : entry.quotes.length > 1 ? ' / 문장 ' + entry.quotes.length + '개' : '');
    card.append(artwork(entry), node('span', 'caption', caption));

    for (const item of entry.quotes.slice(0, 2)) card.append(node('span', 'quote', item.text));
    card.append(node('span', 'source', entryLine(entry)));
    card.addEventListener('click', () => show(entry));
    article.append(card);
    grid.append(article);
  }
}

for (const [id, label] of [['all', '전체'], ...Object.entries(kinds).map(([id, kind]) => [id, kind[0]])]) {
  const button = node('button', 'filter', label);
  button.setAttribute('aria-pressed', String(id === active));
  button.addEventListener('click', () => {
    active = id;

    for (const sibling of filters.children) sibling.setAttribute('aria-pressed', String(sibling === button));
    render();
  });
  filters.append(button);

  if (id !== 'all') kindInput.add(new Option(label, id));
}

search.addEventListener('input', render);

for (const dialog of [detail, editor]) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
}

document.querySelector('#add').addEventListener('click', () => openEditor());

document.querySelector('#top-link').addEventListener('click', event => {
  event.preventDefault();
  window.scrollTo(0, 0);
});

function openEditor(entry = null) {
  current = entry;
  form.reset();
  error.textContent = '';

  for (const field of ['source', 'author', 'kind', 'url', 'image']) {
    form.elements[field].disabled = Boolean(entry);
  }

  if (entry) {
    for (const field of ['source', 'author', 'kind', 'url']) form.elements[field].value = entry[field] || '';
  }

  editor.showModal();
  form.elements.quote.focus();
}

async function readImage(file) {
  if (!file?.size) return '';
  const bitmap = await createImageBitmap(file);

  try {
    const ratio = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d');
    context.fillStyle = '#f4f3ee';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/webp', .82);
  } finally {
    bitmap.close();
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = form.querySelector('[type=submit]');
  error.textContent = '';
  const quote = form.elements.quote.value.trim();
  const source = form.elements.source.value.trim();
  const url = form.elements.url.value.trim();

  if (!quote || !source) {
    error.textContent = '문장과 출처를 입력해 주세요.';

    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    error.textContent = 'https:// 또는 http://로 시작하는 링크를 입력해 주세요.';

    return;
  }

  submit.disabled = true;

  try {
    const image = await readImage(form.elements.image.files[0]);

    const entry = {
      source, url, image, kind: kindInput.value,
      author: form.elements.author.value.trim(), quotes: [{ text: quote }]
    };

    const updated = [...localEntries, entry];
    localStorage.setItem(key, JSON.stringify(updated));
    localEntries = updated;
    editor.close();

    if (current && detail.open) {
      detail.close();
      show(groups().find(group => groupKey(group) === groupKey(entry)));
    }

    render();
  } catch (failure) {
    error.textContent = failure.name === 'QuotaExceededError'
      ? '브라우저 저장 공간이 부족합니다. 더 작은 이미지를 사용해 주세요.'
      : '이미지를 열 수 없거나 문장을 저장할 수 없습니다.';
  } finally {
    submit.disabled = false;
  }
});

render();
