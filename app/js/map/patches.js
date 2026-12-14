/**
 * The patches on the map (Change CF-C067): one drawn marker per place, from app/data/ecosystems.json.
 *
 * A pilot is a square, a replication ecosystem a circle, both centred on project(lon, lat) in the 1000 x 800 box,
 * with the place's marker as its label, a dashed stitch round the shape and a square hit area on top. The colour is
 * the place's first strand that strands.json knows about, carried on the group as --strand-color so the CSS can use
 * it; nothing is fetched here and no value is invented.
 *
 * A place with no coordinate draws nothing at all — it stays in the list the caller keeps. Names and markers go in
 * through textContent only, so nothing from the data is ever parsed as HTML.
 *
 * Markup this file writes (map.css owns the look):
 *   g.patch-group[data-id][tabindex="0"][role="button"][aria-label]  (--strand-color, transform at the point)
 *     > rect.patch.pilot[width="34" height="34" rx="3"]  |  circle.patch.replication[r="18"]
 *     > path.stitch                       (dashed, fill none)
 *     > text.patch-label                  (the marker, centred)
 *     > rect.patch-hit                    (transparent, 44 px, last so it takes the pointer)
 *
 * drawPatches does not empty the layer, so the caller decides when the patches are redrawn.
 */

import { project } from './project.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const PILOT = { width: 34, height: 34, corner: 3 };
const REPLICATION_R = 18;
const HIT = 44;
const STITCH_GAP = 4; // the dashed stitch runs this far outside the shape it rounds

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

/** Where the place stands on the map, or null when it has no position. */
function positionOf(place) {
  const lat = coord(place?.lat);
  const lon = coord(place?.lon);
  return lat === null || lon === null ? null : { lat, lon };
}

/** A strand record out of a Map or a plain array, both keyed by the strand's id. */
function strandById(strands, key) {
  if (!strands) return null;
  if (typeof strands.get === 'function') return strands.get(key) || null;
  if (Array.isArray(strands)) return strands.find((s) => text(s?.id) === key) || null;
  return null;
}

/** The place's first strand that strands.json knows about, or null when it knows none of them. */
function firstStrand(place, strands) {
  const keys = Array.isArray(place?.strands) ? place.strands : [];
  for (const key of keys) {
    const strand = strandById(strands, text(key));
    if (strand) return strand;
  }
  return null;
}

/** An SVG element with its attributes, built through the DOM so no data reaches innerHTML. */
function svg(tag, attributes = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

/** A rounded square for a pilot, or a circle for a replication ecosystem, one STITCH_GAP outside the shape. */
function stitchPath(group) {
  if (group === 'pilot') {
    const half = PILOT.width / 2 + STITCH_GAP;
    const r = PILOT.corner + STITCH_GAP / 2;
    const a = half - r;
    return [
      `M${-a} ${-half}`,
      `H${a}`,
      `A${r} ${r} 0 0 1 ${half} ${-a}`,
      `V${a}`,
      `A${r} ${r} 0 0 1 ${a} ${half}`,
      `H${-a}`,
      `A${r} ${r} 0 0 1 ${-half} ${a}`,
      `V${-a}`,
      `A${r} ${r} 0 0 1 ${-a} ${-half}`,
      'Z',
    ].join('');
  }
  const r = REPLICATION_R + STITCH_GAP;
  return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
}

/** One patch: the shape, its stitch, its marker and the hit area over them, all centred on the group's origin. */
function buildPatch(place, at, color) {
  const name = text(place?.name);
  const group = svg('g', {
    class: 'patch-group',
    transform: `translate(${at.x} ${at.y})`,
    tabindex: 0,
    role: 'button',
  });
  if (name) group.setAttribute('aria-label', name);
  group.setAttribute('data-id', text(place?.id));
  if (color) group.style.setProperty('--strand-color', color);

  const pilot = text(place?.group) === 'pilot';
  group.appendChild(
    pilot
      ? svg('rect', {
          class: 'patch pilot',
          x: -PILOT.width / 2,
          y: -PILOT.height / 2,
          width: PILOT.width,
          height: PILOT.height,
          rx: PILOT.corner,
        })
      : svg('circle', { class: 'patch replication', cx: 0, cy: 0, r: REPLICATION_R })
  );

  group.appendChild(svg('path', { class: 'stitch', d: stitchPath(pilot ? 'pilot' : 'replication') }));

  const marker = text(place?.marker);
  if (marker) {
    const label = svg('text', {
      class: 'patch-label',
      x: 0,
      y: 0,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    label.textContent = marker;
    group.appendChild(label);
  }

  group.appendChild(svg('rect', { class: 'patch-hit', x: -HIT / 2, y: -HIT / 2, width: HIT, height: HIT }));
  return group;
}

/**
 * One patch per place that has a coordinate, drawn into `layer`; a place without one is left alone.
 *
 * @param {{ layer: SVGGElement, places: Array, onSelect?: (id: string) => void, strands?: Map|Array }} options
 *   `strands` is strands.json as a Map or an array of strand records; without it the patches carry no colour.
 * @returns {void}
 */
export function drawPatches({ layer, places, onSelect, strands } = {}) {
  const rows = Array.isArray(places) ? places : [];
  if (!layer) return;

  for (const place of rows) {
    const at = positionOf(place);
    if (!at) continue; // no coordinate: the place draws nothing and stays in the list

    const point = project(at.lon, at.lat);
    const strand = firstStrand(place, strands);
    const group = buildPatch(place, { x: Number(point.x.toFixed(1)), y: Number(point.y.toFixed(1)) }, text(strand?.color));

    const id = text(place?.id);
    const choose = () => {
      if (typeof onSelect === 'function') onSelect(id);
    };
    group.addEventListener('click', choose);
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') choose();
    });

    layer.appendChild(group);
  }
}