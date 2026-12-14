/**
 * The still ball (Change CF-C074, module contract B; the elastics are CF-R300, the plain sea CF-R313, the names and the
 * resting view CF-R355): version B's globe drawn in SVG, for a browser without WebGL and for prefers-reduced-motion,
 * where main.js uses it in place of js/map-b/globe.js.
 *
 * The view the places are solved for is not drawn twice: `restingFrame`, js/map-b/globe.js's own solver, is asked for the
 * frame of this element and the picture is drawn with it — the same aim, the same zoom, the same reading that turns a
 * latitude and a longitude into px from the middle of the box, and the same words under the same dots of the same patches.
 * The ball is one flat site blue with nothing wound on it (CF-R313), the land from land.js lies on it as flat pastel
 * countries sewn with a thin paper seam — the same fills and the same seam js/map-b/globe.js caps its polygons with
 * (CF-R305) — and the threads are elastics: one quadratic from the edge of one patch to the edge of the other, cut into
 * the same stitches the threads of the live ball are run in (CF-R369), in the strand colour, laid inside a paper casing
 * sewn to the same pattern so blue and yellow read on sea and land alike. At rest nothing moves here, so an elastic is
 * sewn whole — a low crown off its chord, no bow and no stretch — and its stitches only stand on it, never running.
 *
 * A strand is 3 px on a 1280 screen and 2.5 px on a 375 one, in screen px whatever the box it is drawn in: every elastic
 * carries `vector-effect: non-scaling-stroke`, which keeps its `stroke-width` out of the viewBox scaling. The geometry is
 * geometry, so that part is measured in viewBox units, the px measure turned into them against the box it lands on.
 *
 * The frame (CF-R355) is solved for the element's own shape, so the viewBox takes that shape rather than a square
 * letterboxed inside it and one drawing unit is the same share of the picture on every side: the box the nine places and
 * their names stand in is laid over FILL of the picture, centred in it, and held inside it with a little ground round
 * every patch and every name. Europe's own edges are held by the same solver and the same rule (CF-R357), so the zoom is
 * the farthest of the three the frame asks for and the picture stands centred on the box the places and those points make
 * together — this ball draws that very view, being asked for it and never solving one of its own. The disc is the bigger
 * thing — 660 units against the 500 the shorter side is half across — so it runs past the box it is seen in, the land
 * fills the picture and only the ball's curve shows where the corners cut
 * it. The coasts that run past the rim are clipped by it; a point on the far side of the ball has no px at all, which
 * ends a ring's run there instead of folding the land back over it, and leaves that place with no patch and no elastics.
 * The frame is solved again whenever the element changes shape, since a phone's column asks for a different picture than a
 * wide one does, and every patch is put back where the new one has it.
 *
 * The patches are the contract's buttons over the SVG, placed by percentages of `el` measured against that frame and
 * nudged apart by the very rule the frame was solved with, so two never sit on each other at a phone's width. Each wears
 * its city and its country beside it, on the side the frame chose for it, and the words grow in with their dot in the
 * opening like everything else here. They are put where they rest once and never moved again, so the opening this ball
 * plays too (CF-R326) is the one js/map-b/globe.js plays: the places coming onto the ball one by one and then the
 * elastics sewn out one by one, drawn on a patch's own marker and an elastic's own dash and never on the place a patch
 * stands at. A pick does the same, and clearing brings every elastic back together. `reduced` has the whole picture there
 * at once and still, a pick only fading. select() presses a patch, and a chip or a place picking threads out thickens
 * them and fades the patches none of them reach — a faded patch fades its words with them, being their parent — which is
 * what setThreads is told.
 *
 * createStill({ el, places, strandsById, land, reduced, onPick })
 *   -> { setThreads(list, { focus }), select(placeIdOrNull), destroy() }
 *   el           the box the ball is built in; it is made position:relative so the patches can sit over it, and it
 *                carries the fill of every country as mbLandFills for a checker to read (CF-R305), the threads drawn as
 *                data-threads with data-dash off for the check run (CF-R313) — off, the elastics wearing the very pattern
 *                the live ball runs and never running in it (CF-R369) —, the opening as data-intro — pending,
 *                running or done — while each patch says data-shown once it is on the ball (CF-R326), and the resting
 *                view the picture was solved for as data-home-lat / data-home-lng / data-home-alt (CF-R355)
 *   places       the ecosystem entries; one with a lat and a lon gets a patch, the rest are left to the list
 *   strandsById  the strand records by id (a Map or an object), for an elastic's colour; a strand with no colour of its
 *                own is sewn in ink
 *   land         LAND from js/map-b/land.js: [{ name, rings: [[[lon, lat], …], …] }]
 *   onPick       called with the place's id when its patch is clicked or activated by keyboard
 *   list         [{ from, to, strand }] between place ids, as js/map/threads.js returns them
 *   focus        whether a chip or a place picked these threads out: sewn a little thicker, the patches none of them
 *                reach faded, still tappable
 *
 * With no `el` — or off a browser — every method does nothing, so the page is never left without a controller.
 *
 * Markup this module writes (css/map-b.css owns the look of the patches; the ball carries its own colours, being an
 * SVG of its own):
 *   svg.still-globe[role=img][aria-label]
 *     > defs > clipPath[id] > circle
 *     > circle.still-disc
 *     > g.still-land[clip-path]    > path.still-country[data-country] (pastel ground, thin paper seam)
 *     > g.mb-elastic-layer[clip-path]
 *       > g.mb-elastic-cases    > path.mb-elastic-case             (the paper edge, every one under every strand)
 *       > g.mb-elastic-strands  > path.mb-elastic[data-from][data-to][data-strand]
 *                                 (both worn [stroke-dasharray][stroke-dashoffset] in the standing stitches of STITCH,
 *                                  so a thread is dashed the way the live ball's are — and never runs, CF-R369)
 *     > circle.still-rim
 *   button.patch.patch--pilot | button.patch.patch--replication[data-id][data-name-side][aria-pressed][aria-label][data-shown]
 *     > span.patch-marker, span.mb-name > span, span.patch-ring[aria-hidden] (CF-R326, the names CF-R355)
 */

import { nameNode, restingFrame } from './globe.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/* The ball, in viewBox units. The disc is bigger than the shorter side of the box it is seen in — 660 against the 500
   that side is half across — so the sea runs to the edges of the box and only the ball's curve shows where the corners
   cut it. The viewBox takes the shape of the box the picture is drawn in, so a unit is the same share of the picture on
   every side (CF-R355). */
const VB = 1000;
const DISC_R = 660;

/* Flat house colours: the sea, the ink and the paper. Nothing is mixed with anything else (CF-R313). */
const BLUE = '#8FAAC8'; // the sea's own colour (CF-R324); the ink and the paper keep theirs
const INK = '#1D1D1B';
const PAPER = '#EDEDED';

const FALLBACK_SIDE = 320; // px, the width assumed when the ball cannot be measured yet

const RIM = { width: 7, dash: '26 18' };
const SEAM = { width: 4 }; // one thin paper seam round every country: continuous, un-dashed, no orange (CF-R305)

/* The elastics, in screen px — the same measure js/map-b/globe.js sews by, so the still ball and the live one agree.
   `trim` is how far back from a patch's middle an elastic is cut, `margin` the room a crown keeps from the picture. */
const ELASTIC = {
  core: [2.125, 2.55], // 15 % thinner than the [2.5, 3] they were (CF-R324)
  edge: [1.1, 1.5],
  gap: [2.2, 3],
  crown: [9, 16],
  focus: 1.35,
  trim: 17,
  margin: 6,
};

/* The stitches an elastic is sewn with (CF-R369), as shares of its own length, which is how js/map-b/globe.js cuts its
   threads too: a dash 0.18 of the curve, a gap 0.07, and `tip` the phase that leaves a dash finishing on the place the
   thread reached — the same phase TIP_PHASE of that file reads out to, 0.18 - (1 + 0.17) around a period of 0.25.
   `stitch` writes them out in screen px, because `vector-effect: non-scaling-stroke` keeps the whole stroke, its dash
   pattern with it, out of the viewBox scaling. Nothing here runs: this is the ball that stands. */
const STITCH = { len: 0.18, gap: 0.07, tip: 0.01 };

const RAD = Math.PI / 180;

/* The opening (CF-R326): the same running order and the same timings js/map-b/globe.js plays its ball with, so the
   picture a browser without WebGL is shown is the animation the other one makes. A place grows in the spot it rests in,
   a link is sewn out from the place that offers it, and nothing about either is a position. */
const POP_MS = 380; const POP_OVER = 1.12; const POP_STEP = 120;
const LINK_MS = 600; const LINK_STEP = 110;
const NOD_MS = 260; const NOD_OVER = 1.08; const INTRO_MS = 4800;
const PICK_FADE_MS = 200; const PICK_STEP = 80; const CLEAR_MS = 300;
const CLICK_MS = 320; const RING_MS = 520;
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

const text = (value) => String(value ?? '').trim();

/** Milliseconds on the clock the frames are timed with, which a page without one counts on its own. */
const clock = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

/** Markers in the order they come onto the ball: the pilots A to D, then the replications 1 to 5. */
const byMarker = (a, b) =>
  ((text(a?.group) === 'pilot' ? 0 : 1) - (text(b?.group) === 'pilot' ? 0 : 1)) ||
  text(a?.marker).localeCompare(text(b?.marker), 'en', { numeric: true });

/** A coordinate the data holds as a number, or as a string that is one; null when there is none. */
function coord(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && text(value) !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** An SVG element with its attributes, built through the DOM so nothing from the data is read as markup. */
function svgNode(tag, attributes = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

/** A span with a class and its words, as text. */
function spanOf(className, words) {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = words;
  return node;
}

/* The country colours (CF-R305, the eight tints CF-R335): the same eight flat pastels js/map-b/globe.js caps its
   countries in, a site colour drawn most of the way to paper — sage, sand, clay, rose, lilac, a grey, a mist and a
   moss, every one of them clear of the sea — and the same eight held nearer their site colour for the countries a place
   stands in. Kept here as the same table and the same rule rather than imported: the frame and the words are shared with
   that file, being one picture and one set of words, and the tints are a look this file draws for itself. */
const PASTELS = ['#c6dfce', '#e9e1bf', '#ebcfbe', '#ecd0d8', '#d8cdea', '#cdcdc8', '#b9dcdc', '#cfd6a6'];
const PASTELS_HELD = ['#9cc6a8', '#d6c594', '#dbae99', '#dba8b3', '#baaad4', '#aeaea6', '#88bfc0', '#b4be84'];
const PASTEL_KEYS = PASTELS.map((_, tint) => tint);

/* A neighbour besides the countries that share a border (CF-R324): two countries whose nearest coasts stand within
   COAST_KM of one another are neighbours too, so France and the UK are and Sweden and Denmark are not. The coasts are
   searched through a grid of CELL° buckets, a bucket being wider than COAST_KM is long, so no pair within that reach is
   ever looked past and no hand list of countries is needed — the rule comes out of the land data itself. This is the
   same rule js/map-b/globe.js colours by, point for point. */
const COAST_KM = 350;
const CELL = 3.5;
const EARTH_KM = 6371;
const SEA_SAMPLES = 7; // points the segment between two coasts is cut into to ask whether water lies the whole way

/** The km between two [lon, lat]s, on a ball of EARTH_KM. */
function coastKm(a, b) {
  const f1 = a[1] * RAD;
  const f2 = b[1] * RAD;
  const h =
    Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The three channels of a #rrggbb, so that two tints can be measured apart. */
function channels(hex) {
  const rgb = parseInt(String(hex).slice(1), 16);
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
}
const PASTEL_RGB = PASTELS.map(channels);
const PASTEL_HELD_RGB = PASTELS_HELD.map(channels);
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * The fill of every country, as { name: '#rrggbb' } — countryFills of js/map-b/globe.js, point for point, since the two
 * pictures are one land. Two countries that hold a coordinate of js/map-b/land.js in common have a border in common,
 * and two countries whose nearest coasts stand within COAST_KM of one another are neighbours as well (CF-R324); they are
 * then coloured in DSATUR order (CF-R335) — next the country whose neighbours already wear the most different tints,
 * ties by the most neighbours and then by name — each taking a tint no country beside it holds and, of those, the one
 * sitting furthest from the colours of the neighbours already coloured. Where every one of the eight tints is worn
 * beside a country, one is freed for it by turning over the chain of two tints that runs through one of the countries
 * wearing it (CF-R337): a chain trades one of its two tints for the other and is proper wherever it lands, so the
 * country it starts from stands off the tint being freed and no neighbouring pair shares one. Eight tints are enough
 * for that order.
 */
function countryFills(land, places) {
  const list = Array.isArray(land) ? land : [];
  const held = new Set((Array.isArray(places) ? places : []).map((place) => text(place?.country)).filter(Boolean));

  const at = new Map(); // "lon,lat" -> the countries whose rings run through that point
  const rings = []; // every ring as [lon, lat] pairs with its box, for asking what a point of the water lies inside
  for (let i = 0; i < list.length; i += 1) {
    for (const ring of ringsOf(list[i])) {
      const poly = [];
      for (const point of Array.isArray(ring) ? ring : []) {
        const key = `${point?.[0]},${point?.[1]}`;
        const here = at.get(key);
        if (!here) at.set(key, [i]);
        else if (!here.includes(i)) here.push(i);
        const lon = coord(point?.[0]);
        const lat = coord(point?.[1]);
        if (lon !== null && lat !== null) poly.push([lon, lat]);
      }
      if (poly.length < 3) continue;
      let lngMin = Infinity;
      let lngMax = -Infinity;
      let latMin = Infinity;
      let latMax = -Infinity;
      for (const [lon, lat] of poly) {
        if (lon < lngMin) lngMin = lon;
        if (lon > lngMax) lngMax = lon;
        if (lat < latMin) latMin = lat;
        if (lat > latMax) latMax = lat;
      }
      rings.push({ poly, lngMin, lngMax, latMin, latMax });
    }
  }
  const around = list.map(() => new Set());
  for (const owners of at.values()) {
    for (const i of owners) for (const j of owners) if (i !== j) around[i].add(j);
  }

  /* A coast point is one that no other country holds — a coordinate two rings run through is a border, not a shore, and
     measuring the reach between countries through those made a land neighbour out of a pair with a country between them.
     Only the points a single ring owns are read as the water's edge, so the reach is asked of the true coasts. This is
     the rule js/map-b/globe.js colours by, point for point. */
  const coast = []; // every coast point, as [the country's place in list, lon, lat]
  for (const [key, owners] of at) {
    if (owners.length !== 1) continue;
    const comma = key.indexOf(',');
    const lon = coord(key.slice(0, comma));
    const lat = coord(key.slice(comma + 1));
    if (lon !== null && lat !== null) coast.push([owners[0], lon, lat]);
  }

  /** Whether a point lies in no country's ring: open water, and not the ground of the ring whose box it fell in. */
  const openWater = (lon, lat) => {
    for (const ring of rings) {
      if (lon < ring.lngMin || lon > ring.lngMax || lat < ring.latMin || lat > ring.latMax) continue;
      let inside = false;
      for (let a = 0, b = ring.poly.length - 1; a < ring.poly.length; b = a++) {
        const [xa, ya] = ring.poly[a];
        const [xb, yb] = ring.poly[b];
        if (ya > lat !== yb > lat && lon < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) inside = !inside;
      }
      if (inside) return false;
    }
    return true;
  };

  /** Whether water lies the whole way between two coast points: a narrow sea, not a reach measured straight across the
      land of a third country, is the only thing that makes two countries neighbours which hold no border in common. */
  const waterBetween = (a, b) => {
    for (let s = 1; s <= SEA_SAMPLES; s += 1) {
      const t = s / (SEA_SAMPLES + 1);
      if (!openWater(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  };

  /* The coasts within COAST_KM of one another with water between, found through the grid: a point is looked for in the
     buckets around its own, wide enough in degrees of longitude that the reach of COAST_KM is never stepped over at any
     latitude. */
  const buckets = new Map(); // "cellX,cellY" -> the coast points standing in that CELL° bucket
  for (const point of coast) {
    const key = `${Math.floor(point[1] / CELL)},${Math.floor(point[2] / CELL)}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(point);
    else buckets.set(key, [point]);
  }
  for (const [i, lon, lat] of coast) {
    const x = Math.floor(lon / CELL);
    const y = Math.floor(lat / CELL);
    const reach = 1 + Math.ceil(COAST_KM / (111 * CELL) / Math.max(0.15, Math.cos(lat * RAD)));
    for (let dx = -reach; dx <= reach; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const bucket = buckets.get(`${x + dx},${y + dy}`);
        if (!bucket) continue;
        for (const [j, otherLon, otherLat] of bucket) {
          if (j === i || around[i].has(j)) continue;
          if (coastKm([lon, lat], [otherLon, otherLat]) > COAST_KM) continue;
          if (!waterBetween([lon, lat], [otherLon, otherLat])) continue;
          around[i].add(j);
          around[j].add(i);
        }
      }
    }
  }

  const fills = {};
  const tints = [];
  const rgb = [];

  /* The DSATUR order (CF-R335): next comes the country whose neighbours already wear the most different tints, ties
     going to the one with the most neighbours and then to the name. It is never sorted once and for all — a country's
     saturation only grows as its neighbours are coloured, so the claim is asked again for every one of them. */
  const saturated = (i) => {
    const used = new Set();
    for (const j of around[i]) if (tints[j] !== undefined) used.add(tints[j]);
    return used.size;
  };
  const ahead = (a, b) => {
    const sat = saturated(b) - saturated(a);
    if (sat) return sat;
    const degree = around[b].size - around[a].size;
    if (degree) return degree;
    return text(list[a]?.name) < text(list[b]?.name) ? -1 : 1;
  };
  const pending = list.map((_, i) => i).filter((i) => text(list[i]?.name));

  /** The tints a country may not take: the ones the countries beside it wear already, and the colours they wear them in. */
  const wornBy = (i) => {
    const worn = new Set();
    const colours = [];
    for (const j of around[i]) {
      if (tints[j] === undefined) continue;
      worn.add(tints[j]);
      colours.push(rgb[j]);
    }
    return { worn, colours };
  };

  /** The tints free for `i`, of the countries beside it, and the colours those countries wear. */
  const openTints = (i) => {
    const { worn, colours } = wornBy(i);
    return { open: PASTEL_KEYS.filter((k) => !worn.has(k)), colours };
  };

  /**
   * Turn over the chain of two tints through one country: every country of the run of countries beside one another that
   * wears one of the two takes the other. Proper wherever it lands — a country outside the run wears neither of the two,
   * and inside the run the turn only trades one for the other — and it takes the country it starts from off `from`, so
   * `from` can stand free for a country every tint of which a country beside it wears (CF-R337). Turning the same chain
   * back the other way is its own undo.
   */
  const turnChain = (start, from, to) => {
    const run = [start];
    const inRun = new Set(run);
    for (let n = 0; n < run.length; n += 1) {
      for (const j of around[run[n]]) {
        if (inRun.has(j) || (tints[j] !== from && tints[j] !== to)) continue;
        inRun.add(j);
        run.push(j);
      }
    }
    for (const j of run) {
      const strong = held.has(text(list[j]?.name));
      tints[j] = tints[j] === from ? to : from;
      rgb[j] = (strong ? PASTEL_HELD_RGB : PASTEL_RGB)[tints[j]];
      fills[text(list[j].name)] = (strong ? PASTELS_HELD : PASTELS)[tints[j]];
    }
  };

  /**
   * Free one tint for `i`, every one of which a country beside it wears (CF-R337). The tint the fewest of those
   * countries wear is the one turned over, and the country wearing it — the first of them in the land file's order —
   * takes another: each tint in turn, the furthest from the colours of the countries beside it first. Where a single
   * country wears it, a turn that does not free the tint is turned back and the next tint tried; where more than one
   * wears it, the turn stands and the round is begun again with the count one the lower. The rounds are bounded by the
   * number of countries beside `i`.
   * @returns the tints free for `i` once the chain has been turned, or null when no chain could free one
   */
  const freeOne = (i) => {
    for (let round = 0; round <= around[i].size; round += 1) {
      const wearers = PASTEL_KEYS.map(() => []);
      for (const j of around[i]) {
        if (tints[j] === undefined) continue;
        wearers[tints[j]].push(j);
      }
      for (const wearer of wearers) wearer.sort((a, b) => a - b);
      let from = PASTEL_KEYS[0];
      for (const k of PASTEL_KEYS) if (wearers[k].length < wearers[from].length) from = k;
      if (!wearers[from].length) return openTints(i); // a tint stands free for it already
      const j = wearers[from][0];
      const alone = wearers[from].length === 1;
      const rowRgb = held.has(text(list[j]?.name)) ? PASTEL_HELD_RGB : PASTEL_RGB;
      const seen = [];
      for (const n of around[j]) if (tints[n] !== undefined) seen.push(rgb[n]);
      const turns = PASTEL_KEYS.filter((k) => k !== from).map((k) => {
        let gap = Infinity;
        for (const colour of seen) gap = Math.min(gap, apart(rowRgb[k], colour));
        return { k, gap };
      });
      turns.sort((a, b) => b.gap - a.gap || a.k - b.k);
      for (const { k } of turns) {
        turnChain(j, from, k);
        const free = openTints(i);
        if (free.open.length) return free;
        if (alone) turnChain(j, k, from); // put it back and try the next tint
        else break;
      }
    }
    return null;
  };

  while (pending.length) {
    let at = 0;
    for (let n = 1; n < pending.length; n += 1) if (ahead(pending[n], pending[at]) < 0) at = n;
    const i = pending.splice(at, 1)[0];
    const name = text(list[i].name);
    const strong = held.has(name);
    const row = strong ? PASTELS_HELD : PASTELS;
    const rowRgb = strong ? PASTEL_HELD_RGB : PASTEL_RGB;
    /* Every tint worn beside `i` is freed for it by a chain turned over (CF-R337). Where no chain can free one — every
       tint of which worn by more than one of the countries beside it and no run of them turning — it takes the tint
       furthest from the colours of the countries beside it whatever they wear, and one of them wears it: the last
       resort, and the one left when eight tints cannot hold the graph at all. */
    const read = openTints(i);
    const tinted = read.open.length ? read : freeOne(i) || read;
    const choice = tinted.open.length ? tinted.open : PASTEL_KEYS;
    let pick = choice[0];
    let best = -Infinity;
    for (const k of choice) {
      let gap = Infinity;
      for (const colour of tinted.colours) gap = Math.min(gap, apart(rowRgb[k], colour));
      if (gap > best) {
        best = gap;
        pick = k;
      }
    }
    tints[i] = pick;
    rgb[i] = rowRgb[pick];
    fills[name] = row[pick];
  }
  return fills;
}

/** A country's rings: land.js's `rings`, or the GeoJSON geometry behind it — both [[lon, lat], …]. */
function ringsOf(country) {
  if (Array.isArray(country?.rings)) return country.rings;
  const geometry = country?.geometry;
  if (geometry?.type === 'Polygon') return Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
  if (geometry?.type === 'MultiPolygon') {
    return (Array.isArray(geometry.coordinates) ? geometry.coordinates : []).flatMap((polygon) => polygon || []);
  }
  return [];
}

/**
 * The near-side runs of a ring, in viewBox units: `onto` reads a [lon, lat] pair into where it stands on the picture, in
 * the same units, or null when it is on the far side of the ball. A far-side point ends a run: joining across it would
 * pull the land round the back of the ball. `whole` says no point was dropped, the only case a run may be closed again.
 */
function runsOf(ring, onto) {
  const runs = [];
  let run = [];
  let whole = true;
  for (const point of Array.isArray(ring) ? ring : []) {
    const u = onto(point?.[0], point?.[1]);
    if (!u) {
      whole = false;
      if (run.length > 1) runs.push(run);
      run = [];
      continue;
    }
    run.push(u);
  }
  if (run.length > 1) runs.push(run);
  return { runs, whole };
}

/** One country as path data: every run of every ring, read through `onto`. Null when none of it is on this side. */
function landPath(country, onto) {
  const parts = [];
  for (const ring of ringsOf(country)) {
    const { runs, whole } = runsOf(ring, onto);
    for (const run of runs) {
      const d = `M${run.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;
      parts.push(whole ? `${d}Z` : d);
    }
  }
  return parts.length ? parts.join('') : null;
}

/**
 * What an elastic looks like at the width the page is read at, in screen px: a strand, the paper casing round it, the
 * pitch the strands of a pair keep between them and the crown off its chord. `focus` is a chip or a place having picked
 * them out. The still ball is the only picture that wears them thicker for it: js/map-b/globe.js draws its arcs at one
 * width whatever picked them out.
 */
function elasticSize(focus) {
  const vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280;
  const t = Math.min(1, Math.max(0, (vw - 375) / (1280 - 375)));
  const lerp = (pair) => pair[0] + (pair[1] - pair[0]) * t;
  const core = lerp(ELASTIC.core) * (focus ? ELASTIC.focus : 1);
  return {
    core,
    casing: core + lerp(ELASTIC.edge) * 2,
    pitch: core + lerp(ELASTIC.gap),
    crown: lerp(ELASTIC.crown),
  };
}

/** A stroke width in the px it is written in, to the hundredth `styleElastics` sews with — so that the stitches a thread
    is cut at, which are measured against it, agree with the stroke they hang on (CF-R369). */
const pxWidth = (value) => Math.round((Number(value) || 0) * 100) / 100;

/** How far (x, y) may run along the unit (dx, dy) before it leaves a w x h box inset by `margin`. */
function toEdge(x, y, dx, dy, w, h, margin) {
  let best = Infinity;
  if (dx > 1e-6) best = Math.min(best, (w - margin - x) / dx);
  else if (dx < -1e-6) best = Math.min(best, (margin - x) / dx);
  if (dy > 1e-6) best = Math.min(best, (h - margin - y) / dy);
  else if (dy < -1e-6) best = Math.min(best, (margin - y) / dy);
  return Number.isFinite(best) ? Math.max(0, best) : Infinity;
}

/** A strand's colour from the record the page passed, or ink when it carries none. */
function strandColor(strandsById, key) {
  const strand = strandsById && typeof strandsById.get === 'function' ? strandsById.get(key) : strandsById?.[key];
  return text(strand?.color) || INK;
}

/**
 * The threads as elastic rows, one per thread. A pair's rows run from the place whose id comes first, whichever way the
 * strand goes, so the threads of one pair share a crown and stand side by side at one pitch — copies of one curve, and
 * two copies of a curve shifted along its own axis never cross. `off` is the row's place in that spacing, counted in
 * pitches either side of the chord, and `id` names this one thread so the opening can sew it and unsew it without
 * touching its twins (CF-R326). `rev` says the row runs backwards over the pair, its offering place at the far end,
 * which is the end a drawn-out thread starts from. A thread with a place that has no patch is left out: it is on the
 * far side.
 */
function elasticRows(list, byId, strandsById) {
  const order = [];
  const pairs = new Map();
  for (const thread of Array.isArray(list) ? list : []) {
    const fromId = text(thread?.from);
    const toId = text(thread?.to);
    if (!fromId || !toId || fromId === toId || !byId.has(fromId) || !byId.has(toId)) continue;
    const back = fromId > toId;
    const key = `${back ? toId : fromId}|${back ? fromId : toId}`;
    const strand = text(thread?.strand);
    const row = {
      a: back ? toId : fromId,
      b: back ? fromId : toId,
      key,
      id: `${fromId}>${toId}/${strand}`,
      rev: back,
      from: fromId,
      to: toId,
      strand,
      off: 0,
      color: strandColor(strandsById, strand),
    };
    const run = pairs.get(key);
    if (run) run.push(row);
    else pairs.set(key, [row]);
    order.push(row);
  }
  const twins = new Map();
  for (const run of pairs.values()) {
    run.forEach((row, i) => {
      row.off = i - (run.length - 1) / 2;
    });
  }
  for (const row of order) {
    const n = (twins.get(row.id) || 0) + 1;
    twins.set(row.id, n);
    if (n > 1) row.id = `${row.id}#${n}`; // the rare twin, named apart so both are sewn
  }
  return order;
}

/**
 * The piece of a quadratic between u and v of its own length, as path data — one unbroken curve, so an elastic cut back
 * at both ends for the patches it runs between is still one path: the stitches it wears are a pattern drawn along it
 * (`stitch`), not a cut in it (CF-R369). The points of a quadratic are its
 * blossom b(s, t) on the diagonal, and b(u, u), b(u, v), b(v, v) are the control points of the piece itself.
 */
function elasticPath(a, c, b, u, v) {
  const at = (s, t) => [
    (1 - s) * (1 - t) * a[0] + (s + t - 2 * s * t) * c[0] + s * t * b[0],
    (1 - s) * (1 - t) * a[1] + (s + t - 2 * s * t) * c[1] + s * t * b[1],
  ];
  const words = (p) => `${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`;
  return `M${words(at(u, u))}Q${words(at(u, v))} ${words(at(v, v))}`;
}

let clips = 0;

/**
 * Build the still ball in `el`: the blue disc, the land, the patches over it, the elastics between them.
 *
 * @param {object} options see the header; `reduced` has the whole picture there at once and still, with nothing sewn out
 *   and no ring spread, which is the one thing a pick still does to it (CF-R326)
 * @returns {{setThreads: Function, select: Function, destroy: Function}} the controller main.js drives
 */
export function createStill({ el, places, strandsById, land, reduced = false, onPick } = {}) {
  const idle = { setThreads: () => {}, select: () => {}, destroy: () => {} };
  if (!el || typeof document === 'undefined') return idle;

  const host = el;
  host.style.position = 'relative';

  const clip = `mb-still-disc-${(clips += 1)}`;
  const svg = svgNode('svg', {
    class: 'still-globe',
    viewBox: `0 0 ${VB} ${VB}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label': 'The plain blue ball with the places sewn on it, and the threads between them',
  });
  svg.style.display = 'block';
  svg.style.width = '100%';
  // The box is the picture: it takes the 60svh cap css/map-b.css puts on it, and the viewBox takes its own shape (CF-R355).
  svg.style.height = '100%';

  const defs = svgNode('defs');
  const clipPath = svgNode('clipPath', { id: clip });
  const clipDisc = svgNode('circle', {}); // the disc that clips the land and the elastics: part of the ball
  clipPath.appendChild(clipDisc);
  defs.appendChild(clipPath);
  svg.appendChild(defs);

  /* The sea: one flat site blue over the whole disc, nothing wound on it and no darker patch on it (CF-R313). */
  const disc = svgNode('circle', { class: 'still-disc', fill: BLUE });
  svg.appendChild(disc);

  const fills = countryFills(land, places);
  host.mbLandFills = fills; // the fill of every country, the same reading js/map-b/globe.js leaves on its box
  const landLayer = svgNode('g', { class: 'still-land', 'clip-path': `url(#${clip})` });
  svg.appendChild(landLayer);

  /* The elastics, over the land and under the rim: every paper casing first and every strand over it, so where two
     threads cross neither cuts a gap in the other. The layer is clipped by the disc, being part of the ball. */
  const elasticLayer = svgNode('g', { class: 'mb-elastic-layer', 'clip-path': `url(#${clip})` });
  const caseLayer = svgNode('g', { class: 'mb-elastic-cases', fill: 'none', 'stroke-linecap': 'round' });
  const coreLayer = svgNode('g', { class: 'mb-elastic-strands', fill: 'none', 'stroke-linecap': 'round' });
  elasticLayer.append(caseLayer, coreLayer);
  svg.appendChild(elasticLayer);

  const rim = svgNode('circle', {
    class: 'still-rim',
    fill: 'none',
    stroke: INK,
    'stroke-width': RIM.width,
    'stroke-dasharray': RIM.dash,
  });
  svg.appendChild(rim);

  host.appendChild(svg);
  /* What the check run reads off the box, as js/map-b/globe.js leaves it (CF-R313): the threads drawn, and `off` for the
     dash, since nothing on this ball runs — an elastic wears the resting pattern standing still on it (CF-R369). The
     opening the ball plays (CF-R326) is what the box says it is on. */
  host.dataset.threads = '0';
  host.dataset.dash = 'off';
  host.dataset.intro = 'pending';

  const canInert = typeof HTMLElement !== 'undefined' && 'inert' in HTMLElement.prototype;

  /* The frame (CF-R355): the resting view js/map-b/globe.js solves for, asked of this element's own shape and drawn with
     here, so the two pictures are one picture. It is solved once per shape of the box and not once per answer — `paint`
     runs on every setThreads too, and a chip pressed is no reason to redraw the land under it — so the shape it was
     solved for is kept and asked for again only when the box has changed. */
  let frame = null;
  let spots = []; // the places the frame has, each with the words it wears and the px it was nudged to clear its neighbours
  let spotById = new Map();
  let scale = VB / FALLBACK_SIDE; // viewBox units to a screen px, the shape of the box being solved for
  let wide = 0;
  let tall = 0;
  let across = VB; // the box in viewBox units, so one unit is the same share of the picture on every side
  let down = VB;
  let midX = VB / 2; // and the middle of the box, in the same units
  let midY = VB / 2;

  /** Where a [lon, lat] stands in viewBox units, or null when it is on the far side of the ball and has no picture. */
  function onto(lon, lat) {
    const lo = coord(lon);
    const la = coord(lat);
    const at = lo === null || la === null || !frame ? null : frame.at(lo, la);
    return at ? { x: midX + at.x * scale, y: midY + at.y * scale } : null;
  }

  /**
   * Solve the frame for the shape of the box now, and lay the picture out with it: the viewBox takes that shape, the
   * disc, the clip and the rim stand in the middle of it, and the land is drawn through the new reading.
   * @returns {boolean} whether the frame was solved again, which is the only time the land and the box's own words are
   *   worth redrawing
   */
  function solve() {
    const w = host.clientWidth || FALLBACK_SIDE;
    const h = host.clientHeight || FALLBACK_SIDE;
    if (frame && w === wide && h === tall) return false;
    const solved = restingFrame(places, w, h);
    if (!solved) return false;
    wide = w;
    tall = h;
    frame = solved;
    spots = solved.spots;
    spotById = new Map(spots.map((spot) => [spot.id, spot]));
    scale = VB / Math.min(w, h);
    across = w * scale;
    down = h * scale;
    midX = across / 2;
    midY = down / 2;
    svg.setAttribute('viewBox', `0 0 ${across} ${down}`);
    for (const node of [clipDisc, disc, rim]) {
      node.setAttribute('cx', midX);
      node.setAttribute('cy', midY);
      node.setAttribute('r', DISC_R);
    }
    for (const node of Array.from(landLayer.childNodes)) node.remove();
    for (const country of Array.isArray(land) ? land : []) {
      const d = landPath(country, onto);
      if (!d) continue;
      landLayer.appendChild(
        svgNode('path', {
          class: 'still-country',
          'data-country': text(country?.name),
          d,
          fill: fills[text(country?.name)] || PAPER,
          stroke: PAPER, // the border and the coast: one thin continuous paper seam, as on the ball that turns
          'stroke-width': SEAM.width,
          'stroke-linejoin': 'round',
        }),
      );
    }
    // The resting view of the picture the page is shown, as js/map-b/globe.js leaves it on its own box (CF-R355).
    const held = {
      lat: frame.aim.lat.toFixed(2),
      lng: frame.aim.lng.toFixed(2),
      alt: frame.altitude.toFixed(3),
    };
    if (host.dataset.homeLat !== held.lat) host.dataset.homeLat = held.lat;
    if (host.dataset.homeLng !== held.lng) host.dataset.homeLng = held.lng;
    if (host.dataset.homeAlt !== held.alt) host.dataset.homeAlt = held.alt;
    return true;
  }

  /** The words a patch wears under its marker, slid the way the frame slid them (CF-R361): the very markup
      js/map-b/globe.js hangs on its own patches, out of the same solver, so the two pictures say the same thing in the
      same place. A patch is rebuilt with the words it was not already wearing and left alone with the ones it has. */
  function wearNames(node, spot) {
    const side = spot?.name?.side || '';
    if (node.dataset.nameSide !== side) {
      if (side) node.dataset.nameSide = side;
      else delete node.dataset.nameSide;
    }
    const words = spot?.name?.words || [];
    const shift = `${Math.round(spot?.name?.shift || 0)}px`;
    const px = `${frame.size.px}px`;
    const held = node.querySelector('.mb-name');
    if (held) held.style.setProperty('--name-shift', shift);
    if (held && held.dataset.words === words.join('|') && held.style.fontSize === px) return;
    if (held) held.remove();
    const made = nameNode(words, frame.size, spot?.name?.shift);
    if (made) node.appendChild(made);
  }

  /** One patch: the contract's button, its marker and the words the frame gave its place, asking for its own clicks. It
      is born out of the picture and comes onto it with the opening, which is what makes it a place being sewn on rather
      than a label appearing. */
  function patchOf(spot) {
    const entry = spot.place;
    const group = text(entry?.group);
    const marker = text(entry?.marker);
    const name = text(entry?.name);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = group === 'pilot' || group === 'replication' ? `patch patch--${group}` : 'patch';
    button.dataset.id = spot.id;
    button.setAttribute('aria-pressed', 'false');
    const label = [name, [group, marker].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (label) button.setAttribute('aria-label', label);

    if (marker) button.appendChild(spanOf('patch-marker', marker));
    wearNames(button, spot);

    button.style.position = 'absolute';
    button.style.translate = '-50% -50%';
    button.style.zIndex = '2';
    button.style.visibility = 'hidden';
    button.style.pointerEvents = 'none';
    button.setAttribute('aria-hidden', 'true');
    if (canInert) button.inert = true;
    button.addEventListener('click', () => {
      if (typeof onPick === 'function') onPick(spot.id);
    });
    host.appendChild(button);
    return { id: spot.id, place: entry, node: button, x: midX, y: midY };
  }

  /* The frame is solved before the patches are made, since a patch is made out of a place the frame has and wears the
     words it gave that place (CF-R355). A place on the far side of the ball has no patch and no elastic, and the list
     beside the picture still holds it. */
  solve();
  const patches = [];
  const byId = new Map();
  for (const spot of spots) {
    if (!onto(spot.lon, spot.lat)) continue;
    const patch = patchOf(spot);
    patches.push(patch);
    byId.set(patch.id, patch);
  }

  const threads = new Map(); // one thread's id -> its elastic, sewn once and kept (CF-R326)
  let elastics = []; // the same elastics, in the order they were sewn: never thrown away and sewn again
  let selected = '';
  let focused = false;

  /**
   * Where every patch stands: the place the frame has it at, and the px it was nudged to clear its neighbours — the very
   * nudge the frame was solved with, so the picture and the plan are one layout and not two that happen to agree. The
   * button is placed by percentages of the box, which is what an absolutely positioned child reads them against, and the
   * viewBox takes the box's own shape, so a share of one is a share of the other (CF-R355).
   */
  function paintPatches() {
    for (const p of patches) {
      const spot = spotById.get(p.id);
      const at = spot ? onto(spot.lon, spot.lat) : null;
      if (!at) continue; // no picture of it on this side of the ball: it keeps the place it was given
      p.x = at.x + (spot?.nudge?.x || 0) * scale;
      p.y = at.y + (spot?.nudge?.y || 0) * scale;
      p.node.style.left = `${(p.x / across) * 100}%`;
      p.node.style.top = `${(p.y / down) * 100}%`;
    }
  }

  /** The words every patch wears, and the side of its patch they hang on (CF-R355). */
  function paintNames() {
    if (!frame) return;
    for (const p of patches) wearNames(p.node, spotById.get(p.id));
  }

  /** A name growing in with its dot (CF-R355): the same 380 ms and the same moment as the patch, on the name's own
      transform and about the edge it hangs from, so it opens out of its patch instead of sliding across the ball. The
      button is not touched — a patch never moves off the place the frame has it at — and a faded patch fades its words
      with them, being their parent. */
  function nameBeat(node, ms) {
    if (reduced || !node) return;
    const name = node.querySelector('.mb-name');
    if (!name || typeof name.animate !== 'function') return;
    if (typeof name.getAnimations === 'function') {
      for (const a of name.getAnimations()) {
        try {
          a.cancel();
        } catch {
          /* it is gone already */
        }
      }
    }
    try {
      name.animate(
        [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: ms, easing: EASE_OUT },
      );
    } catch {
      /* no Web Animations here */
    }
  }

  /**
   * Sew every elastic from where one patch stands to where the other one stands: cut back to the edge of each patch, low
   * and inside the picture, the strands of a pair side by side at one pitch. The px measure is read against the box the
   * ball is drawn in, so a strand keeps its 3 px at any size of picture and its crown stays a low one. At rest an elastic
   * is one whole curve from end to end, with no stretch and no bow in it; while the opening sews it on, the same curve is
   * written a share of its length at a time (CF-R326), which is what remembering its ends and its control point is for.
   * Every one of them is cut into the standing stitches of `stitch` as it is sewn, the way the live ball's threads are (CF-R369).
   */
  function sewElastics() {
    if (!elastics.length) return;
    const size = elasticSize(focused);
    const toUser = scale; // viewBox units to a screen px
    const pitch = size.pitch * toUser;
    const trim = ELASTIC.trim * toUser;
    const margin = ELASTIC.margin * toUser;
    for (const e of elastics) {
      const dx = e.b.x - e.a.x;
      const dy = e.b.y - e.a.y;
      const len = Math.hypot(dx, dy);
      const ux = len ? -dy / len : 0;
      const uy = len ? dx / len : 0;
      const ox = ux * e.off * pitch;
      const oy = uy * e.off * pitch;
      const mx = (e.a.x + e.b.x) / 2;
      const my = (e.a.y + e.b.y) / 2;
      // A crown is how far off its chord the pair's curve may go, and never out of the picture with it.
      const room = toEdge(mx + ox, my + oy, ux, uy, across, down, margin);
      const crown = size.crown * toUser > room ? room : size.crown * toUser;
      // The crown stands half way between the chord and the control point, so the control point is twice out.
      const qx = 2 * (mx + ux * crown) - mx + ox;
      const qy = 2 * (my + uy * crown) - my + oy;
      const ax = e.a.x + ox;
      const ay = e.a.y + oy;
      const bx = e.b.x + ox;
      const by = e.b.y + oy;
      e.u0 = len ? Math.min(0.38, trim / len) : 0;
      // A thread is sewn out from the place that offers the strand, which for the rows that run back over their pair is
      // the far end of the curve the pair shares.
      e.head = e.rev ? [bx, by] : [ax, ay];
      e.control = [qx, qy];
      e.tail = e.rev ? [ax, ay] : [bx, by];
      stitch(e, size);
      sewn(e, 1);
    }
  }

  /**
   * The paths of `rows`, one casing and one strand apiece, sewn once (CF-R326). A thread this ball has drawn before
   * keeps its two paths — an answer only puts them back on the ball or takes them off — so no click, and no step of the
   * opening, costs a path made or thrown away. The strand carries the thread's own two places and its strand, so the
   * layer says what runs where, and the widths are screen px on account of `vector-effect`.
   */
  function sew(rows) {
    for (const row of rows) {
      const here = threads.get(row.id);
      if (here) {
        here.off = row.off; // the pair it belongs to may have grown a twin since: the curve moves, the paths do not
        here.rev = row.rev;
        continue;
      }
      const shell = svgNode('path', {
        class: 'mb-elastic-case',
        stroke: PAPER,
        'vector-effect': 'non-scaling-stroke',
      });
      const strand = svgNode('path', {
        class: 'mb-elastic',
        stroke: row.color,
        'vector-effect': 'non-scaling-stroke',
        'data-from': row.from,
        'data-to': row.to,
      });
      if (row.strand) strand.setAttribute('data-strand', row.strand);
      const e = { id: row.id, row, a: byId.get(row.a), b: byId.get(row.b), off: row.off, rev: row.rev, shell, strand, shown: false };
      shell.style.display = 'none';
      strand.style.display = 'none';
      caseLayer.appendChild(shell);
      coreLayer.appendChild(strand);
      threads.set(row.id, e);
      elastics.push(e);
    }
    styleElastics();
  }

  /** The widths of every elastic: they follow the width of the screen and whether a chip or a place picked them out. */
  function styleElastics() {
    const size = elasticSize(focused);
    const core = pxWidth(size.core);
    const casing = pxWidth(size.casing);
    for (const e of elastics) {
      e.strand.setAttribute('stroke-width', core);
      e.shell.setAttribute('stroke-width', casing);
    }
  }

  /** With a chip or a place having picked threads out, the patches none of them reach fade — still tappable. */
  function fadePatches(rows) {
    const linked = new Set();
    for (const row of rows) {
      linked.add(row.a);
      linked.add(row.b);
    }
    for (const p of patches) p.node.classList.toggle('patch--faded', focused && !linked.has(p.id));
  }

  /* ---------------------------------------------------------------- */
  /* The opening (CF-R326)                                            */
  /* ---------------------------------------------------------------- */

  const appears = new Set(); // the places that have come onto the ball, in the order they came
  const acts = []; // what is still to play: { at, ms, run(p), end() }, on the clock the frames are timed with
  let plan = null; // the opening's running order: { places, links, linkSet, rank }
  let intro = 'pending'; // what the box says the opening has got to: pending, running or done
  let seen = true; // the ball is on the screen until a watcher says otherwise
  let raf = 0;
  let destroyed = false;

  /** What is due, played. Every act is timed on the clock, so a frame that came late is caught up rather than skipped —
      and they are played in the order they were scheduled, so a slow frame that brings several due at once never shows
      the places come on backwards or the count climb out of step. */
  function play(now) {
    let left = false;
    const owed = [];
    for (let i = 0; i < acts.length; i += 1) {
      const act = acts[i];
      if (now < act.at) {
        left = true;
        owed.push(act);
        continue;
      }
      const p = act.ms > 0 ? Math.min(1, (now - act.at) / act.ms) : 1;
      if (act.run) act.run(p);
      if (p < 1) {
        left = true;
        owed.push(act);
        continue;
      }
      if (act.end) act.end();
    }
    acts.length = 0;
    for (const act of owed) acts.push(act);
    return left;
  }

  const pump = (now) => {
    raf = 0;
    if (destroyed) return;
    if (play(now)) wake();
    else if (intro === 'running') endIntro();
  };

  /** Ask for the next frame, if anything is still owed one. */
  function wake() {
    if (destroyed || raf || typeof requestAnimationFrame !== 'function') return;
    raf = requestAnimationFrame(pump);
  }

  /** The cubic ease-out the shared motion table stands for, for a length drawn a frame at a time. */
  const eased = (p) => 1 - (1 - p) * (1 - p) * (1 - p);

  /** An elastic out of the picture, whole and ready to be sewn from the place that offers it. */
  function dark(e) {
    e.shown = false;
    e.shell.style.opacity = '';
    e.strand.style.opacity = '';
    e.shell.style.display = 'none';
    e.strand.style.display = 'none';
    sewn(e, 1);
  }

  /** An elastic at rest: whole from patch to patch, sewn in its own colour, and standing in the stitches `stitch` gave it
      — the pattern every thread of the live ball runs in, which on this ball never runs (CF-R369). */
  function live(e) {
    e.shown = true;
    e.shell.style.display = '';
    e.strand.style.display = '';
    e.shell.style.opacity = '1';
    e.strand.style.opacity = '1';
    sewn(e, 1);
  }

  /** `p` of an elastic sewn, from the place that offers the strand (CF-R326). One quadratic written twice a frame is the
      whole of the cost: the paths, their widths and the places they run between are untouched. */
  function sewn(e, p) {
    if (!e.head) return;
    const u0 = e.u0 || 0;
    const d = elasticPath(e.head, e.control, e.tail, u0, u0 + (1 - 2 * u0) * Math.max(0.004, p));
    e.strand.setAttribute('d', d);
    e.shell.setAttribute('d', d);
  }

  /** The stitches an elastic wears, standing and never running (CF-R369): the shares of its own whole length
      js/map-b/globe.js cuts its threads at, written out in screen px, since `vector-effect: non-scaling-stroke` keeps the
      whole stroke, its dash pattern with it, out of the viewBox scaling. Counted over the whole curve rather than the
      part of it sewn on so far, so a thread being drawn grows through its stitches instead of rescaling them. The casing
      is cut to the same pattern as the strand it holds, so the sea shows through the gaps of a thread rather than a band
      of paper. Nothing is made to move: this ball is the one that stands. */
  function stitch(e, size) {
    if (!e.head) return;
    const [hx, hy] = e.head;
    const [qx, qy] = e.control;
    const [tx, ty] = e.tail;
    // The crown of an elastic is low, so the two legs of its control point stand for the curve to within a hair.
    const span = (Math.hypot(qx - hx, qy - hy) + Math.hypot(tx - qx, ty - qy)) / scale;
    if (!(span > 0)) return;
    const period = (STITCH.len + STITCH.gap) * span;
    const reach = (STITCH.tip * span).toFixed(2);
    // A round cap hangs half a stroke past the end of every dash, so a dash is cut back by the two of them and the gap
    // stays the gap the pattern asked for — the casing, being the wider stroke, cut back by the more with it.
    for (const [path, over] of [[e.strand, pxWidth(size.core)], [e.shell, pxWidth(size.casing)]]) {
      const dash = Math.max(0.4, STITCH.len * span - over);
      path.setAttribute('stroke-dasharray', `${dash.toFixed(2)} ${Math.max(0.3, period - dash).toFixed(2)}`);
      path.setAttribute('stroke-dashoffset', reach);
    }
  }

  /** So many elastics are on the ball: what data-threads has always said, now counted as the opening sews them. */
  function publish() {
    let n = 0;
    for (const e of elastics) if (e.shown) n += 1;
    const words = String(n);
    if (host.dataset.threads !== words) host.dataset.threads = words;
  }

  /** The state every answer is left in: whole, or gone — nothing half-sewn and nothing half-faded. */
  function snap() {
    acts.length = 0;
    for (const e of elastics) {
      if (e.shown) live(e);
      else dark(e);
    }
  }

  /** One thread sewn out from the place that offers it, over `ms`, and its far end nodded at when it is reached. It
      comes onto the ball when its own turn arrives, not when it is put in the queue: a thread counted sewn the moment it
      was scheduled would send data-threads up the whole way in the one frame the opening is planned in. */
  function drawIn(e, at, ms) {
    acts.push({
      at,
      ms,
      run: (p) => {
        if (!e.shown) {
          e.shown = true;
          e.shell.style.display = '';
          e.strand.style.display = '';
          e.shell.style.opacity = '1';
          e.strand.style.opacity = '1';
          publish();
        }
        sewn(e, eased(p));
      },
    });
    acts.push({ at: at + ms, ms: 0, end: () => { live(e); publish(); nodTo(e.row.to); } });
  }

  /** An elastic coming back without a sequence: whole, and fading up over `ms`. */
  function fadeUp(e, at, ms) {
    live(e);
    e.shell.style.opacity = '0';
    e.strand.style.opacity = '0';
    acts.push({
      at,
      ms,
      run: (p) => {
        e.shell.style.opacity = String(p);
        e.strand.style.opacity = String(p);
      },
      end: () => {
        e.shell.style.opacity = '1';
        e.strand.style.opacity = '1';
        publish();
      },
    });
    publish();
  }

  /** An elastic the next answer has no place for: faded out, then taken back out of the picture. */
  function fadeOut(e, at, ms) {
    acts.push({
      at,
      ms,
      run: (p) => {
        e.shell.style.opacity = String(1 - p);
        e.strand.style.opacity = String(1 - p);
      },
      end: () => {
        dark(e);
        publish();
      },
    });
  }

  /** One thin ink ring spread off a patch and gone: the mark a place coming onto the ball leaves behind. */
  function ring(node, soft, delay) {
    if (reduced || !node || typeof node.animate !== 'function') return;
    const dot = document.createElement('span');
    dot.className = 'patch-ring';
    dot.setAttribute('aria-hidden', 'true');
    node.appendChild(dot);
    const gone = () => dot.remove();
    try {
      const a = dot.animate(
        [{ transform: 'scale(0.6)', opacity: soft ? 0.55 : 0.85 }, { transform: `scale(${soft ? 1.9 : 2.3})`, opacity: 0 }],
        { duration: soft ? RING_MS - 110 : RING_MS, delay: delay || 0, easing: EASE_OUT, fill: 'forwards' },
      );
      if (a && a.finished) a.finished.then(gone, gone);
      else setTimeout(gone, RING_MS + (delay || 0) + 160);
    } catch {
      gone(); /* no Web Animations here: the patch's own state is the answer */
    }
  }

  /** A beat on the marker alone: the button's box is where the patch is, and a patch never moves off it. */
  function beat(node, frames, ms) {
    if (reduced || !node) return;
    const marker = node.firstElementChild;
    if (!marker || typeof marker.animate !== 'function') return;
    if (typeof marker.getAnimations === 'function') {
      for (const a of marker.getAnimations()) {
        try {
          a.cancel();
        } catch {
          /* it is gone already */
        }
      }
    }
    try {
      marker.animate(frames, { duration: ms, easing: EASE_OUT });
    } catch {
      /* no Web Animations here */
    }
  }

  /** The pressed beat, and two soft rings: a place answers a hand before it is chosen (CF-R326). */
  function press(node) {
    beat(node, [{ transform: 'scale(0.9)' }, { transform: 'scale(1.1)', offset: 0.55 }, { transform: 'scale(1)' }], CLICK_MS);
    ring(node, true, 0);
    ring(node, true, 110);
  }

  /** A place coming onto the ball: it grows in the spot it rests in, nothing slides in. Quietly, when the opening a
      click cut short owed it a place it never got to. */
  function showPlace(id, quiet) {
    if (appears.has(id)) return;
    const p = byId.get(id);
    if (!p) return;
    appears.add(id);
    p.node.dataset.shown = 'true';
    p.node.style.visibility = 'visible';
    p.node.style.pointerEvents = 'auto';
    p.node.removeAttribute('aria-hidden');
    if (canInert) p.node.inert = false;
    if (quiet) return;
    beat(p.node, [{ transform: 'scale(0)' }, { transform: `scale(${POP_OVER})`, offset: 0.72 }, { transform: 'scale(1)' }], POP_MS);
    nameBeat(p.node, POP_MS); // its words grow in with it, the same moment and the same length (CF-R355)
    ring(p.node, false, 0);
  }

  /** The place a thread has just been sewn to: a nod, not a jump. */
  function nodTo(id) {
    const p = byId.get(id);
    if (!p) return;
    beat(p.node, [{ transform: 'scale(1)' }, { transform: `scale(${NOD_OVER})`, offset: 0.45 }, { transform: 'scale(1)' }], NOD_MS);
  }

  /** The opening's running order: the places A to D then 1 to 5, and the threads by the place they start at. */
  function planOf(rows) {
    const order = patches
      .slice()
      .sort((a, b) => byMarker(a.place, b.place))
      .map((patch) => patch.id);
    const at = new Map(order.map((id, i) => [id, i]));
    const links = rows
      .slice()
      .sort((a, b) => (at.has(a.from) ? at.get(a.from) : order.length) - (at.has(b.from) ? at.get(b.from) : order.length) || a.to.localeCompare(b.to))
      .map((row) => row.id);
    plan = { places: order, links, linkSet: new Set(links), rank: new Map(links.map((id, i) => [id, i])) };
  }

  /** The opening, once, when the ball is on the screen to be seen: the picture whole and still, then the places one by
      one, then the threads one by one — and the whole of it inside INTRO_MS, whatever the number of threads. A box the
      page has never put a watcher on is a box nobody can tell is off the screen, so it is taken at its word. */
  const inView = () => {
    if (typeof window === 'undefined' || typeof host.getBoundingClientRect !== 'function') return true;
    const at = host.getBoundingClientRect();
    return at.bottom > 0 && at.right > 0 && at.top < (window.innerHeight || 0) && at.left < (window.innerWidth || 0);
  };

  function startIntro() {
    if (destroyed || intro !== 'pending' || !plan || !seen || (watcher && !inView())) return;
    if (reduced) {
      endIntro(true); // motion off: everything there at once, whole and still
      return;
    }
    intro = 'running';
    host.dataset.intro = intro;
    const at = clock();
    const places = plan.places;
    for (let i = 0; i < places.length; i += 1) acts.push({ at: at + i * POP_STEP, ms: 0, run: () => showPlace(places[i]) });
    const first = at + Math.max(0, places.length - 1) * POP_STEP + POP_MS;
    const links = plan.links;
    const room = Math.max(0, INTRO_MS - (first - at) - LINK_MS);
    const step = links.length > 1 ? Math.min(LINK_STEP, room / (links.length - 1)) : 0;
    for (let i = 0; i < links.length; i += 1) {
      const e = threads.get(links[i]);
      if (e) drawIn(e, first + i * step, LINK_MS);
    }
    wake();
  }

  /** The opening over — played out or cut short: everything it was bringing onto the ball is there, at once. */
  function endIntro(quiet) {
    if (destroyed) return;
    if (plan) {
      for (const id of plan.places) showPlace(id, quiet);
      for (const e of elastics) {
        if (plan.linkSet.has(e.id)) live(e);
        else dark(e);
      }
    } else {
      snap();
    }
    publish();
    intro = 'done';
    host.dataset.intro = intro;
  }

  /**
   * The answer to a chip, a place or a clear (CF-R326): the elastics it leaves behind fade, its own are sewn out one by
   * one in the order the opening uses and each place one reaches nods, and the places none of them reach step back.
   * Clearing brings every elastic back together, with no new sequence.
   */
  function answer(rows, focus) {
    snap();
    fadePatches(rows);
    const linked = new Set();
    for (const row of rows) {
      linked.add(row.from);
      linked.add(row.to);
    }
    const want = new Set(rows.map((row) => row.id));
    if (reduced) {
      // Motion off: nothing is sewn out and nothing is sequenced — a pick only fades (CF-R326).
      for (const e of elastics) {
        if (want.has(e.id)) live(e);
        else dark(e);
      }
      publish();
      return;
    }
    const at = clock();
    const gone = [];
    const coming = [];
    for (const e of elastics) {
      if (e.shown && !want.has(e.id)) gone.push(e);
      else if (!e.shown && want.has(e.id)) coming.push(e);
    }
    for (const e of gone) fadeOut(e, at, PICK_FADE_MS);
    const head = at + (gone.length ? PICK_FADE_MS : 0);
    if (!focus) {
      for (const e of coming) fadeUp(e, head, CLEAR_MS);
    } else {
      const order = plan ? plan.rank : new Map();
      coming.sort((a, b) => (order.has(a.id) ? order.get(a.id) : 1e6) - (order.has(b.id) ? order.get(b.id) : 1e6));
      for (let i = 0; i < coming.length; i += 1) drawIn(coming[i], head + i * PICK_STEP, LINK_MS);
    }
    wake();
  }

  /** Put the patches where the frame has them, wear the words it gave them, and re-sew every elastic between where they
      now stand. The frame is solved again only when the element's own shape changed (CF-R355). */
  function paint() {
    solve();
    paintPatches();
    paintNames();
    styleElastics(); // the width of the screen is the width of a strand
    sewElastics();
  }

  /** Press one patch: the beat it answers with, and the lean of a ball that never leans. Its threads, and the fading of
      the patches none of them reach, come with the next setThreads. */
  function select(id) {
    if (destroyed) return;
    if (intro !== 'done') endIntro(true); // a place picked out of a ball still being sewn is answered at once (CF-R326)
    selected = text(id);
    for (const p of patches) {
      const on = selected !== '' && p.id === selected;
      p.node.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) press(p.node);
    }
  }

  /** Sew the elastics of `list` (the place ids [{from, to, strand}] threads.js returns), `focus` picking them out. */
  function setThreads(list, opts = {}) {
    if (destroyed) return;
    const focus = !!(opts && opts.focus);
    focused = focus;
    const rows = elasticRows(list, byId, strandsById);
    const first = !plan;
    if (first) planOf(rows);
    sew(rows); // the paths this answer can ever need, made once
    paint(); // and sewn from where the patches now stand
    if (first && intro === 'pending') {
      publish();
      startIntro(); // the places come onto the ball, then the threads — a ball out of sight waits to be seen (CF-R326)
      return;
    }
    if (intro !== 'done') endIntro(true);
    answer(rows, focus);
  }

  let observer = null;
  const onResize = () => paint();
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(onResize);
    observer.observe(host);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  // The opening is played when the ball is on the screen to be seen, which is the same rule the ball that turns keeps.
  let watcher = null;
  if (typeof IntersectionObserver === 'function') {
    watcher = new IntersectionObserver((records) => {
      if (destroyed) return;
      seen = records.some((record) => record.isIntersecting);
      if (seen) startIntro();
    });
    watcher.observe(host);
  }

  paint();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    acts.length = 0;
    if (observer) observer.disconnect();
    else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
    if (watcher) watcher.disconnect();
    for (const p of patches) p.node.remove();
    svg.remove();
    elastics = [];
    threads.clear();
    appears.clear();
    plan = null;
  }

  return { setThreads, select, destroy };
}
