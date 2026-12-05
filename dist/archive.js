import { initial } from "./generated-cards.js";

const kinds = {
  book: 'Books & essays',
  social: 'Posts',
  screen: 'Film & anime',
  other: 'Other'
};

const key = 'yeobaek.entries.v1';
const previewLanguageKey = 'zettelkasten.previewLanguage';
let localEntries = [];
let previewLanguage = 'ko';

try {
  localEntries = JSON.parse(localStorage.getItem(key) || '[]');

  if (localStorage.getItem(previewLanguageKey) === 'en') previewLanguage = 'en';
} catch {
  localEntries = [];
}

let active = 'all';
let currentReading = null;
let selectedText = null;
let highlights = new Map();
const readingParts = new Map();
const indexHighlights = new Map();
const visibleQuotes = new Map();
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
const editHighlight = document.querySelector('#edit-highlight');
const highlightForm = document.querySelector('#highlight-form');
const highlightPart = highlightForm.elements.part;
const highlightPhrase = highlightForm.elements.phrase;
const highlightError = document.querySelector('#highlight-error');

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
  const art = node('span', 'art' + (entry.image ? '' : ' generic'));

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

function sourceTitle(entry) {
  return entry.titleEn || entry.source;
}

function entryLine(entry) {
  return [entry.authorEn ?? entry.author, sourceTitle(entry)].filter(Boolean).join(' · ');
}

function sourceLink(text, url) {
  const link = node('a', 'source-link', text);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';

  return link;
}

function plainText(value) {
  return value.replaceAll('**', '');
}

function markedText(element, value, phrase) {
  if (phrase === undefined) {
    const parts = value.split(/\*\*(.+?)\*\*/gs);

    for (const [index, part] of parts.entries()) {
      element.append(index % 2 ? node('mark', '', part) : part);
    }

    return element;
  }

  const text = plainText(value);
  const start = phrase ? text.indexOf(phrase) : -1;

  if (start === -1) {
    element.textContent = text;
  } else {
    element.append(text.slice(0, start), node('mark', '', phrase), text.slice(start + phrase.length));
  }

  return element;
}

function readingBlocks(container, id, label, paragraphs) {
  readingParts.set(id, { label, paragraphs });
  const phrase = highlights.get(id);

  for (const text of paragraphs) {
    const paragraph = markedText(node('p'), text, phrase);
    paragraph.dataset.readingPart = id;
    container.append(paragraph);
  }
}

function disclosure(label, lang) {
  const section = node('details', 'full-section');
  section.lang = lang;
  const summary = node('summary', '', label);
  summary.lang = 'en';
  section.append(summary);

  return section;
}

function renderDetail(entry) {
  readingParts.clear();
  const heading = node('h2', 'detail-heading', sourceTitle(entry));
  heading.id = 'detail-title';
  details.replaceChildren(artwork(entry), heading);

  const metadata = [entry.authorEn ?? entry.author, entry.metaEn ?? entry.meta].filter(Boolean).join(' · ');
  const credit = node('p', 'detail-meta');
  const reference = entry.quotes[0]?.reference || entry.url;
  credit.append(reference ? sourceLink(metadata || sourceTitle(entry), reference) : metadata);
  details.append(credit);

  if (entry.coverEdition) {
    const edition = node('p', 'cover-edition');
    edition.append(entry.coverEditionUrl
      ? sourceLink(entry.coverEdition, entry.coverEditionUrl)
      : entry.coverEdition);
    heading.before(edition);
  }

  for (const [index, item] of entry.quotes.entries()) {
    const passage = node('section', 'passage');
    const suffix = entry.quotes.length > 1 ? ' ' + (index + 1) : '';

    if (item.related) {
      const related = node('blockquote', 'related-quote', item.related.text);
      const attribution = node('footer');
      attribution.append(sourceLink('Will Depue, quoted by @vitrupo', item.related.url));
      related.append(attribution);
      passage.append(related);
    }

    const quote = node('blockquote', entry.full ? 'detail-quote full-reading' : 'detail-quote');
    const label = entry.full ? 'Full English translation' : 'English passage' + suffix;
    readingBlocks(quote, 'english-' + index, label, (item.excerpt || item.text).split('\n\n'));
    passage.append(quote);

    if (item.reference && index > 0) {
      passage.append(sourceLink('Source page' + suffix, item.reference));
    }

    if (item.translation && !entry.full) {
      const korean = disclosure('Korean translation of this passage', 'ko');
      readingBlocks(korean, 'korean-' + index, 'Korean translation' + suffix, item.translation);
      passage.append(korean);
    }

    details.append(passage);
  }

  if (entry.full) {
    const full = node('div', 'full');

    for (const [index, paragraphs] of Object.values(entry.full).entries()) {
      const label = 'Full Korean translation';
      const section = disclosure(label, 'ko');
      readingBlocks(section, 'full-' + index, label, paragraphs);
      full.append(section);
    }

    details.append(full);
  }
}

function highlightValue() {
  const part = highlightPart.value;
  const representative = readingParts.get(part);
  const original = representative.paragraphs.join('\n').match(/\*\*(.+?)\*\*/s);

  return highlights.get(part) ?? original?.[1] ?? '';
}

function setHighlightEditor(open) {
  highlightForm.hidden = !open;
  editHighlight.setAttribute('aria-expanded', String(open));
  highlightError.textContent = '';

  if (open) {
    highlightPart.replaceChildren();

    for (const [id, reading] of readingParts) highlightPart.add(new Option(reading.label, id));

    if (selectedText) highlightPart.value = selectedText.part;

    highlightPhrase.value = selectedText?.phrase || highlightValue();
    highlightPhrase.focus();
  }
}

function articleId(entry) {
  return entry.markdown?.slice('cards/'.length, -'.md'.length);
}

function highlightRequest(card) {
  return '/api/highlights?card=' + encodeURIComponent(card);
}

function updateIndexQuotes(card) {
  const saved = indexHighlights.get(card);

  for (const [index, { element, item, previewKo }] of (visibleQuotes.get(card) || []).entries()) {
    const korean = previewKo && previewLanguage === 'ko';
    const phrase = saved?.get((korean ? 'korean-' : 'english-') + index);
    const passage = korean ? item.translation.join('\n\n') : item.excerpt || item.text;
    element.textContent = phrase === '' ? plainText(passage) : phrase ?? (korean ? previewKo : item.text);

    if (previewKo) element.lang = korean ? 'ko' : 'en';
  }
}

function previewLanguageControls(card) {
  const group = node('div', 'preview-languages');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Quotation language');

  for (const [language, label] of [['ko', 'KOR'], ['en', 'ENG']]) {
    const button = node('button', '', label);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(previewLanguage === language));
    button.addEventListener('click', () => {
      previewLanguage = language;

      try {
        localStorage.setItem(previewLanguageKey, language);
      } catch {
        // The current selection still works without browser storage.
      }

      for (const sibling of group.children) sibling.setAttribute('aria-pressed', String(sibling === button));
      updateIndexQuotes(card);
    });
    group.append(button);
  }

  return group;
}

async function loadIndexHighlights() {
  try {
    const response = await fetch('/api/highlights', { cache: 'no-store' });

    if (!response.ok) return;

    for (const [card, saved] of Object.entries(await response.json())) {
      if (indexHighlights.has(card)) continue;

      indexHighlights.set(card, new Map(Object.entries(saved)));
      updateIndexQuotes(card);
    }
  } catch {
    // The editorial excerpts are available even if saved highlights cannot load.
  }
}

async function show(entry) {
  const screen = { entry, card: articleId(entry) };
  currentReading = screen;
  highlights = new Map(indexHighlights.get(screen.card));
  selectedText = null;
  setHighlightEditor(false);
  editHighlight.hidden = !screen.card;
  editHighlight.disabled = true;
  editHighlight.textContent = 'Edit highlight';
  renderDetail(entry);
  detail.showModal();
  detail.scrollTop = 0;

  if (!screen.card) return;

  try {
    const response = await fetch(highlightRequest(screen.card), { cache: 'no-store' });

    if (!response.ok) throw new Error('Failed to read highlights');

    const saved = await response.json();

    if (currentReading !== screen || !detail.open) return;

    highlights = new Map(Object.entries(saved));
    indexHighlights.set(screen.card, highlights);
    updateIndexQuotes(screen.card);
    renderDetail(entry);

    editHighlight.disabled = false;
  } catch {
    if (currentReading !== screen || !detail.open) return;

    editHighlight.textContent = 'Retry highlight loading';
    editHighlight.disabled = false;
    screen.readFailed = true;
  }
}

async function saveHighlight(reset) {
  const screen = currentReading;
  const part = highlightPart.value;
  const phrase = highlightPhrase.value.trim();
  const reading = readingParts.get(part);
  highlightError.textContent = '';

  if (!reset && phrase && !reading.paragraphs.some(text => plainText(text).includes(phrase))) {
    highlightError.textContent = 'Choose text from this passage.';

    return;
  }

  const buttons = [...highlightForm.querySelectorAll('button')];

  for (const button of buttons) button.disabled = true;
  editHighlight.disabled = true;

  try {
    const response = await fetch(highlightRequest(screen.card), {
      method: reset ? 'DELETE' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ part, phrase })
    });

    const result = await response.json();

    if (!response.ok) throw new Error(result.error || 'Failed to save highlight');

    const saved = indexHighlights.get(screen.card) ?? new Map();

    if (reset) {
      saved.delete(part);
    } else {
      saved.set(part, phrase);
    }

    indexHighlights.set(screen.card, saved);
    updateIndexQuotes(screen.card);

    if (currentReading !== screen || !detail.open) return;

    highlights = saved;

    const scroll = detail.scrollTop;
    const openSections = [...details.querySelectorAll('details')].map(section => section.open);
    renderDetail(screen.entry);

    for (const [index, section] of details.querySelectorAll('details').entries()) {
      section.open = openSections[index];
    }

    detail.scrollTop = scroll;
    selectedText = null;
    setHighlightEditor(false);
    editHighlight.disabled = false;
    editHighlight.textContent = result.githubSynced ? 'Edit highlight' : 'Saved on site only · Edit highlight';
    editHighlight.focus({ preventScroll: true });
  } catch (error) {
    if (currentReading === screen) highlightError.textContent = error.message || 'The highlight could not be saved. Try again.';
  } finally {
    for (const button of buttons) button.disabled = false;

    if (currentReading === screen) editHighlight.disabled = false;
  }
}

editHighlight.addEventListener('click', () => {
  if (currentReading.readFailed) {
    const { entry } = currentReading;
    detail.close();
    show(entry);

    return;
  }

  setHighlightEditor(highlightForm.hidden);
});

document.addEventListener('selectionchange', () => {
  if (!detail.open) return;

  const selection = window.getSelection();

  if (!selection || selection.isCollapsed || !selection.rangeCount) return;

  const ancestor = selection.getRangeAt(0).commonAncestorContainer;
  const reader = ancestor.nodeType === Node.ELEMENT_NODE ? ancestor : ancestor.parentElement;
  const element = reader?.closest('[data-reading-part]');

  if (!element || !details.contains(element)) return;

  selectedText = { part: element.dataset.readingPart, phrase: selection.toString().trim() };

  if (!highlightForm.hidden) {
    highlightPart.value = selectedText.part;
    highlightPhrase.value = selectedText.phrase;
  }
});

highlightPart.addEventListener('change', () => {
  highlightPhrase.value = highlightValue();
});

highlightForm.addEventListener('submit', event => {
  event.preventDefault();
  saveHighlight(false);
});

document.querySelector('#reset-highlight').addEventListener('click', () => saveHighlight(true));

function render() {
  const query = normalize(search.value);

  const entries = groups().filter(entry => {
    if (active !== 'all' && entry.kind !== active) return false;

    return !query || normalize([
      entryLine(entry), entry.author, entry.source, entry.meta, entry.metaEn, entry.cover, entry.coverEdition, entry.previewKo,
      ...entry.quotes.flatMap(quote => [quote.text, quote.excerpt, ...(quote.translation || []), quote.related?.text]),
      ...Object.values(entry.full || {}).flat()
    ].join(' ').replaceAll('**', '')).includes(query);
  });

  count.textContent = entries.length + (entries.length === 1 ? ' source' : ' sources');
  grid.replaceChildren();
  visibleQuotes.clear();

  if (!entries.length) grid.append(node('p', 'empty', 'No matching quotations.'));

  for (const entry of entries) {
    const article = node('article', 'entry');
    article.dataset.kind = entry.kind;
    const card = node('button', 'card');
    const caption = kinds[entry.kind] + (entry.quotes.length > 1 ? ' / ' + entry.quotes.length + ' passages' : '');
    card.append(artwork(entry), node('span', 'caption', caption));

    const previews = entry.quotes.slice(0, 2).map((item, index) => ({
      element: node('span', 'quote', item.text),
      item,
      previewKo: index === 0 && item.translation ? entry.previewKo : undefined
    }));

    const id = articleId(entry);

    if (id) {
      visibleQuotes.set(id, previews);
      updateIndexQuotes(id);
    }

    card.append(...previews.map(preview => preview.element), node('span', 'source', entryLine(entry)));
    card.addEventListener('click', () => show(entry));
    article.append(card);

    if (id && previews[0]?.previewKo) {
      article.classList.add('has-preview-language');
      article.append(previewLanguageControls(id));
    }

    grid.append(article);
  }
}

for (const [id, label] of [['all', 'All'], ...Object.entries(kinds)]) {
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

function openEditor() {
  form.reset();
  error.textContent = '';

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
    error.textContent = 'Enter a quotation and its source.';

    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    error.textContent = 'Use a link that starts with https:// or http://.';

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

    render();
  } catch (failure) {
    error.textContent = failure.name === 'QuotaExceededError'
      ? 'Browser storage is full. Use a smaller image.'
      : 'The quotation or image could not be saved.';
  } finally {
    submit.disabled = false;
  }
});

render();

loadIndexHighlights();
