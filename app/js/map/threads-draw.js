/**
 * The threads sewn onto the map with GSAP (Change CF-C066): one strand at a time, drawn with DrawSVGPlugin while
 * #needle rides each path, a place's threads pulled taut on select, and a patch that lifts a few pixels.
 *
 * Nothing here reads the data or computes a place: ./threads.js owns the geometry and this module is called only with
 * the paths threadsFor and threadsForPlace produced, so a thread that is not in the data is never drawn.
 *
 * The vendored GSAP files are UMD, not ES modules: the page loads them with classic script tags, which puts gsap,
 * DrawSVGPlugin and MotionPathPlugin on the global object, and this module reads them there at call time. With the
 * globals missing every helper returns the still version. The two plugins are registered once, here.
 *
 * Elements it expects:
 *   layer    the SVG element the thread paths live in; #needle is looked up from its document
 *   #needle  a small SVG element in the same SVG as layer, made by the shell. It rides one path at a time, fades in
 *            while the sewing runs and fades out when it ends. With no #needle the threads still sew.
 *
 * Motion: transform and opacity only, plus the stroke dash DrawSVG writes. Nothing loops. Under
 * prefers-reduced-motion: reduce (gsap.matchMedia) every helper lands in its final state with no tween; the still
 * version of a chip's threads is reducedStill().
 */

import { threadPath } from './threads.js';

const STAGGER = 0.12; // one thread starts sewing after the one before
const SEW = 0.6; // one thread, one pass of the needle
const TAUT = 0.4; // a thread straightening, or bending back
const LIFT_EACH = 0.2; // a patch rising or falling
const LIFT_Y = -3; // how far a patch rises, in px
const NEEDLE_STEPS = 10; // the needle moves in ten jumps, for the stop-motion feel
const NEEDLE_ID = 'needle';

let registered = false;
let reduced = false;
let mediaWatched = false;

/**
 * The one watch of the device's ask, taken the first time it is read rather than at module load: the global
 * may not be there when the module is evaluated, and may arrive before the first call.
 */
function watchReduced() {
  if (mediaWatched) return;
  const g = globalThis.gsap;
  if (!g || typeof g.matchMedia !== 'function') return;
  mediaWatched = true;
  g.matchMedia().add('(prefers-reduced-motion: reduce)', () => {
    reduced = true;
  });
}

/** The vendored GSAP, read at call time with its two plugins registered. null when it is not on the page. */
function useGSAP() {
  const g = globalThis.gsap;
  const draw = globalThis.DrawSVGPlugin;
  const motion = globalThis.MotionPathPlugin;
  if (!g || !draw || !motion) return null;
  if (!registered) {
    g.registerPlugin(draw, motion);
    registered = true;
  }
  return g;
}

/** True when the person asked for less motion: the one place that answer is read. */
function wantsStill() {
  watchReduced();
  return reduced;
}

/** An SVG path element and nothing else: no selector strings, no thread records. */
function isPath(value) {
  return !!value && typeof value.setAttribute === 'function' && typeof value.getTotalLength === 'function';
}

/** A point the data gave, as {x, y}; null when either number is missing, so nothing is invented. */
function point(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/** The shell's needle, or null when the page has none. */
function needleOf(layer) {
  const doc = layer?.ownerDocument;
  return doc && typeof doc.getElementById === 'function' ? doc.getElementById(NEEDLE_ID) : null;
}

/**
 * Sew one chip's threads: every path is drawn from 0% to 100% with DrawSVGPlugin (stagger 0.12, 0.6 s, ease none) and
 * #needle rides the tip of each path with MotionPathPlugin, following the same draw in steps.
 *
 * @param {object} opts
 * @param {Element} opts.layer  the SVG element the paths live in
 * @param {Element[]} opts.paths  the path elements threadsFor produced, already in layer
 * @param {string} [opts.strand]  the strand key, written to each path as data-strand
 * @param {string} [opts.color]  the strand colour, written to each path as its stroke
 * @param {boolean} [opts.reduced]  the still version, when the caller knows better than the media query
 * @returns {{unsew: () => (Animation|undefined)}} unsew() draws the threads back out (100% to 0%) and drops them from
 *   the layer; it is what a chip turning off calls
 */
export function drawThreads({ layer, paths, strand, color, reduced: still } = {}) {
  const threads = (Array.isArray(paths) ? paths : []).filter(isPath);
  const done = { unsew: () => {} };
  if (!layer || !threads.length) return done;

  for (const path of threads) {
    if (color) path.setAttribute('stroke', String(color));
    path.setAttribute('fill', 'none');
    if (strand) path.dataset.strand = String(strand);
  }

  if (still ?? wantsStill()) {
    reducedStill({ layer, paths: threads });
    return done;
  }
  const gsap = useGSAP();
  if (!gsap) return done;

  const needle = needleOf(layer);
  if (needle) gsap.set(needle, { opacity: 1 });

  const tl = gsap.timeline({
    onComplete: () => {
      if (needle) gsap.set(needle, { opacity: 0 });
    },
  });

  threads.forEach((path, i) => {
    const when = i * STAGGER;
    tl.fromTo(path, { drawSVG: '0%' }, { drawSVG: '100%', duration: SEW, ease: 'none' }, when);
    if (needle) {
      // overwrite: one needle, so a later thread's ride takes the needle over instead of fighting for it.
      tl.to(
        needle,
        {
          duration: SEW,
          ease: `steps(${NEEDLE_STEPS})`,
          overwrite: 'auto',
          motionPath: { path, align: path, alignOrigin: [0.5, 0.5], start: 0, end: 1 },
        },
        when,
      );
    }
  });

  done.unsew = () => {
    tl.kill();
    if (needle) gsap.set(needle, { opacity: 0 });
    return gsap.to(threads, {
      drawSVG: '0%',
      duration: SEW,
      ease: 'none',
      stagger: STAGGER,
      onComplete: () => threads.forEach((path) => path.remove()),
    });
  };

  return done;
}

/**
 * The still version of a set of threads: every path drawn whole at once, no needle, no tween. This is what
 * gsap.matchMedia() runs for prefers-reduced-motion: reduce, and what drawThreads() calls when it is given reduced.
 *
 * @param {object} opts
 * @param {Element} opts.layer
 * @param {Element[]} opts.paths
 */
export function reducedStill({ layer, paths } = {}) {
  const threads = (Array.isArray(paths) ? paths : []).filter(isPath);
  const gsap = useGSAP();
  if (!threads.length || !gsap) return;
  gsap.set(threads, { drawSVG: '100%' });
  const needle = needleOf(layer);
  if (needle) gsap.set(needle, { opacity: 0 });
}

/**
 * Pull one place's threads taut: each path straightens toward its chord — threadPath with bend 0 — over 0.4 s, and the
 * path is tagged with data-place. The curve it started from is kept, so relax() bends it back; that is what deselect
 * calls. Under reduced motion the straightening happens at once, with no tween.
 *
 * @param {object} opts
 * @param {Element} opts.layer  the SVG element the paths live in
 * @param {string} opts.placeId  the selected place, written to each path as data-place
 * @param {Array<{path: Element, from: {x, y}, to: {x, y}}>} opts.threads  the paths threadsForPlace produced, each
 *   with the two projected points it runs between; one without both points is left alone rather than guessed at
 * @returns {{relax: () => void}}
 */
export function tautPlace({ layer, placeId, threads } = {}) {
  const given = (Array.isArray(threads) ? threads : []).filter(
    (item) => isPath(item?.path) && point(item?.from) && point(item?.to),
  );
  const done = { relax: () => {} };
  if (!layer || !given.length) return done;

  const moves = given
    .filter((item) => layer.contains(item.path))
    .map((item) => ({
      path: item.path,
      curve: item.path.getAttribute('d') || '',
      straight: threadPath(item.from, item.to, 0),
    }));
  if (!moves.length) return done;

  let tweens = [];
  const stop = () => {
    tweens.forEach((tween) => tween.kill());
    tweens = [];
  };

  const bend = (taut) => {
    stop();
    for (const move of moves) {
      if (placeId) {
        if (taut) move.path.dataset.place = String(placeId);
        else delete move.path.dataset.place;
      }
      const d = taut ? move.straight : move.curve;
      const gsap = wantsStill() ? null : useGSAP();
      if (!gsap) {
        move.path.setAttribute('d', d);
        continue;
      }
      tweens.push(gsap.to(move.path, { attr: { d }, duration: TAUT }));
    }
  };

  bend(true);
  done.relax = () => bend(false);
  return done;
}

const setters = new WeakMap();

/** The one quickTo per element, so a pointer does not leave a tween behind on every enter. */
function liftTo(el) {
  let set = setters.get(el);
  if (!set) {
    set = globalThis.gsap.quickTo(el, 'y', { duration: LIFT_EACH });
    setters.set(el, set);
  }
  return set;
}

/**
 * Lift a patch by 3 px — transform only, no shadow, since filter is neither transform nor opacity. The shell calls it
 * on pointer enter and on focus. Under reduced motion the patch stays where it is.
 *
 * @param {Element} el
 */
export function liftPatch(el) {
  if (!el || wantsStill() || !useGSAP()) return;
  liftTo(el)(LIFT_Y);
}

/**
 * Put a patch back down (pointer leave or blur) through the same quickTo, to y: 0. It does nothing for an element that
 * never lifted.
 *
 * @param {Element} el
 */
export function dropPatch(el) {
  if (!el || !setters.has(el)) return;
  liftTo(el)(0);
}