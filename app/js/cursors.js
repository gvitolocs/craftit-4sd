/**
 * The pointer glove in every gesture the pages ask for (CF-C003).
 *
 * One glove, five gestures: it waves on the intro screen, pinches the stop's shape while you answer
 * (journey/hand.js), lies open where there is nothing to use, points at anything you can use and gives
 * a thumbs-up to the share button. Each gesture is drawn once into a 48 px cursor image and handed to the
 * pages as a custom property (--hand-wave, --hand-open, --hand-point, --hand-thumb) that style.css puts on
 * `cursor`. The drawing helpers live here so the pinching hand and these gestures are the same glove:
 * OpenMoji black line art, filled white, inked at the same width, with a white halo under the ink so it
 * reads on dark glass.
 *
 * The artwork is adapted from OpenMoji 1F44B, 270B, 261D and 1F44D by HfG Schwäbisch Gmünd, CC BY-SA 4.0
 * (docs/media-credits.md). Everything is drawn on OpenMoji's 72-unit grid; `view` is the window onto it
 * and `hot` is the pointing part, in the same units.
 */

import { finePointer, motionOff } from './motion.js';

export const SIZE = 48; // cursor image, px (browsers allow up to 128; 32-48 looks right)
export const INK = '#0b1c2d';
export const LINE = 2.6; // ink outline width, drawing units
export const HALO = 2.4; // extra width of the white halo under the outline, so the glove reads on dark glass
export const WEB = [31.736, 42.143]; // where index finger and thumb meet: the fingers of the pinch turn here

/** An OpenMoji part is a bare outline: no fill, round caps, the way the source draws it. */
export const line = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** The glove's white body under the ink: a part that is only a stroke has no fill to draw. */
const fill = (part) => (part.fill ? `<path d="${part.fill}" fill="#ffffff"/>` : '');

/**
 * The glove itself. A part is `{ fill, edge, turn?, pivot? }`: `edge` is the OpenMoji outline, `fill` the
 * closed silhouette under it (empty for parts that are only a stroke, like the wave's motion arcs). `turn`
 * is how far the part swings, in degrees, about `pivot` (the web of the hand unless the part says
 * otherwise) — the pinching hand uses it to open and close its fingers, the wave to rock at the wrist.
 * Drawn in two passes so the halo of one part sits under the fill of every part.
 */
export function gloveMarkup(parts, turnOf = (part) => part.turn ?? 0) {
  const turn = (part, inner) => {
    const angle = Math.round(turnOf(part) * 100) / 100;
    if (!angle) return inner;
    const [px, py] = part.pivot ?? WEB;
    return `<g transform="rotate(${angle} ${px} ${py})">${inner}</g>`;
  };
  return (
    parts.map((part) => turn(part, line(part.edge, '#ffffff', LINE + HALO))).join('') +
    parts.map((part) => turn(part, fill(part) + line(part.edge, INK, LINE))).join('')
  );
}

/** The cursor image: `inner` seen through `view`, named so a check can tell the gestures apart. */
export function cursorSvg(inner, view, gesture) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" ` +
    `viewBox="${view.x} ${view.y} ${view.size} ${view.size}" data-gesture="${gesture}">` +
    inner +
    '</svg>'
  );
}

/** The CSS value: the image, the hotspot in image px, and the standard cursor this gesture stands in for. */
export function cursorValue(inner, { view, hot, gesture, fallback }) {
  const svg = cursorSvg(inner, view, gesture);
  const at = hot.map((u, i) => Math.round(((u - [view.x, view.y][i]) * SIZE) / view.size));
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${at[0]} ${at[1]}, ${fallback}`;
}

/* --- wave (1F44B): the intro screen's hello, palm centre under the pointer --------------------- */

const WAVE_HAND =
  'M18.6575,19.2409 c-0.9683-1.6927-3.1256-2.2799-4.8183-1.3115' +
  'c-1.6927,0.9684-2.2799,3.1256-1.3115,4.8183 c0.1552,0.2714,0.3458,0.5209,0.5667,0.742' +
  'l11.5324,15.0998l2.6883,3.3878l-7.8906-10.3314 c-0.9683-1.6927-3.1256-2.2799-4.8183-1.3115' +
  's-2.2799,3.1256-1.3115,4.8183c0.1552,0.2714,0.3458,0.5209,0.5667,0.7421 L21.752,46.226' +
  'l6.2707,7.899c5.467,6.2731,14.5147,5.9306,20.7863,0.465' +
  'c3.6045-3.1684,5.9226-7.5482,6.5154-12.3105 c0.3858-4.2326,0.807-15.301,0.807-15.301' +
  'c-0.1826-2.6008-3.1353-4.5234-3.5158-3.1802l-4.8939,9.7575l-3.3657-4.2224 l3.3657,4.2224' +
  'l-3.3657-4.2224L30.8909,12.1248c-0.9683-1.6927-3.1256-2.2799-4.8183-1.3115' +
  's-2.2799,3.1256-1.3115,4.8183 c0.1552,0.2714,0.3458,0.5209,0.5667,0.742l4.2488,5.5631' +
  'L36,30.4167L22.581,12.7366c-0.9683-1.6927-3.1256-2.2799-4.8183-1.3115 ' +
  's-2.2799,3.1256-1.3116,4.8183c0.1552,0.2714,0.3458,0.5209,0.5667,0.7421L31.6894,36';
const WAVE_ARCS =
  'M11.6726,42.8719c0,2.5663,1.747,4.6428,3.9059,4.6428M7.0614,42.4369' +
  'c0,5.5959,3.8094,10.1241,8.5171,10.1241M45.2619,21.2377c0-2.5663-1.747-4.6428-3.9059-4.6428' +
  'M49.8731,21.6727c0-5.5959-3.8094-10.1241-8.5171-10.1241';
const WRIST = [30, 55]; // the hand rocks about the wrist, the arcs stay where they are

// The silhouette is the outline's own path: every subpath closes straight back to where it started, and
// filling that union is the glove. The arcs stay strokes, so they are given no fill.
const waveParts = (rock) => [
  { fill: WAVE_HAND, edge: WAVE_HAND, turn: 10 * rock, pivot: WRIST },
  { fill: '', edge: WAVE_ARCS },
];
const WAVE = { view: { x: -2, y: 2, size: 66 }, hot: [33, 42], fallback: 'default' };

/* --- open (270B): nowhere to use, the index fingertip under the pointer ------------------------ */

const OPEN_HAND =
  'M30.6145,13.7375 c0.284-1.9293-1.0499-3.7236-2.9792-4.0075s-3.7236,1.0498-4.0075,2.9792' +
  'c-0.0455,0.3093-0.0498,0.6232-0.0126,0.9336 L23.358,32.641l0.0048,0.9513l0.1928-9.6253' +
  'c0.284-1.9293-1.0499-3.7236-2.9792-4.0075s-3.7236,1.0498-4.0075,2.9792 ' +
  'c-0.0455,0.3093-0.0498,0.6232-0.0126,0.9336l-0.1759,12.9988l0.0526,10.0853' +
  'c0.4248,8.3102,7.7518,13.6293,16.06,13.2046 c4.7918-0.2654,9.32-2.2781,12.7278-5.6572' +
  'c2.9178-3.0904,10.0855-11.5349,10.0855-11.5349 c1.4629-2.1582,0.3282-5.4939-0.8007-4.6726' +
  'l-9.8756,4.6509l-0.0389-5.3996l0.0389,5.3996l-0.0389-5.3996l0.0395-21.8505 ' +
  'c0.284-1.9293-1.0499-3.7236-2.9792-4.0075s-3.7236,1.0498-4.0075,2.9792' +
  'c-0.0455,0.3093-0.0498,0.6232-0.0126,0.9336 l-0.0947,6.9994l-0.1861,10.6365l0.3671-22.1928' +
  'c0.284-1.9293-1.0499-3.7236-2.9792-4.0075 c-1.9293-0.284-3.7236,1.0498-4.0075,2.9792' +
  'c-0.0455,0.3093-0.0498,0.6232-0.0126,0.9336l-0.1758,20.4538';

const openParts = [{ fill: OPEN_HAND, edge: OPEN_HAND }];
const OPEN = { view: { x: 12, y: 4, size: 58 }, hot: [41.2, 11.3], fallback: 'default' };

/* --- point (261D): something to use, the index fingertip under the pointer --------------------- */

const P_FINGER = 'M44.3083,8.372 L44.3083,23.3615';
const P_FINGER_R = 'M52.6833,8.5804 L52.6833,33.3988';
const P_TIP = 'M44.3083,8.372 c0-5.875,8.375-5.1875,8.375,0.2083';
const P_THUMB =
  'M24.3121,40.8979 c-2.0638-0.1527-3.6226-1.9342-3.5-4v-7' +
  'c-0.2578-1.933,1.1001-3.709,3.0331-3.9669c1.933-0.2578,3.709,1.1001,3.9669,3.0331 ' +
  'c0.0413,0.3099,0.0413,0.6239,0,0.9337v7C27.9347,38.9637,26.3759,40.7452,24.3121,40.8979z';
const P_KNUCKLE = 'M53.3092,51.072V40.7288 c-0.1631-2.228-1.7835-4.5373-4.8134-4.5373';
const P_TOP =
  'M48.4958,36.1982h-8.2889 c-1.7123-0.1206-3.189,1.4125-3.3155,3.4423' +
  'c0.1509,2.0752,1.5455,3.7158,3.2957,3.877l0.8695,0.1151 ' +
  'c1.8128,0.238,3.2957,1.3199,3.2957,2.4018v1.967v0.4327' +
  'c-1.7849,0.4502-3.4373,1.4541-4.7885,2.9093';
const P_BOTTOM =
  'M20.7807,53.0597 c1.058,8.4584,7.9121,14.7378,15.9497,14.6122' +
  'c8.957,0,16.5788-6.7204,16.5788-16.5999l-0.001-0.001';
const P_FOLD1 =
  'M32.7489,40.7605 c-3.322,1.2271-4.997-1.9342-4.8744-4v-7' +
  'c-0.2578-1.933,1.1001-3.709,3.0331-3.9669c1.933-0.2578,3.709,1.1001,3.9669,3.0331 ' +
  'c0.0413,0.3099,0.0413,0.6239,0,0.9337';
const P_FOLD2 =
  'M34.9369,34.1256v-5.3175 c-0.2578-1.933,1.1001-3.709,3.0331-3.9669' +
  'c1.933-0.2578,3.709,1.1001,3.9669,3.0331c0.0413,0.3099,0.0413,0.6239,0,0.9337 l0.031,3.5043';
const P_LEFT = 'M20.7807,53.0597 c-0.08-1.5115,0-8.9394,0-8.9394';

// 261D is drawn as strokes only, so the glove is built the way the pinch was: closed shapes under the
// outlines, here the raised finger as a column and the fist as a rounded body, both in OpenMoji's own
// coordinates, plus the folded fingers and the thumb that close over them.
const P_COLUMN =
  'M44.3083,23.3615L44.3083,8.372C44.3083,2.497,52.6833,3.1845,52.6833,8.5804L52.6833,33.3988' +
  'L44.3083,33.3988Z';
const P_BODY =
  'M20.7807,36.1982L48.4958,36.1982C51.5257,36.1982,53.1461,38.5008,53.3092,40.7288' +
  'L53.3092,51.072C53.3092,59.9,45.6874,67.6719,36.7304,67.6719' +
  'C28.6928,67.7975,21.8387,61.5181,20.7807,53.0597Z';

const pointParts = [
  {
    fill: P_COLUMN + P_BODY + P_THUMB + P_FOLD1 + P_FOLD2,
    edge: P_FINGER + P_FINGER_R + P_TIP + P_THUMB + P_KNUCKLE + P_TOP + P_BOTTOM + P_FOLD1 + P_FOLD2 + P_LEFT,
  },
];
const POINT = { view: { x: 3, y: 1, size: 68 }, hot: [48.5, 4.25], fallback: 'pointer' };

/* --- thumb (1F44D): the one thing worth doing here, the thumb tip under the pointer ------------ */

const T_ARM = 'M35.236,59.6006h-9 c-8.321,0-14-6.681-14-15c0.0204-4.7991,1.7993-9.4241,5-13';
const T_THUMB = 'M34.625,31.6006h-4.389 l7-18c0.811-2.084-2.79-3.8-5-1l-15,19';
const T_ROW1 =
  'M37.448,35.1006 c0.1527,2.0638,1.9342,3.6226,4,3.5h13' +
  'c1.933,0.2578,3.709-1.1001,3.9669-3.0331s-1.1001-3.709-3.0331-3.9669 ' +
  'c-0.3099-0.0413-0.6238-0.0413-0.9337,0h-13C39.3822,31.478,37.6007,33.0368,37.448,35.1006z';
const T_ROW4 =
  'M38.305,56.4366 c0.1527,2.0638,1.9342,3.6226,4,3.5h7c1.933,0.2578,3.709-1.1001,3.9669-3.0331' +
  's-1.1001-3.709-3.0331-3.9669 c-0.3099-0.0413-0.6238-0.0413-0.9337,0h-7' +
  'C40.2392,52.814,38.4577,54.3728,38.305,56.4366z';
const T_ROW2 =
  'M33.236,42.4366 c0.1527,2.0638,1.9342,3.6226,4,3.5h19' +
  'c1.933,0.2578,3.709-1.1001,3.9669-3.0331s-1.1001-3.709-3.0331-3.9669 ' +
  'c-0.3099-0.0413-0.6238-0.0413-0.9337,0h-19C35.1702,38.814,33.3887,40.3728,33.236,42.4366z';
const T_ROW3 =
  'M35.236,49.4366 c0.1527,2.0638,1.9342,3.6226,4,3.5h15' +
  'c1.933,0.2578,3.709-1.1001,3.9669-3.0331s-1.1001-3.709-3.0331-3.9669 ' +
  'c-0.3099-0.0413-0.6238-0.0413-0.9337,0h-15C37.1702,45.814,35.3887,47.3728,35.236,49.4366z';
const T_WRIST = 'M14.136,36.2626 c-1.176,2.4511-1.8253,5.1215-1.906,7.839c0,8.56,4.625,15.5,15.125,15.5';
const T_PALM = 'M17.236,31.6006c-3.2007,3.5759-4.9796,8.2009-5,13c0,8.319,5.679,15,14,15h9V31.6006Z';

const thumbParts = [
  {
    fill: T_THUMB + T_ROW1 + T_ROW2 + T_ROW3 + T_ROW4 + T_PALM,
    edge: T_ARM + T_THUMB + T_ROW1 + T_ROW4 + T_ROW2 + T_ROW3 + T_WRIST,
  },
];
const THUMB = { view: { x: 7, y: 7.5, size: 56 }, hot: [36, 11.2], fallback: 'pointer' };

/** A gesture's cursor value; `dir` is how far the wave is rocked, -1 to 1. */
export function gestureCursor(gesture, parts) {
  const spec = { wave: WAVE, open: OPEN, point: POINT, thumb: THUMB }[gesture];
  return cursorValue(gloveMarkup(parts), { ...spec, gesture });
}

export const waveCursor = (dir = 0) => gestureCursor('wave', waveParts(dir));

/** The four page gestures, each drawn once: the custom properties style.css reads. */
export function cursorProperties() {
  return {
    '--hand-wave': waveCursor(0),
    '--hand-open': gestureCursor('open', openParts),
    '--hand-point': gestureCursor('point', pointParts),
    '--hand-thumb': gestureCursor('thumb', thumbParts),
  };
}

const ROCK = 10; // degrees, the two pre-rendered frames either side of upright
const ROCK_EVERY = 350; // ms between swaps: one wave, back and forth
const ROCK_SWAPS = 6; // swaps in one burst
const ROCK_REST = 2400; // ms the upright hand rests between two bursts, so a greeting is not a shiver

/**
 * Rock the intro's wave in bursts for as long as the intro is shown: ROCK_SWAPS swaps at ROCK_EVERY, the hand
 * upright for ROCK_REST, then the next burst. A single run of six is over before a pointer reaches the page; a
 * burst every few seconds is a hand that keeps greeting. A cursor image cannot animate, so it is replaced
 * whole; nothing happens with reduced motion, and the wave is left still wherever a pointer is not what
 * is holding the page. The chain is one timer, only ever writing `--hand-wave`, a custom property on the root
 * that costs no layout.
 */
function rockWave(root) {
  if (motionOff()) return null;
  const frames = [waveCursor(-1), waveCursor(1)];
  const upright = waveCursor(0);
  let timer = null; // the next swap, or the end of the rest: this chain has no other
  let swap = 0;
  const write = (frame) => root.style.setProperty('--hand-wave', frame);
  const step = () => {
    timer = null;
    swap += 1;
    if (motionOff()) {
      write(upright); // a preference taken at the next swap, and the chain ends
      return;
    }
    if (swap > ROCK_SWAPS) {
      write(upright); // the burst is over: it rests upright, then greets again
      swap = 0;
      timer = setTimeout(step, ROCK_REST);
      return;
    }
    write(frames[swap % 2]);
    timer = setTimeout(step, ROCK_EVERY);
  };
  return {
    /** Begin a burst, unless one is already in flight or there is nobody to greet. */
    start() {
      if (timer !== null || document.hidden) return;
      swap = 0;
      timer = setTimeout(step, ROCK_EVERY);
    },
    /** Stop wherever the wave is and leave it upright: the intro is no longer shown. */
    stop() {
      clearTimeout(timer);
      timer = null;
      swap = 0;
      write(upright);
    },
    /** Stop without writing: a hidden page is shown nothing and runs no timer. */
    hush() {
      clearTimeout(timer);
      timer = null;
      swap = 0;
    },
  };
}

/**
 * Put the glove on the pages: the four gestures as custom properties, the wave rocking on the intro.
 * The rocking belongs to one showing of the intro: writing the same mode again, as the app's first render
 * does over the mode the markup already carries, must not start a second wave alongside the first. Nor does a
 * page coming back into view: a burst is started, never a second chain beside the one that is waiting.
 */
export function installCursors(root = document.documentElement) {
  for (const [name, value] of Object.entries(cursorProperties())) root.style.setProperty(name, value);
  if (root.dataset.cursors === 'on') return root;
  root.dataset.cursors = 'on';
  if (!finePointer()) return root;
  const journey = document.getElementById('journey');
  let wave = null; // the bursts of the wave that is rocking now, null while nothing rocks
  let rocked = null; // the mode those bursts were started for
  const mode = () => (journey?.dataset.mode === 'intro' ? 'intro' : 'away');
  const show = () => {
    const now = mode();
    if (now === rocked) return;
    rocked = now;
    if (wave) wave.stop();
    wave = now === 'intro' ? rockWave(root) : null;
    if (wave) wave.start();
  };
  const visibility = () => {
    if (!wave) return;
    if (document.hidden) wave.hush();
    else wave.start(); // back to a page somebody is looking at: the next burst greets them
  };
  show();
  document.addEventListener('visibilitychange', visibility);
  if (journey) new MutationObserver(show).observe(journey, { attributes: true, attributeFilter: ['data-mode'] });
  return root;
}
