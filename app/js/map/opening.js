/**
 * The opening of the stitched map (Change CF-C066, run CF-R-open): the denim laid down, the scissors along the
 * coast, the linen dropped onto it, the nine patches fallen on and their stitch borders sewn — about 4 s, once per
 * visit, on the GSAP 3.15.1 in app/js/vendor/gsap.
 *
 * The vendored GSAP files are UMD, so map.html loads them with classic script tags before this module runs; they
 * export nothing to import and hang themselves off `window`, which is where this module reads them, at call time.
 * DrawSVG and MotionPath are registered once, the first time this module needs them.
 *
 * The shell run makes the elements; this one only moves them. The ids it expects:
 *   #sea                    the rect filled with the denim pattern (pass it, or this module looks the id up)
 *   #land                   the linen path, filter="url(#paper-shadow)" on it already
 *   #patch-layer > .patch   the nine buttons, each with its shape and an inner .stitch path
 *   #scissors               the glyph that travels the coast
 *   #thread-layer > path    the threads, which this module does NOT draw — it only says when they are due
 *
 * Only transform, opacity and the stitch dash are touched, so the sequence costs the page no layout and cannot
 * stall a phone; nothing loops, and the timeline ends at 4 s. When it must not play — no GSAP on the page, the
 * caller's `reduced` flag, or the operator asking the device to reduce motion at any point — everything goes to
 * its final state at once, because the markup the shell writes is already the finished map.
 */

/** The mark that this tab has opened once. */
const OPENED_KEY = 'craftit.map.opened';
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
const STITCH = '.stitch';

/* The clock, in seconds. Nine patches at 0.09 s fan out over 0.72 s and nine stitches at 0.05 s over 0.4 s, so the
   last of each still lands inside the window its step is given: a patch by 3.2 s, a stitch by 3.8 s. */
const SEA_AT = 0;
const SEA_MS = 0.6;
const CUT_AT = 0.4;
const CUT_MS = 1.2;
const CUT_IN = 0.2;
const CUT_STEPS = 12;
const LAND_AT = 1.4;
const LAND_FADE = 0.8;
const LAND_FALL = 0.4; // bounce.out stretched across the whole window reads as a wobble, so the fall stays short
const PATCH_AT = 2;
const PATCH_MS = 0.5;
const PATCH_STAGGER = 0.09;
const STITCH_AT = 2.8;
const STITCH_MS = 0.55;
const STITCH_STAGGER = 0.05;
const DONE_AT = 4;

/* ------------------------------------------------------------------ */
/* The page                                                           */
/* ------------------------------------------------------------------ */

const byId = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));

const all = (selector) => (typeof document === 'undefined' ? [] : Array.from(document.querySelectorAll(selector)));

/** Elements however the caller handed them over: an array, a NodeList, a Set, or a single one of them. */
function list(value) {
  if (!value) return [];
  if (typeof value === 'object' && typeof value[Symbol.iterator] === 'function') return Array.from(value).filter(Boolean);
  return [value];
}

/** A patch's stitch path, which is where DrawSVG works; a patch without one is simply not sewn. */
const stitchOf = (patch) => patch?.querySelector?.(STITCH) || null;

/** Storage can be blocked; the opening running twice is the lesser wrong against the map not arriving. */
function alreadyOpened() {
  try {
    return window.sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpened() {
  try {
    window.sessionStorage.setItem(OPENED_KEY, '1');
  } catch {
    /* nothing stored */
  }
}

let registered = false;

/** The vendored GSAP with its two plugins registered, or null when the page has no GSAP at all. */
function libs() {
  if (typeof window === 'undefined' || !window.gsap) return null;
  if (!registered) {
    const plugins = [window.DrawSVGPlugin, window.MotionPathPlugin].filter(Boolean);
    if (plugins.length) window.gsap.registerPlugin(...plugins);
    registered = true;
  }
  return window.gsap;
}

/* ------------------------------------------------------------------ */
/* The sequence                                                       */
/* ------------------------------------------------------------------ */

/** How the opening that is playing right now is ended at once; null while none is. */
let running = null;

/**
 * Whether the opening has still to be seen: false once it has played in this tab, false with reduced motion. The
 * caller decides whether to run playOpening() on the strength of this.
 * @returns {boolean}
 */
export function shouldPlay() {
  if (alreadyOpened()) return false;
  try {
    return !(typeof window !== 'undefined' && window.matchMedia && window.matchMedia(REDUCE_QUERY).matches);
  } catch {
    return true;
  }
}

/** The map already finished: no timeline, a skip() with nothing to skip, onDone called and done. */
function still(onDone) {
  if (typeof onDone === 'function') onDone();
  return { skip() {} };
}

/**
 * Plays the opening, and says when the threads may be drawn.
 *
 * `threads` arrives with the rest of the map's parts and is left exactly as it is: the threads run owns drawing
 * them, and this file only says when they are due, by calling `onDone` at 4 s.
 *
 * The result is the GSAP timeline with a `skip()` on it that puts every piece in its place at once.
 *
 * @param {{sea?: Element, land?: Element, patches?: Array<Element>, threads?: Array<Element>,
 *          reduced?: boolean, onDone?: Function}} parts
 * @returns {object} the timeline, or a no-op object when there is nothing to play
 */
export function playOpening({ sea, land, patches, threads, reduced, onDone } = {}) {
  const gsap = libs();
  if (!gsap || reduced) return still(onDone);

  const seaRect = sea || byId('sea');
  const linen = land || byId('land');
  const shears = byId('scissors');
  const given = list(patches);
  const cloth = given.length ? given : all('#patch-layer .patch');
  const stitches = cloth.map(stitchOf).filter(Boolean);

  let settled = false;
  const done = () => {
    running = null;
    if (settled) return;
    settled = true;
    markOpened();
    if (typeof onDone === 'function') onDone();
  };

  const tl = gsap.timeline({ onStart: markOpened, onComplete: done });

  const finishNow = () => {
    tl.progress(1, false); // false: arriving at the end by hand still runs the completion
    tl.pause();
    done();
  };
  tl.skip = finishNow;
  running = finishNow;

  // 1. the denim is laid down from its top edge
  if (seaRect) {
    tl.fromTo(seaRect, { scaleY: 0 }, { scaleY: 1, transformOrigin: '50% 0%', duration: SEA_MS, ease: 'power2.out' }, SEA_AT);
  }

  // 2. the scissors come and travel the coast, in twelve steps for the stop-motion cut
  if (shears && linen) {
    tl.fromTo(shears, { opacity: 0 }, { opacity: 1, duration: CUT_IN, ease: 'power1.out' }, CUT_AT);
    tl.to(shears, {
      duration: CUT_MS,
      ease: `steps(${CUT_STEPS})`,
      motionPath: { path: linen, align: linen, alignOrigin: [0.5, 0.5] },
    }, CUT_AT);
  }

  // 3. the linen drops onto the sea and settles: the fade and the fall, each on its own terms
  if (linen) {
    tl.fromTo(linen, { opacity: 0 }, { opacity: 1, duration: LAND_FADE, ease: 'power2.out' }, LAND_AT);
    tl.fromTo(linen, { y: -24 }, { y: 0, duration: LAND_FALL, ease: 'bounce.out' }, LAND_AT);
  }

  // 4. the nine patches fall on, one after the other
  if (cloth.length) {
    tl.fromTo(cloth, { y: -18, opacity: 0, scale: 0.9 },
      { y: 0, opacity: 1, scale: 1, duration: PATCH_MS, ease: 'power3.out', stagger: PATCH_STAGGER }, PATCH_AT);
  }

  // 5. each patch's stitch border is sewn
  if (stitches.length) {
    tl.fromTo(stitches, { drawSVG: '0%' },
      { drawSVG: '100%', duration: STITCH_MS, ease: 'power1.inOut', stagger: STITCH_STAGGER }, STITCH_AT);
  }

  // 6. the threads: this module's part is the word that they may start
  tl.add(done, DONE_AT);

  // A device that asks for reduced motion — now, or halfway through — gets the finished map instead of the rest of
  // the sequence. matchMedia is GSAP's own, so the still version needs no second set of states.
  gsap.matchMedia().add(REDUCE_QUERY, () => {
    if (!settled) finishNow();
  });

  return tl;
}

/**
 * Ends the opening at once: the running timeline jumps to its finished state, the visit is marked as seen and the
 * `onDone` the opening was started with is called — the same ending the last step makes. With no opening running
 * there is nothing to end, so this only marks the visit as seen.
 */
export function skip() {
  const finish = running;
  running = null;
  if (finish) finish();
  else markOpened();
}
