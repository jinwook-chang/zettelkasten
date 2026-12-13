import { initial } from "./generated-cards.js";

const categories = ['book', 'social', 'screen', 'other'];

const labels = {
  title: 'Zettelkasten · Quotation archive',
  socialProfiles: 'Social profiles',
  browse: 'Browse sources',
  index: 'Index',
  all: 'All',
  book: 'Books & essays',
  social: 'Posts',
  screen: 'Film & anime',
  other: 'Other',
  search: 'Search the archive',
  searchPlaceholder: 'Quotes or sources',
  add: '+ Add a quotation',
  top: 'Back to top',
  source: 'Source',
  close: 'Close',
  passage: 'Passage',
  highlightText: 'Text to highlight',
  highlightHelp: 'Select text in the passage or enter it here. Delete highlight keeps the passage intact.',
  deleteHighlight: 'Delete highlight',
  save: 'Save',
  reset: 'Reset to default',
  editorTitle: 'Add a quotation',
  quotation: 'Quotation',
  author: 'Author or speaker',
  kind: 'Source type',
  work: 'Work or source',
  sourceUrl: 'Source URL',
  sourceImage: 'Source image',
  storageNote: 'Saved to GitHub and published after the next build.',
  sources: count => count + (count === 1 ? ' source' : ' sources'),
  passages: count => count + ' passages',
  empty: 'No matching quotations.',
  englishReading: 'English text',
  koreanReading: 'Korean translation',
  sourcePage: 'Source page',
  relatedSource: 'Post quoting Will Depue',
  relatedByline: 'Will Depue, quoted by @vitrupo',
  editHighlight: 'Edit highlight',
  selectText: 'Choose text from this passage.',
  saveFailed: 'The highlight could not be saved. Try again.',
  missingQuote: 'Enter a quotation and its source.',
  invalidUrl: 'Use a link that starts with https:// or http://.',
  storageFull: 'Browser storage is full. Use a smaller image.',
  entryFailed: 'The quotation or image could not be saved.',
  viewOnX: 'View post on X',
  watchOnYouTube: 'Watch video on YouTube'
};

const key = 'yeobaek.entries.v1';
const previewLanguageKey = 'zettelkasten.previewLanguage';
let previewLanguage = 'ko';

try {
  if (localStorage.getItem(previewLanguageKey) === 'en') previewLanguage = 'en';
} catch {
  // The card can still switch languages without browser storage.
}

let localEntries = [];

try {
  localEntries = JSON.parse(localStorage.getItem(key) || '[]');
} catch {
  localEntries = [];
}

const editorLogin = document.querySelector('#editor-login');
const addQuotation = document.querySelector('#add');
const signIn = document.querySelector('#sign-in');
let sessionPromise;
function loadEditorSession() {
  sessionPromise ??= fetch('/api/session', { cache: 'no-store' })
    .then(response => response.ok ? response.json() : {})
    .catch(() => ({}));
  return sessionPromise;
}
async function updateEditorControls() {
  const session = await loadEditorSession();
  const canEdit = session.canEdit === true;
  addQuotation.hidden = !canEdit;
  signIn.hidden = canEdit || !session.loginUrl;
  editorLogin.href = '/login';
  editorLogin.hidden = signIn.hidden;
}
void updateEditorControls();
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    sessionPromise = undefined;
    void updateEditorControls();
  }
});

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
const detailEmbed = document.querySelector('#detail-embed');
const editor = document.querySelector('#editor');
const form = document.querySelector('#entry-form');
const error = document.querySelector('#form-error');
const kindInput = form.elements.kind;
const existingSource = form.elements.existing;
const notice = document.createElement('p');
notice.setAttribute('role', 'status');
notice.className = 'form-note';
addQuotation.after(notice);
for (const item of [...initial].reverse()) {
  existingSource.add(new Option((item.author ? item.author + ' · ' : '') + item.source, item.markdown.slice(6, -3)));
}
function refreshSourceFields() {
  for (const name of ['author', 'kind', 'source', 'image']) {
    form.elements[name].disabled = Boolean(existingSource.value);
  }
}
existingSource.addEventListener('change', refreshSourceFields);

const editHighlight = document.querySelector('#edit-highlight');
const highlightForm = document.querySelector('#highlight-form');
const highlightPart = highlightForm.elements.part;
const highlightPhrase = highlightForm.elements.phrase;
const highlightError = document.querySelector('#highlight-error');

function message(key) {
  return labels[key];
}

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

  // Reverse insertion order before the stable sort so same-day additions appear newest first.
  return [...result.values()].reverse().sort((first, second) =>
    (second.registeredOn ?? '').localeCompare(first.registeredOn ?? '')
  );
}

function registrationDate(entry) {
  if (!entry.registeredOn || !/^\d{4}-\d{2}-\d{2}$/.test(entry.registeredOn)) return null;

  const ko = previewLanguage === 'ko';
  const label = ko ? '등록일 ' : 'Added ';
  const time = node('time', 'registration-date', label + entry.registeredOn);
  time.dateTime = entry.registeredOn;

  return time;
}

function currentRegistrationDay() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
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
    art.append(node('strong', '', sourceTitle(entry)));
  }

  return art;
}

function sourceTitle(entry) {
  return entry.titleEn || entry.source;
}

function entryLine(entry) {
  return [sourceAuthor(entry), sourceTitle(entry)].filter(Boolean).join(' · ');
}

function sourceAuthor(entry) {
  return entry.authorEn ?? entry.author;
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

function disclosure(label) {
  const section = node('details', 'full-section');
  section.append(node('summary', '', label));

  return section;
}

function readingVersion(entry, item, index, lang) {
  const full = Object.values(entry.full || {})[index];

  if (lang === 'ko') {
    const paragraphs = full || item.translation;

    if (paragraphs) return { id: (full ? 'full-' : 'korean-') + index, lang, paragraphs, full: Boolean(full) };
  }

  return {
    id: 'english-' + index,
    lang: entry.markdown ? 'en' : undefined,
    paragraphs: (item.excerpt || item.text).split('\n\n'),
    full: Boolean(full)
  };
}

function readingLabel(version) {
  return message(version.lang === 'ko' ? 'koreanReading' : 'englishReading');
}

function renderReading(container, item, version, suffix) {
  if (version.lang === 'en' && item.related) {
    const related = node('blockquote', 'related-quote', item.related.text);
    related.lang = 'en';
    const attribution = node('footer');
    attribution.lang = 'en';
    attribution.append(sourceLink(message('relatedByline'), item.related.url));
    related.append(attribution);
    container.append(related);
  }

  const quote = node('blockquote', version.full ? 'detail-quote full-reading' : 'detail-quote');

  if (version.lang) quote.lang = version.lang;

  readingBlocks(quote, version.id, readingLabel(version) + suffix, version.paragraphs);
  container.append(quote);

  if (version.lang === 'ko' && item.related) container.append(sourceLink(message('relatedSource'), item.related.url));
}

function renderDetail(entry) {
  readingParts.clear();
  const heading = node('h2', 'detail-heading', sourceTitle(entry));
  heading.id = 'detail-title';
  details.replaceChildren(artwork(entry), heading);

  const editionMeta = entry.metaEn ?? entry.meta;
  const metadata = [sourceAuthor(entry), editionMeta].filter(Boolean).join(' · ');
  const credit = node('p', 'detail-meta');
  const reference = entry.quotes[0]?.reference || entry.url;
  credit.append(reference ? sourceLink(metadata || sourceTitle(entry), reference) : metadata);
  details.append(credit);

  const registered = registrationDate(entry);

  if (registered) details.append(registered);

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
    const primary = readingVersion(entry, item, index, previewLanguage);
    const alternate = readingVersion(entry, item, index, previewLanguage === 'ko' ? 'en' : 'ko');

    renderReading(passage, item, primary, suffix);

    if (item.reference && index > 0) {
      passage.append(sourceLink(message('sourcePage') + suffix, item.reference));
    }

    if (alternate.id !== primary.id) {
      const alternateLabel = alternate.lang === 'ko' ? 'Korean translation of this passage' : '영어 본문';
      const otherReading = disclosure(alternateLabel);
      renderReading(otherReading, item, alternate, suffix);
      passage.append(otherReading);
    }

    details.append(passage);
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

function previewText(version, saved) {
  const passage = version.paragraphs.join('\n\n');
  const phrase = saved?.get(version.id);

  if (phrase !== undefined) return phrase || plainText(passage);

  return passage.match(/\*\*(.+?)\*\*/s)?.[1] ?? plainText(passage);
}

function updateIndexQuotes(card) {
  const saved = indexHighlights.get(card);

  for (const { element, version } of visibleQuotes.get(card) || []) {
    element.textContent = previewText(version, saved);
  }
}

let indexHighlightRequest;

function loadIndexHighlights() {
  if (indexHighlightRequest) return indexHighlightRequest;

  const initialValues = new Map(indexHighlights);
  const first = visibleQuotes.keys().next().value;
  const apply = (card, saved) => {
    const current = indexHighlights.get(card);
    if (current !== initialValues.get(card)) return;
    const next = new Map(Object.entries(saved));
    if (!next.size && current?.size) return;
    indexHighlights.set(card, next);
    updateIndexQuotes(card);
  };

  async function read(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Failed to read highlights');
    return response.json();
  }

  const jobs = [read('/api/highlights').then(cards => {
    for (const [card, saved] of Object.entries(cards)) apply(card, saved);
  })];
  if (first) jobs.push(read(highlightRequest(first)).then(({ highlights: saved }) => apply(first, saved)));

  indexHighlightRequest = Promise.allSettled(jobs).finally(() => {
    indexHighlightRequest = undefined;
  });
  return indexHighlightRequest;
}

const xStatusPattern = /^https:\/\/(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/status\/([0-9]+)$/;
const youtubePattern = /^https:\/\/(?:(?:www\.)?youtube\.com\/watch\?v=|youtu\.be\/|www\.youtube(?:-nocookie)?\.com\/embed\/)([A-Za-z0-9_-]{11})(?:[?&].*)?$/;
let xWidgetsPromise;

function loadXWidgets() {
  if (window.twttr?.widgets?.createTweet) return Promise.resolve(window.twttr.widgets);

  xWidgetsPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://platform.twitter.com/widgets.js';
    script.async = true;

    script.onload = () => {
      if (window.twttr?.ready) {
        window.twttr.ready(twttr => resolve(twttr.widgets));
      } else if (window.twttr?.widgets?.createTweet) {
        resolve(window.twttr.widgets);
      } else {
        xWidgetsPromise = undefined;
        reject(new Error('X widgets unavailable'));
      }
    };

    script.onerror = () => {
      xWidgetsPromise = undefined;
      reject(new Error('Failed to load X widgets'));
    };

    document.head.append(script);
  });

  return xWidgetsPromise;
}

async function renderEmbed(entry, screen) {
  const xMatch = entry.embed?.match(xStatusPattern);
  const youtubeMatch = entry.embed?.match(youtubePattern);
  detailEmbed.replaceChildren();
  detailEmbed.hidden = !xMatch && !youtubeMatch;

  if (youtubeMatch) {
    const host = node('div', 'video-embed-host');
    const frame = node('iframe', 'video-embed-frame');
    frame.src = `https://www.youtube-nocookie.com/embed/${youtubeMatch[1]}?rel=0`;
    frame.title = sourceTitle(entry);
    frame.loading = 'lazy';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    host.append(frame);
    detailEmbed.append(host, sourceLink(message('watchOnYouTube'), entry.embed));

    return;
  }

  if (!xMatch) return;

  const tweetId = xMatch[1];
  const host = node('div', 'x-embed-host');
  const fallback = sourceLink(message('viewOnX'), entry.embed);
  detailEmbed.append(host, fallback);

  try {
    const widgets = await loadXWidgets();

    if (currentReading !== screen || !detail.open) return;

    const frame = await widgets.createTweet(tweetId, host, { dnt: true, align: 'center', theme: 'light' });

    if (currentReading !== screen || !detail.open) return;

    if (frame) fallback.remove();
  } catch {
    // Keep the direct link to X when third-party embeds are blocked.
  }
}

async function show(entry) {
  const screen = { entry, card: articleId(entry) };
  currentReading = screen;
  highlights = new Map(indexHighlights.get(screen.card));
  selectedText = null;
  setHighlightEditor(false);
  editHighlight.hidden = true;
  editHighlight.disabled = true;
  editHighlight.textContent = message('editHighlight');
  renderDetail(entry);
  detail.showModal();
  detail.scrollTop = 0;
  void renderEmbed(entry, screen);

  if (!screen.card) return;

  try {
    const response = await fetch(highlightRequest(screen.card), { cache: 'no-store' });

    if (!response.ok) throw new Error('Failed to read highlights');

    const { highlights: saved, canEdit } = await response.json();

    if (currentReading !== screen || !detail.open) return;

    highlights = new Map(Object.entries(saved));
    indexHighlights.set(screen.card, highlights);
    updateIndexQuotes(screen.card);
    renderDetail(entry);

    editHighlight.hidden = !canEdit;
    editHighlight.disabled = false;
  } catch {
    // The deployed highlights remain visible if the live feed is unavailable.
  }
}

async function saveHighlight(action = 'save') {
  const reset = action === 'reset';
  const screen = currentReading;
  const part = highlightPart.value;
  const phrase = action === 'delete' ? '' : highlightPhrase.value.trim();
  const reading = readingParts.get(part);
  highlightError.textContent = '';

  if (!screen?.card || !reading) return;

  if (!reset && phrase && !reading.paragraphs.some(text => plainText(text).includes(phrase))) {
    highlightError.textContent = message('selectText');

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

    if (!response.ok) throw new Error(result.error || message('saveFailed'));

    const saved = new Map(indexHighlights.get(screen.card));

    saved.set(part, result.phrase);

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
    editHighlight.textContent = message('editHighlight');
    editHighlight.focus({ preventScroll: true });
  } catch (error) {
    const detail = error.message;

    if (currentReading === screen) highlightError.textContent = detail || message('saveFailed');
  } finally {
    for (const button of buttons) button.disabled = false;

    if (currentReading === screen) editHighlight.disabled = false;
  }
}

editHighlight.addEventListener('click', () => {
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
  saveHighlight();
});

document.querySelector('#delete-highlight').addEventListener('click', () => saveHighlight('delete'));
document.querySelector('#reset-highlight').addEventListener('click', () => saveHighlight('reset'));

const previewLanguageButtons = [...document.querySelectorAll('[data-preview-language]')];

function updatePreviewLanguageButtons() {
  for (const button of previewLanguageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.previewLanguage === previewLanguage));
  }
}

for (const button of previewLanguageButtons) {
  button.addEventListener('click', () => {
    previewLanguage = button.dataset.previewLanguage;
    try {
      localStorage.setItem(previewLanguageKey, previewLanguage);
    } catch {
      // The current selection still works without browser storage.
    }

    updatePreviewLanguageButtons();
    render();
  });
}

updatePreviewLanguageButtons();

function render() {
  const query = normalize(search.value);

  const entries = groups().filter(entry => {
    if (active !== 'all' && entry.kind !== active) return false;

    return !query || normalize([
      entryLine(entry), entry.author, entry.authorEn, entry.source, entry.titleKo, entry.titleEn,
      entry.meta, entry.metaEn, entry.cover, entry.coverEdition,
      ...entry.quotes.flatMap(quote => [quote.text, quote.excerpt, ...(quote.translation || []), quote.related?.text]),
      ...Object.values(entry.full || {}).flat()
    ].join(' ').replaceAll('**', '')).includes(query);
  });

  count.textContent = message('sources')(entries.length);
  grid.replaceChildren();
  visibleQuotes.clear();

  if (!entries.length) grid.append(node('p', 'empty', message('empty')));

  for (const entry of entries) {
    const article = node('article', 'entry');
    article.dataset.kind = entry.kind;
    const card = node('button', 'card');
    const caption = message(entry.kind) + (entry.quotes.length > 1 ? ' / ' + message('passages')(entry.quotes.length) : '');
    card.append(artwork(entry), node('span', 'caption', caption));

    const id = articleId(entry);

    const previews = entry.quotes.slice(0, 2).map((item, index) => {
      const version = readingVersion(entry, item, index, previewLanguage);
      const element = node('span', 'quote', previewText(version, indexHighlights.get(id)));

      if (version.lang) element.lang = version.lang;

      return { element, version };
    });

    if (id) visibleQuotes.set(id, previews);

    card.append(...previews.map(preview => preview.element), node('span', 'source', entryLine(entry)));
    const registered = registrationDate(entry);

    if (registered) card.append(registered);
    card.addEventListener('click', () => show(entry));
    article.append(card);
    grid.append(article);
  }
}

for (const id of ['all', ...categories]) {
  const button = node('button', 'filter', message(id));
  button.dataset.copy = id;
  button.setAttribute('aria-pressed', String(id === active));
  button.addEventListener('click', () => {
    active = id;

    for (const sibling of filters.children) sibling.setAttribute('aria-pressed', String(sibling === button));
    render();
  });
  filters.append(button);

  if (id !== 'all') {
    const option = new Option(message(id), id);
    option.dataset.copy = id;
    kindInput.add(option);
  }
}

search.addEventListener('input', render);

for (const dialog of [detail, editor]) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
}

detail.addEventListener('close', () => {
  detailEmbed.replaceChildren();
  detailEmbed.hidden = true;
});

addQuotation.addEventListener('click', async () => {
  try {
    sessionPromise = undefined;
    const session = await loadEditorSession();
    void updateEditorControls();
    if (session.canEdit === true) openEditor();
    else if (session.loginUrl) window.location.assign('/login');
    else notice.textContent = 'GitHub sign-in is not configured.';
  } catch {
    notice.textContent = 'Could not check GitHub sign-in.';
  }
});

document.querySelector('#top-link').addEventListener('click', event => {
  event.preventDefault();
  window.scrollTo(0, 0);
});

function openEditor() {
  form.reset();
  refreshSourceFields();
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

  if (!quote || (!source && !existingSource.value)) {
    error.textContent = message('missingQuote');

    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    error.textContent = message('invalidUrl');

    return;
  }

  submit.disabled = true;

  try {
    const image = existingSource.value ? '' : await readImage(form.elements.image.files[0]);
    const response = await fetch('/api/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source, url, image, kind: kindInput.value, existing: existingSource.value,
        author: form.elements.author.value.trim(), quote, translation: form.elements.translation.value.trim()
      })
    });
    const result = await response.json();
    if (!response.ok || !result.saved) {
      error.textContent = result.error || message('entryFailed');
      return;
    }
    editor.close();
    notice.textContent = 'Saved to GitHub. It will appear when the new build is live.';
  } catch {
    error.textContent = 'The save could not be confirmed. Retrying the same quotation will not duplicate it.';
  } finally {
    submit.disabled = false;
  }
});

render();

loadIndexHighlights();
window.addEventListener('pageshow', event => {
  if (event.persisted) loadIndexHighlights();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') loadIndexHighlights();
});
