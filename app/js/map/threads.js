/**
 * The threads between places (Change CF-C066, the stitched map): pure computation, no DOM and no request.
 *
 * A thread carries one strand from the place that offers it to the place that wants it. Everything reads from the
 * entry fields `id`, `name`, `offers` and `wants` (the last two lists of strand keys); nothing is guessed. A pilot
 * holds no `wants`, so it joins only when it offers and another place wants. Points for `threadPath` and
 * `threadLength` arrive already projected by project.js into the 1000 x 800 box; this module neither projects nor
 * touches the DOM.
 */

const text = (value) => String(value ?? '').trim();

/** An entry's strand keys as clean strings; a missing or non-array field reads as none. */
function keysOf(entry, field) {
  const list = Array.isArray(entry?.[field]) ? entry[field] : [];
  return list.map(text).filter(Boolean);
}

/** An entry's id as a clean string. */
const idOf = (entry) => text(entry?.id);

/** A {x, y} point with finite numbers; a value the data did not give reads as 0. */
function at(point) {
  const x = Number(point?.x);
  const y = Number(point?.y);
  return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
}

/** A strand's word for the card: its short name, the full one, then its id — the order app.js's chips use. */
function strandLabelOf(strand) {
  if (!strand) return '';
  return text(strand.short) || text(strand.name) || text(strand.id);
}

/** A strand record out of a Map or a plain object, both keyed by the strand's id. */
function byKey(collection, key) {
  if (!collection) return undefined;
  if (typeof collection.get === 'function') return collection.get(key);
  return collection[key];
}

/**
 * The threads for one strand: place P (which offers it) to place Q (which wants it), P !== Q, each direction once.
 * @param {Array<{id, name, offers, wants}>} entries
 * @param {string} strandKey
 * @returns {Array<{from, to, strand}>}
 */
export function threadsFor(entries, strandKey) {
  const want = text(strandKey);
  if (!want) return [];
  const rows = Array.isArray(entries) ? entries : [];
  const offers = rows.filter((e) => idOf(e) && keysOf(e, 'offers').includes(want));
  const wants = rows.filter((e) => idOf(e) && keysOf(e, 'wants').includes(want));
  const threads = [];
  for (const p of offers) {
    for (const q of wants) {
      if (idOf(p) === idOf(q)) continue;
      threads.push({ from: idOf(p), to: idOf(q), strand: strandKey });
    }
  }
  return threads;
}

/**
 * Every thread that touches one place, in both directions, each tagged with which end this place sits on.
 * @param {Array} entries
 * @param {string} id
 * @returns {Array<{from, to, strand, direction: "out"|"in", other}>}
 */
export function threadsForPlace(entries, id) {
  const place = text(id);
  if (!place) return [];
  const rows = Array.isArray(entries) ? entries : [];
  const strands = new Set();
  for (const e of rows) {
    for (const k of keysOf(e, 'offers')) strands.add(k);
    for (const k of keysOf(e, 'wants')) strands.add(k);
  }
  const touching = [];
  for (const k of strands) {
    for (const t of threadsFor(rows, k)) {
      if (t.from === place) touching.push({ ...t, direction: 'out', other: t.to });
      else if (t.to === place) touching.push({ ...t, direction: 'in', other: t.from });
    }
  }
  return touching;
}

/** With no chip switched on there are no threads, by decision: the unfiltered view is empty. */
export function threadsWithNoFilter() {
  return [];
}

/**
 * An SVG path from one place to another: a quadratic curve bent a little off the straight line between them. The
 * control point sits on the perpendicular at the midpoint, `bend` times the line's length (default 0.18) away.
 * @param {{x, y}} fromXY
 * @param {{x, y}} toXY
 * @param {number} [bend]
 * @returns {string} the path "d"
 */
export function threadPath(fromXY, toXY, bend = 0.18) {
  const a = at(fromXY);
  const b = at(toXY);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const amount = (Number.isFinite(bend) ? bend : 0.18) * len;
  const nx = len ? -dy / len : 0;
  const ny = len ? dx / len : 0;
  const cx = (a.x + dx / 2 + nx * amount).toFixed(1);
  const cy = (a.y + dy / 2 + ny * amount).toFixed(1);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${cx} ${cy} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/**
 * A thread's rough length — its straight chord times 1.1 — used to seed the stroke dash.
 * @param {{x, y}} fromXY
 * @param {{x, y}} toXY
 * @returns {number}
 */
export function threadLength(fromXY, toXY) {
  const a = at(fromXY);
  const b = at(toXY);
  return Math.hypot(b.x - a.x, b.y - a.y) * 1.1;
}

/**
 * One plain sentence for the card, e.g. "Euskadi shares heritage with Flanders." No HTML; every word from the data.
 * @param {{from, to, strand}} thread
 * @param {Array} entries
 * @param {Map|object} strandsByKey
 * @returns {string}
 */
export function threadsSentence(thread, entries, strandsByKey) {
  const rows = Array.isArray(entries) ? entries : [];
  const nameOf = (id) => text(rows.find((e) => idOf(e) === text(id))?.name) || text(id);
  const label = strandLabelOf(byKey(strandsByKey, thread?.strand)) || text(thread?.strand);
  return `${nameOf(thread?.from)} shares ${label} with ${nameOf(thread?.to)}.`;
}
