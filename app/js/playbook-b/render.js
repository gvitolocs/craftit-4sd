/**
 * The markup of version B (/playbook-b): the opener, the table the tools lie on, five stations, the six
 * cards and the closing questions.
 *
 * Every sentence of the report is read out of data/playbook.json with the page it came from, and every node
 * is built with createElement and textContent, so no word of the handbook can be taken as markup. The objects
 * on the table and in a station are decoration — empty alt, their names standing as text in the list under
 * the table — and each photograph carries its credit as a link to where the project published it.
 *
 * A station carries its title, its objects and — when main.js asks for it — one line of the report, the
 * opening sentence of its first "why" passage in the report's own words; then the five sections of the
 * report, each behind a button of its own that names the section and counts what it holds. Every section is
 * drawn open: the still version of the page is the whole page, and main.js shuts the sections and the cases
 * once it has put the page into motion on a phone. Nothing here animates, fetches or listens beyond those
 * buttons; the only motion the page gives its words is the shared slide-in, which reads the data-slide and
 * data-slide-group attributes set below and runs once main.js has drawn them.
 */

/** The opener's hand-cut paper: three of the five brand shapes, placed by the sheet beside the headline. */
const SHAPES = ['paper', 'burst', 'asterisk'];
const SHAPE_BOX = [300, 304];

/** The drawing box of each object file, from its own viewBox, so the space is held before the SVG arrives. */
const OBJECT_BOX = {
  'platforms-cable': [240, 120],
  'platforms-laptop': [240, 190],
  'platforms-printer': [240, 200],
  'platforms-screen': [200, 160],
  'learning-table': [160, 160],
  'learning-chair': [120, 160],
  'learning-chair-2': [120, 160],
  'learning-notebook': [120, 160],
  'learning-notebook-2': [110, 140],
  'heritage-textile': [132, 120],
  'heritage-swatch': [120, 150],
  'heritage-tool': [168, 56],
  'heritage-thread': [140, 120],
};
const SQUARE = [240, 240];

/** A print lies on the table after these stations (counted from one), from the photo keyed to it. */
const PRINTS = { 2: 'stop-2', 4: 'stop-3', 5: 'stop-4' };

/** A tag reads at a glance, so a case with neither ecosystem nor partner is named by the opening of its own text. */
const LABEL_MAX = 42;

const items = (value) => (Array.isArray(value) ? value.filter((one) => one !== null && one !== undefined) : []);

const words = (value) => String(value ?? '').trim();

const pageOf = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? `p. ${Math.round(n)}` : '';
};

/** One page reads "p. 31", a span of them "pp. 12–31". */
const pagesOf = (value) => {
  const nums = items(Array.isArray(value) ? value : [value]).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!nums.length) return '';
  const low = Math.min(...nums);
  const high = Math.max(...nums);
  return low === high ? `p. ${low}` : `pp. ${low}–${high}`;
};

/**
 * The opening sentence of a passage, in the report's own words. A full stop ends a sentence only where the
 * next word is a capital or the passage ends, so "e.g." and a decimal point never cut one short.
 */
function firstSentence(text) {
  const whole = words(text);
  for (let i = 0; i < whole.length; i++) {
    if (whole[i] !== '.') continue;
    let j = i + 1;
    while (j < whole.length && whole[j] === ' ') j++;
    if (j >= whole.length || /[A-Z]/.test(whole[j])) return whole.slice(0, i + 1).trim();
  }
  return whole;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/* The page's words come in with the site's shared slide-in (js/slide.js), which reads these two
   attributes: a headline is cut at its <br> wraps and each line rises out of its own mask, and every
   other item rises and fades in, a group of siblings at a time. Nothing inside a body a button opens
   carries either, so what a button opens is already on show the moment it opens. */
const mark = (node, kind = '') => {
  node.setAttribute('data-slide', kind);
  return node;
};

const markGroup = (node) => {
  node.setAttribute('data-slide-group', '');
  return node;
};

/** The page a passage was read on, set apart so the sheet can lift it out of the line. */
function pageSpan(parent, page) {
  const label = pageOf(page);
  if (label) parent.append(el('span', 'b-page', label));
  return parent;
}

function objectImg(entry, lazy, index) {
  const src = words(typeof entry === 'string' ? entry : entry?.src);
  if (!src) return null;
  const img = el('img', 'b-obj');
  img.src = src;
  img.alt = '';
  img.setAttribute('draggable', 'false');
  img.setAttribute('data-label', words(typeof entry === 'string' ? '' : entry?.label));
  const [width, height] = OBJECT_BOX[src.split('/').pop().replace(/\.[a-z0-9]+$/i, '')] || SQUARE;
  img.width = width;
  img.height = height;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  /* Which of its stage's tools this is: the sheet times the fall off it, so a tool waits its turn. It is
     an order, never a place — where a tool ends is the place the flex row gives it. */
  if (Number.isInteger(index) && index > 0) img.style.setProperty('--i', String(index));
  return img;
}

function shapeImg(name) {
  const img = el('img', 'b-shape');
  img.src = `assets/brand/shape-${name}.svg`;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.width = SHAPE_BOX[0];
  img.height = SHAPE_BOX[1];
  img.decoding = 'async';
  return img;
}

/** One project photograph with its credit, linked back to where the project posted it. */
function photoFigure(photo, className, lazy) {
  const src = words(photo?.file ?? photo?.src);
  if (!src) return null;

  const img = el('img');
  img.src = src;
  img.alt = words(photo.alt);
  img.decoding = 'async';
  const srcset = words(photo.srcset);
  if (srcset) {
    img.srcset = srcset;
    const sizes = words(photo.sizes);
    if (sizes) img.sizes = sizes;
  }
  const width = Number(photo.width);
  const height = Number(photo.height);
  if (Number.isFinite(width) && width > 0) img.width = width;
  if (Number.isFinite(height) && height > 0) img.height = height;
  if (lazy) img.loading = 'lazy';

  const credit = words(photo.credit) || 'CRAFT-IT4SD';
  const url = words(photo.sourceUrl);
  const caption = el('figcaption');
  if (url) {
    const link = el('a', '', `Photo: ${credit}`);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    caption.append(link);
  } else {
    caption.textContent = `Photo: ${credit}`;
  }

  const figure = el('figure', className);
  figure.append(img, caption);
  return figure;
}

function opener(meta, photos) {
  const text = markGroup(el('div', 'b-open-text'));
  text.append(mark(el('h1', 'b-title', 'The workbench'), 'title'));
  if (words(meta.message)) text.append(mark(el('p', 'b-message', words(meta.message))));

  /* The shapes stand in a column of their own beside the headline, so they never lie on the photograph
     below or on the words beside them. Below 1300 px the sheet leaves that column out. */
  const shapes = el('div', 'b-open-shapes');
  for (const name of SHAPES) shapes.append(shapeImg(name));

  const top = el('div', 'b-open-top');
  top.append(text, shapes);

  const head = el('header', 'b-open');
  head.append(top);
  const photo = photoFigure(photos?.opener ?? photos?.['stop-1'], 'b-photo b-photo--open', false);
  if (photo) head.append(photo);
  return head;
}

function tableSection(list) {
  const section = markGroup(el('section', 'b-table'));
  section.id = 'table';
  section.append(mark(el('h2', 'b-h', 'On the table'), 'title'));

  const stage = el('div', 'b-table-stage');
  const names = el('ul', 'b-table-list');
  let on = 0;
  for (const entry of items(list)) {
    const img = objectImg(entry, true, on);
    if (!img) continue;
    stage.append(img);
    on += 1;
    const label = words(typeof entry === 'string' ? '' : entry?.label);
    if (label) names.append(el('li', '', label));
  }
  if (!stage.childElementCount) return section;
  stage.setAttribute('aria-label', 'Drag them. Let go and each one glides back to its place.');
  section.append(stage, mark(names));
  return section;
}

/**
 * One section of the report behind a button of its own: the button carries the label and the count of what
 * it holds, the body keeps every word of it in the DOM and opens in place. The button is a `.b-sec`, never
 * a `.b-tag`, so the two kinds of control stay apart. The button is what the slide-in brings in and the
 * body behind it is not, so a section a phone shut is already on show the moment its button opens it.
 */
function group(key, kind, label, count, body) {
  const section = el('section', `b-${kind}`);
  const button = mark(el('button', `b-sec b-sec--${kind}`));
  button.type = 'button';
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-controls', `sec-${key}-${kind}`);
  button.append(el('span', 'b-sec-t', label));
  if (count > 0) button.append(el('span', 'b-sec-n', `(${count})`));

  const held = el('div', 'b-sec-body');
  held.id = `sec-${key}-${kind}`;
  held.append(body);

  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    held.hidden = !open;
  });

  section.append(button, held);
  return section;
}

function whyGroup(key, list) {
  const rows = items(list).filter((row) => words(row?.text));
  if (!rows.length) return null;
  const held = el('div');
  for (const row of rows) held.append(pageSpan(el('p', '', words(row.text)), row.page));
  return group(key, 'why', 'Why it matters', rows.length, held);
}

function caseLabel(item) {
  const where = [words(item?.ecosystem), words(item?.partner)].filter(Boolean).join(' · ');
  if (where) return where;
  const text = words(item?.text);
  if (text.length <= LABEL_MAX) return text;
  const head = text.slice(0, LABEL_MAX);
  const cut = head.lastIndexOf(' ');
  return `${cut > 20 ? head.slice(0, cut) : head}…`;
}

function didGroup(key, list) {
  const rows = items(list).filter((row) => words(row?.text));
  if (!rows.length) return null;

  const tags = el('ul', 'b-tags');
  rows.forEach((row, index) => {
    const button = el('button', 'b-tag', caseLabel(row));
    button.type = 'button';
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-controls', `case-${key}-${index + 1}`);

    const body = el('div', 'b-case-body');
    body.id = `case-${key}-${index + 1}`;
    body.append(el('p', '', words(row.text)));
    pageSpan(body, row.page);

    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      body.hidden = !open;
    });

    const note = el('li', 'b-case');
    note.append(button, body);
    tags.append(note);
  });
  return group(key, 'did', 'What CRAFT-IT4SD did', rows.length, tags);
}

function transferGroup(key, list) {
  const rows = items(list).filter((row) => words(row?.text));
  if (!rows.length) return null;
  const sheets = el('ul');
  for (const row of rows) {
    const li = el('li', 'b-sheet');
    li.append(el('p', '', words(row.text)));
    pageSpan(li, row.page);
    sheets.append(li);
  }
  return group(key, 'transfer', 'What transfers', rows.length, sheets);
}

function stepsGroup(key, list) {
  const rows = items(list).filter((row) => words(row?.text));
  if (!rows.length) return null;
  const notes = el('ol');
  rows.forEach((row, index) => {
    const li = el('li', 'b-note');
    const num = el('span', 'b-note-num', String(index + 1));
    num.setAttribute('aria-hidden', 'true');
    li.append(num, el('p', '', words(row.text)));
    pageSpan(li, row.page);
    notes.append(li);
  });
  return group(key, 'steps', 'How to replicate', rows.length, notes);
}

function resourcesGroup(key, list) {
  const rows = items(list).filter((row) => words(row.title));
  if (!rows.length) return null;
  const held = el('ul');
  for (const row of rows) {
    const li = el('li');
    li.append(el('span', 'b-res-title', words(row.title)));
    const meta = [words(row.type), pageOf(row.page)].filter(Boolean).join(' · ');
    if (meta) li.append(el('span', 'b-res-meta', meta));
    held.append(li);
  }
  return group(key, 'res', 'Resources', rows.length, held);
}

function stationSection(strand, objects, index, withLine) {
  const key = words(strand?.toolArea?.id) || `strand-${index + 1}`;
  const chapter = strand?.chapter || {};

  const head = markGroup(el('div', 'b-station-head'));
  const name = words(strand?.toolArea?.name);
  if (name) head.append(mark(el('p', 'b-kicker', name)));
  const title = mark(el('h2', 'b-h', words(chapter.title)), 'title');
  if (title.textContent) {
    title.id = `h-station-${key}`;
    head.append(title);
  }
  const chapterLine = [Number(chapter.number) > 0 ? `Chapter ${chapter.number}` : '', pagesOf(chapter.pages)]
    .filter(Boolean)
    .join(' · ');
  if (chapterLine) head.append(mark(el('p', 'b-chap', chapterLine)));

  /* The one line a phone keeps open: the opening sentence of the first "why" passage, the report's own.
     It is drawn only where the page may shut that section away, so the still version never says it twice. */
  if (withLine) {
    const lede = firstSentence(items(strand?.why)[0]?.text);
    if (lede) head.append(mark(el('p', 'b-lede', lede)));
  }

  const stage = el('div', 'b-stage');
  stage.setAttribute('aria-hidden', 'true');
  let stood = 0;
  for (const entry of items(objects[key])) {
    const img = objectImg(entry, true, stood);
    if (!img) continue;
    stage.append(img);
    stood += 1;
  }
  if (stage.childElementCount) head.append(stage);

  const body = markGroup(el('div', 'b-station-body'));
  body.append(
    ...[
      whyGroup(key, strand?.why),
      didGroup(key, strand?.cases),
      transferGroup(key, strand?.transfers),
      stepsGroup(key, strand?.replicate),
      resourcesGroup(key, strand?.resources),
    ].filter(Boolean),
  );

  const section = el('section', `b-station band band--${key}`);
  section.id = `station-${key}`;
  section.dataset.strand = key;
  if (title.id) section.setAttribute('aria-labelledby', title.id);
  section.append(head, body);
  return section;
}

function cardsSection(list) {
  const section = el('section', 'b-cards band');
  section.id = 'cards';
  section.append(
    mark(el('p', 'b-kicker', 'From the pilot ecosystems')),
    mark(el('h2', 'b-h', 'What the pilot exercise showed'), 'title'),
  );
  const rows = items(list).filter((card) => words(card?.title) || words(card?.found) || words(card?.act));
  if (!rows.length) return section;
  const held = markGroup(el('ul'));
  for (const card of rows) {
    const li = mark(el('li', 'b-card'));
    if (words(card.title)) li.append(el('h3', '', words(card.title)));
    if (words(card.found)) li.append(el('p', 'b-card-found', words(card.found)));
    if (words(card.act)) li.append(el('p', 'b-card-act', words(card.act)));
    held.append(li);
  }
  section.append(held);
  return section;
}

function closeSection(questions) {
  const section = el('section', 'b-close band');
  section.id = 'close';
  section.append(
    mark(el('p', 'b-kicker', 'Before you leave the table')),
    mark(el('h2', 'b-h', 'Two questions'), 'title'),
  );
  const rows = items(questions).map((row) => words(typeof row === 'string' ? row : row?.text)).filter(Boolean);
  if (!rows.length) return section;
  const held = markGroup(el('ol', 'b-questions'));
  for (const row of rows) {
    const ask = mark(el('li'));
    ask.append(el('p', '', row));
    held.append(ask);
  }
  section.append(held);
  return section;
}

/**
 * Build the page into `root` (main#pb), replacing what it held. `data` is playbook.json, `photos` is
 * playbook-photos.json, `content` is {CARDS, QUESTIONS, OBJECTS} from ./content.js and, when the page will
 * run in motion, `line: true` — which asks for the chapter's one line beside its title, the only words a
 * shut section leaves behind. A part with no data behind it leaves its block out rather than showing an
 * empty one.
 */
export function render(root, data, photos, content) {
  if (!root || typeof root.replaceChildren !== 'function') return;
  const objects = (content && content.OBJECTS) || {};
  const withLine = Boolean(content && content.line);
  const nodes = [opener((data && data.meta) || {}, photos), tableSection(objects.table)];

  items(data && data.strands).forEach((strand, index) => {
    nodes.push(stationSection(strand, objects, index, withLine));
    const print = photoFigure(photos && photos[PRINTS[index + 1]], 'b-print', true);
    if (print) nodes.push(print);
  });

  nodes.push(cardsSection(content && content.CARDS), closeSection(content && content.QUESTIONS));
  root.replaceChildren(...nodes.filter(Boolean));
}