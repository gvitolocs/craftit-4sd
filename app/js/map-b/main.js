/**
 * Version B of the map (/map-b, Change CF-C074): the page round the globe — six strand chips, the nine places in
 * two groups, one card, and the threads the globe sews.
 *
 * The data is app/data/ecosystems.json and app/data/strands.json, fetched from the site root as /data/ecosystems.json
 * and /data/strands.json. Nothing is invented: a field the data leaves empty is left out of the markup, and every
 * word from it goes into the DOM through textContent, so nothing is ever read as HTML.
 *
 * The globe and its still picture speak one contract (./globe.js, ./still.js): createGlobe(...) || createStill(...),
 * the second showing #globe-note. The box #globe names itself with an aria-label — what the ball is, in the word *ball*
 * rather than in the name the file keeps, and that it takes a drag when it does — the words that used to stand under it
 * being gone (CF-R300, the wording CF-R317). It is handed the places, the strand
 * index and the land (./land.js), and answers to setThreads([{from, to, strand}], { focus }) for what is sewn and
 * select(placeIdOrNull) for what is chosen. A patch pick comes back through onPick(placeId).
 *
 * Threads: with no chip pressed, every strand's threads; with chips pressed, only theirs. With a place chosen, the
 * threads that touch it, still under the pressed chips. A chip or a place picking them out is the `focus` they are drawn
 * for, which the still picture wears thicker and dims the patches none of them reach for; the ball's threads are
 * globe.gl's arcs, one width throughout and running for ever, so nothing here thins them or stops them. The page asks
 * for its threads once, at the end of init; when they come onto the ball is the ball's own opening (CF-R326), which
 * sews the places on one by one and then the links, and cuts itself short for any click that arrives during it.
 *
 * The list (CF-R355): every row is led by the city and the country the place stands in — the same words the map wears
 * beside its patch — with the region the data calls it and the organisation that runs it as the small line under it,
 * and no country said twice.
 *
 * The card: at a phone's width (SHEET_PX and under) or on a phone held sideways a chosen place opens it as a sheet
 * from the bottom of the screen — fixed, at most half the window so the ball stays above it, its name and its Close
 * pinned across the top with the profile scrolling under them and the focus on the Close — which is what
 * .eco-card--sheet hangs on in map-b.css. With nothing chosen the card stays in the column, so the page is never
 * covered. Above that the layout is the one map-b.css has always drawn: the head and the body are display: contents
 * there, so the card is the flat column of blocks it has always been.
 *
 * Markup this file writes (map-b.html owns the rest, map-b.css styles all of it):
 *   #chips    > button.chip[data-strand][aria-pressed][data-slide]         (--strand-color)
 *   #eco-list > section.eco-group[data-slide-group] > h2.eco-group-title[data-slide] + ul > li
 *                 > button.eco-row[data-target][aria-pressed][data-slide]
 *                     > span.eco-marker.eco-marker--pilot|--replication
 *                     > span.eco-row-name, span.eco-row-org (the second only when there is anything to say)
 *   #eco-card > p.eco-card-hint
 *             | div.eco-card-head > h3.eco-card-title,
 *               div.eco-card-body > p.eco-card-org, ul.eco-card-strands > li, p.eco-card-desc,
 *               div.eco-card-fact--share and div.eco-card-fact--wants (each an h4 and a p),
 *               ul.eco-card-links > li > button.eco-link[data-target], p.eco-card-note,
 *               button.eco-card-close
 *
 * Entrance motion is the shared slide (../slide.js with css/slide.css) for every word on the page, and window.gsap is
 * left with the paper shapes alone. Both are skipped when motion is off, and a GSAP that never runs leaves the shapes
 * exactly as the CSS draws it:
 *   .mb-hero     the headline slides up line by line out of its own line, the kicker and the tagline rise 24 px and
 *                fade in — the slide's own, begun at load, never waiting for the ball. The shapes fly in turned.
 *   #chips,      the chips, the list and its rows are written here, so initSlide() is called again once they are built
 *   #eco-list    and each of them rises 24 px and fades in, once, as it comes into view.
 *   ScrollTrigger each shape drifts with the scroll by its own data-speed while the hero goes past.
 *   #eco-card    the contents slide in on every open.
 */

import { motionOff } from '../motion.js';
import { initSlide } from '../slide.js';
import { threadsFor, threadsForPlace } from '../map/threads.js';
import { createGlobe } from './globe.js';
import { createStill } from './still.js';

const ECOSYSTEMS_URL = '/data/ecosystems.json';
const STRANDS_URL = '/data/strands.json';

/** The two heads of the list, pilots first: their markers run A-D, then 1-5. */
const GROUPS = [
  { key: 'pilot', title: 'Original pilot clusters' },
  { key: 'replication', title: 'Replication ecosystems' },
];

const HINT = 'Choose a place on the globe or in the list to see what it shares and what it wants to learn.';
const NOTHING = 'Nothing recorded yet.';
const LOAD_FAILED = 'The ecosystems could not be loaded, so the list is empty.';

/* What the ball box says it is, in place of the words that used to stand under it (CF-R300). It says *ball*, which is
   the shape the picture shows and the thing the places are sewn on (CF-R317). The drag clause is added only to a ball
   that takes a pointer, so nothing promises a lean to the still picture that stands in for a browser that cannot draw
   one, or to a ball that motion-off has let go of. */
const GLOBE_LABEL = 'The CRAFT-IT4SD ecosystems, sewn on a plain blue ball';
const GLOBE_DRAGS = ', which you can drag to lean it: it springs back on its own';

const NARROW_PX = 900; // below this the card and the globe stack, so a pick scrolls one of them up
const SHEET_PX = 760; // below this a chosen place opens the card as a sheet from the bottom of the screen
const SHEET_SHORT = 520; // a phone held sideways: the same sheet, the ball having to stay above it
const PARALLAX_PX = 200; // the trip a shape takes across the hero, times its data-speed

/* ------------------------------------------------------------------ */
/* Pure helpers (no DOM)                                              */
/* ------------------------------------------------------------------ */

const text = (value) => String(value ?? '').trim();

/** The id out of what a pick hands back: the id itself, or the entry carrying it. */
const pickedId = (value) => text(value?.id ?? value);

/** A strand's word for a chip, a tag or a link: its short name, the full one, then its id, then the key. */
const strandLabel = (strand, key = '') =>
  text(strand?.short) || text(strand?.name) || text(strand?.id) || text(key);

/** An entry's strand keys from one field ("offers", "wants", "strands"), as clean strings. */
const keysOf = (entry, field) => (Array.isArray(entry?.[field]) ? entry[field] : []).map(text).filter(Boolean);

const idOf = (entry) => text(entry?.id);

/** Markers in order: A-D first, 1-5 after, within their own group. */
const byMarker = (a, b) => text(a.marker).localeCompare(text(b.marker), 'en', { numeric: true });

/**
 * The head of a row, and the words the map wears beside its patch (CF-R355): the city and the country the place stands
 * in. A place with no city in the data is led by the region name it has always been called by.
 */
function placeName(entry) {
  const city = text(entry?.city);
  const country = text(entry?.country);
  if (!city) return text(entry?.name) || text(entry?.id);
  return country ? `${city}, ${country}` : city;
}

/**
 * The small line under a row's head: the region the data calls the place, and the organisation that runs it. The head
 * already says the country, so a region that *is* the country — "Estonia", "Romania" — or the city it stands in —
 * "Matera" — adds nothing and is left out rather than repeated under itself. A region that only carries the country
 * along — "Central Denmark", "Northern Finland" — is a place of its own and stays.
 */
function placeNote(entry) {
  const country = text(entry?.country);
  let region = text(entry?.name);
  if (country && region.endsWith(`, ${country}`)) region = region.slice(0, -(country.length + 2)).trim();
  if (region && (region === country || region === text(entry?.city))) region = '';
  return [region, text(entry?.organisation)].filter(Boolean).join(' · ');
}

/**
 * The places this entry is sewn to: those wanting what it offers, then those offering what it wants. Each arrives as
 * one card link — "Antwerp, Belgium · wants Heritage" — in that strand's colour.
 * @returns {Array<{id: string, words: string, color: string}>}
 */
function linksOf(entry, rows, strandsById) {
  const self = idOf(entry);
  const links = [];
  const add = (other, verb, key) => {
    const strand = strandsById.get(key);
    links.push({
      id: idOf(other),
      words: `${placeName(other)} · ${verb} ${strandLabel(strand, key)}`,
      color: text(strand?.color),
    });
  };
  const each = (field, verb) =>
    keysOf(entry, field).forEach((key) =>
      rows.forEach((other) => {
        if (idOf(other) && idOf(other) !== self && keysOf(other, field === 'offers' ? 'wants' : 'offers').includes(key)) {
          add(other, verb, key);
        }
      }),
    );
  each('offers', 'wants');
  each('wants', 'shares');
  return links;
}

/* ------------------------------------------------------------------ */
/* DOM                                                                */
/* ------------------------------------------------------------------ */

async function loadJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

/**
 * The land as LAND, or an empty array when ./land.js is not there: the file is optional, so it is fetched at run
 * time and its absence is answered with a ball of plain blue and nothing stitched on it rather than with a page that
 * stops.
 * @returns {Promise<Array>}
 */
async function loadLand() {
  try {
    return (await import('./land.js'))?.LAND ?? [];
  } catch {
    return [];
  }
}

/** An element with classes and, when it has any, its words — as text, never as markup. */
function el(tag, classes, words = '') {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (words) node.textContent = words;
  return node;
}

const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

/** The six chips. Pressing one shows or hides that strand's threads; several press together. */
function buildChips(group, strands, onToggle) {
  strands.forEach((strand) => {
    const id = idOf(strand);
    if (!id) return;
    const chip = el('button', 'chip', strandLabel(strand, id));
    chip.type = 'button';
    chip.dataset.strand = id;
    chip.dataset.slide = '';
    chip.setAttribute('aria-pressed', 'false');
    if (strand.color) chip.style.setProperty('--strand-color', text(strand.color));
    chip.addEventListener('click', () => onToggle(id, chip));
    group.appendChild(chip);
  });
}

/**
 * The list: the pilots under their head, the replication ecosystems after them, one row per place. The rows are the
 * record — they hold every place whatever the chips and the globe do.
 * @returns {Map<string, HTMLButtonElement>} the rows by ecosystem id
 */
function buildList(list, rows, onSelect) {
  const rowById = new Map();
  GROUPS.forEach((group) => {
    const members = rows.filter((entry) => text(entry.group) === group.key).sort(byMarker);
    if (!members.length) return;

    const section = el('section', 'eco-group');
    section.dataset.group = group.key;
    section.dataset.slideGroup = '';
    const head = el('h2', 'eco-group-title', group.title);
    head.dataset.slide = '';
    section.appendChild(head);

    const items = el('ul');
    members.forEach((entry) => {
      const id = idOf(entry);
      const item = el('li');
      const row = el('button', 'eco-row');
      row.type = 'button';
      row.dataset.slide = '';
      row.setAttribute('aria-pressed', 'false');
      if (id) row.dataset.target = id;
      if (text(entry.marker)) {
        row.appendChild(el('span', `eco-marker eco-marker--${group.key}`, text(entry.marker)));
      }
      row.appendChild(el('span', 'eco-row-name', placeName(entry) || id));
      const note = placeNote(entry);
      if (note) row.appendChild(el('span', 'eco-row-org', note));
      row.addEventListener('click', () => onSelect(id));
      item.appendChild(row);
      items.appendChild(item);
      if (id) rowById.set(id, row);
    });

    section.appendChild(items);
    list.appendChild(section);
  });
  return rowById;
}

/** One of the card's two facts: the strand words it holds, or the plain line when the data lists none. */
function addFact(card, modifier, heading, keys, strandsById) {
  const box = el('div', `eco-card-fact eco-card-fact--${modifier}`);
  box.appendChild(el('h4', '', heading));
  const labels = keys.map((key) => strandLabel(strandsById.get(key), key));
  box.appendChild(el('p', '', labels.length ? labels.join(', ') : NOTHING));
  card.appendChild(box);
}

/** The card for one place. Fields the data leaves empty are simply not written. */
function fillCard(card, entry, rows, strandsById, onLink, onClose) {
  card.textContent = '';

  /* The head holds the name, the body the profile and the Close stands last of all. Off the phone the two boxes are
     display: contents (map-b.css), so the card is the flat column of blocks it has always been; on it they are the
     sheet's two rooms, the name and the Close pinned across the top and the profile scrolling under them. */
  const head = el('div', 'eco-card-head');
  const body = el('div', 'eco-card-body');
  card.appendChild(head);
  card.appendChild(body);

  if (text(entry.name)) head.appendChild(el('h3', 'eco-card-title', text(entry.name)));
  if (text(entry.organisation)) body.appendChild(el('p', 'eco-card-org', text(entry.organisation)));

  const known = keysOf(entry, 'strands');
  if (known.length) {
    const tags = el('ul', 'eco-card-strands');
    known.forEach((key) => {
      const strand = strandsById.get(key);
      const tag = el('li', '', strandLabel(strand, key));
      if (strand?.color) tag.style.setProperty('--strand-color', text(strand.color));
      tags.appendChild(tag);
    });
    body.appendChild(tags);
  }

  if (text(entry.description)) body.appendChild(el('p', 'eco-card-desc', text(entry.description)));

  addFact(body, 'share', 'Can share', keysOf(entry, 'offers'), strandsById);
  addFact(body, 'wants', 'Wants to learn', keysOf(entry, 'wants'), strandsById);

  const links = linksOf(entry, rows, strandsById);
  if (links.length) {
    const list = el('ul', 'eco-card-links');
    list.setAttribute('aria-label', 'Places linked through these strands');
    links.forEach((link) => {
      const item = el('li');
      const button = el('button', 'eco-link', link.words);
      button.type = 'button';
      if (link.id) button.dataset.target = link.id;
      if (link.color) button.style.setProperty('--strand-color', link.color);
      button.addEventListener('click', () => onLink(link.id));
      item.appendChild(button);
      list.appendChild(item);
    });
    body.appendChild(list);
  }

  if (text(entry.sourceNote)) body.appendChild(el('p', 'eco-card-note', `Source: ${text(entry.sourceNote)}`));
  if (text(entry.coordinateNote)) body.appendChild(el('p', 'eco-card-note', `Position: ${text(entry.coordinateNote)}`));

  const close = el('button', 'eco-card-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', onClose);
  card.appendChild(close);
}

/* ------------------------------------------------------------------ */
/* Motion                                                             */
/* ------------------------------------------------------------------ */

/** The hero's paper shapes, once, and only with GSAP: the words are the shared slide's, not this. */
function playEntrance(gsap) {
  if (!gsap) return;
  const shapes = qsa('.mb-hero .paper-shape');
  if (!shapes.length) return;
  // They come from the left, where a transform cannot widen the page.
  gsap.from(shapes, {
    x: (i) => -(60 + i * 45),
    rotate: -160,
    scale: 0.3,
    opacity: 0,
    duration: 0.9,
    delay: 0.15,
    stagger: 0.14,
    ease: 'back.out(1.5)',
  });
}

/** The scroll part: with ScrollTrigger each paper shape drifts by its own data-speed while the hero goes past. */
function playScroll(gsap) {
  if (!gsap) return;
  const ScrollTrigger = window.ScrollTrigger;
  if (!ScrollTrigger) return;

  gsap.registerPlugin(ScrollTrigger);

  const hero = document.querySelector('.mb-hero');
  if (!hero) return;

  qsa('.paper-shape', hero).forEach((shape) => {
    const speed = Number(shape.dataset.speed);
    if (!Number.isFinite(speed) || !speed) return;
    gsap.to(shape, {
      y: -PARALLAX_PX * speed,
      ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    });
  });
}

/** The card's contents slide in, once per open — the blocks it lays out, the head and the body being rooms of the
    sheet rather than boxes of their own everywhere else (display: contents, map-b.css), and a boxless element has
    nothing for a transform or an opacity to move. */
function playCard(gsap, card) {
  if (!gsap) return;
  const blocks = card.querySelectorAll('.eco-card-head > *, .eco-card-body > *, .eco-card-close');
  if (!blocks.length) return;
  gsap.from(blocks, { y: 20, opacity: 0, duration: 0.35, stagger: 0.05, ease: 'power2.out' });
}

/* ------------------------------------------------------------------ */
/* The page                                                           */
/* ------------------------------------------------------------------ */

/** The globe, or null when it cannot be built: the still picture takes the place over and the page keeps working. */
function makeGlobe(options) {
  try {
    return createGlobe(options) || null;
  } catch {
    return null;
  }
}

export async function init() {
  const chipHost = document.getElementById('chips');
  const list = document.getElementById('eco-list');
  const card = document.getElementById('eco-card');
  const globeBox = document.getElementById('globe');
  const globeWrap = document.querySelector('.mb-globe');
  const note = document.getElementById('globe-note');

  const [strandList, entries, land] = await Promise.all([loadJSON(STRANDS_URL), loadJSON(ECOSYSTEMS_URL), loadLand()]);
  const strands = Array.isArray(strandList) ? strandList : [];
  const rows = Array.isArray(entries) ? entries : [];
  const strandsById = new Map(strands.map((strand) => [idOf(strand), strand]));
  const reduced = motionOff();
  const gsap = reduced ? null : window.gsap ?? null;

  const pressed = new Set();
  let chosen = null;
  let controller = null;

  const entryOf = (id) => rows.find((entry) => idOf(entry) === id) || null;

  /**
   * What the globe draws now: the chosen place's threads or all of them, always under the pressed chips. `focus` says a
   * chip or a place picked them out, which the still picture wears thicker and dims the patches none of them reach for;
   * the ball's threads are globe.gl's arcs, one width throughout, and have no use for it.
   */
  function currentThreads() {
    const keys = pressed.size ? Array.from(pressed) : strands.map(idOf).filter(Boolean);
    if (!chosen) return { list: keys.flatMap((key) => threadsFor(rows, key)), focus: pressed.size > 0 };
    const touching = threadsForPlace(rows, chosen);
    return {
      list: pressed.size ? touching.filter((thread) => pressed.has(text(thread.strand))) : touching,
      focus: true,
    };
  }

  function showThreads() {
    if (!controller) return;
    const { list, focus } = currentThreads();
    controller.setThreads(list, { focus });
  }

  function showHint() {
    card.textContent = '';
    card.appendChild(el('p', 'eco-card-hint', HINT));
  }

  /** Whether the window is a phone's, where a chosen place opens the card as a sheet rather than filling the column:
      a phone's width, or a phone held sideways, which is wider than SHEET_PX and no taller than a thumb's reach. The
      query is the one map-b.css draws the sheet on, so the two never disagree. */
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
     leans the ball under it or carries the page behind it away. The touch and the pointer are only stopped from
     travelling and the listeners stay passive, so the scroll the sheet owes its own body is the browser's and not a
     handler's and a swipe inside .eco-card-body is still the smooth native pan it has always been; the pinned name and
     the Close carry touch-action: none of their own in map-b.css, so a drag begun on them is not a drag on the page.
     The wheel is the one gesture that can be handed on without a handler's help, so it is stopped twice over: it never
     travels, and it is cancelled outright wherever the sheet has no scroll of its own to spend it on — on the name and
     the Close, which are pinned and never move, on the sheet's own room around them, or in the profile once it has run
     out at the end it is running towards. */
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

  /**
   * One place chosen, from a row, a patch or a card link: the row carries the pressed state, the ball leans toward it,
   * the card fills and the threads follow.
   * @param {string} id an ecosystem id
   * @param {'list'|'patch'|'card'} origin what was clicked, for the scroll that follows on a narrow screen
   */
  function choose(id, origin) {
    const entry = entryOf(id);
    if (!entry) return;
    if (chosen && chosen !== id) rowById.get(chosen)?.setAttribute('aria-pressed', 'false');
    chosen = id;
    rowById.get(id)?.setAttribute('aria-pressed', 'true');
    fillCard(card, entry, rows, strandsById, (linkId) => choose(linkId, 'card'), () => clearCard(true));
    playCard(gsap, card);
    if (controller) controller.select(id);
    showThreads();
    syncSheet();
    // The sheet is up over the page already: there is nothing to scroll to.
    if (sheetOpen) return;
    if (window.innerWidth >= NARROW_PX) return;
    // Globe and card are stacked down here: whichever the pick did not touch comes into view.
    if (origin === 'patch') {
      card.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    const box = globeBox.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) {
      globeBox.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
  }

  /** Nothing chosen: the hint returns, the globe springs back to where it rests (CF-R355), the threads go back to the
      chips' own. */
  function clearCard(returnFocus) {
    const row = chosen ? rowById.get(chosen) : null;
    row?.setAttribute('aria-pressed', 'false');
    chosen = null;
    showHint();
    if (controller) controller.select(null);
    showThreads();
    const wasSheet = sheetOpen;
    syncSheet(); // the sheet comes down and hands the focus back to what opened it
    if (returnFocus && !wasSheet && row) row.focus();
  }

  function toggleStrand(id, chip) {
    const on = !pressed.has(id);
    if (on) pressed.add(id);
    else pressed.delete(id);
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    showThreads();
  }

  const rowById = buildList(list, rows, (id) => choose(id, 'list'));
  buildChips(chipHost, strands, toggleStrand);
  showHint();
  // The chips and the rows were not on the page when it armed its own words: the same slide takes them now.
  initSlide();

  const options = {
    el: globeBox,
    places: rows,
    strandsById,
    land,
    reduced,
    onPick: (value) => choose(pickedId(value), 'patch'),
  };

  const globe = makeGlobe(options);
  controller = globe || createStill(options) || null;
  if (!globe) {
    if (note) note.hidden = false;
  }
  /* The box says what the ball is and what it answers to, the words under it being gone (CF-R300). A drag is promised
     only to a ball that takes one and is asked for in the same breath: the still picture stands in for a browser that
     cannot draw one and never moves, and motion-off has let go of the grip, so neither is offered a hand (CF-R317).
     Only such a ball is drawn as grabbable. */
  const leans = !!globe && !reduced;
  if (globeBox) globeBox.setAttribute('aria-label', GLOBE_LABEL + (leans ? GLOBE_DRAGS : ''));
  if (globeWrap) globeWrap.classList.toggle('mb-globe--drags', leans);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && chosen) clearCard(false);
  });

  playEntrance(gsap);
  playScroll(gsap);

  // The threads are asked for at once: the ball's own opening (globe.js) is what decides when they are sewn on, and the
  // still picture is there from the start (CF-R326).
  showThreads();
}

/** The page runs this on load; a page without the four elements — or Node — gets nothing but the helpers. */
export function startMapB() {
  const needed = ['chips', 'eco-list', 'eco-card', 'globe'];
  if (typeof document === 'undefined' || needed.some((id) => !document.getElementById(id))) return Promise.resolve();
  return init().catch(() => {
    const list = document.getElementById('eco-list');
    if (list) list.textContent = LOAD_FAILED;
  });
}

if (typeof window !== 'undefined') void startMapB();
