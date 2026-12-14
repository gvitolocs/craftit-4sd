/**
 * A small line icon for each seat ("Where do you sit in the ecosystem?"), in the style of the report drawings:
 * ink strokes with one gold accent. 32×32, stroke only, decorative (aria-hidden); the tile's text names the seat.
 */

const ink = (d) => `<path d="${d}"/>`;
const gold = (d) => `<path class="acc" d="${d}"/>`;
const dot = (cx, cy, r, accent = false) => `<circle${accent ? ' class="acc"' : ''} cx="${cx}" cy="${cy}" r="${r}"/>`;

export const SEAT_ICONS = {
  // Make by hand: a needle with its thread.
  craftsperson: ink('M8 25L23 10') + ink('M21.5 8.5a2.2 2.2 0 1 1 3 3') + gold('M23 10c3 5-2 9-6 7s-7 3-5 7'),
  // Design or create: a pencil drawing a line.
  'designer-artist': ink('M9 23l2-6 10-10 4 4-10 10z') + ink('M19 9l4 4') + gold('M5 27c4-1 8 1 12-1'),
  // Study and learn: an open book.
  student: ink('M4 9c4-2 8-2 12 1 4-3 8-3 12-1v15c-4-2-8-2-12 1-4-3-8-3-12-1z') + gold('M16 10v15'),
  // Work across roles: two overlapping seats.
  several: dot(12, 16, 7) + dot(20, 16, 7) + gold('M16 11.2v9.6'),
  // Run a company: a workshop front with its door.
  sme: ink('M5 14h22v12H5z') + ink('M3 14l3-6h20l3 6') + gold('M14 26v-6h4v6'),
  // Build a business: a seedling growing.
  entrepreneur: ink('M16 27V15') + ink('M16 18c-5 0-8-3-8-8 5 0 8 3 8 8z') + gold('M16 15c0-5 3-8 9-8 0 5-3 8-9 8z'),
  // Connect businesses: three linked nodes.
  'cluster-manager': dot(7, 22, 3) + dot(25, 22, 3) + dot(16, 8, 3, true) + ink('M9 20l5-9M23 20l-5-9M10 22h12'),
  // Run a hub: a house with a shared centre.
  incubator: ink('M5 15L16 6l11 9') + ink('M8 13v13h16V13') + dot(16, 19, 3, true),
  // Shape policy: balanced scales.
  policymaker: ink('M16 6v20M10 26h12M7 10h18') + ink('M7 10l-3 7h6zM25 10l-3 7h6z') + gold('M4 17a3 2 0 0 0 6 0M22 17a3 2 0 0 0 6 0'),
  // Develop a region: a map pin.
  'regional-agency': ink('M16 28s-8-8-8-14a8 8 0 0 1 16 0c0 6-8 14-8 14z') + dot(16, 14, 3, true),
  // Research and test: a flask with liquid.
  researcher: ink('M12 5h8M14 5v8L7 25a2 2 0 0 0 2 3h14a2 2 0 0 0 2-3l-7-12V5') + gold('M10 21h12'),
  // Coordinate projects: a plan with staggered tasks.
  'project-coordinator': ink('M6 9h11M10 16h14M8 23h10') + dot(22, 9, 2, true) + dot(5, 16, 2, true) + dot(22, 23, 2, true),
};

/** The icon for a seat option id, or '' when it has none. */
export function seatIcon(id) {
  const inner = SEAT_ICONS[id];
  if (!inner) return '';
  return (
    '<span class="jr-opt-icon" aria-hidden="true">' +
    `<svg viewBox="0 0 32 32" focusable="false">${inner}</svg>` +
    '</span>'
  );
}
