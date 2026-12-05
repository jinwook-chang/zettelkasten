import { initial } from "./generated-cards.js";

const categories = ['book', 'social', 'screen', 'other'];

const labels = {
  ko: {
    title: 'Zettelkasten · 인용문 아카이브',
    intro: '인용문과 그 출처를 모으는 개인 아카이브.',
    socialProfiles: '소셜 프로필',
    language: '언어',
    browse: '출처 탐색',
    index: '색인',
    all: '전체',
    book: '책 · 에세이',
    social: '게시물',
    screen: '영화 · 애니메이션',
    other: '기타',
    search: '아카이브 검색',
    searchPlaceholder: '인용문 또는 출처',
    add: '+ 인용문 추가',
    top: '맨 위로',
    source: '출처',
    close: '닫기',
    passage: '대목',
    highlightText: '하이라이트할 문구',
    highlightHelp: '본문에서 문구를 선택하거나 여기에 입력하세요. 빈칸으로 저장하면 하이라이트가 사라집니다.',
    save: '저장',
    reset: '초기화',
    editorTitle: '인용문 추가',
    quotation: '인용문',
    author: '저자 또는 화자',
    kind: '출처 유형',
    work: '작품 또는 출처',
    sourceUrl: '출처 링크',
    sourceImage: '출처 이미지',
    storageNote: '새 인용문은 이 브라우저에 저장됩니다.',
    sources: count => '출처 ' + count + '개',
    passages: count => '인용문 ' + count + '개',
    empty: '검색 결과가 없습니다.',
    englishReading: '영어 본문',
    koreanReading: '한국어 번역',
    sourcePage: '이 대목의 출처',
    relatedSource: '윌 디퓨 발언을 인용한 게시물',
    relatedByline: '윌 디퓨 · @vitrupo가 인용',
    editHighlight: '하이라이트 수정',
    retryHighlight: '하이라이트 다시 불러오기',
    siteOnly: '사이트에 저장됨 · 하이라이트 수정',
    selectText: '이 대목에 있는 문구를 선택해 주세요.',
    saveFailed: '하이라이트를 저장하지 못했습니다. 다시 시도해 주세요.',
    missingQuote: '인용문과 출처를 입력해 주세요.',
    invalidUrl: 'https:// 또는 http://로 시작하는 링크를 입력해 주세요.',
    storageFull: '브라우저 저장 공간이 가득 찼습니다. 더 작은 이미지를 사용해 주세요.',
    entryFailed: '인용문 또는 이미지를 저장하지 못했습니다.'
  },
  en: {
    title: 'Zettelkasten · Quotation archive',
    intro: 'A personal archive of quotations and their sources.',
    socialProfiles: 'Social profiles',
    language: 'Language',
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
    highlightHelp: 'Select text in the passage or enter it here. Leave it blank to remove the highlight.',
    save: 'Save',
    reset: 'Reset',
    editorTitle: 'Add a quotation',
    quotation: 'Quotation',
    author: 'Author or speaker',
    kind: 'Source type',
    work: 'Work or source',
    sourceUrl: 'Source URL',
    sourceImage: 'Source image',
    storageNote: 'New quotations are stored in this browser.',
    sources: count => count + (count === 1 ? ' source' : ' sources'),
    passages: count => count + ' passages',
    empty: 'No matching quotations.',
    englishReading: 'English text',
    koreanReading: 'Korean translation',
    sourcePage: 'Source page',
    relatedSource: 'Post quoting Will Depue',
    relatedByline: 'Will Depue, quoted by @vitrupo',
    editHighlight: 'Edit highlight',
    retryHighlight: 'Retry highlight loading',
    siteOnly: 'Saved on site only · Edit highlight',
    selectText: 'Choose text from this passage.',
    saveFailed: 'The highlight could not be saved. Try again.',
    missingQuote: 'Enter a quotation and its source.',
    invalidUrl: 'Use a link that starts with https:// or http://.',
    storageFull: 'Browser storage is full. Use a smaller image.',
    entryFailed: 'The quotation or image could not be saved.'
  }
};

const key = 'yeobaek.entries.v1';
const languageKey = 'zettelkasten.pageLanguage';
let language = 'en';
let languageChosen = false;

try {
  const storedLanguage = localStorage.getItem(languageKey);

  if (storedLanguage === 'ko' || storedLanguage === 'en') {
    language = storedLanguage;
    languageChosen = true;
  }
} catch {
  // The reader still works when browser preferences cannot be accessed.
}

let localEntries = [];

try {
  localEntries = JSON.parse(localStorage.getItem(key) || '[]');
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
const languageButtons = [...document.querySelectorAll('[data-language]')];

function message(key) {
  return labels[language][key];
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
    art.append(node('strong', '', sourceTitle(entry)));
  }

  return art;
}

function sourceTitle(entry) {
  return (language === 'ko' ? entry.titleKo : entry.titleEn) || entry.source;
}

function entryLine(entry) {
  return [sourceAuthor(entry), sourceTitle(entry)].filter(Boolean).join(' · ');
}

function sourceAuthor(entry) {
  return language === 'ko' ? entry.author : entry.authorEn ?? entry.author;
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
    attribution.lang = language;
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

  const editionMeta = language === 'ko' ? entry.meta : entry.metaEn ?? entry.meta;
  const metadata = [sourceAuthor(entry), editionMeta].filter(Boolean).join(' · ');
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
    const primary = readingVersion(entry, item, index, language);
    const alternate = readingVersion(entry, item, index, language === 'ko' ? 'en' : 'ko');

    renderReading(passage, item, primary, suffix);

    if (item.reference && index > 0) {
      passage.append(sourceLink(message('sourcePage') + suffix, item.reference));
    }

    if (alternate.id !== primary.id) {
      const alternateLabel = alternate.lang === 'ko' ? 'Korean translation of this passage' : readingLabel(alternate);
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
  editHighlight.textContent = message('editHighlight');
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

    editHighlight.textContent = message('retryHighlight');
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
    editHighlight.textContent = message(result.githubSynced ? 'editHighlight' : 'siteOnly');
    editHighlight.focus({ preventScroll: true });
  } catch (error) {
    const detail = language === 'en' ? error.message : '';

    if (currentReading === screen) highlightError.textContent = detail || message('saveFailed');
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
      const previewLanguage = !languageChosen && index === 0 ? entry.defaultPreviewLanguage || language : language;
      const version = readingVersion(entry, item, index, previewLanguage);
      const element = node('span', 'quote', previewText(version, indexHighlights.get(id)));

      if (version.lang) element.lang = version.lang;

      return { element, version };
    });

    if (id) visibleQuotes.set(id, previews);

    card.append(...previews.map(preview => preview.element), node('span', 'source', entryLine(entry)));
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

function renderLanguage() {
  document.documentElement.lang = language;
  document.title = message('title');

  for (const element of document.querySelectorAll('[data-copy]')) element.textContent = message(element.dataset.copy);

  for (const element of document.querySelectorAll('[data-copy-aria]')) {
    element.setAttribute('aria-label', message(element.dataset.copyAria));
  }

  search.placeholder = message(search.dataset.copyPlaceholder);

  for (const button of languageButtons) button.setAttribute('aria-pressed', String(button.dataset.language === language));

  render();
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    language = button.dataset.language;
    languageChosen = true;

    try {
      localStorage.setItem(languageKey, language);
    } catch {
      // A storage restriction does not prevent switching languages.
    }

    renderLanguage();
  });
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
    error.textContent = message('missingQuote');

    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    error.textContent = message('invalidUrl');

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
      ? message('storageFull')
      : message('entryFailed');
  } finally {
    submit.disabled = false;
  }
});

renderLanguage();

loadIndexHighlights();
