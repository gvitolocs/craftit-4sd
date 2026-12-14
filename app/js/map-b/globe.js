/**
 * The globe of /map-b (Change CF-C074, framed by CF-R276, the moving threads by CF-R313, the quiet opening and the flat
 * sea by CF-R317, the tints by CF-R324, the sea left unpainted by CF-R335, the opening's own order by CF-R347, the names
 * and the resting view by CF-R355): the globe.gl controller.
 *
 * createGlobe({ el, places, strandsById, land, reduced, onPick }) -> controller | null
 *   el          the div the ball is built in; it is measured here, styled by css/map-b.css, and carries the view it
 *               shows as data-lat / data-lng / data-alt for a checker to read, the resting view that was solved for as
 *               data-home-lat / data-home-lng / data-home-alt (CF-R355), the fill of every country on it as mbLandFills
 *               (CF-R305), and the sewing as data-threads (how many arcs), data-dash ("on" while the
 *               dashes run, "off" when the threads stand as whole lines) and data-dash-ms (how long one takes to
 *               travel its arc, CF-R324) for the same checker (CF-R313), and how far it
 *               has got through its opening as data-intro (CF-R326)
 *   places      the ecosystem entries; the ones with a lat and a lon become patches, each wearing its city and its
 *               country beside it (CF-R355)
 *   strandsById Map (or list, or plain object) of strand id -> strand record, for the thread colours
 *   land        LAND from js/map-b/land.js: [{ name, rings: [ [[lon,lat], …] ] }]; fetched itself when absent
 *   reduced     motion off: the ball stands on its resting view, takes no drag and never wobbles; the threads wear the
 *               same dash pattern the running ball does and never run (CF-R369)
 *   onPick      called with a place id when its patch is clicked or activated by keyboard
 *   controller  { setThreads(list), select(placeIdOrNull), destroy() }
 *   null        when there is no el, no WebGL context, no globalThis.Globe, or when building throws — it never throws
 *               itself, and the page then shows js/map-b/still.js instead
 *
 * The sea is the page (CF-R335): the ball paints nothing at all, and the blue laid on its box by css/map-b.css is the
 * water. Nothing is wound on it — no band, no stripe and no darker patch (CF-R313) — and the wool js/map-b/yarn.js
 * wound is not drawn anywhere any more, in the ball or in the still picture.
 *
 * The ball's material is a depth stub rather than a surface. globe.gl hangs an ambient at intensity π and a directional
 * light on the scene for it, and a lit material answers with whatever brightness the height the camera is held at works
 * out — the one blue came off the screen #549cdc at a desk's width and #569fe0 on a phone's column, which is the fault,
 * not a difference between the two balls — and a colour carried by the emissive is still added to whatever the light
 * makes of it. So colourWrite is turned off instead: no pixel of the ball is ever written, and no light, emissive or
 * colour maths stands between the water and the screen. depthWrite stays on, the material stays opaque, and the ball is
 * drawn before the land, so it still hides the far side of itself — which is all it does. The land is unlit outright:
 * globe.gl caps its polygons with an unlit MeshBasicMaterial of its own, so the pastel a country is given is the colour
 * it draws in (CF-R324).
 *
 * The ball is Europe, and nothing else. The resting view is solved, not fixed (CF-R355): `restingFrame` measures the
 * room every name takes, lays the box the nine places and their names stand in over FILL of the picture at the zoom
 * that holds them all inside it with FRAME_ROOM of ground round them, and then moves the aim until that box stands in
 * the middle of the picture — the same room left and right and above and below, recomputed on every resize and sprung
 * back to when a drag or a pick lets go. Europe's own edges are held by the same rule (CF-R357): EUROPE_EDGE is searched
 * for like the places, the farthest of the three altitudes is the frame, and the box it is centred on is the places and
 * those points together, so the picture stands on Europe and not only on the nine. So Europe fills the picture and the
 * ball is the bigger thing: it runs past the box it is seen in, and never stands as a whole disc with the ground all
 * round it. The orbit controls' turn, zoom and pan are off and there is no spin: the pointer is taken here, and the view
 * is written
 * by hand from a spring. A drag leans the ball at most TILT.lng degrees sideways and TILT.lat up and down, with the
 * resistance growing as it approaches the lean, because a lean that ran to a hard edge would read as a wall. Letting
 * go springs back to the view it was held at — the resting view, or the lean of a chosen place — in about a second with
 * one or two soft overshoots, which stay inside the same limits; a chosen place leans the ball halfway towards it and
 * stays there. The wheel is never taken from the page, and on touch a vertical swipe is the page's and only a sideways
 * one is the ball's. So: it jiggles, and it can never reach another continent.
 *
 * Every patch wears its place (CF-R355, under the dot since CF-R361): the city over its country in capitals, two centred
 * rows, N27 bold in ink with an outline of paper, hung under its patch by css/map-b.css. Where words, or a word and the
 * dot beside it, cut into each other `planSlides` slides them apart sideways, just enough to clear and no further than
 * NAME.slide. The words are read off the screen once, in a host of their own, before a single patch is drawn, so the view
 * is planned at the room they truly take; and a name is a child of its button, so it rides the ball, the nudge written
 * between the patches and every lean of the view without a thing being done to it — and so a click on the words is a
 * click on the patch it hangs under. js/map-b/still.js draws the very same frame with the same words under the same dots.
 *
 * globe.gl 2.46.2 (js/vendor/globe.gl/globe.gl.min.js) is a classic script the page loads, so Globe is read off
 * globalThis and never imported. The ball is nothing but its own layers — the sea, the land, the arcs and the patches —
 * so no geometry is built by hand: `window.THREE` is unset and the bundle carries no torus class in any case.
 *
 * The threads are globe.gl's own arcs (CF-R313), as they were before CF-R300 drew them in an SVG layer of our own:
 * one dashed curve between each pair of places, lifted a little above the land and above one another, in the strand's
 * colour. The dash runs for ever — globe.gl's own ticker moves it, so nothing here is done per frame — and it runs at
 * rest and with a chip or a place chosen alike: there is no stop to it. Only a ball that is off the screen, or a tab
 * that is hidden, stops it, and globe.gl's own pause and resume do that. With motion off the arcs wear the very same
 * pattern and never run (CF-R369).
 *
 * The layer of patches is nudged apart on the screen while the ball is being looked at: a ball a phone's column makes
 * 328 px across stands its closest places a few pixels apart, and the patch underneath then never takes the click.
 * js/map-b/still.js keeps the same rule over the very frame restingFrame solved (CF-R355). The loop that does the spring and
 * this nudge stops when the ball is at rest and the patches have been shown, and starts again for a few frames on a
 * drag, a release, a lean, a resize and a trip back onto the screen: at rest the renderer writes the same place every
 * frame, so there is nothing left to measure.
 *
 * The first frame a patch shows in stands it where it rests (CF-R317). It is not the html layer that moves them: the
 * layer is bound whole — its two accessors, its element factory, a transition duration of 0 — and the camera is written
 * onto the resting view *before* the places are handed to it, so no digest ever places a patch against globe.gl's own
 * defaults, which read an `lng` field our places do not carry and ease over a transition of their own. Nor is it the
 * view, the box or a style: `writeView()` pins the camera every waking frame, `data-alt` never changes, and no CSS
 * transition or slide-in touches a patch or anything above it.
 *
 * The movement is the ball's own opening. globe.gl 2.46.2 keeps its scene hidden until the layer reports ready
 * (`waitForGlobeReady`, a config option of the constructor, on by default and reached by no chain method), and then
 * plays its `animateIn` — also a config option, also on, also with no accessor: the scene is scaled from 1e-6 up to 1
 * over 600 ms and turned a whole revolution about its own Y axis over 1200 ms, both on the tween group its own ticker
 * drives. The patches are CSS2D objects hung *under* that scene, so every transform the renderer writes through those
 * 1.2 s is read off a matrix that is still growing and still turning: the places sweep in from behind the middle of the
 * picture and from round its back — 556 px of it at a desk's width, 311 px on a phone's column. Nothing noticed: the
 * frame loop, which is the only writer of the view, spends its six settle frames from the build and sleeps long before
 * the ball reports ready, so the opening runs entirely unwatched and even the room nudged between the patches is left
 * holding the answer to a picture that no longer exists.
 *
 * The opening is the ball's and is left to run: what the page shows through it is a ball growing into place, which is
 * what it has always shown, with no black box over it. The patches are held out of it until the places have stopped
 * moving. A patch is born hidden, and the frames it is hidden through are spent reading it anyway — the layer's own
 * near-side verdict is kept on the side, so the room between the patches is worked out from the places the opening
 * leaves behind rather than from a row of them stacked at the picture's centre. Once every one of those places has
 * agreed with the frame before it for HOLD_MS over HOLD_FRAMES of them, the patches are shown whole, with the room
 * already made and nothing left to move; HOLD_LIMIT ends the wait however the places stand, since a ball that never
 * agrees is worse than one shown a moment early. A ball that never places one at all is given up on at OPEN_MS, there
 * being nothing to show and no point spending frames on it. With that the two agree by construction: a patch is never
 * seen in a place it leaves.
 *
 * At a phone's width the cost comes down: the pixel ratio is capped at 1.5 rather than globe.gl's 2, so a small screen
 * draws fewer pixels.
 *
 * The opening the owner asked for (CF-R326) is played over that picture once the places have stopped moving: the nine
 * come one by one, A to D then 1 to 5, about 120 ms apart, each growing in the spot the renderer put it in and leaving
 * one thin ink ring spreading out of it; then the links connect one by one, each drawn from the place that offers it to
 * the place that wants it, and the place reached nods. A link is drawn by its own geometry — the tube globe.gl built for
 * it is let onto the ball a segment at a time, and the line is never rebuilt — and it wears the pattern the resting
 * threads run in from its first pixel, with a dash finishing exactly on the place it reached, so nothing cuts it up into
 * that pattern a moment later and no answer jumps the dashes of a thread already running (CF-R369). A chosen place or a
 * pressed chip answers the same way in miniature: the links behind the pick fade, the pick's own draw out, and the places
 * none of them reach fade back. The heavy work is all of it done before the opening starts:
 * the country colours, their winding and the polygons are spread over the frames behind the still picture, the
 * countries that can never come near this view are not built at all, and every arc the page can ask for is sewn once and
 * then only moved by transform, opacity, ink and how much of its tube lies on the ball. The box says where the opening
 * has got to as data-intro
 * ("pending", "running", "done"), a patch says when it came onto the ball with data-shown, and data-threads counts the
 * links drawn so far.
 *
 * Two things the opening waits on before it starts (CF-R347). The map comes first and complete: it waits on the land
 * having been built whole — the last slice handed over and the digest that builds it done, a frame after it — and not on
 * the places alone, so no country is painted over a picture the owner is already watching and no slice of the land is
 * left running as a long task through the opening. And no link is on the ball before its turn: globe.gl builds an arc in
 * a task of its own a moment after the rows are handed to it, when no line of ours exists yet to be hidden, so a row
 * carries the state its arc is to be born in — its ink, and whether it is on the ball at all — and the colour and the
 * dash length are read off the row. An arc with no turn yet is out of the picture at its first pixel, in a slow tab, in
 * a backgrounded one and in every frame before the opening, where hiding it a frame later could not reach it. Nor is any
 * link painted before it is sewn (CF-C092): the pattern goes onto the line the digest bound before the row is given ink,
 * and a link taken onto the ball while its line is still unbound — which is what a click during the opening does to
 * every link the opening had not reached — waits for the frame its line comes in for both, rather than being seen in
 * the dash globe.gl gave the line itself and stitched up a frame later.
 *
 * One controller lives at a time: building a second releases the first, so a page that runs twice never accumulates
 * WebGL contexts.
 */

/* Europe, and how far off it the ball may be leaned. The nine places stand from 3°W to 26°E and 40°N to 65°N. */
const EUROPE = { lat: 52, lng: 13 };
const TILT = { lat: 8, lng: 12 }; // degrees: sideways, and up or down
const LEAN = 0.5; // the share of the way to a chosen place the ball leans towards it

/* The frame. FILL is the share of the picture the box the places stand in covers, in the one dimension of the picture
   it covers the most: the nine stand taller than they are wide, so on a picture wider than that shape the height is the
   one that fills and the width follows it down. ALT_MIN is the closest the camera comes — nearer and the ball is a wall
   with no country in it — and ALT_MAX is only there for a box too small or too narrow to hold any of it. */
const FILL = 0.72;
const ALT_MIN = 0.45;
const ALT_MAX = 2;
const FOV = 50; // a three PerspectiveCamera's own default, kept for a camera that will not say its fov

/* The spring. WOBBLE is the let-go: about 0.9 s and one soft overshoot. SETTLE is a lean: about
   1.2 s, hardly any overshoot, because it has nowhere to fly. */
const WOBBLE = { k: 100, c: 9 };
const SETTLE = { k: 22, c: 6.5 };
const SPRING_STEP = 1 / 60; // the most a step may carry: a stalled tab never lets the ball jump
const REST_DEG = 0.01; // degrees, and degrees a second: under both, on every axis, the ball is where it is going
const REST_VEL = 0.05;
const SLOP_PX = 8; // the play a press gets before it is read as a drag
const SETTLE_FRAMES = 6; // frames of patch room owed after the ball stops, for the renderer's own last word
const PX_DEG_MIN = 2; // pixels a degree is worth, kept within sense for a box measured before it is laid out

/* The ball: it paints nothing (CF-R335), so the box's own blue is the sea and the canvas above it is clear — which also
   means no dark box stands over the picture before the ball is drawn. The camera stands within 0.64 of a radius of the
   surface, so the water is magnified nearly four times on the screen: a plain box of colour is all it can be. */
const CLEAR = 'rgba(0,0,0,0)';
const PAPER = '#ededed';

/* The render cost. globe.gl caps the pixel ratio at 2 itself; a phone's width asks for less, so a small screen draws
   fewer pixels. */
const PHONE_PX = 640;
const RATIO_WIDE = 2;
const RATIO_PHONE = 1.5;

/* The land (CF-R305): every country a flat pastel of its own, cut out of one low step in the paper colour and sewn with
   one thin paper seam. One step for every country, not one for Europe and one for the rest: two heights made a crack
   along every border the two sides of it shared, which is the broken line. The fills are plain hex colours, so caps are
   opaque and nothing shows through the paper. */
const SEAM = PAPER; // the border, the coast and the wall between the two: all of it paper
const ALT_LAND = 0.01; // radii above the sea, the same for every country
const CAP_RESOLUTION = 5; // cap points every 5°: coarser starts losing the caps of the smallest countries

/* Europe as it is framed: the corners and the edge middles of the box the nine places stand in, so the picture is the
   same size whether or not the data has arrived for one of them. They are folded into the reading the zoom is fitted to
   (fitView) and are the aim the ball falls back to when the data has brought no place to aim at (EUROPE). */
const FRAME = [
  { lat: 40, lng: -3 }, { lat: 65, lng: -3 }, { lat: 40, lng: 26 }, { lat: 65, lng: 26 },
  { lat: 40, lng: 13 }, { lat: 65, lng: 13 }, { lat: 52, lng: -3 }, { lat: 52, lng: 26 },
];

/* Europe's own edges (CF-R357): the Atlantic west of Iberia and of Ireland, the south of the Mediterranean, the east of
   the Aegean and the north of Norway — the coast the nine places do not reach but the picture must. The resting view is
   fitted to them as well as to the places (fitView) and they stand in the box it is centred on (planView), so the ball
   holds Europe's edges and not only the places, and is centred on Europe whatever the data has brought. */
const EUROPE_EDGE = [
  { lat: 36, lon: -9.5 }, { lat: 36, lon: -5.5 }, { lat: 52, lon: -10.5 },
  { lat: 36.5, lon: 15 }, { lat: 35, lon: 25 }, { lat: 71, lon: 25 },
];

/* The names under the patches (CF-R361). `size` is lerped from a phone's width to a desk's, so a name stands 10 px on
   one and 11 px on the other and nothing between, in two centred rows — the city over its country at every width.
   `gap` is measured to the edge of the 44 px patch and so runs negative, the name beginning inside it: what is left
   between the 30 px dot and the words under it is about 3 px. css/map-b.css keeps the same number as --name-gap.
   `row` is a line of N27's own height — the line-height css/map-b.css lays the two rows at, kept in step with it, since
   a name that cannot be measured is stood by this number instead — and `slack` the ground kept round every name beyond
   the room it measured, since the words are read once and stood by two pictures. `slide` is the most px a name may be
   moved sideways to clear another name or the dot that stands where it reads — and there is no side left to choose:
   every name goes below. */
const NAME = {
  size: [10, 11],
  gap: -4,
  slack: 4,
  row: 1.1,
  slide: 18,
};

/* The resting view (CF-R355). FRAME_ROOM is the ground kept outside the box of the places and their names the view is
   centred on and held inside; PLAN_PASSES is how many times the aim, the zoom and the names are solved together — the
   centring is gone at twice that over, and resting on a half pixel, or on the last go round. */
const FRAME_ROOM = 6;
const PLAN_PASSES = 3;

/* The threads: globe.gl's arcs (CF-R313). A stroke is a width in world units on a ball of a hundred, so it is thinned
   with the camera — left at the old width a thread would stand three times as thick on the screen now the ball is
   nearer. The dashes are shares of the arc, so they are shortened with it, and DASH_MS is how long one dash takes to
   travel the whole arc: set once and never stopped, so the threads run for ever. Threads of one pair are lifted apart
   so they never merge. With motion off the very same pattern stands on the arc and never runs (CF-R369). */
const ARC_STROKE = 0.187; // 15 % thinner than the 0.22 it was (CF-R324)
const ARC_ALT = 0.1;
const ARC_ALT_STEP = 0.055;
/* The pitch and the pace are exported so the test that pins the order a thread goes onto the ball in reads them off the
   page instead of restating them beside it: app/tests/map-b-dash-order.test.mjs imports these three constants, under the
   names it gives them there. work/review-shots/map-b-check.mjs is not where that test takes them from — it reads the
   resting pattern off the ball under the names REST_DASH and REST_GAP and names none of these. Nothing else about them
   changes. */
export const DASH_LEN = 0.18;
export const DASH_GAP = 0.07;
export const DASH_MS = 6500;
/* The arcs are sewn once, before the opening, and every answer after that moves their knobs instead of rebuilding them
   (CF-R326) — so there is nothing for globe.gl to ease, and an easing here would rebuild every arc's geometry for its
   whole length instead. */
const ARC_TRANSITION_MS = 0;
const INK = '#1d1d1b';

/* The opening (CF-R326): the places come one by one, the links connect one by one after them, and a pick answers the
   same way in miniature. INTRO_MS is the whole budget, so the gap between two links is squeezed to keep inside it
   however many there are to draw rather than running past five seconds. */
const POP_MS = 380; // a place growing in its own spot: nothing, past its size, and back
const POP_OVER = 1.12;
const POP_STEP = 120; // ms between two places
const LINK_MS = 600; // a link drawn from the place that offers it to the place that wants it
const LINK_STEP = 110; // ms between two links, before the budget squeezes them
const NOD_MS = 260; // the place a link reached, nodding
const NOD_OVER = 1.08;
const INTRO_MS = 4800;
const PICK_FADE_MS = 200; // the links a pick leaves behind
const PICK_STEP = 80; // ms between two of a pick's own links
const CLEAR_MS = 300; // clearing brings every link back together, with no new sequence
const CLICK_MS = 320; // a chosen place: down, past its size, and back
const RING_MS = 520; // the thin ink ring that spreads off a place and is gone
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DASH_PERIOD = DASH_LEN + DASH_GAP;
/* The phase every link is sewn at, from its first pixel (CF-R369): a dash ending on the place it reached — a hair short
   of the gap, so the tip of a finished link is yarn and not the space between two stitches. */
const TIP_PHASE = ((((DASH_LEN - 1) % DASH_PERIOD) + DASH_PERIOD) % DASH_PERIOD) - 0.01;

/* The load (CF-R326): the land is the heavy part of the frame this page used to spend on it, so it is handed over in
   batches of countries, one batch to a frame, and the countries that can never come near a ball held this far off where
   it rests are not built at all (nearLand). CULL is the widest angle off the view centre the ball is ever looked at — the
   horizon at the farthest zoom the frame is fitted to, plus the lean a drag can reach — and a country is kept on the
   strength of its own ring points, never on the strength of a box round them. */
const LAND_BATCH = 24;
const CULL_DEG = 72; // degrees off the view centre: anything further is never on the screen

/* The patches. Nine 44 px buttons on a ball a phone's column makes 328 px across, where the closest places stand a
   few pixels apart on the screen: the patch underneath never takes the click, and a forced one lands on the patch over
   it. They are nudged apart in screen space by one rule (nudgeApart below), the very one the resting view was solved
   with and the one js/map-b/still.js keeps, and the nudge is written as `translate`, which composes with the `transform`
   the renderer writes into the element every frame. */
const PATCH_HIT = 44; // px, the room one patch's hit area takes: what two patches are never closer than
const PATCH_DOT = 30; // px, the paper a patch is drawn on: the room a name may not stand over (CF-R361)
const PATCH_PASSES = 12; // the relaxation passes: enough for nine of them to settle out of a phone's cluster, the patches
// apart from one another, and their names off each other and off the dots beside them

/* The opening (CF-R317). A patch is shown once the places the renderer writes have held one and the same answer for
   HOLD_MS over HOLD_FRAMES of our frames — long past the 1.2 s globe.gl spends growing and turning its scene, and short
   enough that a ball which opens without an intro is held for a quarter of a second and no more. The wait ends at
   HOLD_LIMIT past the first frame that placed one of them however the places stand, since a patch never shown is the
   worse fault, and at OPEN_MS for a ball whose renderer never got as far as placing one — that one only to stop the
   loop waiting for a picture that is not coming. */
const HOLD_MS = 400;
const HOLD_FRAMES = 4;
const HOLD_LIMIT = 2500;
const OPEN_MS = 10000; // ms the opening is waited for at all, from the first frame this loop saw, for a ball that never
                       // places a patch: the frames it costs are one measurement each, and they stop here

const text = (value) => String(value ?? '').trim();
const groupWord = (group) => (group === 'pilot' ? 'pilot' : 'replication ecosystem');

/** The markers in the order the list prints them: A to D first, then 1 to 5 (CF-R326). */
const byMarker = (a, b) =>
  ((text(a?.group) === 'pilot' ? 0 : 1) - (text(b?.group) === 'pilot' ? 0 : 1)) ||
  text(a?.marker).localeCompare(text(b?.marker), 'en', { numeric: true });

/** The moment now, on the clock requestAnimationFrame hands its frames — the opening is timed off it, not off frames. */
function clock() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

function number(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Where a place stands, or null: without both numbers it gets no patch and no thread end. */
function positioned(place) {
  const lat = number(place?.lat);
  const lon = number(place?.lon);
  return lat === null || lon === null ? null : { lat, lon };
}

/** The strands keyed by id, from a Map, a list or a plain object. */
function strandIndex(strands) {
  if (strands && typeof strands.get === 'function') return strands;
  if (Array.isArray(strands)) return new Map(strands.map((s) => [text(s?.id), s]));
  if (strands && typeof strands === 'object') return new Map(Object.entries(strands));
  return new Map();
}

/** Whether this window is a phone's width: there the ball is drawn at a lower ratio, for the fewer pixels a small
    screen has to fill. */
function narrow() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia(`(max-width: ${PHONE_PX}px)`).matches;
  } catch {
    return false;
  }
}

/** Whether a context can be had here at all. The probe hands its context back, so it costs the page nothing. */
function canWebGL() {
  if (typeof document === 'undefined' || !globalThis.WebGLRenderingContext) return false;
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose && typeof lose.loseContext === 'function') lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** One ring of [lng, lat] pairs, or null when it is too short to be a shape. */
function ringOf(list) {
  if (!Array.isArray(list)) return null;
  const ring = [];
  for (const point of list) {
    const lng = number(point?.[0]);
    const lat = number(point?.[1]);
    if (lng !== null && lat !== null) ring.push([lng, lat]);
  }
  return ring.length >= 3 ? ring : null;
}

/* The land's winding is read off the ball, not off the map. */
const DEG = Math.PI / 180;
const HEMISPHERE = 2 * Math.PI; // the solid angle half the ball takes up
const SPHERE = 4 * Math.PI;
/* A ring bounding a quarter of the ball bounds no country: Russia, the largest there is, takes a tenth of one. */
const RING_MAX_AREA = Math.PI;

/** The solid angle of the corner three unit vectors cut from the ball, positive for a counterclockwise turn. */
function corner(a, b, c) {
  const det =
    a[0] * (b[1] * c[2] - b[2] * c[1]) +
    a[1] * (b[2] * c[0] - b[0] * c[2]) +
    a[2] * (b[0] * c[1] - b[1] * c[0]);
  const dots =
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2] +
    b[0] * c[0] + b[1] * c[1] + b[2] * c[2] +
    c[0] * a[0] + c[1] * a[1] + c[2] * a[2];
  return 2 * Math.atan2(det, 1 + dots);
}

/**
 * The solid angle a [lng, lat] ring bounds, signed by the way it runs: positive when it runs
 * counterclockwise over the map, as a planar shoelace reads it, but weighed on the ball — a square degree
 * counts by how far it stands from the equator — so a ring whose loops cancel, or that runs the long way
 * home, still names the side its land is on. The sum is Van Oosterom and Strackee's corner formula over
 * the fan the first vertex draws; a ring closed in the data adds nothing on its last edge.
 */
function solidAngle(ring) {
  const v = ring.map(([lng, lat]) => {
    const g = lat * DEG;
    const c = Math.cos(g);
    return [c * Math.cos(lng * DEG), c * Math.sin(lng * DEG), Math.sin(g)];
  });
  let area = 0;
  for (let i = 1; i + 1 < v.length; i += 1) area += corner(v[0], v[i], v[i + 1]);
  // Turned over more than half the ball means the land is on the other side, once.
  while (area > HEMISPHERE) area -= SPHERE;
  while (area < -HEMISPHERE) area += SPHERE;
  return area;
}

/* The country colours (CF-R305, the eight tints CF-R335): eight flat pastels, each one a site colour drawn most of the
   way to paper — sage, sand, clay, rose, lilac, a grey, a mist and a moss, every one of them clear of the sea — and the
   same eight held nearer their site colour for the countries a place stands in, which are therefore a little stronger
   than the rest. js/map-b/still.js keeps this table and the rule under it as they stand, because the still ball is drawn
   without this module and the two pictures owe the owner one and the same land. */
const PASTELS = ['#c6dfce', '#e9e1bf', '#ebcfbe', '#ecd0d8', '#d8cdea', '#cdcdc8', '#b9dcdc', '#cfd6a6'];
const PASTELS_HELD = ['#9cc6a8', '#d6c594', '#dbae99', '#dba8b3', '#baaad4', '#aeaea6', '#88bfc0', '#b4be84'];

/** The three channels of a #rrggbb, so that two tints can be measured apart. */
function channels(hex) {
  const rgb = parseInt(String(hex).slice(1), 16);
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const PASTEL_RGB = PASTELS.map(channels);
const PASTEL_HELD_RGB = PASTELS_HELD.map(channels);
const PASTEL_KEYS = PASTELS.map((_, tint) => tint);

/* A neighbour besides the countries that share a border (CF-R324): two countries whose nearest coasts stand within
   COAST_KM of one another are neighbours too, so France and the UK are and Sweden and Denmark are not. The coasts are
   searched through a grid of CELL° buckets, a bucket being wider than COAST_KM is long, so no pair within that reach is
   ever looked past and no hand list of countries is needed — the rule comes out of the land data itself. */
const COAST_KM = 350;
const CELL = 3.5;
const EARTH_KM = 6371;
const SEA_SAMPLES = 7; // points the segment between two coasts is cut into to ask whether water lies the whole way

/** The km between two [lon, lat]s, on a ball of EARTH_KM. */
function coastKm(a, b) {
  const f1 = a[1] * DEG;
  const f2 = b[1] * DEG;
  const h =
    Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(((b[0] - a[0]) * DEG) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The fill of every country, as { name: '#rrggbb' }.
 *
 * Which countries touch comes out of the rings themselves: js/map-b/land.js cuts every border out of one list of points
 * shared by both sides of it, so two countries that hold a coordinate in common hold a border in common; and beside
 * that, two countries whose nearest coasts stand within COAST_KM of one another touch as well (CF-R324), so France and
 * the UK are neighbours across the strait. They are then coloured in DSATUR order (CF-R335): next comes the country
 * whose neighbours already wear the most different tints, ties going to the one with the most neighbours and then to the
 * name, so the most constrained country is always cut before a free one. Each takes a tint no country beside it holds
 * and, of those, the one sitting furthest from the colours of the neighbours already coloured: a country is never merely
 * different from its neighbours but visibly so. Where every one of the eight tints is worn beside a country, one is
 * freed for it by turning over the chain of two tints that runs through one of the countries wearing it (CF-R337): a
 * chain trades one of its two tints for the other and is proper wherever it lands, so the country it starts from stands
 * off the tint being freed and no neighbouring pair shares one. Eight tints are enough for that order, which always
 * gives the same map from the same file.
 *
 * `places` are the ecosystem entries; the country each one stands in is cut a little stronger than the rest.
 */
function countryFills(land, places) {
  const list = Array.isArray(land) ? land : [];
  const held = new Set((Array.isArray(places) ? places : []).map((place) => text(place?.country)).filter(Boolean));

  const at = new Map(); // "lon,lat" -> the countries whose rings run through that point
  const rings = []; // every ring as [lon, lat] pairs with its box, for asking what a point of the water lies inside
  for (let i = 0; i < list.length; i += 1) {
    for (const ring of Array.isArray(list[i]?.rings) ? list[i].rings : []) {
      const poly = [];
      for (const point of Array.isArray(ring) ? ring : []) {
        const key = `${point?.[0]},${point?.[1]}`;
        const here = at.get(key);
        if (!here) at.set(key, [i]);
        else if (!here.includes(i)) here.push(i);
        const lon = number(point?.[0]);
        const lat = number(point?.[1]);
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
     Only the points a single ring owns are read as the water's edge, so the reach is asked of the true coasts. */
  const coast = []; // every coast point, as [the country's place in list, lon, lat]
  for (const [key, owners] of at) {
    if (owners.length !== 1) continue;
    const comma = key.indexOf(',');
    const lon = number(key.slice(0, comma));
    const lat = number(key.slice(comma + 1));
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
    const reach = 1 + Math.ceil(COAST_KM / (111 * CELL) / Math.max(0.15, Math.cos(lat * DEG)));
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

/**
 * LAND as the GeoJSON globe.gl's polygons layer wants, each country capped in the fill countryFills gave it. globe.gl
 * reads the rings through d3-geo, which takes the inside of a ring to be the region on the right of the way it runs,
 * so an outside ring must go clockwise over (lon, lat) — the opposite of RFC 7946. Left the other way round d3-geo
 * reads the complement: the country paints the whole ball, and since a complement holds a pole its bounds are the
 * world, which puts the cap's own point test on the spherical
 * path and washes the sea pale paper. Which way round the ring goes is therefore asked of the solid angle it sweeps,
 * and a ring that claims more than a quarter of the ball is dropped rather than wound — the largest country there is
 * takes a tenth of one, so nothing real is lost with it. LAND holds outside rings only — js/map-b/land.js drops the
 * rings that bound a hole — so every ring is a mainland or an island and stands as a polygon of its own.
 */
function landFeatures(land, fills) {
  const colours = fills || {};
  const features = [];
  for (const entry of Array.isArray(land) ? land : []) {
    const rings = [];
    for (const raw of Array.isArray(entry?.rings) ? entry.rings : []) {
      const ring = ringOf(raw);
      if (!ring) continue;
      const area = solidAngle(ring);
      if (area > RING_MAX_AREA || area < -RING_MAX_AREA) continue;
      rings.push(area > 0 ? ring.slice().reverse() : ring);
    }
    if (!rings.length) continue;
    features.push({
      type: 'Feature',
      geometry: rings.length === 1
        ? { type: 'Polygon', coordinates: [rings[0]] }
        : { type: 'MultiPolygon', coordinates: rings.map((ring) => [ring]) },
      cap: colours[text(entry?.name)] || PAPER,
    });
  }
  return features;
}

/**
 * The countries this ball could ever be looked at holding: a ring point within CULL_DEG of the view centre. The ball is
 * rested on the nine places and leaned a handful of degrees off that, so everything past that stands behind the rim or
 * outside the box — cutting it here takes a third of the land's cost off the load and changes no pixel of the picture
 * (CF-R326). `centre` is where the ball rests: the places where they are given, and Europe where they are not.
 * `countryFills` still runs over the whole file, since what the ball draws is not what the page is asked to
 * report as mbLandFills.
 */
function nearLand(features, centre) {
  const from = centre && Number.isFinite(centre.lat) && Number.isFinite(centre.lng) ? centre : EUROPE;
  const limit = Math.cos(CULL_DEG * DEG);
  const sin0 = Math.sin(from.lat * DEG);
  const cos0 = Math.cos(from.lat * DEG);
  const keep = [];
  for (const feature of Array.isArray(features) ? features : []) {
    const rings =
      feature.geometry?.type === 'MultiPolygon'
        ? feature.geometry.coordinates.map((polygon) => polygon?.[0])
        : [feature.geometry?.coordinates?.[0]];
    let near = false;
    for (const ring of rings) {
      for (const point of Array.isArray(ring) ? ring : []) {
        const g = number(point?.[1]);
        if (g === null) continue;
        const phi = g * DEG;
        const d = sin0 * Math.sin(phi) + cos0 * Math.cos(phi) * Math.cos(((number(point?.[0]) ?? 0) - from.lng) * DEG);
        if (d >= limit) {
          near = true;
          break;
        }
      }
      if (near) break;
    }
    if (near) keep.push(feature);
  }
  return keep;
}

/* ------------------------------------------------------------------ */
/* The resting view                                                    */
/* ------------------------------------------------------------------ */

/**
 * How a place stands from the middle of the picture, on the unit ball: {e, n, forward} — east and north across the
 * camera's view, and the height towards it, each as a share of the ball's radius. This is the camera globe.gl works
 * with: it looks at the ball's centre from the aim at (1 + altitude) radii out, with the ball's north up the screen.
 * The two across are left as they stand and not divided by the length of their own pair, which would read a place a
 * degree off the middle as standing on the edge of the picture.
 */
function swing(from, to) {
  const f1 = from.lat * DEG;
  const f2 = to.lat * DEG;
  const dl = (to.lng - from.lng) * DEG;
  return {
    e: Math.cos(f2) * Math.sin(dl),
    n: Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl),
    forward: Math.min(
      1,
      Math.max(-1, Math.sin(f1) * Math.sin(f2) + Math.cos(f1) * Math.cos(f2) * Math.cos(dl)),
    ),
  };
}

/**
 * Where a place stands on the screen: px right and down from the middle of the picture, seen from `from` at `alt`.
 * These are the very px the layer writes into a patch and the px a plan is solved in, so the two agree point for point
 * — which is what lets js/map-b/still.js draw the same picture with the same reading (CF-R355).
 */
function screenOf(from, spot, alt, tanV, aspect, width, height) {
  const s = swing(from, { lat: spot.lat, lng: spot.lon });
  const depth = 1 + alt - s.forward; // how far the place stands behind the camera, in radii
  return {
    x: ((s.e / (depth * tanV * aspect)) * width) / 2,
    y: ((-s.n / (depth * tanV)) * height) / 2,
  };
}

/** One degree of latitude is worth this many px on the screen, seen from `alt` radii above the surface. */
function pxPerDeg(alt, tanV, height) {
  return Math.max(PX_DEG_MIN, (DEG * height) / (2 * Math.max(ALT_MIN, alt) * tanV));
}

/** The box to fit the zoom to: the nine places where the data has them, and the Europe they stand in whether or not it
    does, so a picture with no place in it is the same size as one with all of them. */
function framePoints(spots) {
  const points = FRAME.slice();
  for (const spot of spots) points.push({ lat: spot.lat, lng: spot.lon });
  return points;
}

/** Where a set of {lat, lng} points stands, in px from the middle of the picture, and the box the lot of them make. */
function pointsBox(from, points, alt, tanV, aspect, width, height) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const point of points) {
    const at = screenOf(from, point, alt, tanV, aspect, width, height);
    if (at.x < x0) x0 = at.x;
    if (at.x > x1) x1 = at.x;
    if (at.y < y0) y0 = at.y;
    if (at.y > y1) y1 = at.y;
  }
  return Number.isFinite(x0) ? { x0, x1, y0, y1 } : null;
}

/** The room one place takes on the screen: its 44 px patch, and the name hung under it, slid as far as the plan slid it. */
function spotBox(at, name) {
  const half = PATCH_HIT / 2;
  const box = { x0: at.x - half, x1: at.x + half, y0: at.y - half, y1: at.y + half };
  if (name && name.w > 0 && name.side) {
    const rect = nameRect(at, name);
    box.x0 = Math.min(box.x0, rect.x0);
    box.x1 = Math.max(box.x1, rect.x1);
    box.y1 = Math.max(box.y1, rect.y1);
  }
  return box;
}

/** Where a name stands under its patch, `name.shift` px aside of the dot it was slid away from, in px from the middle of
    the picture. The one reading of it: the box the frame is fitted with, the box the drawn words stand in and the box
    the picture is checked against are this one. */
function nameRect(at, name) {
  const edge = PATCH_HIT / 2 + NAME.gap;
  const x = at.x + (name.shift || 0);
  const halfW = name.w / 2;
  return { x0: x - halfW, x1: x + halfW, y0: at.y + edge, y1: at.y + edge + name.h };
}

/** The room another place's dot takes: its 30 px of paper, which a name may not stand on, and not its hit area. */
function dotBox(at) {
  const half = PATCH_DOT / 2;
  return { x0: at.x - half, x1: at.x + half, y0: at.y - half, y1: at.y + half };
}

/** How far one box cuts into the other sideways, signed the way the first has to go to get clear of it: 0 when they do
    not overlap at all. Two boxes of one and the same centre are told apart by the order they are tried in. */
function pushOut(box, other) {
  const w = Math.min(box.x1, other.x1) - Math.max(box.x0, other.x0);
  const h = Math.min(box.y1, other.y1) - Math.max(box.y0, other.y0);
  if (w <= 0 || h <= 0) return 0;
  const mid = (box.x0 + box.x1) / 2 - (other.x0 + other.x1) / 2;
  return (mid >= 0 ? 1 : -1) * w;
}

/**
 * The room between the patches: two of them nearer than one hit area move apart along the line between them, and each
 * is kept inside the picture with room for its own button. `spots` are {x, y} px from the middle of the picture and are
 * worked on in place — the very rule the frame loop runs on the drawn patches, so the plan and the ball agree. Named
 * `nudgeApart` because `apart` already measures how far two tints of land sit from each other.
 */
function nudgeApart(spots, width, height) {
  const half = PATCH_HIT / 2;
  const edgeX = width / 2 - half;
  const edgeY = height / 2 - half;
  for (let pass = 0; pass < PATCH_PASSES; pass += 1) {
    let close = 0;
    for (let i = 0; i < spots.length; i += 1) {
      for (let j = i + 1; j < spots.length; j += 1) {
        const a = spots[i];
        const b = spots[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= PATCH_HIT) continue;
        close += 1;
        if (d < 0.01) {
          b.x += PATCH_HIT / 2;
          continue;
        }
        const push = (PATCH_HIT - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
    if (!close) return; // nothing left to push: the same answer every pass, so nothing is written
    for (const p of spots) {
      p.x = Math.min(Math.max(p.x, -edgeX), edgeX);
      p.y = Math.min(Math.max(p.y, -edgeY), edgeY);
    }
  }
}

/** The box the patches and their names stand in, in px from the middle of the picture; null with nothing to lay out. */
function viewBox(from, spots, alt, tanV, aspect, width, height, names) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const spot of spots) {
    const at = screenOf(from, spot, alt, tanV, aspect, width, height);
    const box = spotBox({ x: at.x + (spot.nudge?.x || 0), y: at.y + (spot.nudge?.y || 0) }, names ? spot.name : null);
    if (box.x0 < x0) x0 = box.x0;
    if (box.x1 > x1) x1 = box.x1;
    if (box.y0 < y0) y0 = box.y0;
    if (box.y1 > y1) y1 = box.y1;
  }
  return Number.isFinite(x0) ? { x0, x1, y0, y1 } : null;
}

/**
 * How much of the frame the picture asks for at this view: over 1 when a patch or a name runs past the ground kept
 * round them, exactly 1 when it stands flush with it. Both readings of the fit (fitView) and the test of whether a view
 * still holds the words it was given (planView) are this one number.
 */
function spill(from, spots, alt, tanV, aspect, width, height) {
  const edgeX = Math.max(1, width / 2 - FRAME_ROOM);
  const edgeY = Math.max(1, height / 2 - FRAME_ROOM);
  const box = viewBox(from, spots, alt, tanV, aspect, width, height, true);
  return box ? Math.max(Math.max(-box.x0, box.x1) / edgeX, Math.max(-box.y0, box.y1) / edgeY) : 0;
}

/**
 * The zoom the resting view is fitted to at this aim: the box the places stand in laid over FILL of the picture, and
 * never nearer than the altitude at which every patch and every name still stands inside it with FRAME_ROOM of ground
 * round them, nor than the one at which Europe's own edges stand inside it with the same ground (CF-R357). All three
 * readings fall as the camera goes back, so each is one search over the same two ends, and the farther of the three
 * altitudes is the frame: as close as the places wish and no closer than the words and the coast allow.
 */
function fitView(from, spots, tanV, aspect, width, height) {
  /* All three readings fall as the camera goes back, so each is one search over the same two ends. */
  const search = (value, at) => {
    if (at(ALT_MIN) <= value) return ALT_MIN; // the closest zoom is already inside what is asked
    if (at(ALT_MAX) >= value) return ALT_MAX; // it stands past what is asked even far back
    let lo = ALT_MIN;
    let hi = ALT_MAX;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      if (at(mid) > value) lo = mid;
      else hi = mid;
    }
    return hi;
  };
  const points = framePoints(spots);
  const fill = (alt) => {
    const box = pointsBox(from, points, alt, tanV, aspect, width, height);
    return box ? Math.max((box.x1 - box.x0) / width, (box.y1 - box.y0) / height) : 0;
  };
  /* The same reading `spill` gives, asked of Europe's edges instead of of the places and their names (CF-R357). */
  const edges = (alt) => {
    const box = pointsBox(from, EUROPE_EDGE, alt, tanV, aspect, width, height);
    const edgeX = Math.max(1, width / 2 - FRAME_ROOM);
    const edgeY = Math.max(1, height / 2 - FRAME_ROOM);
    return box ? Math.max(Math.max(-box.x0, box.x1) / edgeX, Math.max(-box.y0, box.y1) / edgeY) : 0;
  };
  return Math.max(
    search(FILL, fill),
    search(1, (alt) => spill(from, spots, alt, tanV, aspect, width, height)),
    search(1, edges),
  );
}

/** Whether a name standing where it stands cuts into another name's room or into the marker of another place: the only
    two things a name is ever slid aside of. */
function meets(box, p, read) {
  for (const other of read) {
    if (other === p) continue;
    const name = other.spot.name;
    if (name && name.w > 0 && pushOut(box, nameRect(other, name))) return true;
    if (pushOut(box, dotBox(other))) return true;
  }
  return false;
}

/**
 * How far sideways every name is slid to clear its neighbours (CF-R361). Every name stands centred under its own dot and
 * stays there; where two of them cut into each other, or a name cuts into the 30 px dot standing beside it, the pair is
 * shoved apart along the line between them — two names each by half of what they overlap, a name against a dot by the
 * whole of it, since a dot never moves — over a few passes, so a name caught between two neighbours is freed by both.
 * Nothing is asked for beyond NAME.slide px of the centre it was born under, and where that is not enough to clear the
 * words, the last answer short of it is kept: words that read a little over each other still read, and a name slid past
 * its own dot stops saying where it came from. The shifts follow from where the places stand alone, so the same picture
 * is always slid the same way, and the box the frame is fitted with (spotBox) is the box that is drawn.
 *
 * The passes only ever add to a shift, and they shove two names at a time and clamp them, so a name can be left standing
 * aside of its dot with the thing it was slid away from long gone: the last pass finds nothing left to push and hands
 * back the shifts the ones before it wrote. So every name is asked again where the lot of them settled — one that meets
 * no other name and no other place's marker keeps shift 0 and stands under its own dot — and the asking goes round until
 * none of them moves, since loosing one name can loose the next (CF-R365).
 */
function planSlides(read) {
  const named = read.filter((p) => p.spot.name && p.spot.name.w > 0);
  for (const p of named) p.spot.name.shift = 0;
  for (let pass = 0; pass < PATCH_PASSES; pass += 1) {
    let close = 0;
    for (let i = 0; i < named.length; i += 1) {
      for (let j = i + 1; j < named.length; j += 1) {
        const a = named[i];
        const b = named[j];
        const over = pushOut(nameRect(a, a.spot.name), nameRect(b, b.spot.name));
        if (!over) continue;
        close += 1;
        a.spot.name.shift += over / 2;
        b.spot.name.shift -= over / 2;
      }
    }
    for (const p of named) {
      for (const other of read) {
        if (other === p) continue;
        const over = pushOut(nameRect(p, p.spot.name), dotBox(other));
        if (!over) continue;
        close += 1;
        p.spot.name.shift += over;
      }
    }
    if (!close) break; // nothing left to push: the passes have settled
    for (const p of named) {
      p.spot.name.shift = Math.round(Math.min(NAME.slide, Math.max(-NAME.slide, p.spot.name.shift)));
    }
  }
  for (let pass = 0; pass < PATCH_PASSES; pass += 1) {
    let loosed = 0;
    for (const p of named) {
      const shift = p.spot.name.shift;
      if (!shift) continue;
      p.spot.name.shift = 0;
      if (meets(nameRect(p, p.spot.name), p, read)) p.spot.name.shift = shift;
      else loosed += 1;
    }
    if (!loosed) break; // every shift that stands is a shift something stands in the way of
  }
}

/**
 * The places read at one zoom: where they stand on the picture, where they are pushed to and how far sideways their
 * names are slid. Every spot comes back with `nudge` — the px it was moved to clear its neighbours — and with the shift
 * its name was given, both of which the frame below is measured with.
 */
function layout(at, spots, altitude, tanV, aspect, width, height) {
  const read = spots.map((spot) => {
    const p = screenOf(at, spot, altitude, tanV, aspect, width, height);
    return { spot, x: p.x, y: p.y, baseX: p.x, baseY: p.y };
  });
  nudgeApart(read, width, height);
  for (const p of read) p.spot.nudge = { x: p.x - p.baseX, y: p.y - p.baseY };
  planSlides(read);
}

/**
 * The resting view (CF-R355): the aim, the zoom, how far sideways every name is slid and the box the lot stands in,
 * worked out from the places and their names rather than fixed. Each go round fits the camera where the aim stands, lets
 * the names find their shifts there and then moves the aim to the middle of the box the places, their names and Europe's
 * own edges make together — so the picture holds the same room left and right and the same room above and below, and
 * comes as close as the words allow. Moving
 * the aim moves the words, and moving the words moves the box, so the centring is gone at twice over and only rests when
 * the box stands within half a pixel of the middle. `spots` are the places, each with its lat, its lon, its id and the
 * measure of its name; they come back with a nudge and their names with a shift, and the last go round is spent at the
 * aim that settled, so what is measured is what the frame shows. `hold` is the view to keep: the words are read again at
 * it and, where they still stand inside the room the frame keeps, the aim and the zoom do not move for them — a ball
 * fitted to one set of words does not swing round because the face they are drawn in arrived late, and words that no
 * longer fit are fitted for again like any others.
 * @returns {{ aim: {lat: number, lng: number}, altitude: number, pxPerDeg: {lat: number, lng: number} }}
 */
function planView({ spots, aim, tanV, aspect, width, height, hold = null }) {
  const at = { lat: aim.lat, lng: aim.lng };
  let altitude = ALT_MIN;
  let per = { lat: 10, lng: 6 };
  const read = (zoom) => {
    if (zoom) altitude = fitView(at, spots, tanV, aspect, width, height);
    const deg = pxPerDeg(altitude, tanV, height);
    per = { lat: deg, lng: deg * Math.max(0.2, Math.cos(at.lat * DEG)) };
    layout(at, spots, altitude, tanV, aspect, width, height);
  };
  if (hold) {
    at.lat = hold.lat;
    at.lng = hold.lng;
    altitude = hold.altitude;
    read(false);
    if (spill(at, spots, altitude, tanV, aspect, width, height) <= 1) return { aim: at, altitude, pxPerDeg: per };
  }
  for (let pass = 0; pass < PLAN_PASSES * 2; pass += 1) {
    read(true);
    const box = viewBox(at, spots, altitude, tanV, aspect, width, height, true);
    if (!box) break;
    /* The box the picture is centred on is the places and their names together with Europe's own edges (CF-R357), so the
       aim is the middle of Europe and not the middle of the nine: derived from where they stand, never fixed. */
    const edge = pointsBox(at, EUROPE_EDGE, altitude, tanV, aspect, width, height);
    if (edge) {
      if (edge.x0 < box.x0) box.x0 = edge.x0;
      if (edge.x1 > box.x1) box.x1 = edge.x1;
      if (edge.y0 < box.y0) box.y0 = edge.y0;
      if (edge.y1 > box.y1) box.y1 = edge.y1;
    }
    const dx = (box.x0 + box.x1) / 2; // the middle of the box, in px from the middle of the picture
    const dy = (box.y0 + box.y1) / 2;
    if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) break; // it stands centred, so there is nothing left to move
    at.lng += dx / per.lng;
    at.lat -= dy / per.lat;
  }
  read(true);
  return { aim: at, altitude, pxPerDeg: per };
}

/** A place's words on the map: the city over its country, in capitals, at every width (CF-R361). */
function nameWords(place) {
  const city = (text(place?.city) || text(place?.name) || text(place?.id)).toUpperCase();
  const country = text(place?.country).toUpperCase();
  if (!city) return [];
  return country ? [city, country] : [city];
}

/** The name's own measure at the width the page is read at: px at a phone's end of the lerp and at a desk's. */
function nameSize() {
  const vw = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280;
  const t = Math.min(1, Math.max(0, (vw - 375) / (1280 - 375)));
  return {
    px: Math.round((NAME.size[0] + (NAME.size[1] - NAME.size[0]) * t) * 10) / 10,
  };
}

/**
 * The name's markup, one line per row of words, slid `shift` px aside of the dot it hangs under. As text, never as
 * markup. Exported for the still picture, which has to hang the very same words under the very same dot (CF-R361).
 */
export function nameNode(words, size, shift) {
  if (!words || !words.length) return null;
  const node = document.createElement('span');
  node.className = 'mb-name';
  node.dataset.words = words.join('|');
  node.dataset.rows = String(words.length);
  node.style.fontSize = `${size.px}px`;
  node.style.setProperty('--name-shift', `${Math.round(shift || 0)}px`);
  if (words.length === 1) {
    node.textContent = words[0];
    return node;
  }
  for (const line of words) {
    const row = document.createElement('span');
    row.textContent = line;
    node.appendChild(row);
  }
  return node;
}

/**
 * The words each place wears, and the room they take on the screen in px: `spot.name` is filled with
 * { words, w, h, side, shift } for every spot with something to say, and left null for the rest. The nodes are laid out
 * once in a host of their own, measured and thrown away, so the view is planned before a single patch is drawn — and a
 * name that cannot be measured at all (off a browser, or in a page that has laid nothing out) is guessed at 0.62 of the
 * size to a capital, since a name planned too wide only ever asks for a little more picture. Either room is asked for
 * with NAME.slack of ground about it, so two balls reading the same words in the same box stand them in the same places.
 * Every name goes under its dot; how far aside it is slid to clear its neighbours is `planSlides`'s to say.
 */
function nameSizes(spots, size) {
  const can = typeof document !== 'undefined' && !!document.body;
  const host = document.createElement('div');
  host.className = 'mb-name-measure';
  host.setAttribute('aria-hidden', 'true');
  const rows = [];
  for (const spot of spots) {
    const words = can ? nameWords(spot.place) : [];
    const node = nameNode(words, size, 0);
    if (!node) {
      spot.name = null;
      continue;
    }
    host.appendChild(node);
    rows.push({ spot, node, words });
  }
  if (can) document.body.appendChild(host);
  for (const row of rows) {
    const box = can ? row.node.getBoundingClientRect() : { width: 0, height: 0 };
    const longest = row.words.reduce((wide, words) => Math.max(wide, words.length), 0);
    const measured = box.width > 0 && box.height > 0;
    row.spot.name = {
      words: row.words,
      side: 'below',
      shift: 0,
      w: Math.round((measured ? box.width : longest * size.px * 0.62) + NAME.slack * 2),
      h: Math.round((measured ? box.height : row.words.length * size.px * NAME.row) + NAME.slack * 2),
    };
  }
  if (can) host.remove();
}

/**
 * The frame both balls draw (CF-R355): the resting view of `places` inside a box of `width` x `height` px — the names
 * measured and hung, the patches nudged apart, the aim and the zoom they settled at, and the reading that turns a
 * latitude and a longitude into the px a place stands at, counted from the middle of that box.
 *
 * js/map-b/globe.js plans its camera with this and js/map-b/still.js draws its picture with it, so the two agree point
 * for point: the reading below is the very projection the camera uses, and a place past the edge of the ball has no px
 * at all — the ball hides it, and so does the still. `tanV` is the tangent of half the camera's field of view, FOV's own
 * where there is no camera to ask, and `hold` the view to keep while the words are read again.
 *
 * @param {Array} places the ecosystem entries; the ones with a lat and a lon are the ones framed
 * @returns {null|{ spots: Array, aim: object, altitude: number, pxPerDeg: object, size: object, at: Function }}
 */
export function restingFrame(places, width, height, tanV = Math.tan((FOV / 2) * DEG), hold = null) {
  const spots = [];
  for (const place of Array.isArray(places) ? places : []) {
    const at = positioned(place);
    if (at) spots.push({ id: text(place.id), place, lat: at.lat, lon: at.lon, name: null, nudge: null });
  }
  if (!spots.length || !(width > 0) || !(height > 0)) return null;
  const aspect = width / height;
  const size = nameSize();
  nameSizes(spots, size);
  const keep =
    hold && Number.isFinite(hold.lat) && Number.isFinite(hold.lng) && Number.isFinite(hold.altitude)
      ? { lat: hold.lat, lng: hold.lng, altitude: hold.altitude }
      : null;
  const solved = planView({
    spots,
    aim: {
      lat: spots.reduce((sum, spot) => sum + spot.lat, 0) / spots.length,
      lng: spots.reduce((sum, spot) => sum + spot.lon, 0) / spots.length,
    },
    tanV,
    aspect,
    width,
    height,
    hold: keep,
  });
  const from = solved.aim;
  const d = 1 + solved.altitude; // how far the camera stands from the ball's middle, in radii
  return {
    spots,
    aim: from,
    altitude: solved.altitude,
    pxPerDeg: solved.pxPerDeg,
    size,
    // The reading screenOf gives, with the horizon asked after: past it there is nothing to draw.
    at: (lon, lat) => {
      const s = swing(from, { lat, lng: lon });
      if (s.forward <= 1 / d) return null;
      const depth = d - s.forward;
      return { x: ((s.e / (depth * tanV * aspect)) * width) / 2, y: ((-s.n / (depth * tanV)) * height) / 2 };
    },
  };
}

/** How far from where the ball rests it leans to look at a place, kept inside the limits it can never be dragged past. */
function leanTo(aim, at) {
  return {
    lat: Math.min(TILT.lat, Math.max(-TILT.lat, (at.lat - aim.lat) * LEAN)),
    lng: Math.min(TILT.lng, Math.max(-TILT.lng, (at.lng - aim.lng) * LEAN)),
  };
}

/**
 * A lean of `want` degrees, held to `limit` with growing resistance: the first degrees are the finger's for nothing
 * and the last ones cost more and more, so the ball never arrives at an edge — and never past one.
 */
function give(want, limit) {
  if (limit <= 0) return 0;
  const t = Math.max(-6, Math.min(6, want / limit));
  return limit * Math.tanh(t);
}

/* ------------------------------------------------------------------ */
/* The threads                                                         */
/* ------------------------------------------------------------------ */

/**
 * The threads as arc rows: both ends placed, coloured by their strand, lifted apart when a pair has more than one. The
 * row keeps the two places and its strand under its own `key`, so a link can be picked back out of the sewn set without
 * the thread list ever being walked again (CF-R326).
 *
 * A row also carries the state its arc is to be born in (CF-R347): `ink`, the alpha it is drawn at and no more than the
 * turn it has had; `rgb`, the strand's own colour in whole numbers; and `on`, whether the arc is in the picture at all.
 * globe.gl builds an arc's geometry in a task of its own a moment after the rows are handed to it, reading these off the
 * row when it does — so an arc that has not had its turn is out of the picture from the first pixel of it, however slow
 * the tab is.
 */
function arcRows(list, coords, strands) {
  const perPair = new Map();
  const rows = [];
  for (const thread of Array.isArray(list) ? list : []) {
    const fromId = text(thread?.from);
    const toId = text(thread?.to);
    const from = coords.get(fromId);
    const to = coords.get(toId);
    if (!from || !to || fromId === toId) continue;
    const key = fromId < toId ? `${fromId}|${toId}` : `${toId}|${fromId}`;
    const nth = perPair.get(key) || 0;
    perPair.set(key, nth + 1);
    const color = text(strands.get(text(thread?.strand))?.color) || INK;
    rows.push({
      key: `${fromId}>${toId}/${text(thread?.strand)}`,
      from: fromId,
      to: toId,
      startLat: from.lat,
      startLng: from.lon,
      endLat: to.lat,
      endLng: to.lon,
      color,
      rgb: channels(color),
      ink: 0, // born out of the picture: the ink comes with the turn (CF-R347)
      on: false, // and no dash in it either, so it draws no pixel and writes no depth before then (CF-R347)
      alt: ARC_ALT + nth * ARC_ALT_STEP,
    });
  }
  return rows;
}

/**
 * The colour an arc is drawn in, as globe.gl reads it off the row at the digest that binds it: the strand's own colour
 * with the ink the row is at (CF-R347). An arc with no ink is out of the picture and costs no pixel; one at whole ink
 * is the colour it was always given. globe.gl reads an alpha off a `rgba(r,g,b,a)` of whole numbers and off nothing
 * else, so the ink rides on that shape and the row keeps it.
 */
function inked(arc) {
  if (arc.ink >= 1) return arc.color;
  return `rgba(${arc.rgb[0]},${arc.rgb[1]},${arc.rgb[2]},${arc.ink})`;
}

/** Everything globe.gl wrote into the element, taken back out. */
function wipe(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/* A link, and the line globe.gl hangs it on (CF-R369), in the order its pixels are owed (CF-C092): the pattern the
   thread wears goes on first, the ink after it, and never a pixel of a link whose pattern has no line to stand on.
   globe.gl binds a line per row in a task of its own, and gives the line it binds a dash of its own choosing, a whole
   tube and a step to run by — so a link taken onto the ball in the same task the rows were handed over, which is what a
   click during the opening does to every link at once, is painted with nobody's pattern on it and sewn up a frame later.
   These stand at module scope rather than inside the ball's closure because that order is the whole of what A11 reads,
   and a stub of an arc line — no WebGL, no renderer — is enough to hold the page to it
   (app/tests/map-b-dash-order.test.mjs). `lineFor` stands here for the same reason: which line a record stands on now
   is part of that order, and a stub is enough to hold it to. The ball keeps the state each link is in. */

/** The line globe.gl hung an arc datum on, or null before the digest bound it. */
export function lineOf(row) {
  const box = row ? row.__threeObjArc : null;
  const line = box && box.children ? box.children[0] : null;
  return line && line.material && line.material.uniforms && line.material.uniforms.dashTranslate ? line : null;
}

/**
 * The line a record stands on now, read off the row every time it is asked for and not off what it was last given. The
 * digest that binds the arcs is globe.gl's own task, a moment after the rows are handed to it, so a line that was not
 * there when the row was first put out of the picture is there by the time its turn comes — and the row carries the
 * state in the meantime, so nothing is seen in the gap (CF-R347).
 *
 * Reading the row rather than keeping the answer is also what catches a line moved under the record (CF-C092): globe.gl
 * can hang a row on a line of its own — a rebind, an arc sewn over — and a record keeping the line it was last handed
 * gives the page a line the row no longer carries, so the ink, the visibility and the pattern all go onto a line nobody
 * draws while the one it does draw keeps the dash and the phase the digest gave it until the next `rehangArcs` comes
 * round. A row whose line has moved is unstitched here, so the pattern is written onto the line it stands on now on the
 * frame it is seen rather than a frame after it — and the line it stood on before is taken out of the picture and out of
 * globe.gl's ticker with it, since the row no longer carries it and nothing would ever put it back (CF-R377).
 */
export function lineFor(rec) {
  const now = lineOf(rec.row);
  if (now && now !== rec.line) {
    if (rec.line) {
      // The line the record left is not the one the row carries, so it is not the one the ball draws: it is taken out of
      // the picture and out of the ticker here rather than left running and lit for nobody (CF-R377).
      rec.line.visible = false;
      rec.line.__dashAnimateStep = 0;
    }
    rec.line = now;
    rec.stitched = false; // the pattern the line it left wore went off the ball with it
  }
  return rec.line;
}

/**
 * A link's ink, from nothing (0) to whole (1). A thread's colour rides on its own vertices and its material is already
 * transparent, so an arc fades on that alpha: nothing is recompiled, no material is made, no geometry is rebuilt, and
 * the buffer it writes is a few hundred numbers (CF-R326). The row keeps the ink it is given, so the digest that binds
 * an arc — or rebinds one a later answer added — draws it in the state it is at (CF-R347).
 */
export function inkArc(rec, box, p) {
  rec.row.ink = p;
  const colour = box ? box.geometry?.attributes?.color : null;
  const at = colour && colour.itemSize === 4 ? colour.array : null;
  if (!at) return;
  for (let i = 3; i < at.length; i += 4) at[i] = p;
  colour.needsUpdate = true;
}

/**
 * How much of a link lies on the ball: `p` of it, in whole segments of the tube the arc is drawn as. The thread grows
 * by geometry and not by its dash knobs, so the pattern it wears never changes while it comes onto the ball (CF-R369).
 * The tube is indexed ring by ring from the start of its curve, which is the place that offers the strand, and globe.gl
 * runs its dash distance the other way (1 at that start, 0 at the place reached), so the segments come on from the
 * offering end and the dashes run the same way as they come on.
 */
export function drawArc(rec, box, p) {
  rec.p = p;
  const geo = box ? box.geometry : null;
  if (!geo || typeof geo.setDrawRange !== 'function') return;
  rec.geo = geo; // the geometry this share was written onto, so a rebind of it is noticed
  const count = geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0);
  if (!count) return;
  if (p >= 1) {
    geo.setDrawRange(0, Infinity); // the whole of it: no counting a tube segment by segment at the end
    return;
  }
  // Whole segments only: a tube cut in the middle of one stands as a ring of torn threads rather than a shorter line
  const parts = (geo.index && geo.parameters ? number(geo.parameters.tubularSegments) : null) || count;
  const seg = Math.max(1, Math.round(count / Math.max(1, parts)));
  geo.setDrawRange(0, Math.min(count, Math.floor((p * count) / seg) * seg));
}

/**
 * The pattern every thread rests in, given to a link once, as it comes onto the ball, and never written again while it
 * is on it (CF-R369): the pitch the whole ball runs at, at the phase that leaves a dash finishing on the place the link
 * reached, carried on from there by globe.gl's own ticker. There is nothing else for a link to be drawn with, so it is
 * dashed from its first pixel and no handover is owed it. Whether its dashes run is the one thing asked again, since
 * `dark` stopped them and an answer bringing the link back owes them running once more. Says whether the line took the
 * pattern, which it cannot until the digest has bound one (CF-C092).
 */
export function stitchArc(rec, box, reduced) {
  if (!box) return false; // the digest has not bound it yet: the row carries its state until it has (CF-R347)
  // Motion off: the same pattern standing still — a dashed thread that never runs, and never a solid one (CF-R369).
  box.__dashAnimateStep = reduced ? 0 : 1000 / DASH_MS; // globe.gl's own step, off the same arcDashAnimateTime
  if (rec.stitched) return true;
  const u = box.material.uniforms;
  u.dashOffset.value = 0;
  u.dashSize.value = DASH_LEN;
  u.gapSize.value = DASH_GAP;
  u.dashTranslate.value = TIP_PHASE;
  rec.stitched = true;
  return true;
}

/**
 * A link onto the ball, in the order its first pixel is owed in (CF-C092): the pattern its line wears, then the row
 * saying it is in the picture, then its ink, then the share of its tube that lies on the ball — never the other way
 * round. A thread handed its ink before its pattern is painted for a frame in the dash globe.gl gave the line itself,
 * and the phase sewn onto it a frame later reads as a jump along a thread already run; a thread whose line the digest
 * has not bound keeps its row at no dash and no ink, so it is out of the picture at its first pixel (CF-R347) and is
 * hung by `rehangArcs` on the frame the line comes in — which is the frame its own stitch goes on it, the frame being
 * the one thing a click that ends the opening early cannot give it. `p` is whole for a link at rest and a draw's share
 * for a link being drawn out.
 */
export function hangArc(rec, box, p, reduced) {
  rec.shown = true;
  rec.p = p; // the share to hang back on the geometry, should globe.gl hand this arc a new one
  if (box) rec.line = box; // the line this state went onto, which is the line `rehangArcs` keeps it on
  if (!stitchArc(rec, box, reduced)) {
    rec.row.on = false; // no dash in it, so the shader has nothing to let through
    inkArc(rec, box, 0);
    return false;
  }
  rec.row.on = true; // the row says the arc is in the picture, so a digest that comes after this draws it (CF-R347)
  if (rec.row.ink !== 1) inkArc(rec, box, 1); // ink whole, and only written when it is not already
  if (box.visible !== true) box.visible = true;
  drawArc(rec, box, p);
  return true;
}

/**
 * A link that is not on the ball: out of the picture, and nothing of it drawn — and out of globe.gl's ticker with it,
 * since the digest gives every line it binds a step to run by whether or not the page has ever drawn the link in, and a
 * phase carried in the dark is a phase standing somewhere else entirely when the link's own turn comes (CF-C092). Its
 * dash pattern is left alone: a link is given one, once, and wears it whatever answer takes it back off the ball
 * (CF-R369).
 */
export function darkArc(rec, box) {
  rec.shown = false;
  rec.p = 0; // the share to hang back on the geometry, should globe.gl hand this arc a new one
  if (box) rec.line = box; // the line this state went onto, which is the line `rehangArcs` keeps it on
  rec.row.on = false;
  inkArc(rec, box, 0); // no ink at all, so an arc the digest has not reached yet is born out of the picture (CF-R347)
  if (!box) return;
  box.__dashAnimateStep = 0; // globe.gl's ticker carries the links that run, not the ones that are not there
  box.visible = false;
  drawArc(rec, box, 0); // none of its tube lies on the ball
}

/**
 * The state every link is in, written again on the line it stands on: a rebind — `globe.arcsData` handed back a longer
 * list, an arc sewn over, the digest hanging a row on a line of its own — comes with a tube that is whole and inked and
 * a dash of its own by default, which would set a link that is dark back to a whole thread and set one that is not to
 * a thread wearing the wrong pattern (CF-R369). A link given a new line is owed its pattern with it, since the one it
 * wore went off the ball with the old one — and a link the ball is holding but has never been given a pattern is hung
 * here, on the frame its line came in, rather than a frame after it (CF-C092). A link the ball is not holding is put
 * back out of the ticker as well, the digest having been asked for a step for it whether it has one or not. Says
 * whether the ball is still holding a link no line has come in for, which is the frame loop's cue to stay awake for it.
 */
export function rehangArcs(arcs, reduced) {
  let waiting = false;
  for (const rec of arcs.values()) {
    const box = lineOf(rec.row);
    if (!box || !box.geometry) {
      if (rec.shown) waiting = true; // held with no line to sew: owed the frames it takes for one to come in (CF-C092)
      continue; // not bound yet, or gone out of the picture: what it stands on is nobody's business
    }
    if (box !== rec.line) {
      rec.line = box; // the digest sewn this arc onto a line of its own: the new one is stitched and drawn afresh
      rec.stitched = false;
    }
    if (rec.shown) {
      if (!rec.stitched || box.geometry !== rec.geo) hangArc(rec, box, rec.p, reduced);
    } else if (box.__dashAnimateStep || box.visible || box.geometry !== rec.geo) {
      darkArc(rec, box);
    }
  }
  return waiting;
}

/**
 * Whether the frame loop stays awake for this frame (CF-C092, CF-R377). A link the ball is holding with no line under it
 * yet is owed the frames the digest takes to bind one, and this loop is the only thing that sees it come — so `waiting`
 * keeps it awake, but only up to `waitUntil`: a link a late click took onto the ball is woken for and kept awake until
 * its line arrives, while a line that is not coming is given up on rather than spun for and laid out for ever. Nothing
 * else here changes: the spring, the frames of patch room, a ball not yet at rest and the opening's own acts are what
 * the loop has always stayed awake for.
 */
export function shouldStayAwake({ running, frames, settled, actsLen, waiting, now, waitUntil }) {
  return running || frames > 0 || !settled || actsLen > 0 || (waiting && now < waitUntil);
}

/* The ball this page has up now: `live(rec)` below is a link on the ball, and this is the ball on the page. */
let current = null;

/**
 * Build the globe in `el`.
 *
 * @param {object} options el, places, strandsById, land, reduced, onPick — see the header
 * @returns {object|null} the controller, or null when the 3D globe cannot be had here
 */
export function createGlobe(options = {}) {
  const { el, places, strandsById, land, reduced = false, onPick } = options;
  if (!el || typeof document === 'undefined') return null;
  if (typeof globalThis.Globe !== 'function') return null;
  if (!canWebGL()) return null;

  const entries = (Array.isArray(places) ? places : []).filter((place) => positioned(place));
  const coords = new Map(entries.map((place) => [text(place.id), positioned(place)]));
  const strands = strandIndex(strandsById);

  if (current) current.destroy();

  let globe = null;
  let destroyed = false;
  let resizer = null;
  let watcher = null;
  let raf = 0;
  let frames = 0; // the frames of patch room still owed
  let last = 0; // the last frame's time, so a woken loop has no gap to make up
  let seen = true; // the ball is on the screen until the watcher says otherwise
  let springing = false; // the spring has hold of the ball
  let dragging = false; // a pointer has it instead
  let altitude = ALT_MIN;
  let scale = { lat: 10, lng: 6 }; // px one degree is worth on the screen, the way a drag is measured back
  let drag = null;
  const tilt = { lat: 0, lng: 0 }; // where the ball leans to, off its resting view
  const vel = { lat: 0, lng: 0 };
  const target = { lat: 0, lng: 0 }; // and where the spring is taking it
  let spring = SETTLE;
  const patches = new Map();
  const nudges = new Map(); // id -> the { x, y } written on that patch, so the next read can take it back off
  const faces = new Map(); // id -> the layer's own verdict on which side of the ball it stands on
  let settled = false; // the opening is over: the patches may be seen in the places they rest in (CF-R317)
  let stamp = ''; // the places as the last frame read them, and the room written between them
  let heldSince = 0; // since when that answer has held, in ms and in frames of ours
  let heldFor = 0;
  let placedAt = 0; // the first frame the renderer had a place for one of them
  let born = 0; // the first frame this loop was there for: the opening is given its deadline from here
  let waitUntil = 0; // until a link held with no line yet is still owed the loop's frames (CF-C092, CF-R377)
  const canInert = typeof HTMLElement !== 'undefined' && 'inert' in HTMLElement.prototype;

  /* The resting view (CF-R355): the places as the frame solved them — every spot with the shift its name was slid to,
     and the px each was nudged to clear its neighbours — the aim that view was solved for, and the zoom the
     camera stands at. All three are asked of again on every change of the box, and the answer is the frame js/map-b/
     still.js draws too: the ball rests on it, springs back to it, and leans a handful of degrees off it (below). */
  let spotById = new Map();
  let solvedFor = null; // the box and the lens the view now standing was solved for, so a resize of 1 px re-derives it
  let aim = entries.length
    ? {
        lat: entries.reduce((sum, place) => sum + positioned(place).lat, 0) / entries.length,
        lng: entries.reduce((sum, place) => sum + positioned(place).lon, 0) / entries.length,
      }
    : { lat: EUROPE.lat, lng: EUROPE.lng };
  let tanV = Math.tan((FOV / 2) * DEG); // the tangent of half the camera's field of view, as the frame is measured with
  let built = false; // the ball has been given a view to move: a frame solved before it is built writes no view at all

  /* The opening (CF-R326), and the links it draws: every arc the page can ever ask for is sewn once, given the dash
     pattern it wears for the rest of its life, and after that only its ink and how much of its tube lies on the ball
     move (CF-R369). */
  const arcs = new Map(); // key -> { key, row, line, shown, stitched, geo, p }
  const arcList = []; // the same rows, in the order globe.gl was handed them
  const appears = new Set(); // the places that have come onto the ball, in the order they came
  const acts = []; // what is still to play: { at, ms, run(p), end() }, timed on the clock the frames run on
  let plan = null; // the opening's running order: { places, links, linkSet, rank }
  let prepared = false; // the arcs are built and every one of them is out of the picture
  let intro = 'pending'; // what #globe says the opening has got to: pending, running or done
  /* The land is on the ball, every country of it that this view can hold: the opening waits on this, so the map the
     owner is shown first is complete and still rather than still being painted over (CF-R347). It is set when the last
     slice is painted and on every way out — no land to paint, nothing near this view, the file unreadable — since an
     opening held for a land that is not coming is worse than one begun over a plain blue ball. */
  let landIn = false;

  /** One sewn patch. Words go in through textContent only, so nothing in the data is read as markup. */
  function patchOf(place) {
    const id = text(place.id);
    const name = text(place.name) || text(place.marker) || id;
    const group = text(place.group);
    const marker = text(place.marker);

    const node = document.createElement('button');
    node.type = 'button';
    node.className = `patch patch--${group === 'pilot' ? 'pilot' : 'replication'}`;
    node.dataset.id = id;
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-label', `${name}. ${groupWord(group)}${marker ? ` ${marker}` : ''}.`);
    // The html layer sits over the canvas with pointer events off, so the patch asks for its own.
    node.style.pointerEvents = 'auto';
    // Born out of the picture: the ball spends its opening growing and turning under the patches (CF-R317), and one
    // shown through that would be seen in a place it is about to leave. facePatches lifts the hold once it is over.
    node.style.visibility = 'hidden';

    const badge = document.createElement('span');
    badge.className = 'patch-marker';
    badge.textContent = marker;
    node.appendChild(badge);
    // The words under it, as a child of the button and never a transform on it: the renderer positions this button
    // itself, and anything the renderer's own transform is mixed with moves the chosen dot (CF-R355).
    const spot = spotById.get(id);
    if (spot?.name?.side) node.dataset.nameSide = spot.name.side;
    const label = nameNode(spot?.name?.words || [], nameSize(), spot?.name?.shift);
    if (label) node.appendChild(label);

    node.addEventListener('click', () => {
      if (onPick) onPick(id);
    });
    patches.set(id, node);
    return node;
  }

  /** The words every patch wears (CF-R355, under its dot and slid since CF-R361). The frame is re-planned on every
      change of the box and the names come out of it with the shift they were slid to and the size they were measured at;
      a patch is rebuilt with the words it was not already wearing, and left alone with the ones it has, so a frame that
      settles on the same answer writes nothing and moves nothing — the shift alone is written, never a rebuild. Only the
      name's own markup is touched — the button keeps the transform the renderer writes on it, and the chosen dot keeps
      its place. */
  function applyNames() {
    const size = nameSize();
    const px = `${size.px}px`;
    for (const [id, node] of patches) {
      const spot = spotById.get(id);
      const words = spot?.name?.words || [];
      const side = spot?.name?.side || '';
      const shift = `${Math.round(spot?.name?.shift || 0)}px`;
      if (side) node.dataset.nameSide = side;
      else delete node.dataset.nameSide;
      const worn = node.querySelector('.mb-name');
      if (worn) worn.style.setProperty('--name-shift', shift);
      if (worn && worn.dataset.words === words.join('|') && worn.style.fontSize === px) continue;
      if (worn) worn.remove();
      const label = nameNode(words, size, spot?.name?.shift);
      if (label) node.appendChild(label);
    }
  }

  /** A patch on the far side is out of the way: hidden, unclickable, out of the tab order — and so is every patch while
      the ball is still playing its opening (CF-R317), or has not had its turn in it yet (CF-R326). The verdict is kept
      on the side whichever way it goes, since a frame a patch is hidden through is still a frame its place is worth
      reading for the room between them. */
  function facePatches(node, facing) {
    const id = text(node.dataset.id);
    faces.set(id, !!facing);
    const shown = facing && settled && appears.has(id);
    node.style.visibility = shown ? 'visible' : 'hidden';
    node.style.pointerEvents = shown ? 'auto' : 'none';
    if (shown) node.removeAttribute('aria-hidden');
    else node.setAttribute('aria-hidden', 'true');
    if (canInert) node.inert = !shown;
  }

  /** The opening is done with: the patches are shown whole, in places nobody is about to move again. The layer is told
      patch by patch, it being the one that keeps them out of the picture (CF-R317). Both callers are inside a frame, so
      the loop is awake already and owes the renderer its usual last few of them — asking `wake` here would queue a
      second one on top of the frame's own. */
  function reveal() {
    settled = true;
    for (const [id, node] of patches) facePatches(node, faces.get(id));
    frames = Math.max(frames, SETTLE_FRAMES);
    startIntro(); // the places have stopped moving: the opening is the only thing left to move (CF-R326)
  }

  /* ---------------------------------------------------------------- */
  /* The opening (CF-R326)                                            */
  /* ---------------------------------------------------------------- */

  /** What is due, played: every act runs on the wall clock, so a frame that came late is caught up and never skipped.
      They are played in the order they were scheduled: a slow frame on a software ball brings several of them due at
      once, and running the newest first would show the places come on backwards and the count climb in the wrong step. */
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

  /** The cubic ease-out the shared motion table stands for, for a value tweened from a frame rather than in CSS. */
  const eased = (p) => 1 - (1 - p) * (1 - p) * (1 - p);

  /** A link's ink, written onto the line it stands on (CF-R326, the row CF-R347). */
  const ink = (rec, p) => inkArc(rec, lineFor(rec), p);

  /** A link that is not on the ball: out of the picture, out of the ticker and nothing of it drawn, its dash pattern
      left alone — a link is given one, once, and wears it whatever answer takes it back off the ball (CF-R369). */
  function dark(rec) {
    darkArc(rec, lineFor(rec));
  }

  /**
   * A link the ball is holding with no line under it yet (CF-C092, CF-R377): the digest binds a line for the row in a
   * task of its own, so the link is owed the frames it takes for one to come in, and this loop is the only thing that
   * sees it come. The wait is bounded — OPEN_MS from now rather than from the ball's birth — so a late click is woken
   * for and kept awake until its line arrives while a line that is not coming is given up on. The wake is asked for
   * whatever the motion is, since `springTo` returns without one when motion is off and `endIntro` is what a pick then
   * runs into it.
   */
  function holdLinks() {
    for (const rec of arcs.values()) {
      if (!rec.shown || lineFor(rec)) continue;
      waitUntil = Math.max(waitUntil, clock() + OPEN_MS);
      wake(1);
      return;
    }
  }

  /**
   * A link at rest on the ball: the pattern it keeps first, and its pixel after it (CF-C092), then ink whole, the whole
   * of it drawn and visible. Its dashes are left exactly where they have got to, so a chip, a pick or a clear that cuts
   * a draw short completes the thread without moving a stitch of it (CF-R369).
   */
  function live(rec) {
    const line = lineFor(rec);
    hangArc(rec, line, 1, reduced);
    if (!line) holdLinks(); // held with no line to sew onto it: the loop is owed the frames that bring one
  }

  /** The link every answer is left in: whole, or gone — nothing half-drawn and nothing half-faded. */
  function snap() {
    acts.length = 0;
    for (const rec of arcs.values()) {
      if (rec.shown) live(rec);
      else dark(rec);
    }
  }

  /** So many links are on the ball: what data-threads has always said, now counted as the opening draws them. */
  function publish() {
    let n = 0;
    for (const rec of arcs.values()) if (rec.shown) n += 1;
    const words = String(n);
    if (el.dataset.threads !== words) el.dataset.threads = words;
  }

  /**
   * A link drawn out from the place that offers it: `p` of its tube is sewn onto the ball, and the tip of it is the
   * newest point on the ball. It wears the resting dash pattern from that first pixel and its dashes run from there, so
   * the draw ends with nothing left to hand over — and the pattern is on it the frame its own line is, which for a link
   * the digest had not reached is that frame and not the one after (CF-C092). It comes onto the ball when its own turn
   * arrives, not when it is put in the queue: a link counted shown the moment it was scheduled would send data-threads
   * up the whole way in the one frame the opening is planned in, rather than one link at a time as they are drawn.
   */
  function drawIn(rec, at, ms) {
    acts.push({
      at,
      ms: reduced ? 0 : ms,
      run: (p) => {
        const fresh = !rec.shown; // its turn: the row's ink and its pattern go on together, and the count with them
        hangArc(rec, lineFor(rec), eased(p), reduced);
        if (fresh) publish();
      },
      end: () => {
        publish();
        nodTo(rec.row.to);
      },
    });
  }

  /** A link coming back without a sequence: the whole dash pattern, fading up over `ms`. */
  function fadeUp(rec, at, ms) {
    rec.shown = true;
    live(rec);
    if (!lineFor(rec) || reduced) {
      publish();
      return;
    }
    ink(rec, 0);
    acts.push({
      at,
      ms,
      run: (p) => ink(rec, p),
      end: () => {
        ink(rec, 1);
        publish();
      },
    });
    publish();
  }

  /** A link the next answer has no place for: faded out and taken back out of the picture. */
  function fadeOut(rec, at, ms) {
    if (!lineFor(rec) || reduced) {
      dark(rec);
      publish();
      return;
    }
    acts.push({
      at,
      ms,
      run: (p) => ink(rec, 1 - p),
      end: () => {
        dark(rec);
        publish();
      },
    });
  }

  /** One thin ink ring spread off a patch and gone: the only mark a place coming onto the ball leaves behind. */
  function ring(node, soft, delay) {
    if (reduced || !node || typeof node.animate !== 'function' || typeof document === 'undefined') return;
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

  /** A beat on the marker alone: the button's box is where the patch stands, and a patch never moves off it. */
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

  /** The words under a patch growing in with it (CF-R355): the same 380 ms and the same moment as its dot, on the name's
      own transform and about the edge it hangs from, so it opens out of its patch instead of sliding across the ball.
      The button is not touched — the renderer positions it, and a transform on it would move the chosen dot off its
      place — and a faded patch fades its words with it, since they are its children. */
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

  /** A place coming onto the ball: it grows in its own spot, nothing slides in, and one ring spreads out of it. Asked
      quietly it is simply there, which is how a place arrives when the opening was cut short rather than played out. */
  function showPlace(id, quiet) {
    if (appears.has(id)) return;
    appears.add(id);
    const node = patches.get(id);
    if (!node) return;
    node.dataset.shown = 'true';
    facePatches(node, faces.get(id));
    if (quiet) return;
    beat(node, [{ transform: 'scale(0)' }, { transform: `scale(${POP_OVER})`, offset: 0.72 }, { transform: 'scale(1)' }], POP_MS);
    nameBeat(node, POP_MS); // its words grow in with it, the same moment and the same length (CF-R355)
    ring(node, false, 0);
  }

  /** The place a link has just reached: a nod, not a jump. */
  function nodTo(id) {
    const node = patches.get(id);
    if (!node) return;
    beat(node, [{ transform: 'scale(1)' }, { transform: `scale(${NOD_OVER})`, offset: 0.45 }, { transform: 'scale(1)' }], NOD_MS);
  }

  /** The opening's running order: the places A to D then 1 to 5, and the links by the place they start at. */
  function planOf(rows) {
    const places = entries
      .slice()
      .sort(byMarker)
      .map((entry) => text(entry.id))
      .filter((id) => coords.has(id));
    const rank = new Map(places.map((id, i) => [id, i]));
    const links = rows
      .slice()
      .sort((a, b) => (rank.has(a.from) ? rank.get(a.from) : places.length) - (rank.has(b.from) ? rank.get(b.from) : places.length) || a.to.localeCompare(b.to))
      .map((row) => row.key);
    plan = { places, links, linkSet: new Set(links), rank: new Map(links.map((key, i) => [key, i])) };
  }

  /**
   * Every link the page can ever draw, sewn once (CF-R326). The rows are the answer the page gave when it first asked,
   * which at rest is all of them; `ensureArcs` below covers the case where a pick got there first.
   */
  function buildArcs(rows) {
    for (const row of rows) {
      arcList.push(row);
      arcs.set(row.key, { key: row.key, row, line: null, shown: false, stitched: false, geo: null, p: 0 });
    }
    globe.arcsData(arcList);
    /* The digest that binds these rows is globe.gl's own task, a moment after this one, so no line is there to be put
       out of the picture yet and no frame of ours runs between the two (CF-R347). The rows are what the digest reads
       instead: every one of them is dark here, which is an ink of 0, so each arc is born out of the picture and stays
       so until its own turn comes. */
    for (const rec of arcs.values()) dark(rec);
    prepared = true;
  }

  /** A link that was never in the first answer: added once, and its ink, its pattern and the share of it that lies on
      the ball written again after it — which is also the answer to globe.gl having bound it a geometry of its own. */
  function ensureArcs(rows) {
    let added = false;
    for (const row of rows) {
      if (arcs.has(row.key)) continue;
      arcList.push(row);
      arcs.set(row.key, { key: row.key, row, line: null, shown: false, stitched: false, geo: null, p: 0 });
      added = true;
    }
    if (!added) return;
    globe.arcsData(arcList);
    for (const rec of arcs.values()) {
      if (rec.shown) live(rec);
      else dark(rec);
    }
    holdLinks(); // an arc the digest has not bound a line for yet is owed the frames that bring one (CF-C092)
  }

  /** The opening, once: the ball whole and still, then the places one by one, then the links one by one. It waits for
      the places to have stopped moving, for the links to be sewn, for the land to be on the ball and for the ball to be
      on the screen to be seen (CF-R347): the map is the first thing the owner is shown, complete and still, and a ball
      still being painted over is not that. */
  function startIntro() {
    if (destroyed || intro !== 'pending' || !plan || !prepared || !settled || !seen || !landIn) return;
    if (reduced) {
      endIntro(); // motion off: everything there at once, whole and still
      return;
    }
    intro = 'running';
    el.dataset.intro = intro;
    const at = clock();
    const places = plan.places;
    for (let i = 0; i < places.length; i += 1) acts.push({ at: at + i * POP_STEP, ms: 0, run: () => showPlace(places[i]) });
    const first = at + Math.max(0, places.length - 1) * POP_STEP + POP_MS;
    const links = plan.links;
    const room = Math.max(0, INTRO_MS - (first - at) - LINK_MS);
    const step = links.length > 1 ? Math.min(LINK_STEP, room / (links.length - 1)) : 0;
    for (let i = 0; i < links.length; i += 1) {
      const rec = arcs.get(links[i]);
      if (rec) drawIn(rec, first + i * step, LINK_MS);
    }
  }

  /** The opening over — on its own or under a click: everything it was bringing onto the ball is there, at once. Cut
      short, it is there without the motion, since a thing shown in a hurry is not sewn on but simply on — and the acts
      it was brought by are taken off the queue here, by the hand that completed them, rather than left for the next
      answer's `snap` to throw away: an act left behind would draw a link back down to the share its own draw had got
      to, over the frames of a draw that has just been ended (CF-C092). Nothing is lost with them — every link this
      brought onto the ball is hung by `live` or, its line not bound yet, by `rehangArcs` on the frame the line comes
      in, which is the frame its own stitch goes on it. */
  function endIntro(quiet) {
    if (destroyed) return;
    if (plan) {
      for (const id of plan.places) showPlace(id, quiet);
      for (const rec of arcs.values()) {
        if (plan.linkSet.has(rec.key)) live(rec);
        else dark(rec);
      }
    } else {
      snap();
    }
    acts.length = 0;
    intro = 'done';
    el.dataset.intro = intro;
    publish();
    holdLinks(); // every link this brought onto the ball is on it, or is held for the line it has not got (CF-C092)
  }

  /**
   * The answer to a chip, a place or a clear (CF-R326): what the pick leaves behind fades, the pick's own links draw
   * out one by one in the order the opening uses, and the places none of them reach step back. Clearing brings every
   * link back together, with no new sequence.
   */
  function answer(rows, focus) {
    snap();
    const at = clock();
    const want = new Set();
    for (const row of rows) want.add(row.key);
    const linked = new Set();
    for (const row of rows) {
      linked.add(row.from);
      linked.add(row.to);
    }
    const fade = (id, node) => node.classList.toggle('patch--faded', focus && !linked.has(id));
    if (reduced) {
      // Motion off: nothing is drawn out and nothing is sequenced — the links the pick leaves behind are simply there,
      // the rest simply are not, and only the patches fade (CF-R326).
      for (const rec of arcs.values()) {
        if (want.has(rec.key)) live(rec);
        else dark(rec);
      }
      publish();
      for (const [id, node] of patches) fade(id, node);
      return;
    }
    const gone = [];
    const coming = [];
    for (const rec of arcs.values()) {
      if (rec.shown && !want.has(rec.key)) gone.push(rec);
      else if (!rec.shown && want.has(rec.key)) coming.push(rec);
    }
    for (const rec of gone) fadeOut(rec, at, PICK_FADE_MS);
    const head = at + (gone.length ? PICK_FADE_MS : 0);
    if (!focus) {
      for (const rec of coming) fadeUp(rec, head, CLEAR_MS);
    } else {
      const order = plan ? plan.rank : new Map();
      coming.sort((a, b) => (order.has(a.key) ? order.get(a.key) : 1e6) - (order.has(b.key) ? order.get(b.key) : 1e6));
      for (let i = 0; i < coming.length; i += 1) drawIn(coming[i], head + i * PICK_STEP, LINK_MS);
    }
    for (const [id, node] of patches) fade(id, node);
    wake(SETTLE_FRAMES);
  }

  /** The pressed beat, on the marker so it never fights the layer's own transform: down, past its size, and back, with
      two soft rings spreading off the place that was chosen (CF-R326). */
  function press(node) {
    beat(node, [{ transform: 'scale(0.9)' }, { transform: 'scale(1.1)', offset: 0.55 }, { transform: 'scale(1)' }], CLICK_MS);
    ring(node, true, 0);
    ring(node, true, 110);
  }

  /** The view as it stands — the resting view the places were solved for, leaned to where the spring is taking the ball
      (CF-R355) — and onto the host element with it, where a checker can read it back. */
  function writeView() {
    const view = { lat: aim.lat + tilt.lat, lng: aim.lng + tilt.lng, altitude };
    globe.pointOfView(view, 0);
    const held = { lat: view.lat.toFixed(2), lng: view.lng.toFixed(2), alt: view.altitude.toFixed(3) };
    if (el.dataset.lat !== held.lat) el.dataset.lat = held.lat;
    if (el.dataset.lng !== held.lng) el.dataset.lng = held.lng;
    if (el.dataset.alt !== held.alt) el.dataset.alt = held.alt;
  }

  /** One step of the spring, and whether it still has somewhere to go. The lean it may not pass is passed not. */
  function stepSpring(dt) {
    if (dt <= 0) return true;
    let running = false;
    for (const axis of ['lat', 'lng']) {
      const gap = tilt[axis] - target[axis];
      vel[axis] += (-spring.k * gap - spring.c * vel[axis]) * dt;
      tilt[axis] += vel[axis] * dt;
      const limit = TILT[axis];
      if (tilt[axis] > limit) {
        tilt[axis] = limit;
        vel[axis] = Math.min(vel[axis], 0);
      } else if (tilt[axis] < -limit) {
        tilt[axis] = -limit;
        vel[axis] = Math.max(vel[axis], 0);
      }
      if (Math.abs(gap) > REST_DEG || Math.abs(vel[axis]) > REST_VEL) running = true;
    }
    if (!running) {
      tilt.lat = target.lat;
      tilt.lng = target.lng;
      vel.lat = 0;
      vel.lng = 0;
    }
    return running;
  }

  /** Let the spring take the ball to `lean`, counted off the resting view: the lean a chosen place asks for, or none at
      all, which is the ball coming back to where it rests. With motion off it stands there and leans for nobody. */
  function springTo(lean, params) {
    if (reduced) return;
    target.lat = Math.min(TILT.lat, Math.max(-TILT.lat, lean.lat));
    target.lng = Math.min(TILT.lng, Math.max(-TILT.lng, lean.lng));
    spring = params;
    springing = true;
    wake(1);
  }

  /**
   * Where the layer stands each patch, in px from the box's top left and less the nudge already written on it: the
   * place the renderer put it this frame. A patch the layer has turned to the far side, one the renderer has taken out
   * of the page and one it has not placed yet are left out, each for having nothing to read — which is a different list
   * from the patches a viewer can *see*, those being held back until the opening is over (CF-R317).
   * @returns {Array<{id: string, node: HTMLElement, baseX: number, baseY: number, x: number, y: number}>} x and y are
   *   the base to begin with and are worked on in place by separate()
   */
  function spots(box) {
    const read = [];
    for (const [id, node] of patches) {
      if (!node.style.transform || !faces.get(id)) continue;
      const at = node.getBoundingClientRect();
      if (at.width <= 0 || at.height <= 0) continue;
      const held = nudges.get(id);
      const x = at.left + at.width / 2 - box.left - (held ? held.x : 0);
      const y = at.top + at.height / 2 - box.top - (held ? held.y : 0);
      read.push({ id, node, baseX: x, baseY: y, x, y });
    }
    return read;
  }

  /** Push the close ones apart along the line between them until no two stand nearer than PATCH_HIT, and keep each
      inside the box with room for its own button. The very rule the resting view was solved with (CF-R355): the read is
      handed over counted from the middle of the box, as the plan reads it, and taken back in the box's own px. */
  function separate(read, box) {
    if (!read.length) return;
    const points = read.map((p) => ({ x: p.x - box.width / 2, y: p.y - box.height / 2 }));
    nudgeApart(points, box.width, box.height);
    for (let i = 0; i < read.length; i += 1) {
      read[i].x = points[i].x + box.width / 2;
      read[i].y = points[i].y + box.height / 2;
    }
  }

  /** The nudge each patch needs, written and remembered so the next read takes it back off. A nudge unchanged is not
      written again, so a ball at rest leaves the layer alone. */
  function applyNudges(read) {
    for (const p of read) {
      const x = Math.round(p.x - p.baseX);
      const y = Math.round(p.y - p.baseY);
      const held = nudges.get(p.id);
      if (held && held.x === x && held.y === y) continue;
      nudges.set(p.id, { x, y });
      p.node.style.translate = x || y ? `${x}px ${y}px` : '';
    }
  }

  /** A name that no longer stands whole inside the frame is hidden rather than cut (CF-R357): a chosen place leans the
      ball off its resting view and the words planned for it there can run past the edge. The room asked of it is the very
      one the resting view was solved with — FRAME_ROOM of ground inside the box, the name slid the way it was slid there
      — and the words come back as soon as they stand inside it again, since the ball springs home to a view that holds
      every one of them. */
  function fitNames(read, box) {
    const edgeX = Math.max(1, box.width / 2 - FRAME_ROOM);
    const edgeY = Math.max(1, box.height / 2 - FRAME_ROOM);
    for (const p of read) {
      const name = spotById.get(p.id)?.name;
      const side = name && name.w > 0 ? name.side || '' : '';
      const rect = side ? nameRect({ x: p.x - box.width / 2, y: p.y - box.height / 2 }, name) : null;
      const whole = !!rect && rect.x0 >= -edgeX && rect.x1 <= edgeX && rect.y0 >= -edgeY && rect.y1 <= edgeY;
      if (whole) {
        if (p.node.dataset.nameSide !== side) p.node.dataset.nameSide = side;
      } else if (p.node.dataset.nameSide) {
        delete p.node.dataset.nameSide; // the words go out of the picture whole, never half over the edge
      }
    }
  }

  /** The picture as the viewer would be shown it: every near-side patch's place, the room written between them
      included, to the hundredth of a px, against the box they are read from. One stamp for one picture, so the same
      stamp twice means nothing moved between the two frames (CF-R317). */
  function stampOf(read, box) {
    const at = [];
    for (const p of read) {
      const held = nudges.get(p.id) || { x: 0, y: 0 };
      at.push(`${p.id}:${(p.baseX + held.x).toFixed(2)}:${(p.baseY + held.y).toFixed(2)}`);
    }
    return `${box.width.toFixed(1)}x${box.height.toFixed(1)}:${at.sort().join('|')}`;
  }

  /** The room between the patches, once: the close ones are pushed apart and each of them wears its nudge. While the
      ball is opening this doubles as the reading that decides when they may be seen (CF-R317). */
  function apartOnce(now) {
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    const read = spots(box);
    if (!read.length) return;
    separate(read, box);
    applyNudges(read);
    fitNames(read, box); // and the words that no longer fit whole inside the frame go out of it (CF-R357)
    if (settled) return;
    if (!placedAt) placedAt = now;
    const key = stampOf(read, box);
    if (key === stamp) heldFor += 1;
    else {
      stamp = key;
      heldSince = now;
      heldFor = 0;
    }
    // Every patch has to be in the reading for it to be the whole picture: one the layer has turned away is a place the
    // ball is still carrying round behind itself.
    const holds = read.length === patches.size && heldFor >= HOLD_FRAMES && now - heldSince >= HOLD_MS;
    if (holds || now - placedAt >= HOLD_LIMIT) reveal();
  }

  /** One frame: the spring, the view it writes and the patches it moves apart. The loop goes to sleep when both are
      done, since at rest the renderer writes the same place every frame and globe.gl's own ticker carries the dashes —
      except through the opening, which is exactly the stretch it must not sleep through (CF-R317): the scene moves
      itself, on globe.gl's ticker, whether or not this loop is running. */
  function frame(now) {
    raf = 0;
    if (destroyed || !seen) return;
    if (!born) born = now;
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
    last = now;
    let running = dragging;
    if (springing && !dragging) {
      let left = dt;
      do {
        if (stepSpring(Math.min(SPRING_STEP, left))) running = true;
        left -= SPRING_STEP;
      } while (left > 0);
      if (!running) springing = false;
    }
    writeView();
    apartOnce(now);
    play(now); // the opening's beats and the draws that follow them, on the same clock as the frames (CF-R326)
    // and the share every link is drawn at, kept onto whatever line it now stands on, with the word on whether a link
    // the ball is holding is still waiting for the line it is to be sewn onto (CF-R369, the waiting CF-C092)
    const waiting = rehangArcs(arcs, reduced);
    if (intro === 'running' && !acts.length) endIntro(); // everything the opening was bringing is brought
    // Never placed means never rendered: the wait is given up on rather than carried on for ever, and with nothing
    // placed there is nothing to reveal, so this only lets the loop stop (CF-R317).
    if (!settled && !placedAt && now - born >= OPEN_MS) reveal();
    if (running) frames = SETTLE_FRAMES;
    else frames -= 1;
    // A link held with no line yet is hung the frame the digest binds it, and this loop is the only thing that sees it
    // come: it stays awake for it up to `waitUntil`, OPEN_MS from the moment the wait was last asked for, so that a link
    // a late click took onto the ball past the opening's own deadline is not left invisible for good while a line that
    // is not coming is given up on rather than spun for ever (CF-C092, CF-R377). With no link waiting for a line,
    // nothing here keeps the loop off its sleep and the frame rate is what it was.
    const awake = shouldStayAwake({ running, frames, settled, actsLen: acts.length, waiting, now, waitUntil });
    if (awake) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  /** Wake the frame loop for `extra` frames of patch room, if the ball is on the screen to need them. */
  function wake(extra) {
    frames = Math.max(frames, extra);
    if (destroyed || !seen || raf || typeof requestAnimationFrame !== 'function') return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  /**
   * The resting view of this box (CF-R355): the aim the ball rests on, the zoom it stands at, the px a degree is worth
   * for a drag measured back, and how far sideways every name was slid — all four asked of `restingFrame`, the very
   * frame js/map-b/still.js draws, so the two balls agree point for point on where a place stands and on where its
   * words are. Where the box and the lens have not changed since the view already standing was solved for, that
   * view is handed over to be kept: a ball fitted to one set of words does not swing round because a face landed late,
   * and words that no longer fit are solved for again like any others. The answer is written onto the host element too,
   * as the resting view this picture was solved for, so a checker can read where the ball was meant to stand and where it
   * springs back to — and it is what `writeView` leans to and what the spring comes home to.
   */
  function solveFrame() {
    const width = el.clientWidth;
    const height = el.clientHeight;
    if (!(width > 0) || !(height > 0)) return;
    const same = !!solvedFor && solvedFor.width === width && solvedFor.height === height && solvedFor.tanV === tanV;
    const solved = restingFrame(entries, width, height, tanV, same ? { lat: aim.lat, lng: aim.lng, altitude } : null);
    if (!solved) return;
    solvedFor = { width, height, tanV };
    spotById = new Map(solved.spots.map((spot) => [spot.id, spot]));
    aim = solved.aim;
    altitude = solved.altitude;
    scale = { lat: solved.pxPerDeg.lat, lng: solved.pxPerDeg.lng };
    const held = { lat: aim.lat.toFixed(2), lng: aim.lng.toFixed(2), alt: altitude.toFixed(3) };
    if (el.dataset.homeLat !== held.lat) el.dataset.homeLat = held.lat;
    if (el.dataset.homeLng !== held.lng) el.dataset.homeLng = held.lng;
    if (el.dataset.homeAlt !== held.alt) el.dataset.homeAlt = held.alt;
    applyNames();
    if (built) writeView(); // the ball is not built yet: the frame it was solved for is written when it is
  }

  const fit = () => {
    if (destroyed) return;
    const width = el.clientWidth;
    const height = el.clientHeight;
    // The ratio is asked for again on every resize: a window dragged across the phone's width asks for a different cost.
    const renderer = typeof globe.renderer === 'function' ? globe.renderer() : null;
    if (renderer && typeof renderer.setPixelRatio === 'function') {
      renderer.setPixelRatio(Math.min(narrow() ? RATIO_PHONE : RATIO_WIDE, window.devicePixelRatio || 1));
    }
    if (width > 0 && height > 0) globe.width(width).height(height);
    /* The lens the resting view is measured with, read off the camera's own field of view, and then the view solved for
       this box: the zoom, the aim, the room a name takes and how far aside it is slid. Asked for again on every resize, since
       a phone's column asks for a different picture than a wide one does, and re-derived from the places rather than
       carried over from a box that is no longer there (CF-R355). */
    const camera = typeof globe.camera === 'function' ? globe.camera() : null;
    tanV = Math.tan(((number(camera?.fov) || FOV) / 2) * DEG);
    solveFrame();
    wake(SETTLE_FRAMES);
  };

  /* The pointer. Nothing here is cancelled or default-prevented: the wheel and every vertical swipe stay the page's,
     and a press that runs up or down instead of across is given back to the scroll that wants it. */
  const isPatch = (node) => !!(node && typeof node.closest === 'function' && node.closest('.patch'));

  const onDown = (event) => {
    if (reduced || drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (isPatch(event.target)) return; // a patch is a button, not a handle
    if (typeof el.setPointerCapture === 'function') {
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* the pointer is gone already: the moves will still reach the box */
      }
    }
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      lat: tilt.lat,
      lng: tilt.lng,
      touch: event.pointerType === 'touch',
    };
    dragging = true;
    springing = false;
    vel.lat = 0;
    vel.lng = 0;
    wake(1);
  };

  const onMove = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return;
    // A finger that ran up or down wanted the page: hand the gesture back and let the ball go home.
    if (drag.touch && Math.abs(dy) > Math.abs(dx)) {
      endDrag();
      return;
    }
    tilt.lng = give(drag.lng - dx / scale.lng, TILT.lng);
    tilt.lat = give(drag.lat + dy / scale.lat, TILT.lat);
    wake(1);
  };

  function endDrag() {
    if (!drag) return;
    if (typeof el.releasePointerCapture === 'function') {
      try {
        el.releasePointerCapture(drag.id);
      } catch {
        /* never held, or already given back */
      }
    }
    drag = null;
    dragging = false;
    spring = WOBBLE; // back to the view it was held at — where it rests, or the lean a chosen place asked for (CF-R355)
    springing = true;
    wake(1);
  }

  const onUp = (event) => {
    if (drag && event.pointerId === drag.id) endDrag();
  };

  const onKey = (event) => {
    if (!reduced && (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ')) endDrag();
  };

  /**
   * The land is whole, or is not coming at all: whatever the opening was waiting for, it has it now (CF-R347). Said from
   * every way out, since a place the opening waits on that never answers it is an opening that never starts — and the
   * frame loop is woken here, because the last slice may have left it with nothing to do and asleep.
   */
  function landDone() {
    landIn = true;
    wake(SETTLE_FRAMES);
    startIntro();
  }

  /**
   * The land, one slice per frame (CF-R326). It is the heaviest thing the page does at load: every country ring is
   * turned into a feature and every feature into the geometry three.js draws, and done in the one frame the ball is
   * built in that runs long before a single picture is on the screen. The fills stay a single pass — the page is asked
   * to report them whole — and everything after them is handed to the browser's clock a slice at a time, the ball plain
   * blue while they run. globe.gl keeps a country it has already built under its own id, so growing the one list by
   * LAND_BATCH at a time builds every ring once and no slice after the first pays again for the land before it.
   *
   * The opening waits on all of it (CF-R347): `landIn` is set when the last slice has been built — a frame after it was
   * handed over, since the digest that builds a slice is globe.gl's own task a moment after this one, and a task that
   * runs over the opening is the ball being painted over under the owner's eyes — and on every way out, since an
   * opening held for a land that is not coming is worse than one begun over a plain blue ball.
   */
  function seedLand(source, fills) {
    const slice = (work) => {
      if (destroyed || !globe) return;
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => !destroyed && globe && work());
      else if (globe) work();
    };
    slice(() => {
      let features = [];
      try {
        features = nearLand(landFeatures(source, fills), aim);
      } catch {
        landDone();
        return; /* the land is a picture, not a promise: plain blue stands */
      }
      if (!features.length) {
        landDone(); // nothing near this view to paint, so nothing is owed to the opening
        return;
      }
      let up = LAND_BATCH;
      const paint = () => {
        try {
          globe.polygonsData(features.slice(0, up));
        } catch {
          landDone(); // what is on the ball stands, and the opening is not held for the rest of it (CF-R347)
          return;
        }
        if (up >= features.length) {
          /* The last slice is handed over here and built by globe.gl's own task a moment after it, so the land is only
             whole on the frame after: that is when the opening is let go (CF-R347). */
          slice(landDone);
          return;
        }
        up += LAND_BATCH;
        slice(paint);
      };
      paint();
    });
  }

  try {
    globe = globalThis.Globe()(el);
    fit();

    // No control hint is asked for: showNavInfo is no chain method of globe.gl 2.46.2 but a config option of the
    // renderer it builds for itself, already off there, so asking the ball for it throws. The box's aria-label says
    // what the ball answers to (CF-R300).
    globe
      .backgroundColor(CLEAR)
      .showGraticules(false)
      .showAtmosphere(false);

    /* The ball writes no colour, and nothing else (CF-R335): the sea is the box's own background showing through, so no
       light, no emissive and no colour maths can shift it — which is the whole of the old trouble, globe.gl hanging an
       ambient at intensity π and a directional light on the scene for this material and the same blue coming off the
       screen #549cdc at a desk's width and #569fe0 on a phone's column. What the ball is kept for is its depth: it is
       made before the polygons layer, so three draws it first, and with depthWrite on and the material opaque it hides
       the land that stands on the far side of it. It paints nothing, so the water is never painted over either. */
    const material = typeof globe.globeMaterial === 'function' ? globe.globeMaterial() : null;
    if (material) {
      material.colorWrite = false;
      material.depthWrite = true;
      material.transparent = false;
      material.needsUpdate = true;
    }

    /* The fills are worked out once, here, since the page is asked to report what the land is painted with (CF-R305) and
       a checker reads it before anything else moves. Turning the file into features and those into geometry is the part
       that runs long, so it is not done now: seedLand below hands it to the browser's clock after this frame. */
    const fills = countryFills(land, entries);
    el.mbLandFills = fills; // the fill of every country, so a checker can read what the land is painted with (CF-R305)

    /* The land's own layer, bound empty and then filled a slice at a time. One altitude for the whole land, so no border
       stands as a crack between two countries, and one thin paper seam for the stroke. */
    globe
      .polygonsData([])
      .polygonAltitude(() => ALT_LAND)
      .polygonCapColor((polygon) => polygon.cap)
      .polygonSideColor(() => SEAM)
      .polygonStrokeColor(() => SEAM) // one thin paper seam, continuous, no dash and no orange
      .polygonLabel(() => '')
      .polygonCapCurvatureResolution(CAP_RESOLUTION)
      .polygonsTransitionDuration(0);
    // Seeded here only when the caller had land to hand over: one that is asked for below is seeded when it arrives, and
    // an empty list seeded now would say the land is in when it is not (CF-R347).
    if (land && land.length) seedLand(land, fills);

    /* The threads: globe.gl's own arcs, one dashed curve between each pair of places. The dash is asked for once and
       never stopped, and it is globe.gl's own ticker that moves it, so no frame of ours is spent on it. With motion off
       the same pattern stands on the arc and never runs — a sewn thread, not a whole line (CF-R369). The layer is bound
       empty here: the whole set of links the page can ever ask for is sewn once by `buildArcs`, out of the picture, and
       every answer after it — the opening included — moves the ink of a path and how much of its tube lies on the ball,
       and rebuilds nothing (CF-R326, the draw range CF-R369). `arcsTransitionDuration` is nil for the same reason: an
       easing there has globe.gl remake every arc's geometry on every frame it runs. */
    globe
      .arcsData([])
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      /* The ink an arc is born in, read off the row when the digest binds it: the row is at 0 until the arc's own turn
         comes, so the arc is out of the picture from its first pixel and in none of the frames of a slow tab (CF-R347). */
      .arcColor((arc) => inked(arc))
      .arcAltitude((arc) => arc.alt)
      .arcLabel(() => '')
      .arcStroke(ARC_STROKE)
      /* No dash at all for an arc that has not had its turn: the shader discards every fragment of it, so it draws no
         pixel *and* writes no depth, which an arc at no ink alone would still do and cut the threads drawn after it
         (CF-R347). An arc that has is born in the one pattern every thread wears, which `stitchArc` then never touches
         again (CF-R369). */
      .arcDashLength((arc) => (arc.on ? DASH_LEN : 0))
      .arcDashGap(DASH_GAP)
      .arcDashAnimateTime(reduced ? 0 : DASH_MS)
      .arcsTransitionDuration(ARC_TRANSITION_MS);

    el.dataset.threads = '0'; // how many arcs are drawn: setThreads below keeps it (CF-R313)
    el.dataset.dash = reduced ? 'off' : 'on'; // the dash runs, or the same pattern stands on it and never runs (CF-R369)
    el.dataset.dashMs = String(DASH_MS); // how long one dash takes to travel the whole arc (CF-R324)
    el.dataset.intro = intro; // pending, running, done: what the ball has still to sewn onto itself (CF-R326)

    // The camera is driven from here: what the controls would do with a pointer, a wheel or a timer, they do not do.
    const controls = typeof globe.controls === 'function' ? globe.controls() : null;
    if (controls) {
      controls.enableRotate = false;
      controls.enableZoom = false; // the wheel scrolls the page instead of the globe
      controls.enablePan = false;
      controls.enableDamping = false;
      controls.autoRotate = false; // no spin, ever
      // globe.gl parks touch with touch-action: none, which would take the swipe away from the page: pan-y lets a
      // vertical swipe scroll the page and leaves a horizontal one to the ball. css/map-b.css asks for the same on the
      // box and on every canvas in it, so the two agree whichever of them the pointer lands on.
      if (controls.domElement) controls.domElement.style.touchAction = 'pan-y';
    }

    // The ball opens where it rests: the spring starts on its target, so the first frame drawn is the view the nine
    // places were solved for (CF-R355), and the frame loop may move the camera from here on.
    tilt.lat = 0;
    tilt.lng = 0;
    built = true;
    writeView();

    /* The patches, and only now. The layer is bound whole — both accessors, the element factory, its transition and its
       visibility rule — and the camera already stands on the resting view, so the one digest it takes places every patch
       where it rests and hands each one the words and the side its place was solved with (CF-R355). Bound before any of
       that, globe.gl digests the places against its own defaults, which read an `lng` field
       our places do not carry and ease a patch over a transition of their own, and every patch would then slide in from
       wherever that left it instead of standing at once (CF-R313). That covers the layer; it does not reach the scene
       the layer hangs on, which globe.gl grows and turns for 1.2 s on its own ticker — the opening the patches are held
       out of until its places stop moving (CF-R317, in apartOnce and reveal). */
    globe
      .htmlLat('lat')
      .htmlLng('lon')
      .htmlElement(patchOf)
      .htmlTransitionDuration(0)
      .htmlElementVisibilityModifier(facePatches)
      .htmlElementsData(entries);

    if (!reduced && typeof el.addEventListener === 'function') {
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('lostpointercapture', onUp);
      el.addEventListener('keydown', onKey);
    }

    if (typeof ResizeObserver === 'function') {
      resizer = new ResizeObserver(fit);
      resizer.observe(el);
    }

    /* The names are measured in the face the browser has at hand, and a web font that lands after this frame changes how
       wide they are (CF-R355): the frame is asked for again once the faces are in, so every word is planned at the size
       it is drawn at and the view is re-centred round them. A page with no font loading keeps its own answer, and a view
       that still holds its words is held rather than swung round (restingFrame's `hold`). */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit, () => {});

    if (
      typeof IntersectionObserver === 'function' &&
      typeof globe.pauseAnimation === 'function' &&
      typeof globe.resumeAnimation === 'function'
    ) {
      watcher = new IntersectionObserver((records) => {
        if (destroyed) return;
        seen = records.some((record) => record.isIntersecting);
        for (const record of records) {
          if (record.isIntersecting) globe.resumeAnimation();
          else globe.pauseAnimation();
        }
        if (seen) wake(SETTLE_FRAMES); // back on the screen: the patches are read apart again
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
          last = 0;
        }
        if (seen) startIntro(); // and if it came into view with everything already at rest, the opening is on the screen to be seen (CF-R326)
      });
      watcher.observe(el);
    }

    // LAND arrives with the page; ask for it only when the caller had none to hand over.
    if (!land || !land.length) {
      import('./land.js')
        .then((module) => {
          if (destroyed) return;
          const colours = countryFills(module?.LAND, entries);
          el.mbLandFills = colours;
          seedLand(module?.LAND, colours);
        })
        .catch(() => {
          /* no land file: the ball is plain blue with nothing stitched on it, and no land is coming to wait for (CF-R347) */
          if (destroyed) return;
          landDone();
        });
    }

    wake(SETTLE_FRAMES);
  } catch {
    try {
      if (globe && typeof globe.destructor === 'function') globe.destructor();
    } catch {
      /* already broken */
    }
    wipe(el);
    return null;
  }

  const api = {
    /**
     * The threads to draw, as one arc between each pair of places the list runs between (CF-R326). They are sewn once —
     * the whole set the page can ever ask for is built the first time, and after that an answer only moves the dash
     * knobs and the ink of the arcs it needs — and their dash runs for ever: nothing here stops it, and neither a chip
     * nor a place choosing them out stops it.
     *
     * The page's first ask is its ball at rest, which is the opening's own running order: it is planned and sewn out of
     * the picture here, and brought onto the ball one place and one link at a time once those have stopped moving. Every
     * ask after it is an answer, and an answer that arrives while the ball is still being sewn ends the opening at once.
     */
    setThreads(list, opts = {}) {
      if (destroyed) return;
      const rows = arcRows(list, coords, strands);
      const focus = !!(opts && opts.focus);
      const first = !plan;
      if (first) {
        planOf(rows);
        buildArcs(rows);
      } else {
        ensureArcs(rows);
      }
      if (first && intro === 'pending') {
        wake(SETTLE_FRAMES); // the layer has new arcs, and patches to be read apart
        startIntro(); // no wait left for it: the ball is on the screen and at rest already
        return;
      }
      if (intro !== 'done') endIntro(true);
      answer(rows, focus);
    },

    /** The pressed patch, and the ball leaned towards it; null lets go and leans back to where it rests (CF-R355). */
    select(id) {
      if (destroyed) return;
      if (intro !== 'done') endIntro(true); // a place picked out of a ball still being sewn is answered at once (CF-R326)
      const wanted = text(id);
      for (const [patchId, node] of patches) {
        const on = wanted !== '' && patchId === wanted;
        node.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) press(node);
      }
      const at = wanted ? coords.get(wanted) : null;
      springTo(at ? leanTo(aim, { lat: at.lat, lng: at.lon }) : { lat: 0, lng: 0 }, SETTLE);
      holdLinks(); // and a link the ball is holding with no line yet is woken for whatever the motion is (CF-R377)
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (current === api) current = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      frames = 0;
      last = 0;
      springing = false;
      dragging = false;
      drag = null;
      if (typeof el.removeEventListener === 'function') {
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        el.removeEventListener('lostpointercapture', onUp);
        el.removeEventListener('keydown', onKey);
      }
      if (resizer) resizer.disconnect();
      if (watcher) watcher.disconnect();
      acts.length = 0;
      arcs.clear();
      arcList.length = 0;
      appears.clear();
      plan = null;
      patches.clear();
      nudges.clear();
      faces.clear();
      try {
        if (typeof globe.destructor === 'function') globe.destructor();
      } catch {
        /* the layer is already down */
      }
      try {
        const renderer = typeof globe.renderer === 'function' ? globe.renderer() : null;
        if (renderer && typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
      } catch {
        /* three keeps the context; the browser drops the oldest one */
      }
      wipe(el);
    },
  };

  current = api;
  return api;
}
