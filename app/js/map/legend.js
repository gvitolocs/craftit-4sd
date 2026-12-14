/**
 * The map's legend, its grouped list and its intro line (Change CF-C066, the fabric labels).
 *
 * The nine places in app/data/ecosystems.json come in two groups: the four pilot clusters, marked A to D, and the
 * five replication ecosystems, marked 1 to 5. Both fields — `group` and `marker` — are read from the entry and never
 * worked out from the name, the coordinate or the order the file holds them in. A group the data does not give reads
 * as no row: this file lists `pilot` and `replication`, the two the page says there are, and invents no third heading
 * for an entry that carries neither.
 *
 * Every word reaches the DOM through textContent, so nothing from the data is ever parsed as HTML.
 *
 * Markup these three exports write (map.html owns the elements they are handed):
 *   renderLegend(el)         > li.tag.legend > span.swatch.square, text
 *                          +   li.tag.legend > span.swatch.round, text
 *                          +   p.map-note
 *   renderGroupedList(list)  > h3.tag.group, then for each entry: li > button.eco-row[type,data-id,aria-pressed]
 *                                                     > span.eco-name, span.eco-marker, span.eco-org
 *   INTRO                    — one sentence for the top of the page, as the page's own text.
 */

const text = (value) => String(value ?? '').trim();

/** The parts that are there, in order, as one ", " line. */
const join = (...parts) => parts.map(text).filter(Boolean).join(', ');

/** An element with a class and, when it has any, its words — as text, never as markup. */
function node(tagName, className, words = '') {
  const made = document.createElement(tagName);
  if (className) made.className = className;
  if (words) made.textContent = words;
  return made;
}

const PILOT_WORDS = 'Original pilot cluster (A–D)';
const REPLICATION_WORDS = 'Replication ecosystem (1–5)';
const NOTE_WORDS = 'Markers indicate approximate locations. Basemap created with Natural Earth data.';

/** One sentence, word for word, for the page that carries the map. */
export const INTRO =
  'Four pilots and five replication ecosystems: CRAFT-IT4SD brought together pilot experience and expertise from across Europe.';

/**
 * The legend: one line for each marker shape, then the note on what a marker stands for.
 * @param {Element} el the element to write the three lines into; it is emptied first
 */
export function renderLegend(el) {
  el.textContent = '';

  const pilot = node('li', 'tag legend');
  pilot.appendChild(node('span', 'swatch square'));
  pilot.appendChild(document.createTextNode(PILOT_WORDS));
  el.appendChild(pilot);

  const replication = node('li', 'tag legend');
  replication.appendChild(node('span', 'swatch round'));
  replication.appendChild(document.createTextNode(REPLICATION_WORDS));
  el.appendChild(replication);

  el.appendChild(node('p', 'map-note', NOTE_WORDS));
}

/** A–D before 1–5: a numeric marker sorts by value, a letter by the alphabet; the two never meet in one sort. */
function byMarker(a, b) {
  const first = text(a?.marker);
  const second = text(b?.marker);
  const asNumber = Number(first);
  const bsNumber = Number(second);
  if (Number.isFinite(asNumber) && Number.isFinite(bsNumber)) return asNumber - bsNumber;
  return first < second ? -1 : first > second ? 1 : 0;
}

/** The entries of one group, in marker order. */
function groupOf(entries, group) {
  return (Array.isArray(entries) ? entries : []).filter((entry) => text(entry?.group) === group).sort(byMarker);
}

/**
 * The row's big line: the city then the country, in capitals — "IAȘI, ROMANIA". The capitals are written into the
 * string here because the row's own style sets no text-transform, and toLocaleUpperCase('en') keeps the Ș of Iași. The
 * place's own name stands in when the data names neither a city nor a country.
 */
export function placeLine(entry) {
  const parts = [entry?.city, entry?.country].map(text).filter(Boolean);
  return (parts.length ? parts.join(', ') : text(entry?.name)).toLocaleUpperCase('en');
}

/**
 * The row's small line: the region's own name and, when the data names one, the organisation. The city and the country
 * are taken out of the name, so the country is never written twice in one row.
 */
export function subLine(entry) {
  const taken = new Set([entry?.city, entry?.country].map((v) => text(v).toLowerCase()).filter(Boolean));
  const region = text(entry?.name)
    .split(', ')
    .map((part) => part.trim())
    .filter((part) => part && !taken.has(part.toLowerCase()))
    .join(', ');
  return join(region, text(entry?.organisation));
}

/** One row: the city and country in capitals, the marker, and under them the region with the organisation. */
function rowFor(entry, onSelect) {
  const id = text(entry?.id);
  const li = node('li');
  const row = node('button', 'eco-row');
  row.type = 'button';
  row.dataset.id = id;
  row.setAttribute('aria-pressed', 'false');
  row.appendChild(node('span', 'eco-name', placeLine(entry)));
  row.appendChild(node('span', 'eco-marker', text(entry?.marker)));
  const under = subLine(entry);
  if (under) row.appendChild(node('span', 'eco-org', under));
  row.addEventListener('click', () => onSelect?.(id));
  li.appendChild(row);
  return li;
}

/**
 * The list in its two groups, pilots first: a heading, then one row per place in marker order.
 * @param {Element} listEl the element to write the headings and rows into; it is emptied first
 * @param {Array<{id, group, marker, name, city, country, organisation}>} entries
 * @param {(id: string) => void} onSelect called with the entry's id when a row is clicked
 */
export function renderGroupedList(listEl, entries, onSelect) {
  listEl.textContent = '';

  const groups = [
    ['pilot', 'Original pilot clusters'],
    ['replication', 'Replication ecosystems'],
  ];
  for (const [group, heading] of groups) {
    const rows = groupOf(entries, group);
    if (!rows.length) continue; // no heading for a group the data holds no place in
    listEl.appendChild(node('h3', 'tag group', heading));
    rows.forEach((entry) => listEl.appendChild(rowFor(entry, onSelect)));
  }
}
