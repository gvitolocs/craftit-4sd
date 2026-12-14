/**
 * One resource as a picture card, shared by the report and the library.
 *
 * The WHOLE card is a single link. Its picture, in order of preference:
 * 1. a picture of THAT resource: data/resource-images.json (built by
 *    tools/resource-images, keyed by link) names a local copy under media/resources/
 *    taken from the resource's own page, its own PDF or its video;
 * 2. otherwise a stock photo from the pool of the resource's strand
 *    (data/stock-images.json, media/stock/), taken in turn so cards next to each
 *    other differ, with the resource type over it (owner's choice, 2026-11-08);
 * 3. otherwise, and when a picture fails to load, a designed themed card (soft
 *    sky gradient, the strand's brand shape, the resource type).
 *
 * A frosted white caption holds the title and description, so the text reads
 * over any picture. Markup only; the styles are in css/style.css (.res-card).
 */

import { esc } from './journey/panel.js';

/** Brand shapes a themed card can show (assets/brand/shape-<name>.svg, wired up in the stylesheet). */
export const SHAPES = ['asterisk', 'paper', 'burst', 'coral', 'dots'];

/**
 * The only link worth putting in an `href`: an http(s) address, trimmed.
 *
 * Escaping a value does not make a scheme safe — `javascript:` and `data:` run when clicked.
 * A link is hand-edited data (source/resource-labels.json, a partner's spreadsheet), so every
 * caller asks here and renders a static card when it gets ''.
 */
export function safeHref(link) {
  if (typeof link !== 'string') return '';
  const trimmed = link.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

/** Short label for each resource type in resources.json; other types use their first words. */
const TYPE_LABELS = {
  'Article/ Post': 'Article',
  'Deliverable / Report': 'Deliverable',
  'Guide / Manual/ Directory': 'Guide',
  'Guide / Manual': 'Guide',
  'Scientific Publication': 'Scientific Publication',
  'Software / Digital Tool': 'Software',
  'Workshop / Training Material': 'Workshop',
  'Framework / Method': 'Framework',
  'Toolkit / Template': 'Toolkit',
  Other: 'Resource',
};

/** The type shown on a themed card. */
export function typeLabel(type) {
  if (!type) return 'Resource';
  if (TYPE_LABELS[type]) return TYPE_LABELS[type];
  const first = String(type).split('/')[0].trim();
  return first || 'Resource';
}

/**
 * The word a resource is shown with: its own `kind` from data/resources.json when the labels
 * file gives one (source/resource-labels.json, e.g. "Playable game", "Video"), else the label
 * of its spreadsheet type. tools/xlsx-parse validates `kind`, so it is a short non-empty word.
 */
export function kindLabel(resource) {
  const kind = resource && resource.kind;
  return typeof kind === 'string' && kind.trim() ? kind.trim() : typeLabel(resource && resource.type);
}

/**
 * The picture of a resource, or null when it has none of its own.
 * `images` is data/resource-images.json: link -> { file, sourceUrl, kind, ... }.
 */
export function pictureFor(resource, images = {}) {
  const entry = resource.link && images[resource.link];
  if (!entry || typeof entry.file !== 'string' || !/^media\/resources\/[\w.-]+\.webp$/.test(entry.file)) return null;
  return { src: entry.file, kind: entry.kind };
}

/** Stock photos per strand (data/stock-images.json), and which one each strand hands out next. */
let stockPool = {};
const stockTurn = new Map();
// A resource keeps the photo it got first, so a card that is drawn again (the report re-renders) does not swap it.
const stockGiven = new Map();

/** Set the stock photo pool: { strandId: [{ file: 'media/stock/….webp', alt, page, author, licence }] }. */
export function setStockPhotos(pool) {
  stockPool = {};
  stockTurn.clear();
  stockGiven.clear();
  if (!pool || typeof pool !== 'object') return;
  for (const [strand, entries] of Object.entries(pool)) {
    if (!Array.isArray(entries)) continue;
    const files = entries
      .map((entry) => entry && entry.file)
      .filter((file) => typeof file === 'string' && /^media\/stock\/[\w.-]+\.webp$/.test(file));
    if (files.length) stockPool[strand] = files;
  }
}

/**
 * The next stock photo for a resource without a picture of its own: from the pool of its first strand that has one,
 * in turn (round-robin per strand; a resource with no such strand rotates through every photo). A resource seen before gets the same photo again. Null when no pool is loaded.
 */
export function stockFor(resource) {
  const key = resource.id ?? resource.link ?? resource.name;
  if (key != null && stockGiven.has(key)) return { src: stockGiven.get(key) };
  // A resource with no strand (or none with a pool) takes its turn in all the photos together.
  const strand = (resource.strands || []).find((id) => stockPool[id]) || '*';
  const files = strand === '*' ? Object.values(stockPool).flat() : stockPool[strand];
  if (!files.length) return null;
  const turn = stockTurn.get(strand) || 0;
  stockTurn.set(strand, turn + 1);
  const src = files[turn % files.length];
  if (key != null) stockGiven.set(key, src);
  return { src };
}

/** The strand a themed card takes its brand shape and colour from: the resource's first strand. */
export function themeFor(resource, strands = []) {
  const strand = strands.find((s) => s.id === (resource.strands || [])[0]);
  const shape = strand && SHAPES.includes(strand.shape) ? strand.shape : 'asterisk';
  const color = strand && /^#[0-9a-f]{3,8}$/i.test(strand.color || '') ? strand.color : '';
  return { shape, color };
}

/** The themed layer: gradient (CSS), the large quiet brand shape, and the resource type. */
export function themeMarkup(label) {
  return (
    '<span class="res-theme">' +
    '<span class="res-theme-shape"></span>' +
    `<span class="res-theme-type">${esc(label)}</span>` +
    '</span>'
  );
}

/**
 * Markup for one card.
 *
 * @param {object} resource  a row of resources.json
 * @param {object} options
 * @param {Record<string,object>} options.images  link -> picture entry (data/resource-images.json)
 * @param {object[]} [options.strands]  strands.json, for the themed card's shape and colour
 * @param {string} [options.heading]  heading tag for the title (h2 in the library, h3 in the report)
 * @param {string} [options.meta]  small line above the title (type, stage)
 * @param {string} [options.badges]  markup placed over the picture (strand shapes)
 * @param {string} [options.status]  text for a resource that has no link yet
 */
export function resourceCardMarkup(resource, { images = {}, strands = [], heading = 'h3', meta = '', badges = '', status = '' } = {}) {
  const own = pictureFor(resource, images);
  const stock = own ? null : stockFor(resource);
  const picture = own || stock;
  const { shape, color } = themeFor(resource, strands);
  const label = kindLabel(resource);
  const href = safeHref(resource.link);
  const linked = Boolean(href);
  const tag = linked ? 'a' : 'div';
  const attrs = linked
    ? ` href="${esc(href)}" target="_blank" rel="noopener noreferrer"`
    : '';
  const classes = `res-card${linked ? '' : ' is-static'}${stock ? ' is-stock' : ''}${picture ? '' : ' is-themed'}`;
  const style = color ? ` style="--strand:${esc(color)}"` : '';
  const media =
    `<span class="res-media" aria-hidden="true" data-shape="${shape}" data-type="${esc(label)}">` +
    (picture
      ? `<img class="res-img" src="${esc(picture.src)}" alt="" loading="lazy" decoding="async">` +
        (stock ? `<span class="res-stock-type">${esc(label)}</span>` : '')
      : themeMarkup(label)) +
    '</span>';
  const action = linked
    ? '<span class="res-pill">Open resource <span class="res-arrow" aria-hidden="true">↗</span></span>' +
      '<span class="sr-only"> (opens in a new tab)</span>'
    : status
      ? `<span class="res-pill is-quiet">${esc(status)}</span>`
      : '';

  return (
    `<${tag} class="${classes}"${attrs}${style}>` +
    media +
    badges +
    '<span class="res-glass">' +
    (meta ? `<span class="res-meta">${esc(meta)}</span>` : '') +
    `<${heading} class="res-name">${esc(resource.name || '(untitled)')}</${heading}>` +
    (resource.description ? `<span class="res-desc">${esc(resource.description)}</span>` : '') +
    action +
    '</span>' +
    `</${tag}>`
  );
}

/**
 * Turn a card into its themed version: drop the picture, show the themed layer.
 * Used when a picture fails to load.
 */
export function useThemedCard(img) {
  const media = img.closest('.res-media');
  const card = img.closest('.res-card');
  if (!media || !card) return;
  media.innerHTML = themeMarkup(media.dataset.type || 'Resource');
  card.classList.remove('is-stock');
  card.classList.add('is-themed');
}

/**
 * Switch a card to its themed version when its picture fails to load. Call after the
 * cards are in the page. Safe to call again on the same container.
 */
export function armCardImages(root) {
  for (const img of root.querySelectorAll('img.res-img')) {
    const fail = () => useThemedCard(img);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fail();
    else img.addEventListener('error', fail, { once: true });
  }
}
