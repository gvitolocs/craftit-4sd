/**
 * The picture story: a camera on the stage photograph and the marks on it.
 *
 * The maths (cover size, frame, pick, free strip, where a chip may sit, the answer words) is pure: rectangles in
 * stage-local pixels and percentages of the wide picture in, a transform and a spot out. The unit test runs it for
 * every scene, candidate and stage size without a browser, and the browser check runs it again on the live page to
 * compare the maths with where a mark actually landed.
 *
 * The camera moves the photograph with the `translate` and `scale` properties. The Stage's slide-in animates
 * `transform` on the same <img> with fill: 'both', and the two compose instead of fighting: a finished slide
 * leaves `translateY(0)`, which is identity. The camera still waits for the slide to end before it starts.
 *
 * A mark is a ring on the spot, a line, and a chip of caption-card glass with the words in it. A chip is put where
 * it touches nothing: the side of the ring with the most room, clear of every card, of the caption, of the header,
 * of the rail, of other rings and of other chips, and in a plain scene of the people the photograph shows. Two
 * chips on one ring try the far side of it first and the other sides after. One that finds no room on any side is
 * not drawn — except the gold one, which is the mark this film does not lose.
 *
 * The story reads the journey state and never writes it.
 */

import { motionOff } from '../motion.js';
import { shapeEl } from '../shapes.js';
import { getSituation, scores as strandScores } from '../pathfinder.js';
import { bandFor } from '../recommend.js';

/** A detail has to land this far inside the free area to count as framed. */
export const PAD = 40;
/** The free area keeps this much air around the visible card. */
export const MARGIN = 24;
/** The ceiling for any photograph, until larger originals are confirmed on the project site. */
export const MAX_SCALE = 1.6;
export const PUSH = 1.08; // the plain push-in when nothing can be framed
export const ARRIVE_MS = 6000;
export const TRAVEL_MS = 1200;
/** Chips on the stage at one beat, and on the report. */
export const MARK_LIMIT = 2;
export const RESULT_LIMIT = 6;
export const RESULT_MIN = 3;
export const RESULT_EACH = 150;
/** A chip sits at least this far from its own ring. */
export const CHIP_GAP = 28;
/** and this far clear of anything it must not touch. */
export const CHIP_CLEAR = 12;
/** and stays this far inside the stage, which clips whatever escapes. */
export const STAGE_EDGE = 16;
/** The ring is this wide; a line to a chip starts at its edge. */
export const RING = 14;
export const RING_EDGE = RING / 2 + 2;

const TOLD_GOLD = '#d9b13b'; // the told marks are the film's one accent colour, whatever the strand
const ARRIVE_EASE = 'cubic-bezier(.2,.6,.2,1)';
const FALLBACK_IMAGE = { w: 1600, h: 900 };
const CENTRED = { right: 'e', left: 'w', up: 'n', down: 's' };
const DIAGONALS = { right: ['ne', 'se'], left: ['nw', 'sw'], up: ['ne', 'nw'], down: ['se', 'sw'] };
/** For a chip left or right of its ring: is there more room above or below? For one up or down: left or right? */
const ACROSS = { right: ['up', 'down'], left: ['up', 'down'], up: ['right', 'left'], down: ['right', 'left'] };
const OPPOSITE = { right: 'left', left: 'right', up: 'down', down: 'up' };
const OFFSET = {
  e: [1, 0],
  ne: [1, -1],
  se: [1, 1],
  w: [-1, 0],
  nw: [-1, -1],
  sw: [-1, 1],
  n: [0, -1],
  s: [0, 1],
};

/** The words a told mark shows for a chosen answer, in the report's own levels. */
export const LEVEL_WORDS = {
  none: 'Not yet',
  'ad-hoc': 'Now and then',
  regular: 'Regularly',
  embedded: 'Built in',
};
export const NOT_SURE = 'Not sure';
/** The word the report shows for a score: its band, not the stage its resources come from. */
export const BAND_WORDS = { early: 'Early', developing: 'Developing', established: 'Established', advanced: 'Advanced' };

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const IDENTITY = { scale: 1, tx: 0, ty: 0 };

/** How far this scene's photograph can be zoomed: its own cap, never past the ceiling. */
export function zoomLimit(maxScale) {
  const want = Number(maxScale);
  return Number.isFinite(want) ? clamp(want, 1, MAX_SCALE) : MAX_SCALE;
}

/**
 * The words for a chosen answer, or null when the answer is not a level. Only `none`, `ad-hoc`, `regular`,
 * `embedded`, `unsure` and the `ask-…` options are ever answered on a scored question; the seat and scope
 * options belong to the context questions, which have no stop and never get a mark.
 */
export function toldWord(optionId) {
  if (typeof optionId !== 'string' || !optionId) return null;
  if (optionId === 'unsure' || optionId.startsWith('ask-')) return NOT_SURE;
  return LEVEL_WORDS[optionId] ?? null;
}

/** Early, Developing, Established or Advanced: the word the report uses for that score. */
export function stageWord(score) {
  const band = bandFor(score);
  return band ? BAND_WORDS[band] : null;
}

/** The size the picture is drawn at to cover the stage (object-fit: cover, centred). */
export function coverSize(stage, image) {
  const source = image?.w && image?.h ? image : FALLBACK_IMAGE;
  const r = source.w / source.h;
  return { w: Math.max(stage.w, stage.h * r), h: Math.max(stage.h, stage.w / r) };
}

/** Where a percentage of the wide picture lies on the stage before the camera moves. */
export function basePoint(at, stage, image) {
  const size = coverSize(stage, image);
  return {
    x: (stage.w - size.w) / 2 + (Number(at[0]) / 100) * size.w,
    y: (stage.h - size.h) / 2 + (Number(at[1]) / 100) * size.h,
  };
}

/** The rectangle the transformed picture paints, in stage pixels. */
export function pictureRect(stage, transform) {
  const s = transform.scale;
  return {
    x: stage.w / 2 - (stage.w * s) / 2 + transform.tx,
    y: stage.h / 2 - (stage.h * s) / 2 + transform.ty,
    w: stage.w * s,
    h: stage.h * s,
  };
}

/** Does the picture cover the whole stage, so no edge is left open? */
export function covers(rect, stage) {
  return rect.x <= 0.5 && rect.y <= 0.5 && rect.x + rect.w >= stage.w - 0.5 && rect.y + rect.h >= stage.h - 0.5;
}

/** Where a percentage of the picture lands under a camera. */
export function frameSpot(at, stage, image, cam) {
  const point = basePoint(at, stage, image);
  return {
    x: stage.w / 2 + cam.scale * (point.x - stage.w / 2) + cam.tx,
    y: stage.h / 2 + cam.scale * (point.y - stage.h / 2) + cam.ty,
  };
}

/**
 * The parts of a plain scene a chip may not cover: the people the photograph shows, given as rectangles of the
 * wide crop, carried through the same camera as a detail.
 */
export function keepOffRects(spec, stage, image, cam) {
  return (spec?.keepOff || []).map(([x, y, w, h]) => {
    const a = frameSpot([x, y], stage, image, cam);
    const b = frameSpot([x + w, y + h], stage, image, cam);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  });
}

function inside(point, rect) {
  return !!rect && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function shrink(rect, pad) {
  if (!rect) return null;
  const w = rect.w - pad * 2;
  const h = rect.h - pad * 2;
  return w <= 0 || h <= 0 ? null : { x: rect.x + pad, y: rect.y + pad, w, h };
}

function grow(rect, pad) {
  return { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
}

function insideRect(rect, box) {
  return rect.x >= box.x && rect.y >= box.y && rect.x + rect.w <= box.x + box.w && rect.y + rect.h <= box.y + box.h;
}

function overlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * The camera for one detail: scale the picture, put the detail in the middle of the free area, then clamp the
 * travel so the picture still covers the stage. `ok` says the detail really landed inside the free area.
 *
 * @param {{stage:{w:number,h:number}, image:{w:number,h:number}, free:{x:number,y:number,w:number,h:number}|null,
 *          at:[number,number], scale:number, maxScale?:number}} input
 * @returns {{ok:boolean, transform:{scale:number,tx:number,ty:number}, spot:{x:number,y:number}}}
 */
export function frame({ stage, image, free, at, scale, maxScale }) {
  const s = clamp(Number(scale) || 1, 1, zoomLimit(maxScale));
  const point = basePoint(at, stage, image);
  const centre = { x: stage.w / 2, y: stage.h / 2 };
  const room = (size) => Math.max(0, (size * s - size) / 2);
  const want = free ? { x: free.x + free.w / 2, y: free.y + free.h / 2 } : centre;
  const turned = { x: centre.x + s * (point.x - centre.x), y: centre.y + s * (point.y - centre.y) };
  const transform = {
    scale: s,
    tx: clamp(want.x - turned.x, -room(stage.w), room(stage.w)),
    ty: clamp(want.y - turned.y, -room(stage.h), room(stage.h)),
  };
  const spot = { x: turned.x + transform.tx, y: turned.y + transform.ty };
  return { ok: inside(spot, shrink(free, PAD)), transform, spot };
}

/** The push-in on the middle of the picture: no detail is framed, so nothing travels towards one. */
export function plainFrame(maxScale) {
  return { scale: Math.min(PUSH, zoomLimit(maxScale)), tx: 0, ty: 0 };
}

function framed(candidate, context, used) {
  if (!candidate?.id || used.includes(candidate.id)) return null;
  const result = frame({ ...context, at: candidate.at, scale: candidate.scale });
  return result.ok ? { ...candidate, frame: result } : null;
}

/** The first candidate that frames and is not already used; null when none of them fits. */
export function pick(candidates, context, used = []) {
  for (const candidate of candidates || []) {
    const choice = framed(candidate, context, used);
    if (choice) return choice;
  }
  return null;
}

/** The furthest candidate a pan can reach: Heritage pans along its tags as far right as fits. */
export function pickLast(candidates, context, used = []) {
  const list = candidates || [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const choice = framed(list[i], context, used);
    if (choice) return choice;
  }
  return null;
}

/**
 * The frame for this beat: on a detail, a plain push-in, or nowhere at all. A plain scene never frames a detail,
 * and a scene's own cap is what stops a small photograph going soft.
 */
export function cameraTarget({ spec, chosen, mode, narrow, frozen }) {
  if (frozen) return { ...IDENTITY };
  if (mode === 'results') return { ...IDENTITY };
  if (narrow || spec?.plain || !chosen?.frame) return plainFrame(spec?.maxScale);
  return { ...chosen.frame.transform };
}

/**
 * The free area: the largest strip beside the visible card(s), with `margin` of air to the card. There is
 * nothing to show a detail on outside it, so this is all the camera may aim at.
 */
export function freeStrip(stage, cards, margin = MARGIN) {
  const list = (cards || []).filter((card) => card && card.w > 0 && card.h > 0);
  if (!list.length) return { x: 0, y: 0, w: stage.w, h: stage.h };
  const left = Math.min(...list.map((card) => card.x));
  const right = Math.max(...list.map((card) => card.x + card.w));
  const top = Math.min(...list.map((card) => card.y));
  const bottom = Math.max(...list.map((card) => card.y + card.h));
  const { w, h } = stage;
  return [
    { x: 0, y: 0, w: clamp(left - margin, 0, w), h },
    { x: clamp(right + margin, 0, w), y: 0, w: clamp(w - right - margin, 0, w), h },
    { x: 0, y: 0, w, h: clamp(top - margin, 0, h) },
    { x: 0, y: clamp(bottom + margin, 0, h), w, h: clamp(h - bottom - margin, 0, h) },
  ]
    .filter((strip) => strip.w > 0 && strip.h > 0)
    .reduce((best, strip) => (!best || strip.w * strip.h > best.w * best.h ? strip : best), null);
}

/* ------------------------------------------------------------------ */
/* Where a chip may sit                                               */
/* ------------------------------------------------------------------ */

/** The box a ring paints, so a chip can be kept clear of it. */
export function ringBox(spot) {
  return { x: spot.x - RING / 2, y: spot.y - RING / 2, w: RING, h: RING };
}

/** The distance from a ring's centre to the nearest point of a chip. */
export function gapToRing(rect, spot) {
  const dx = Math.max(rect.x - spot.x, spot.x - (rect.x + rect.w), 0);
  const dy = Math.max(rect.y - spot.y, spot.y - (rect.y + rect.h), 0);
  return Math.hypot(dx, dy);
}

function chipRect(dir, spot, box) {
  const [sx, sy] = OFFSET[dir];
  return {
    x: sx > 0 ? spot.x + CHIP_GAP : sx < 0 ? spot.x - CHIP_GAP - box.w : spot.x - box.w / 2,
    y: sy > 0 ? spot.y + CHIP_GAP : sy < 0 ? spot.y - CHIP_GAP - box.h : spot.y - box.h / 2,
    w: box.w,
    h: box.h,
  };
}

/**
 * The places a chip of this size can sit around a ring, best first: the side with the most room inside the free
 * area, and on that side the plain placement, then the two diagonals, roomier shoulder first.
 */
export function chipPlaces(spot, box, free) {
  const room = {
    right: free.x + free.w - spot.x,
    left: spot.x - free.x,
    down: free.y + free.h - spot.y,
    up: spot.y - free.y,
  };
  return Object.keys(room)
    .sort((a, b) => room[b] - room[a])
    .flatMap((side) => {
      if (room[side] < CHIP_GAP) return [];
      const [first, second] = DIAGONALS[side];
      const [near, far] = ACROSS[side];
      const pair = room[near] >= room[far] ? [first, second] : [second, first];
      return [CENTRED[side], ...pair].map((dir) => ({ side, dir, rect: chipRect(dir, spot, box) }));
    });
}

/** Is this chip inside the stage with room to spare, and clear of everything it must not touch? */
export function chipFits(rect, stage, avoid = []) {
  const edge = { x: STAGE_EDGE, y: STAGE_EDGE, w: stage.w - STAGE_EDGE * 2, h: stage.h - STAGE_EDGE * 2 };
  if (!insideRect(rect, edge)) return false;
  return !avoid.some((other) => overlap(rect, grow(other, CHIP_CLEAR)));
}

/**
 * The sides of a ring a seen chip tries when the gold one already holds a side: the opposite side first, then
 * above, below, left and right in that order, whatever the gold one took. Every existing rule still decides
 * whether a side has room.
 */
export function seenSides(toldSide) {
  if (!toldSide) return [null];
  const first = OPPOSITE[toldSide];
  return [first, ...['up', 'down', 'left', 'right'].filter((side) => side !== first)];
}

/**
 * The first place a chip fits. `side` pins it to one side of the ring, which is how the two chips of one shared
 * ring are kept apart. Null when nothing fits: then the mark is not drawn.
 */
export function chipPlace({ spot, box, free, stage, avoid = [], side = null }) {
  for (const place of chipPlaces(spot, box, free)) {
    if (side && place.side !== side) continue;
    if (gapToRing(place.rect, spot) < CHIP_GAP - 0.01) continue;
    if (chipFits(place.rect, stage, avoid)) return place;
  }
  return null;
}

/**
 * The report's marks: one per assessed strand, in stop order, on the spots of the same photograph the intro
 * showed. As many as fit inside the free area, and none at all when fewer than three of them do.
 */
export function reportMarks(spots, { stage, image, free }, scores, strands) {
  const list = [];
  for (const strand of strands) {
    const score = scores[strand.id];
    if (score === null || score === undefined) continue;
    const place = spots[list.length];
    if (!place || list.length >= RESULT_LIMIT) continue;
    const spot = frameSpot(place, stage, image, IDENTITY);
    if (!inside(spot, free)) continue;
    list.push({
      detail: strand.id,
      kind: 'told',
      label: `${strand.short} · ${stageWord(score)}`,
      shape: strand.shape,
      color: strand.color,
      spot,
    });
  }
  return list.length >= RESULT_MIN ? list : [];
}

/* ------------------------------------------------------------------ */
/* The page                                                           */
/* ------------------------------------------------------------------ */

const waited = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A client rectangle in stage-local pixels, or null when the element is not on screen. */
function local(el, stage) {
  if (!el?.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  // A card that is only mid-fade is still a card: the camera must not aim into it.
  if (el.isConnected && typeof getComputedStyle === 'function') {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
  }
  return { x: r.left - stage.left, y: r.top - stage.top, w: r.width, h: r.height };
}

/** Every detail a scene can put a mark on, by id. */
function detailMap(spec) {
  const details = new Map();
  for (const beat of ['arrive', 'closer', 'third']) {
    for (const candidate of spec?.[beat] || []) if (!details.has(candidate.id)) details.set(candidate.id, candidate);
  }
  return details;
}

/** The point of a chip's box nearest its ring, where the line ends. */
function nearPoint(spot, rect) {
  return { x: clamp(spot.x, rect.x, rect.x + rect.w), y: clamp(spot.y, rect.y, rect.y + rect.h) };
}

/** The start of a line, on the edge of the ring rather than in its middle. */
function ringEdge(spot, toward) {
  const dx = toward.x - spot.x;
  const dy = toward.y - spot.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: spot.x + (dx / len) * RING_EDGE, y: spot.y + (dy / len) * RING_EDGE };
}

export class Story {
  /**
   * @param {{root:Element, stage:Element, media:Element, caption:Element, bank:object, strands:object[],
   *          data:object|null, getState:()=>object}} parts  the stage, the journey data and a reader of the state
   */
  constructor({ root, stage, media, caption, bank, strands, data, getState }) {
    Object.assign(this, { root, stage, media, caption, bank, strands, data, getState });
    this.layer = null;
    this.cam = { scale: 1, tx: 0, ty: 0 };
    this.img = null;
    this.anim = null;
    this.serial = 0;
    this.resize = 0;
    if (typeof window === 'undefined') return;
    this.listen = () => {
      clearTimeout(this.resize);
      this.resize = setTimeout(() => this.update({ jump: true }), 120);
    };
    window.addEventListener('resize', this.listen, { passive: true });
  }

  /** Called after every render of the stage; the story never changes anything it reads. */
  update({ jump = false } = {}) {
    const scenes = this.data?.scenes;
    if (!scenes || !this.stage?.isConnected) return;
    const mode = this.root.dataset.mode || 'intro';
    const key = mode === 'results' ? 'results' : mode === 'intro' ? 'intro' : this.root.dataset.stop || 'intro';
    const spec = scenes[key] || scenes.intro;
    const state = this.getState() || { history: [] };
    this.setLine(mode, spec);
    this.setSource(mode, spec);
    const geo = this.measure(mode);
    if (!geo?.img) {
      ++this.serial; // stops any camera run still in flight
      this.clear();
      return;
    }
    const serial = ++this.serial;
    const beat = this.beatOf(mode, key, state);
    const chosen = this.choose(spec, beat, geo);
    // The layer is decoration: a camera that cannot work is silent, it never breaks the page.
    this.run(serial, geo, spec, key, beat, chosen, state, mode, jump).catch(() => {});
  }

  /** Which beat the question on screen is: arrive, closer or third. */
  beatOf(mode, key, state) {
    if (mode === 'intro' || mode === 'results' || key === 'intro') return 'arrive';
    let situation = null;
    try {
      situation = getSituation(this.bank, state);
    } catch {
      return 'arrive';
    }
    if (!situation?.strand) return 'arrive';
    if (situation.kind === 'followup') return 'third';
    const answered = (state.history || []).filter((entry) => entry.strand === key).length;
    return answered ? 'closer' : 'arrive';
  }

  /** Stage pixels, the picture's own size, the cards a chip must keep clear of, and the free area beside them. */
  measure(mode) {
    const box = this.stage.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const stage = { w: box.width, h: box.height, left: box.left, top: box.top };
    const cards = this.cardRects(mode, stage);
    const still = this.currentStill();
    const img = still?.querySelector('img') || null;
    // Everything painted over the photograph that a chip may not sit on: the card, the caption, the rail, the
    // logo and the header links.
    const quiet = [
      local(this.caption, stage),
      local(this.root.querySelector('#rail'), stage),
      ...[...this.root.querySelectorAll('.stage-header .brand, .stage-header > .quiet-link')].map((el) =>
        local(el, stage),
      ),
    ].filter(Boolean);
    return {
      stage,
      still,
      img,
      cards,
      image: img?.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : FALLBACK_IMAGE,
      free: freeStrip(stage, cards),
      avoid: cards.concat(quiet),
      narrow: window.matchMedia('(max-width: 760px)').matches,
      frozen: motionOff(), // reduced motion: the picture stays exactly as it is today
    };
  }

  cardRects(mode, stage) {
    if (mode === 'intro') return [local(this.root.querySelector('#intro'), stage)].filter(Boolean);
    if (mode === 'results')
      return [this.root.querySelector('.radar-glass'), this.root.querySelector('.result-focus')]
        .map((el) => local(el, stage))
        .filter(Boolean);
    // The panel box, not the question inside it: the question slides in sideways, and a card that moves a
    // little during the reveal would make the free area, and so every mark, jitter.
    return [local(this.root.querySelector('#panel'), stage)].filter(Boolean);
  }

  /** The photograph the Stage shows now: the newest still, which is the one the camera moves. */
  currentStill() {
    const stills = [...this.media.querySelectorAll('picture.jr-still')];
    return stills.at(-1) || null;
  }

  /**
   * The frame for this beat. Which detail the earlier questions of the stop took is worked out from the same
   * geometry, never remembered, so Back, a reload and a fast tap all land on the same frame. A plain scene has
   * no frame to choose at all.
   */
  choose(spec, beat, geo) {
    if (spec.plain || geo.narrow || geo.frozen) return { plain: true };
    const context = {
      stage: geo.stage,
      image: geo.image,
      free: geo.free,
      maxScale: spec.maxScale,
    };
    const arrived = pick(spec.arrive || [], context);
    if (beat === 'arrive') return arrived ? { detail: arrived, frame: arrived.frame } : { plain: true };
    const used = arrived ? [arrived.id] : [];
    if (beat === 'third') {
      const third = pick(spec.third || [], context, used);
      return third ? { detail: third, frame: third.frame } : { plain: true };
    }
    const closer = (spec.pan?.length ? pickLast : pick)(spec.closer || [], context, used);
    return closer ? { detail: closer, frame: closer.frame } : { plain: true };
  }

  /** Move the camera, then let the marks land where the detail ended up. */
  async run(serial, geo, spec, key, beat, chosen, state, mode, jump) {
    const { img, still } = geo;
    const target = cameraTarget({ spec, chosen, mode, narrow: geo.narrow, frozen: geo.frozen });
    // Say what is about to happen, and take the marks away, before the picture starts to move.
    Object.assign(this.ensureLayer().dataset, { scene: key, beat, detail: this.resting(spec, chosen) });
    this.fade(false);
    if (this.img !== img) {
      this.img = img;
      this.anim?.cancel();
      this.anim = null;
      this.cam = { ...IDENTITY };
      this.commit(img, this.cam);
      this.clear();
      if (!jump && !geo.frozen) await this.afterSlide(still);
    }
    if (serial !== this.serial || !img.isConnected) return;
    // The report plays the film backwards: it opens on the pushed-in frame and pulls out to the wide one.
    if (mode === 'results') this.commit(img, plainFrame(spec.maxScale));
    const from = this.imgCam(img);
    this.cam = { ...target };
    // A label painted where its box used to be would float over the photograph while the camera travels to the
    // next frame, so the marks are taken away before a real move begins and land again once it has come to rest.
    if (!jump && !geo.frozen && !sameCam(from, target)) this.clear();
    await this.move(img, from, target, { beat, jump });
    if (serial !== this.serial) return;
    this.draw(geo, spec, key, chosen, state, mode, beat);
    this.fade(true);
  }

  /** The detail the camera rests on, which is what the told mark belongs to. */
  resting(spec, chosen) {
    if (chosen?.detail?.id) return chosen.detail.id;
    return spec.plain ? spec.told || '' : '';
  }

  /**
   * The camera starts once the new photograph has finished its slide. The slide is a `transform` animation on
   * the picture and on the image inside it, so it never fights the camera; it only has to be out of the way.
   */
  async afterSlide(still) {
    if (!still) return;
    const deadline = Date.now() + TRAVEL_MS + 600;
    while (Date.now() < deadline) {
      const running = typeof still.getAnimations === 'function' ? still.getAnimations({ subtree: true }) : [];
      if (running.length) {
        await Promise.race([
          Promise.all(running.map((animation) => animation.finished.catch(() => {}))),
          waited(deadline - Date.now()),
        ]);
        return;
      }
      // Nothing running yet: either it has already settled, or the reveal is still waiting on the decode.
      if (still.style.opacity !== '0') return;
      await waited(50);
    }
  }

  /** The camera as it is painted now, animation included. */
  imgCam(img) {
    if (!img?.isConnected) return { scale: 1, tx: 0, ty: 0 };
    const style = getComputedStyle(img);
    const parts = String(style.translate || '0 0').trim().split(/\s+/).map(parseFloat);
    const scale = parseFloat(style.scale);
    return {
      scale: Number.isFinite(scale) ? scale : 1,
      tx: Number.isFinite(parts[0]) ? parts[0] : 0,
      ty: Number.isFinite(parts[1]) ? parts[1] : 0,
    };
  }

  commit(img, cam) {
    img.style.translate = `${cam.tx.toFixed(2)}px ${cam.ty.toFixed(2)}px`;
    img.style.scale = cam.scale.toFixed(4);
  }

  async move(img, from, to, { beat, jump }) {
    this.anim?.cancel();
    this.anim = null;
    if (jump || motionOff() || sameCam(from, to)) {
      if (img.isConnected) this.commit(img, to);
      return;
    }
    const duration = beat === 'arrive' ? ARRIVE_MS : TRAVEL_MS;
    const animation = img.animate(
      [
        { translate: `${from.tx}px ${from.ty}px`, scale: String(from.scale) },
        { translate: `${to.tx}px ${to.ty}px`, scale: String(to.scale) },
      ],
      { duration, easing: ARRIVE_EASE, fill: 'forwards' },
    );
    this.anim = animation;
    try {
      await animation.finished;
    } catch {
      return; // a newer beat took over
    }
    if (!img.isConnected || this.anim !== animation) return;
    this.commit(img, to);
    animation.cancel();
    this.anim = null;
  }

  /* ---------------------------------------------------------------- */
  /* The caption line                                                 */
  /* ---------------------------------------------------------------- */

  /**
   * The caption gains one quiet line, the story's own sentence about the picture. A render of the stage rewrites
   * the caption, so the line is added again here rather than kept anywhere.
   */
  setLine(mode, spec) {
    const caption = this.caption;
    if (!caption) return;
    const line = spec?.line && mode !== 'results' ? String(spec.line) : '';
    if (!line) {
      caption.querySelector('.story-line')?.remove();
      return;
    }
    if (!caption.textContent.trim() && !caption.children.length) return; // nothing to hang the line on
    let note = caption.querySelector('.story-line');
    if (!note) {
      note = document.createElement('span');
      note.className = 'story-line';
      caption.append(note);
    }
    note.textContent = line;
  }

  /**
   * Under the story line, where the photograph came from: the article's own title as a link when there is one,
   * the words of whoever holds it when there is not. The app rewrites the caption on every render, so this too
   * is set again from the data rather than kept anywhere.
   */
  setSource(mode, spec) {
    const caption = this.caption;
    if (!caption) return;
    const link = this.sourceOf(spec);
    if (!link || mode === 'results') {
      const was = caption.querySelector('.story-source a');
      caption.querySelector('.story-source')?.remove();
      if (was) caption.setAttribute('aria-hidden', 'true'); // the caption goes quiet again with nothing to reach
      return;
    }
    if (!caption.textContent.trim() && !caption.children.length) return; // nothing to hang the line on
    let source = caption.querySelector('.story-source');
    if (!source) {
      source = document.createElement('span');
      source.className = 'story-source';
      caption.append(source);
    }
    source.replaceChildren();
    if (!link.href) {
      source.textContent = link.text;
      return;
    }
    // A focusable link is not allowed inside an aria-hidden subtree, so the caption is read out for as long as
    // the link is in it, and put back to quiet when the line is taken away again.
    caption.removeAttribute('aria-hidden');
    const anchor = document.createElement('a');
    anchor.href = link.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = `From: ${link.text} ↗`;
    source.append(anchor);
  }

  /** What this scene's picture came from: a linked title, or the words of whoever holds it. */
  sourceOf(spec) {
    const source = spec?.source;
    if (!source) return null;
    const url = typeof source.url === 'string' && /^https:\/\//i.test(source.url) ? source.url : null;
    const title = typeof source.title === 'string' ? source.title.trim() : '';
    const by = typeof source.by === 'string' ? source.by.trim() : '';
    if (url && title) return { text: title, href: url };
    return by ? { text: by, href: null } : null;
  }

  /* ---------------------------------------------------------------- */
  /* Marks                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * The marks layer: above the photograph and the scrim, below the glass card, and invisible to the pointer.
   * CF-R002 adds a sticker layer of its own at the top of the stage; this one is deliberately far below it.
   */
  ensureLayer() {
    if (this.layer?.isConnected) return this.layer;
    this.layer = document.createElement('div');
    this.layer.className = 'story-layer';
    this.layer.setAttribute('aria-hidden', 'true');
    this.stage.append(this.layer);
    return this.layer;
  }

  clear() {
    this.layer?.replaceChildren();
  }

  /** Marks go while the camera moves and land once the picture has come to rest. */
  fade(on) {
    const layer = this.ensureLayer();
    layer.classList.toggle('is-on', on);
    layer.dataset.settled = on ? '1' : '0';
  }

  /** Where a detail of this scene lies under the camera. */
  spotOf(at, geo, fits) {
    const spot = frameSpot(at, geo.stage, geo.image, this.cam);
    return { at: [...at], spot, ok: fits(spot) };
  }

  /**
   * The marks of this stop, one group per ring. A group carries the told chip and the seen chip that names the
   * same detail; the seen chips of other details are marks of their own. A seen label without a `beat` belongs to
   * every beat that can show its detail. Never more than `MARK_LIMIT` chips.
   */
  marksFor(geo, spec, key, chosen, state, beat) {
    if (geo.narrow || !spec?.seen) return [];
    const fits = (spot) => inside(spot, geo.free);
    const details = detailMap(spec);
    const groups = new Map();
    const chips = [];
    const groupAt = (detail) => {
      if (!detail) return null;
      let group = groups.get(detail.id);
      if (!group) {
        group = { detail: detail.id, ...this.spotOf(detail.at, geo, fits), chips: [] };
        groups.set(detail.id, group);
      }
      return group;
    };
    const add = (group, chip) => {
      if (!group?.ok || !chip.label || group.chips.some((other) => other.kind === chip.kind)) return false;
      group.chips.push(chip);
      chips.push(chip);
      return true;
    };
    // What the visitor has said is only shown where they said it: on the detail the camera rests on, or, in a
    // plain scene, on the detail the story tells its answer from.
    const told = this.toldFor(key, state);
    const resting = spec.plain ? details.get(spec.told) || null : chosen?.detail || null;
    const toldGroup = told && resting ? groupAt(resting) : null;
    if (toldGroup) add(toldGroup, { kind: 'told', label: told.words, shape: told.shape, color: told.color });
    // A seen label belongs to the beat it names; one without a beat is shown wherever its detail is framed. The
    // detail the camera rests on speaks first, and the same sentence is never drawn twice over one picture.
    const wanted = spec.seen.filter((item) => !item.beat || item.beat === beat);
    const rank = (item) => (item.spot === toldGroup?.detail ? 0 : item.spot === resting?.id ? 1 : 2);
    wanted.sort((a, b) => rank(a) - rank(b));
    const spoken = new Set();
    for (const item of wanted) {
      if (chips.length >= MARK_LIMIT) break;
      if (spoken.has(item.label)) continue;
      if (add(groupAt(details.get(item.spot)), { kind: 'seen', label: item.label })) spoken.add(item.label);
    }
    return [...groups.values()].filter((group) => group.ok && group.chips.length);
  }

  /** The report's marks, at the scale the picture settles out to: one told chip per assessed strand. */
  resultMarks(geo, spec, state) {
    const marks = reportMarks(
      spec.toldSpots || [],
      { stage: geo.stage, image: geo.image, free: geo.free },
      this.scores(state),
      this.strands,
    );
    return marks.map((mark) => {
      const { spot, ...chip } = mark;
      return { detail: mark.detail, at: [], spot, ok: true, chips: [chip] };
    });
  }

  /** The report's own scores, read and never written. */
  scores(state) {
    try {
      return strandScores(this.bank, state);
    } catch {
      return {};
    }
  }

  /** The last answer given at this stop, in the report's own words, with the stop's shape and colour. */
  toldFor(key, state) {
    const strand = this.strands.find((item) => item.id === key);
    if (!strand) return null;
    const given = (state.history || []).filter((entry) => entry.strand === key);
    const last = given[given.length - 1];
    const words = last ? toldWord(last.optionId) : null;
    return words ? { words, shape: strand.shape, color: strand.color } : null;
  }

  /** The marks of this beat, drawn where the camera has come to rest. */
  draw(geo, spec, key, chosen, state, mode, beat) {
    const groups =
      mode === 'results'
        ? this.resultMarks(geo, spec, state)
        : this.marksFor(geo, spec, key, chosen, state, beat);
    const layer = this.ensureLayer();
    layer.replaceChildren();
    if (!groups.length) return;
    const nodes = groups.map((group) => this.build(group));
    this.layout(geo, groups, spec);
    const joined = (spec.join || []).map((id) =>
      groups.findIndex((group) => group.node.isConnected && group.detail === id),
    );
    // The film's one connecting line, and only when both of its spots are out of the card's shadow.
    if (joined.length === 2 && joined.every((index) => index >= 0)) {
      layer.append(this.stem(groups[joined[0]].spot, groups[joined[1]].spot, { x: 0, y: 0 }));
    }
    const stagger = mode === 'results' && !motionOff();
    nodes.forEach((node, index) => {
      if (!stagger) node.classList.add('is-on');
      else setTimeout(() => node.isConnected && node.classList.add('is-on'), index * RESULT_EACH);
    });
  }

  /** A mark: a ring on the spot, and beside it the chips that carry its words. */
  build(group) {
    const node = document.createElement('div');
    const told = group.chips.some((chip) => chip.kind === 'told');
    node.className = 'story-mark';
    node.dataset.detail = group.detail || '';
    node.style.left = `${group.spot.x.toFixed(1)}px`;
    node.style.top = `${group.spot.y.toFixed(1)}px`;
    node.style.setProperty('--mark', told ? TOLD_GOLD : '#ffffff');
    const ring = document.createElement('i');
    ring.className = 'story-ring';
    node.append(ring);
    for (const chip of group.chips) {
      const box = document.createElement('span');
      box.className = `story-chip is-${chip.kind}`;
      box.dataset.kind = chip.kind;
      if (chip.color) box.style.setProperty('--mark-color', chip.color);
      if (chip.shape) {
        const shape = document.createElement('span');
        shape.className = 'story-shape';
        shape.append(shapeEl(chip.shape));
        box.append(shape);
      }
      const text = document.createElement('span');
      text.className = 'story-label';
      text.textContent = chip.label || '';
      box.append(text);
      node.append(box);
      chip.el = box;
    }
    this.ensureLayer().append(node);
    group.node = node;
    return node;
  }

  /**
   * Put every chip where it touches nothing: the told chip first, because a seen mark gives way before it, then
   * the seen chips, whose partner on the same ring tries the opposite side of it first and the other sides after
   * that. The people a plain scene names are among the things in the way, but never for the gold chip, which is
   * the one mark this film does not lose. A chip that finds no room on any side is taken away, and a ring left
   * with no chip goes with it.
   */
  layout(geo, groups, spec) {
    const stage = { w: geo.stage.w, h: geo.stage.h };
    const off = keepOffRects(spec, geo.stage, geo.image, this.cam);
    const hard = geo.avoid.concat(groups.map((group) => ringBox(group.spot)));
    const taken = [];
    const sides = new Map(); // the side of its ring each placed chip sits on
    const room = (group, chip, side, overPeople) => {
      const box = { w: chip.el.offsetWidth, h: chip.el.offsetHeight };
      if (!box.w) return null;
      return chipPlace({
        spot: group.spot,
        box,
        free: geo.free,
        stage,
        avoid: overPeople ? hard.concat(off, taken) : hard.concat(taken),
        side,
      });
    };
    const sit = (group, chip, place) => {
      chip.el.style.left = `${(place.rect.x - group.spot.x).toFixed(1)}px`;
      chip.el.style.top = `${(place.rect.y - group.spot.y).toFixed(1)}px`;
      const near = nearPoint(group.spot, place.rect);
      group.node.append(this.stem(ringEdge(group.spot, near), near, group.spot));
      taken.push(place.rect);
      sides.set(chip, place.side);
    };
    for (const group of groups) {
      const chip = group.chips.find((item) => item.kind === 'told');
      if (!chip) continue;
      // The gold chip is the one the film never loses: where a plain scene's people leave no clear side, it
      // sits where it sat before they were named.
      const place = room(group, chip, null, true) || room(group, chip, null, false);
      if (place) sit(group, chip, place);
      else drop(chip);
    }
    for (const group of groups) {
      for (const chip of group.chips) {
        if (chip.kind === 'told' || !chip.el.isConnected) continue;
        const told = group.chips.find((item) => item.kind === 'told' && item.el.isConnected);
        // One ring, two chips: the seen one goes on the opposite side of it from the gold, and on the other
        // sides after that, rather than being dropped the moment the far side is blocked.
        let place = null;
        for (const side of seenSides(told ? sides.get(told) : null)) {
          place = room(group, chip, side, true);
          if (place) break;
        }
        if (place) sit(group, chip, place);
        else drop(chip);
      }
    }
    // A ring with nothing to say is taken away too.
    for (const group of groups) {
      if (group.chips.some((chip) => chip.el.isConnected)) continue;
      group.node.remove();
    }
  }

  /** A 1.5 px line from one point to the next, drawn in the coordinates of whatever carries it. */
  stem(from, to, origin) {
    const line = document.createElement('i');
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    line.className = 'story-stem';
    line.style.left = `${(from.x - origin.x).toFixed(1)}px`;
    line.style.top = `${(from.y - origin.y).toFixed(1)}px`;
    line.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
    line.style.rotate = `${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(2)}deg`;
    return line;
  }
}

function sameCam(a, b) {
  return Math.abs(a.scale - b.scale) < 0.001 && Math.abs(a.tx - b.tx) < 0.5 && Math.abs(a.ty - b.ty) < 0.5;
}

/** A chip that found no room is not drawn; a seen one gives way before the told one. */
function drop(chip) {
  chip.el.remove();
}
