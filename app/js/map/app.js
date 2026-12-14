/**
 * The ecosystem map (map.html): the two list groups, the patches stitched onto the map, the threads a switched-on
 * strand draws, one selection the row and the patch share, and the six strand filters.
 *
 * Everything here is built from app/data/ecosystems.json and app/data/strands.json, which the page fetches from the
 * site root as /data/ecosystems.json and /data/strands.json. The only other request is the outline file, read from
 * the #land path's data-outline attribute: a file that is not there leaves the frame empty linen and asks for nothing
 * else. No value is guessed. A field the data does not carry is left out of the markup, and an entry with no
 * coordinate gets no patch but keeps its row. Text only ever goes in through textContent, so nothing from the data is
 * parsed as HTML, and an <a> is written only for a plain http(s) pageUrl.
 *
 * The list is the complete record and the map is a picture of it — the whole SVG is aria-hidden — so everything the
 * page states is readable from the list and the card without the map.
 *
 * Motion lives in two sibling modules and this file never reaches for GSAP or Rough.js itself:
 *   ./opening.js       playOpening(elements), skip()
 *   ./threads-draw.js  drawThreads({ layer, paths, strand }), reducedStill({ layer, paths }), tautPlace({ layer, placeId, threads })
 * The contracts are those modules'; the calls below are the only places this file uses them.
 *
 * Markup this file writes (map.html owns the rest):
 *   #chips             > button.chip[data-strand][aria-pressed]     (--strand-color, the chip's word for the strand)
 *   #pilot-list        > li > button.eco-row[aria-pressed]          > span.eco-name (the city and country in capitals),
 *                                                                   span.eco-org (the region and the organisation)
 *   #replication-list  the same rows, under the other heading
 *   #patch-layer       > g.patch-group[data-id][aria-pressed]       (--strand-color; display:none while filtered out)
 *                        > rect.patch.pilot | circle.patch.replication, path.stitch, text.patch-label, rect.patch-hit
 *   #thread-layer      > path.thread[--thread-color], one per thread of a switched-on strand; cleared and redrawn on
 *                        every chip press
 *   #land              the d of the outline file's paths, joined; empty when that file is missing
 *   #eco-card          > div.eco-card-head > h3.eco-card-title, div.eco-card-body > p.eco-card-place, p.eco-card-lead,
 *                        ul.eco-card-strands > li[--strand-color], p.eco-card-share (one per line: "Can share: …",
 *                        "Wants to learn: …") with button.eco-card-place, p.eco-card-desc, a.eco-card-link, and last
 *                        of all button.eco-card-close
 *   #map-wrap          > button.skip-opening, while this visit has not yet seen or skipped the opening
 *
 * The card on a phone (CF-C099): at a phone's width (SHEET_PX and under) or on a phone held sideways a chosen place
 * opens it as a sheet from the bottom of the screen — fixed, at most half the window so the map stays above it, its
 * name and its Close pinned across the top with the profile scrolling under them and the focus on the Close — which is
 * what .eco-card--sheet hangs on in css/map.css. The head and the body are display: contents everywhere else, so off
 * the phone the card is the flat tile in the column it has always been and carries no Close of its own.
 */

import { project } from './project.js';
import { motionOff } from '../motion.js';
import { placeLine, subLine } from './legend.js';
import { threadsFor, threadsForPlace, threadPath } from './threads.js';
import { drawThreads, reducedStill, tautPlace } from './threads-draw.js';
import { playOpening, skip } from './opening.js';

const ECOSYSTEMS_URL = '/data/ecosystems.json';
const STRANDS_URL = '/data/strands.json';

/** What a cleared card says when map.html wrote nothing there itself. */
const CARD_HINT = 'Select an ecosystem to see its details.';

/** The opening plays once per visit: sessionStorage, which a reload keeps and a new session does not. */
const OPENING_KEY = 'craftit.map.opening.v1';

/** The patch's own size across and the pointer target around it, in the 1000 x 800 box the map is drawn in. */
const PATCH = 22;
const HIT = 46;

/** How far the stitch line sits outside the patch. */
const STITCH = 5;

/* The phone's sheet (CF-C099): below this width, or on a phone held sideways — wider than SHEET_PX and no taller than
   a thumb's reach — a chosen place opens the card as a sheet from the bottom of the screen rather than filling the
   column. The query is the one css/map.css draws the sheet on, so the two never disagree. */
const SHEET_PX = 760;
const SHEET_SHORT = 520;

/* ------------------------------------------------------------------ */
/* Pure helpers (no DOM)                                              */
/* ------------------------------------------------------------------ */

const text = (value) => String(value ?? '').trim();

/** A coordinate the data holds as a number, or as a string that is one; null when there is none. */
function coord(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && text(value) !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Where the entry stands on the map, or null when it has no position and so gets no patch. */
export function positionOf(entry) {
  const lat = coord(entry?.lat);
  const lon = coord(entry?.lon);
  return lat === null || lon === null ? null : { lat, lon };
}

/** A line from the parts that are there: "Name, City, Country" with the empty ones skipped. */
function joinLine(...parts) {
  return parts.map(text).filter(Boolean).join(', ');
}

/** The card's place line: city and country. */
export function placeText(entry) {
  return joinLine(entry?.city, entry?.country);
}

/** The word a chip uses for a strand: its short name, the full one, then its id. */
export function strandLabel(strand) {
  if (!strand) return '';
  return text(strand.short) || text(strand.name) || text(strand.id);
}

/** An entry's id as a clean string. */
const idOf = (entry) => text(entry?.id);

/** The strand keys one of the entry's list fields holds, as clean strings. */
function keysOf(entry, field) {
  const list = Array.isArray(entry?.[field]) ? entry[field] : [];
  return list.map(text).filter(Boolean);
}

/** The entry's strand keys. */
const strandKeys = (entry) => keysOf(entry, 'strands');

/** The first of the entry's strands that strands.json knows about; null when it knows none of them. */
export function firstKnownStrand(entry, strandsById) {
  return strandKeys(entry).map((key) => strandsById.get(key)).find(Boolean) || null;
}

/** On with no chip, or the entry in at least one of the switched-on strands. */
export function matchesStrands(entry, selected) {
  if (!selected || selected.size === 0) return true;
  return strandKeys(entry).some((key) => selected.has(key));
}

/** A pageUrl only becomes a link when it is a plain http(s) one; anything else reads as no link. */
export function linkUrl(pageUrl) {
  const url = text(pageUrl);
  return /^https?:\/\/\S+$/i.test(url) ? url : '';
}

/* ------------------------------------------------------------------ */
/* The map's own geometry                                             */
/* ------------------------------------------------------------------ */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** An SVG element in its namespace, its attributes set by name — never markup, so no data is parsed as HTML. */
function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== null && value !== undefined) node.setAttribute(name, String(value));
  }
  return node;
}

const one = (n) => Number(n).toFixed(1);

/** The closed line the stitch runs along: the square's outline for a pilot, a circle's for a replication ecosystem. */
function stitchAround(pilot, x, y, radius) {
  const r = one(radius);
  if (pilot) {
    const left = one(x - radius);
    const top = one(y - radius);
    return `M${left} ${top}H${one(x + radius)}V${one(y + radius)}H${left}Z`;
  }
  const across = one(radius * 2);
  return `M${one(x - radius)} ${one(y)}a${r} ${r} 0 1 1 ${across} 0a${r} ${r} 0 1 1 ${one(-radius * 2)} 0`;
}

/**
 * One place on the map: a patch — square for a pilot, round for a replication ecosystem — the stitch around it, its
 * marker, and the rect that catches the pointer. The position comes from project() and the colour from the strand,
 * written into --strand-color on the group so css/map-materials.css can pick up either.
 */
function buildPatch(entry, strandsById) {
  const at = positionOf(entry);
  if (!at) return null;

  const { x, y } = project(at.lon, at.lat);
  const pilot = text(entry.group) === 'pilot';
  const half = PATCH / 2;
  const group = svgEl('g', { class: 'patch-group', 'data-id': idOf(entry), 'aria-pressed': 'false' });
  const strand = firstKnownStrand(entry, strandsById);
  if (strand?.color) group.style.setProperty('--strand-color', text(strand.color));

  group.appendChild(
    pilot
      ? svgEl('rect', { class: 'patch pilot', x: one(x - half), y: one(y - half), width: PATCH, height: PATCH })
      : svgEl('circle', { class: 'patch replication', cx: one(x), cy: one(y), r: one(half) }),
  );
  group.appendChild(svgEl('path', { class: 'stitch', d: stitchAround(pilot, x, y, half + STITCH) }));

  const label = svgEl('text', { class: 'patch-label', x: one(x), y: one(y), 'text-anchor': 'middle', dy: '0.35em' });
  label.textContent = text(entry.marker);
  group.appendChild(label);

  group.appendChild(
    svgEl('rect', {
      class: 'patch-hit',
      x: one(x - HIT / 2),
      y: one(y - HIT / 2),
      width: HIT,
      height: HIT,
      fill: 'none',
      'pointer-events': 'all',
    }),
  );

  return group;
}

/** The outline into #land's d. A file that is not there, or holds no path, leaves the d empty: no broken image. */
async function loadOutline(land) {
  const url = land.getAttribute('data-outline');
  if (!url) return;
  let source = '';
  try {
    const res = await fetch(url);
    if (res.ok) source = await res.text();
  } catch {
    /* the outline is not there: the frame stays empty linen, which is what the shell plans for */
  }
  if (!source) return;
  const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
  const d = Array.from(parsed.querySelectorAll('path'), (node) => node.getAttribute('d'))
    .filter(Boolean)
    .join(' ');
  if (d) land.setAttribute('d', d);
}

/* ------------------------------------------------------------------ */
/* DOM                                                                */
/* ------------------------------------------------------------------ */

async function loadJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

/** An element with a class and, when it has any, its words — as text, never as markup. */
function el(tag, className, words = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (words) node.textContent = words;
  return node;
}

function buildChips(group, strands, onToggle) {
  strands.forEach((strand) => {
    const id = text(strand.id);
    const chip = el('button', 'chip', strandLabel(strand));
    chip.type = 'button';
    chip.dataset.strand = id;
    chip.setAttribute('aria-pressed', 'false');
    if (strand.color) chip.style.setProperty('--strand-color', text(strand.color));
    chip.addEventListener('click', () => onToggle(id, chip));
    group.appendChild(chip);
  });
}

/**
 * The card's two sentences. "Can share: …" names the strands the place offers and, after each, the places that take
 * it; "Wants to learn: …" names what it wants and the places that offer it. Every word is the data's own — a strand's
 * short name, a place's name — and every place is a button that selects it. A strand with no other place on the far
 * end leaves its part of the sentence out, and a place with nothing to share or to learn gets no sentence at all.
 */
function fillShare(card, entry, entries, strandsById, names, onPlace) {
  const touching = threadsForPlace(entries, idOf(entry));
  const lines = [
    { words: 'Can share: ', keys: keysOf(entry, 'offers'), direction: 'out' },
    { words: 'Wants to learn: ', keys: keysOf(entry, 'wants'), direction: 'in' },
  ];

  lines.forEach((line) => {
    const parts = [];
    line.keys.forEach((key) => {
      const places = touching.filter((t) => t.strand === key && t.direction === line.direction).map((t) => t.other);
      if (!places.length) return;
      const part = el('span', 'eco-card-share-group');
      const strand = strandsById.get(key);
      const word = el('span', 'eco-card-share-strand', strandLabel(strand));
      if (strand?.color) word.style.setProperty('--strand-color', text(strand.color));
      part.appendChild(word);
      part.appendChild(document.createTextNode(': '));
      places.forEach((id, i) => {
        if (i) part.appendChild(document.createTextNode(', '));
        const place = el('button', 'eco-card-place', names.get(text(id)));
        place.type = 'button';
        place.addEventListener('click', () => onPlace(text(id)));
        part.appendChild(place);
      });
      parts.push(part);
    });
    if (!parts.length) return;
    const sentence = el('p', 'eco-card-share');
    sentence.appendChild(el('span', 'eco-card-share-lead', line.words));
    parts.forEach((part, i) => {
      if (i) sentence.appendChild(document.createTextNode('; '));
      sentence.appendChild(part);
    });
    card.appendChild(sentence);
  });
}

/** The card, filled with what this entry says. Fields the data leaves empty are simply not written. */
function fillCard(card, entry, strandsById, entries, names, onPlace, onClose) {
  const title = text(entry?.name);
  const place = placeText(entry);
  const lead = text(entry?.lead);
  const description = text(entry?.description);
  const url = linkUrl(entry?.pageUrl);
  const known = strandKeys(entry)
    .map((key) => strandsById.get(key))
    .filter(Boolean);

  card.textContent = '';

  /* The head holds the name, the body the profile and the Close stands last of all. Off the phone the two boxes are
     display: contents (map.css), so the card is the flat column of blocks it has always been; on it they are the
     sheet's two rooms, the name and the Close pinned across the top and the profile scrolling under them. */
  const head = el('div', 'eco-card-head');
  const body = el('div', 'eco-card-body');
  card.appendChild(head);
  card.appendChild(body);

  if (title) head.appendChild(el('h3', 'eco-card-title', title));
  if (place) body.appendChild(el('p', 'eco-card-place', place));
  if (lead) body.appendChild(el('p', 'eco-card-lead', lead));
  if (known.length) {
    const list = el('ul', 'eco-card-strands');
    known.forEach((strand) => {
      const item = el('li', '', strandLabel(strand));
      if (strand.color) item.style.setProperty('--strand-color', text(strand.color));
      list.appendChild(item);
    });
    body.appendChild(list);
  }
  fillShare(body, entry, entries, strandsById, names, onPlace);
  if (description) body.appendChild(el('p', 'eco-card-desc', description));
  if (url) {
    const link = el('a', 'eco-card-link', 'Read on craft-it4sd.eu');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    body.appendChild(link);
  }

  const close = el('button', 'eco-card-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', onClose);
  card.appendChild(close);
}

/** Whether this visit has already seen the opening. Storage may be blocked; then the opening plays, as on a first visit. */
function openingPlayed() {
  try {
    return window.sessionStorage.getItem(OPENING_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpeningPlayed() {
  try {
    window.sessionStorage.setItem(OPENING_KEY, '1');
  } catch {
    /* nothing stored: this visit plays it and so does the next one */
  }
}

/* ------------------------------------------------------------------ */
/* The page                                                           */
/* ------------------------------------------------------------------ */

export async function init() {
  const chips = document.getElementById('chips');
  const list = document.getElementById('eco-list');
  const card = document.getElementById('eco-card');
  const mapWrap = document.getElementById('map-wrap');
  const mapSvg = document.getElementById('map-svg');
  const sea = document.getElementById('sea');
  const land = document.getElementById('land');
  const needle = document.getElementById('needle');
  const threadLayer = document.getElementById('thread-layer');
  const patchLayer = document.getElementById('patch-layer');

  const [strandList, entries] = await Promise.all([loadJSON(STRANDS_URL), loadJSON(ECOSYSTEMS_URL)]);
  const strands = Array.isArray(strandList) ? strandList : [];
  const rows = Array.isArray(entries) ? entries : [];
  const strandsById = new Map(strands.map((strand) => [text(strand.id), strand]));
  const names = new Map(rows.map((entry) => [idOf(entry), text(entry.name)]));
  /** Where each place's thread lands, projected once into the 1000 x 800 box; null when the data gives no point. */
  const points = new Map(
    rows.map((entry) => {
      const at = positionOf(entry);
      return [idOf(entry), at ? project(at.lon, at.lat) : null];
    }),
  );
  /** The two list groups, each found by the data-group attribute map.html writes on it. */
  const lists = new Map(Array.from(list.querySelectorAll('ul[data-group]'), (node) => [text(node.dataset.group), node]));
  const still = motionOff();

  /** One entry and its places on the page: the li, its row, and its patch when it has a coordinate. */
  const items = [];
  const selected = new Set();
  let chosen = null;

  /** What map.html wrote in the card before the first selection; a cleared card goes back to it. */
  const placeholder = Array.from(card.children, (node) => node.cloneNode(true));

  /** The card as it reads with nothing selected. */
  function showCleared() {
    card.textContent = '';
    if (!placeholder.length) card.appendChild(el('p', 'eco-card-hint', CARD_HINT));
    else placeholder.forEach((node) => card.appendChild(node.cloneNode(true)));
  }

  const setPressed = (item, on) => {
    item.row.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (item.patch) item.patch.setAttribute('aria-pressed', on ? 'true' : 'false');
  };

  /**
   * Whether the window is a phone's, where a chosen place opens the card as a sheet rather than filling the column:
   * a phone's width, or a phone held sideways, which is wider than SHEET_PX and no taller than a thumb's reach. The
   * query is the one css/map.css draws the sheet on, so the two never disagree.
   */
  function sheetMode() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    try {
      return (
        window.matchMedia(`(max-width: ${SHEET_PX}px)`).matches ||
        (window.matchMedia('(pointer: coarse)').matches && window.innerHeight <= SHEET_SHORT)
      );
    } catch {
      return false;
    }
  }

  /* The sheet, once it has opened: what had the focus before it, and whether it is up now. */
  let sheetOpen = false;
  let sheetFrom = null;

  /**
   * The card as a sheet on a phone, and only while a place is chosen: with nothing chosen it stays in the column, so
   * the page is never covered. Opening it puts the focus on its own Close button, which the sheet sets at its top, and
   * closing gives the focus back to whatever opened it.
   */
  function syncSheet() {
    const open = sheetMode() && !!chosen;
    card.classList.toggle('eco-card--sheet', open);
    if (!open) {
      if (!sheetOpen) return;
      sheetOpen = false;
      const back = sheetFrom;
      sheetFrom = null;
      if (back && back.isConnected && typeof back.focus === 'function') back.focus({ preventScroll: true });
      return;
    }
    if (!sheetOpen) {
      sheetOpen = true;
      sheetFrom = document.activeElement;
    }
    // A re-fill writes a new Close button over the old one, so the focus goes back to it rather than to the page.
    const close = card.querySelector('.eco-card-close');
    if (close) close.focus({ preventScroll: true });
  }

  /* A gesture begun on the sheet is the sheet's own (CF-C099, tightened by CF-R404): it scrolls the profile and never
     drags the map or carries the page behind it away. The touch and the pointer are only stopped from travelling and
     the listeners stay passive, so the scroll the sheet owes its own body is the browser's and not a handler's and a
     swipe inside .eco-card-body is still the smooth native pan it has always been; the pinned name and the Close carry
     touch-action: none of their own in map.css, so a drag begun on them is not a drag on the page. The wheel is the one
     gesture that can be handed on without a handler's help, so it is stopped twice over: it never travels, and it is
     cancelled outright wherever the sheet has no scroll of its own to spend it on — on the name and the Close, which
     are pinned and never move, on the sheet's own room around them, or in the profile once it has run out at the end it
     is running towards. */
  const keepSheet = (event) => {
    if (!sheetOpen) return;
    event.stopPropagation();
    if (event.type !== 'wheel') return;
    const body = card.querySelector('.eco-card-body');
    const room = body ? body.scrollHeight - body.clientHeight : 0;
    const up = event.deltaY < 0;
    const spent = !body || !body.contains(event.target) || room <= 0 || (up ? body.scrollTop <= 0 : body.scrollTop >= room - 1);
    if (spent) event.preventDefault();
  };
  for (const type of ['touchstart', 'touchmove', 'pointerdown', 'pointermove', 'wheel']) {
    card.addEventListener(type, keepSheet, { passive: type !== 'wheel' });
  }

  // One selection for a patch and its row: Enter and Space reach here through the row button's own click.
  function select(item) {
    if (!item || item === chosen) return; // the same one again keeps it selected
    if (chosen) setPressed(chosen, false);
    chosen = item;
    setPressed(item, true);
    if (item.patch) tautPlace(item.patch);
    fillCard(card, item.entry, strandsById, entries, names, selectById, clear);
    syncSheet();
  }

  function clear() {
    if (!chosen) return;
    setPressed(chosen, false);
    chosen = null;
    showCleared();
    syncSheet(); // the sheet comes down and hands the focus back to what opened it
  }

  // With no chip on every entry shows; with chips on, the entries in at least one of them. The row leaves the list
  // behind by its attribute; the patch leaves the map by its style, since an SVG group has no hidden attribute.
  function applyFilters() {
    items.forEach((item) => {
      const hidden = !matchesStrands(item.entry, selected);
      item.li.hidden = hidden;
      item.row.hidden = hidden;
      if (item.patch) item.patch.style.display = hidden ? 'none' : '';
    });
  }

  /**
   * The threads of the switched-on strands, in each strand's own colour. With no chip on there are none. threadsFor
   * names the place pairs and the path between each pair is cut here, because drawThreads sews the path elements it is
   * handed and invents no geometry. The colour goes into --thread-color, which is the hook css/map-materials.css
   * reads on .thread.
   */
  function redrawThreads() {
    threadLayer.textContent = '';
    if (!selected.size) return;
    selected.forEach((key) => {
      const strand = strandsById.get(key);
      const color = strand?.color ? text(strand.color) : '';
      const paths = [];
      for (const thread of threadsFor(entries, key)) {
        const from = points.get(thread.from);
        const to = points.get(thread.to);
        if (!from || !to) continue;
        const path = svgEl('path', { class: 'thread', d: threadPath(from, to) });
        if (color) path.style.setProperty('--thread-color', color);
        threadLayer.appendChild(path);
        paths.push(path);
      }
      if (!paths.length) return;
      if (still) reducedStill({ layer: threadLayer, paths });
      else drawThreads({ layer: threadLayer, paths, strand: key });
    });
  }

  function toggleStrand(id, chip) {
    const on = !selected.has(id);
    if (on) selected.add(id);
    else selected.delete(id);
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    applyFilters();
    redrawThreads();
  }

  rows.forEach((entry) => {
    const into = lists.get(text(entry.group));
    if (!into) return; // map.html holds no list for a group the data does not name

    const item = { entry, li: null, row: null, patch: null };
    items.push(item);

    const li = el('li');
    const row = el('button', 'eco-row');
    row.dataset.id = idOf(entry);
    row.type = 'button';
    row.appendChild(el('span', 'eco-name', placeLine(entry)));
    const under = subLine(entry);
    if (under) row.appendChild(el('span', 'eco-org', under));
    row.setAttribute('aria-pressed', 'false');
    row.addEventListener('click', () => select(item));
    li.appendChild(row);
    into.appendChild(li);
    item.li = li;
    item.row = row;

    item.patch = buildPatch(entry, strandsById);
    if (item.patch) {
      item.patch.addEventListener('click', () => select(item));
      patchLayer.appendChild(item.patch);
    }
  });

  const byId = new Map(items.map((item) => [idOf(item.entry), item]));
  /** A place the card names by its id: the data only ever names one of these nine. */
  const selectById = (id) => select(byId.get(text(id)));

  buildChips(chips, strands, toggleStrand);

  // The outline lands before the opening, which draws this very path.
  await loadOutline(land);

  // Once per visit, and never under reduced motion, where the map is simply there and there is nothing to skip.
  if (!still && !openingPlayed()) {
    markOpeningPlayed();
    playOpening({
      svg: mapSvg,
      sea,
      land,
      needle,
      threadLayer,
      patchLayer,
      patches: items.map((item) => item.patch).filter(Boolean),
    });
    const skipButton = el('button', 'skip-opening', 'Skip the opening');
    skipButton.type = 'button';
    skipButton.addEventListener('click', () => {
      skip();
      skipButton.remove();
    });
    mapWrap.appendChild(skipButton);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') clear();
  });
}

/** The map page runs this on load; a page without the elements it writes into — or Node — gets nothing but the helpers. */
export function startMap() {
  const needed = [
    'chips',
    'eco-list',
    'pilot-list',
    'replication-list',
    'eco-card',
    'map-wrap',
    'map-svg',
    'sea',
    'land',
    'needle',
    'thread-layer',
    'patch-layer',
  ];
  if (typeof document === 'undefined' || needed.some((id) => !document.getElementById(id))) return Promise.resolve();
  return init().catch((err) => {
    const list = document.getElementById('eco-list');
    list.textContent = '';
    const note = document.createElement('p');
    note.textContent = 'Could not load the ecosystems: ' + text(err?.message || err);
    list.appendChild(note);
    console.error(err);
  });
}

if (typeof window !== 'undefined') void startMap();