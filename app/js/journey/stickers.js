/**
 * Free stickers. While a question is on screen the hand holds its shape over the whole stage, so a click or tap
 * anywhere that is not on a control drops that shape right there: on the photograph, the caption, the empty glass
 * of the card or its text. The drop is the one an answer makes (hand.js), and the sticker stays.
 *
 * Not everywhere that is not a control, though: a sticker's centre keeps KEEP_OFF px clear of every control. A place
 * is meant for a sticker only when the page finds no control there and its distance to the border box of every
 * control the stage paints is at least that. A sticker is 40 px across and the gaps in the layout are about 10, so a
 * centre nearer than this lies half on a control, the control takes the pointer, and the sticker can hardly be moved
 * again. A click on such a place does nothing at all — no sticker, no answer, no navigation — and the hand keeps the
 * shape it holds. The boxes are read at the moment of the click, since the layout changes between questions.
 *
 * At most MAX_STICKERS are on the stage; the drop that would be one too many fades the oldest out. They live only in
 * the page: a reload, a new tab or "Start again" shows a stage with no stickers, and nothing about them is ever
 * written to storage. Between questions and stops, within one page life, they stay. They are decoration only: they
 * never touch the answers, the route, the scores or the panel.
 *
 * A placed sticker can be picked up and put somewhere else. A pointer that presses one and travels further than
 * DRAG_PX carries it: the sticker's centre stays under the point it was grabbed at, kept inside the stage and drawn a
 * little lifted, until it is let go — there it settles with the same drop an answer makes. Over a control, or nearer
 * to one than KEEP_OFF, it glides back to where it was picked up, and so is Escape, a lost pointer, the window losing
 * focus or the question ending. A press that barely travels does not drop a sticker on top of the one it pressed:
 * released there, it lifts that one, and the hold goes on with no button pressed (CF-C018) — the next paragraph.
 * A moved sticker keeps its place in the list: it is as old as it was. For a finger the stage leaves
 * the panning rules for as long as the press holds and its touchmove is cancelled, so the sticker travels and the page
 * does not: a pan is decided before any handler runs, and it would take the finger away.
 *
 * A hold begun by a click ends at the next primary press and release, wherever the pointer went and whatever it is
 * over: the sticker's centre comes to the point of that release, and the decision above is made from it — read at that
 * moment, not left over from an earlier move. That release is the end of the sticker and of nothing else: its click,
 * like the click of the press that lifted it, is swallowed, so a tile under neither point answers, navigates nor drops
 * a third sticker. What ends a carry ends a hold the same way — Escape, a cancelled pointer, the window losing focus,
 * the question ending — the sticker going back to where it was picked up; a pointer that merely leaves the window
 * leaves the sticker held, and a secondary button changes nothing.
 *
 * The rule is only for where a sticker comes to rest. Hover and pickup are as they were, so a sticker the layout
 * moved onto a control can still be read there and left there.
 *
 * A carry brings out a bin, and so does a hold begun by a click; it goes as they end, however they end. Above 760 px it
 * stands at the stage's lower right, 12 px from the stage's right edge and 12 px above its bottom. At phone width the
 * seat grid owns that corner, so the bin stands in the header row instead, at its right end: its right edge on that of
 * the row's last control and its centre on that control's vertical centre, which is what placeBin measures off the
 * row. The row's other controls dim while it is out: a hold swallows the click that would have used them, and the dim
 * says so.
 * Letting go while the held shape's centre is inside the bin's circle grown by ARM_GROW throws the shape away: the
 * sticker leaves the stage and the list, shrinking into the bin's centre, and nothing else happens —
 * no new sticker, no click on what lies under it. The hand takes the stop's shape up again as after any drop. Letting
 * go anywhere else is the carry the owner already knows. The bin itself is decoration like the layer: aria-hidden, no
 * focus, no click of its own.
 *
 * Nothing about this puts a sticker between the pointer and anything the visitor uses. The layer stays out of hit
 * testing, so what the page finds under a point is always the control or the place behind the sticker: that is how a
 * hover asks for the placing hand with its fingers open (only where a sticker lies on a free spot), how a press
 * decides what it holds, and how a release decides whether it may settle — or whether it is over the bin. The cursor
 * of a sticker is worn by the element the pointer is on, which is the only element whose cursor a browser reads.
 *
 * The pure helpers (addSticker, isFreeSpot, clearOfControls, stickerAt, moveSticker, removeSticker, inBin) have no
 * DOM access and are unit-tested in app/tests/stickers.test.mjs.
 */

import { animate, clamp, done, DUR, EASE, finePointer } from '../motion.js';
import { dropSticker, emptyHand, makeSticker, randomTilt } from './hand.js';

export const MAX_STICKERS = 20;

/** How far a sticker's centre keeps from the border box of every control: the owner's "not in between the answers". */
export const KEEP_OFF = 24;

/** What visits up to CF-C010 kept the list in; forgotten on start-up, and never written again. */
const LEGACY_KEY = 'craftit.stickers.v1';

/** A click here is the visitor using something, not placing a sticker. */
const CONTROL = 'button, a, input, select, textarea, summary, label, dialog, [role="button"]';
const FADE = 400; // ms an evicted sticker takes to disappear
const QUESTION_MODES = ['seat', 'travel'];
const GRAB_PX = 20; // half a .jr-sticker: how near its centre a pointer has to be to mean it
const DRAG_PX = 6; // px the pointer travels before a press on a sticker becomes a carry
export const ARM_GROW = 12; // px beyond the bin's circle that is still a release meant for the bin
const BIN_EAT = DUR.xs; // ms the thrown shape takes to fall in (at once when motion is off)

// The hand a placed sticker asks for: the pinching hand with its fingers open, the frame right after it let a shape
// go (journey/hand.js) and the same one carry() wears around a sticker held mid-drag. Its hotspot is the held shape's
// centre, the same point the holding hand puts there, so the hand does not jump as it opens.
const HOVER = emptyHand(1);

/** The bin's own drawing: the seat chooser's house style (32×32, round strokes, one gold accent), no emoji, no file. */
const BIN_ART =
  '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
  '<path d="M9.5 13h13l-1 13.4a2 2 0 0 1-2 1.9h-7a2 2 0 0 1-2-1.9z"/>' +
  '<path class="acc" d="M7 9.5h18"/>' +
  '<path d="M12.6 9.5V7.9a1.9 1.9 0 0 1 1.9-1.9h3a1.9 1.9 0 0 1 1.9 1.9v1.6"/>' +
  '<path d="M13.6 17.5v6.2M18.4 17.5v6.2"/>' +
  '</svg>';

const round4 = (value) => Math.round(value * 10000) / 10000;

/**
 * The list with `sticker` added, oldest first. Never longer than MAX_STICKERS: the drop that would be one too many
 * evicts the oldest, which is returned as `evicted` (null otherwise). The list given is not changed.
 */
export function addSticker(list, sticker) {
  const next = [...list, sticker];
  if (next.length <= MAX_STICKERS) return { list: next, evicted: null };
  return { list: next.slice(next.length - MAX_STICKERS), evicted: next[0] };
}

/**
 * The index of the newest sticker whose centre is within `radius` of `point`, or -1 when none is. Both x and y of
 * `point` are fractions of the stage and `point.aspect` is the stage's width over its height; `radius` is a fraction
 * of the stage's height. The aspect is what keeps the target the size it is on the screen: on a wide stage a sticker
 * is no wider than it is tall, so a difference in x is worth `aspect` times as much as the same difference in y.
 * Where stickers overlap, the newest is the one meant, so the list is searched from the end.
 */
export function stickerAt(list, point, radius) {
  const aspect = point.aspect ?? 1;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const s = list[i];
    if (Math.hypot((s.x - point.x) * aspect, s.y - point.y) <= radius) return i;
  }
  return -1;
}

/**
 * The list with the `index`th sticker at a new place: the same stickers in the same order, so a moved one is as old
 * as it was and the 20-sticker fade order is untouched. Its x and y are clamped inside the stage and rounded to four
 * places; its shape, colour and tilt stay. The list given is not changed; an index off the list changes nothing.
 */
export function moveSticker(list, index, x, y) {
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return [...list];
  return list.map((s, i) => (i === index ? { ...s, x: round4(clamp(x, 0, 1)), y: round4(clamp(y, 0, 1)) } : s));
}

/** Whether a click on `target` may drop a free sticker: it is not on a control. */
export function isFreeSpot(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return !target.closest(CONTROL);
}

/**
 * Whether `point` {x, y} keeps `margin` px clear of every box {x, y, width, height} — the ordinary point-to-rectangle
 * distance, which is 0 inside the box, so a point on a control is never clear and the edge of the margin is on it.
 * The pure half of the keep-off rule: no sticker's centre belongs nearer than KEEP_OFF to what the visitor uses.
 */
export function clearOfControls(point, boxes, margin = KEEP_OFF) {
  for (const box of boxes) {
    const dx = Math.max(box.x - point.x, 0, point.x - (box.x + box.width));
    const dy = Math.max(box.y - point.y, 0, point.y - (box.y + box.height));
    if (Math.hypot(dx, dy) < margin) return false;
  }
  return true;
}

/**
 * The list without the `index`th sticker: the rest in the same order, oldest first. The list given is not changed, and
 * an index off the list changes nothing. This is what a throw-away leaves behind — nothing else about the stage moves.
 */
export function removeSticker(list, index) {
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return [...list];
  return list.filter((_, i) => i !== index);
}

/**
 * Whether `point` is inside the round target `bin` grown by `grow` px. Both are in the same coordinate space —
 * the point is a position on the screen and `bin` is the bin's box { x, y, width, height } on that screen — so the
 * distance is measured from the bin's centre against its radius plus `grow`.
 */
export function inBin(point, bin, grow = ARM_GROW) {
  const reach = bin.width / 2 + Math.max(0, grow);
  return Math.hypot(point.x - (bin.x + bin.width / 2), point.y - (bin.y + bin.height / 2)) <= reach;
}

/** The sticker element at its place in the layer, out of the hand and onto the stage. */
function stickerEl({ x, y, shape, color, tilt }) {
  const el = makeSticker(shape, color, tilt);
  el.className = 'jr-sticker jr-sticker-free';
  el.style.left = `${x * 100}%`;
  el.style.top = `${y * 100}%`;
  dropSticker(el);
  return el;
}

/** Make room for a new one: the oldest fades out, then leaves the page (at once when motion is off). */
function fadeOut(el) {
  el.classList.add('is-fading');
  const fading = animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: EASE.in, fill: 'forwards' });
  if (fading) done(fading).then(() => el.remove());
  else el.remove();
}

/**
 * Free stickers on `stage` (the `.jr-stage` section): owns the layer, the click that drops a sticker, the press that
 * carries one and the cap. `root` is the element carrying data-mode, `hand` the hand whose shape a drop releases
 * (hand.js). Returns { clear }, which forgets every sticker.
 */
export function installStickers({ stage, root, hand }) {
  const layer = document.createElement('div');
  layer.className = 'sticker-layer';
  layer.setAttribute('aria-hidden', 'true');
  stage.append(layer);

  // A visitor who arrives with the list an earlier version kept loses it here, once: nothing is read from storage and
  // nothing is ever written to it again, so a reload, a new tab or "Start again" shows a stage with no stickers.
  try {
    window.sessionStorage.removeItem(LEGACY_KEY);
  } catch {
    /* storage blocked: there was nothing in it anyway */
  }

  /** Oldest first, each with its element; this page life is all they live in. */
  let items = [];

  /* --- the bin a carry brings out ------------------------------------------------------------------------- */

  // It is part of the layer, so it is out of hit testing and out of the intro, the results and the paper with
  // everything else there: it is a picture of a bin, not a control, and a release is decided by where it is painted.
  const bin = document.createElement('div');
  bin.className = 'sticker-bin';
  bin.setAttribute('aria-hidden', 'true');
  bin.innerHTML = BIN_ART;
  layer.append(bin);

  let binOut = false; // the bin is on screen because a carry put it there
  let armed = false; // and the held shape is over it
  let carried = null; // the sticker being carried, the one that shrinks while the bin is armed
  let stopPlacing = null; // the resize that keeps a phone's header place true, for as long as the bin is out

  /**
   * Where the bin stands. Above 760 px the stylesheet's corner, which no control of the stage reaches. At phone width
   * the seat grid owns that corner, so the bin takes the right end of the header row instead: its right edge on that
   * of the row's last control, its centre on that control's vertical centre. No button is named, since the row holds
   * as many as the page gives it, and each of their widths is its text's, so the end of it is measured — and measured
   * again when the window changes while the bin is out. The controls it takes the place of dim for it, which is the
   * stylesheet's business off the stage's `has-bin` class. A place the last carry wrote here is rewritten or taken
   * back now, at the next bin coming out rather than at the last one going away, since the bin is still fading when
   * it leaves.
   */
  const placeBin = () => {
    const last = stage.querySelector('.stage-header > :last-child');
    const r = last && matchMedia('(max-width: 760px)').matches ? last.getBoundingClientRect() : null;
    const lr = layer.getBoundingClientRect();
    if (!r) {
      bin.style.left = bin.style.top = bin.style.right = bin.style.bottom = '';
      return;
    }
    const two = (n) => Math.round(n * 100) / 100;
    bin.style.right = 'auto';
    bin.style.bottom = 'auto';
    bin.style.left = `${two(r.right - bin.offsetWidth - lr.left)}px`;
    bin.style.top = `${two(r.top + r.height / 2 - bin.offsetHeight / 2 - lr.top)}px`;
  };

  /** The bin as painted, in the same screen coordinates as a sticker's centre. */
  const binBox = () => {
    const r = bin.getBoundingClientRect();
    return r.width ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
  };

  const setArmed = (on) => {
    if (armed === on) return;
    armed = on;
    bin.classList.toggle('is-armed', on);
    if (carried) carried.classList.toggle('is-over-bin', on);
  };

  const showBin = () => {
    if (binOut) return;
    binOut = true;
    placeBin();
    if (!stopPlacing) {
      const onResize = () => placeBin();
      window.addEventListener('resize', onResize);
      stopPlacing = () => {
        window.removeEventListener('resize', onResize);
        stopPlacing = null;
      };
    }
    bin.classList.add('is-out');
    stage.classList.add('has-bin');
  };

  /** The carry is over, in whatever way: the bin goes with it, and nothing stays armed or shrunk. What goes with it is
   *  the listening, never the place: the bin fades out where it stood, and one that jumped to the stylesheet's corner
   *  mid-fade would flash over a seat tile and leave a thrown shape falling into a place the bin has just left.
   *  placeBin() takes that place back the next time the bin is brought out. */
  const hideBin = () => {
    setArmed(false);
    if (!binOut) return;
    binOut = false;
    carried = null;
    if (stopPlacing) stopPlacing();
    bin.classList.remove('is-out');
    stage.classList.remove('has-bin');
  };

  /**
   * Let go on the armed bin: the shape falls into it and leaves the stage and the list, in the same order as before.
   * Nothing new is dropped and the click this press would have left is already swallowed by holdClick(); the hand
   * takes the stop's shape up again as it does after any drop. With motion off the shape is simply gone at once.
   */
  const throwAway = (p, it, from, box) => {
    items = removeSticker(items, p.index);
    p.el.classList.remove('is-moving', 'is-over-bin');
    p.el.classList.add('is-eating');
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const tilt = it.tilt ?? 0;
    const at = (dx, dy, scale) =>
      `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${tilt}deg) scale(${scale})`;
    const falling = animate(
      p.el,
      [
        // it starts the fall at the small size the armed bin already painted it at
        { transform: at(0, 0, 0.7), opacity: 1 },
        { transform: at(to.x - from.x, to.y - from.y, 0.18), opacity: 0 },
      ],
      { duration: BIN_EAT, easing: EASE.in, fill: 'forwards' },
    );
    if (falling) done(falling).then(() => p.el.remove());
    else p.el.remove();
    hand.open();
    hand.takeUpAgain();
  };

  /** A question is on screen and nothing is laid over it: stickers can be dropped, hovered and carried. */
  const answering = () => QUESTION_MODES.includes(root.dataset.mode) && !document.body.classList.contains('has-report');

  /** `clientX/Y` as a point in the stage: fractions of it, its aspect and the grab radius in those fractions. */
  const point = (clientX, clientY) => {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
      aspect: rect.width / rect.height,
      radius: GRAB_PX / rect.height,
      rect,
    };
  };

  /** Where the centre of a place in the stage sits on the screen: translate(-50%,-50%) puts it right there. */
  const onScreen = ({ x, y }, rect) => ({ x: rect.left + x * rect.width, y: rect.top + y * rect.height });

  /** The element the page really has under a point: the sticker layer is never a hit test target, so this is what
   *  a visitor would click there — a control, or the free place behind any sticker lying over it. */
  const under = (x, y) => document.elementFromPoint(x, y);

  /** Every control the stage paints, as its border box on the screen. Read at the moment of a click or a release:
   *  the layout changes between questions and on resize, and a control that is not painted asks for no room. */
  const controlBoxes = () => {
    const boxes = [];
    for (const el of stage.querySelectorAll(CONTROL)) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      boxes.push({ x: r.left, y: r.top, width: r.width, height: r.height });
    }
    return boxes;
  };

  /** Whether a sticker's centre may come to rest at `clientX/clientY`: no control there, and KEEP_OFF from every one. */
  const placeFor = (x, y) => clearOfControls({ x, y }, controlBoxes());

  const write = (el, { x, y }) => {
    el.style.left = `${x * 100}%`;
    el.style.top = `${y * 100}%`;
  };

  /* --- the gesture a sticker asks for ------------------------------------------------------------------- */

  let wearing = null; // the one element carrying our cursor
  let worn = ''; // and the value it carries

  /**
   * `el` wears `value`; whatever wore it before is left as the page made it. Only the element under the pointer has a
   * cursor a browser shows, and a sticker is not that element and must never become one, so the gesture is borrowed
   * from the page for exactly as long as the pointer is on it.
   */
  const wear = (el, value) => {
    const next = value && el ? el : null;
    const text = next ? value : '';
    if (next === wearing && text === worn) return;
    if (wearing) wearing.style.cursor = '';
    wearing = next;
    worn = text;
    if (wearing) wearing.style.cursor = worn;
  };

  stage.addEventListener('pointermove', (event) => {
    if (press) return; // a pointer that holds a sticker is on its way somewhere, not hovering
    if (!answering() || !finePointer()) return wear(null, null);
    const p = point(event.clientX, event.clientY);
    const over = p && stickerAt(items, p, p.radius) >= 0 && isFreeSpot(event.target);
    wear(event.target, over ? HOVER : null);
  });
  stage.addEventListener('pointerleave', () => wear(null, null));

  /* --- carrying a sticker ------------------------------------------------------------------------------- */

  let press = null; // the pointer that went down on a sticker: it travels into a carry, or a release lifts a hold
  let guard = null; // the click a carried sticker must not leave behind
  const bound = []; // every listener one press adds, so it can leave none behind
  let stopWatching = null; // the observers that end a carry when the question does

  const listen = (target, type, fn, options) => {
    target.addEventListener(type, fn, options);
    bound.push([target, type, fn, options]);
  };

  /** Whatever this press turns into, the left-over click of an earlier carry is not part of it. */
  const takeGuardOff = () => {
    if (!guard) return;
    window.removeEventListener('click', guard, true);
    guard = null;
  };

  /**
   * Swallow the one click this press would otherwise leave where it ended: no answer, no Back, no link and no new
   * sticker, whatever the pointer crossed or was released over.
   */
  const holdClick = () => {
    takeGuardOff();
    guard = (event) => {
      event.stopPropagation();
      event.preventDefault();
      takeGuardOff();
    };
    window.addEventListener('click', guard, true);
  };

  /** Carry the sticker with the pointer: the place it was grabbed at stays under it. */
  const carry = (clientX, clientY) => {
    if (!press.el.isConnected) return cancel(); // "Start again" emptied the layer under it
    const p = point(clientX, clientY);
    if (!p) return;
    items = moveSticker(items, press.index, p.x + press.grab.x, p.y + press.grab.y);
    const at = items[press.index];
    if (!at) return cancel();
    write(at.el, at);
    wear(under(clientX, clientY), emptyHand());
    if (binOut) {
      // The shape's centre against the bin's circle, grown: whether letting go here would mean throwing it away.
      const box = binBox();
      setArmed(!!box && inBin(onScreen(at, p.rect), box));
    }
  };

  const move = (event) => {
    // Held by a click, with no button down: every move of that pointer carries the sticker.
    if (press.byClick) return carry(event.clientX, event.clientY);
    if (event.pointerId !== press.pointerId) return;
    if (!press.dragging) {
      if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) <= DRAG_PX) return;
      press.dragging = true;
      press.el.classList.add('is-moving');
      carried = press.el;
      showBin(); // nowhere else does the bin belong: it is a carry that brought it out
    }
    carry(event.clientX, event.clientY);
  };

  /** The sticker back at the place it was picked up, gliding there unless motion is off. */
  const returnTo = (p, rect) => {
    if (!p.el.isConnected) return;
    const it = items[p.index];
    if (!it) return;
    const was = onScreen(it, rect);
    items = moveSticker(items, p.index, p.from.x, p.from.y);
    const back = items[p.index];
    write(back.el, back);
    const at = onScreen(p.from, rect);
    // animate() does nothing when motion is off: the sticker is simply back where it was.
    animate(back.el, [{ translate: `${was.x - at.x}px ${was.y - at.y}px` }, { translate: '0px 0px' }], {
      duration: DUR.s,
      easing: EASE.out,
    });
  };

  /** The press is over: its listeners, its observers and its claim on the page's panning go with it. */
  const forget = () => {
    while (bound.length) {
      const [target, type, fn, options] = bound.pop();
      target.removeEventListener(type, fn, options);
    }
    if (stopWatching) stopWatching();
    stopWatching = null;
    stage.style.removeProperty('touch-action');
    press = null;
  };

  /** Let go: on the bin the shape is thrown away, on a place that is free and keeps its distance the sticker settles,
   *  near a control it goes back. `now` is whether the bin is read at this point rather than from the arming the last
   *  move painted: a hold begun by a click has no move of the pressed button behind it, and a finger makes none. */
  const letGo = (p, now) => {
    p.el.classList.remove('is-moving');
    wear(null, null);
    const rect = stage.getBoundingClientRect();
    const it = items[p.index];
    if (!it || !p.el.isConnected) return hideBin(); // the layer was cleared under it, so it is gone either way
    const at = onScreen(it, rect);
    const box = binOut ? binBox() : null;
    const thrown = !!box && inBin(at, box) && (now || armed); // the same reading the arming painted, or this point's
    hideBin();
    if (thrown) return throwAway(p, it, at, box);
    if (isFreeSpot(under(at.x, at.y)) && placeFor(at.x, at.y)) {
      dropSticker(it.el); // its new place, in the same order as ever
      return;
    }
    returnTo(p, rect);
  };

  /** CF-C018: the click that takes a sticker instead of dropping another one. The press that barely travelled lifts
   *  the one it pressed, centred under the pointer, and keeps everything it took on: the listeners, the observers and
   *  the stage's panning end with the hold, at the next release or however else it ends. */
  const pickUp = (p, event) => {
    p.byClick = true;
    p.grab = { x: 0, y: 0 }; // from here the centre is the pointer's own place, not where the fingers closed
    holdClick(); // and the click this release leaves behind drops nothing
    p.el.classList.add('is-moving');
    carried = p.el;
    showBin(); // as a carry brings it out
    carry(event.clientX, event.clientY);
  };

  /** Whether the release is the primary one: a finger has only ever one, and a secondary button changes nothing. */
  const primary = (event) => event.pointerType !== 'mouse' || event.button === 0;

  /** The release that ends a carry, or — held by a click — the next primary release anywhere on the page. */
  const up = (event) => {
    const p = press;
    if (p.byClick) {
      if (!primary(event)) return;
      carry(event.clientX, event.clientY); // its centre comes to the point that is let go at
      forget();
      holdClick();
      return letGo(p, true);
    }
    if (event.pointerId !== p.pointerId) return;
    if (!p.dragging) return pickUp(p, event);
    forget();
    holdClick();
    letGo(p, false);
  };

  /** Escape, a lost pointer, the window losing focus or the question ending: the sticker goes back, quietly. */
  const cancel = () => {
    const p = press;
    if (!p) return;
    forget();
    if (!p.dragging && !p.byClick) return; // a press that became neither a carry nor a hold: nothing was lifted
    holdClick();
    p.el.classList.remove('is-moving');
    wear(null, null);
    hideBin(); // the carry ends, and the bin that came out for it goes back
    returnTo(p, stage.getBoundingClientRect());
  };

  const key = (event) => {
    if (event.key === 'Escape') cancel();
  };

  /** A finger on a sticker moves the sticker, never the page. */
  const noScroll = (event) => event.preventDefault();

  /** A press on a sticker selects no text and starts no drag of what lies under it. */
  const noSelect = (event) => event.preventDefault();

  const down = (event) => {
    takeGuardOff();
    if (press || event.button !== 0 || !answering() || !isFreeSpot(event.target)) return;
    const p = point(event.clientX, event.clientY);
    if (!p) return;
    const index = stickerAt(items, p, p.radius);
    if (index < 0) return;
    const it = items[index];
    press = {
      index,
      pointerId: event.pointerId,
      el: it.el,
      from: { x: it.x, y: it.y },
      grab: { x: it.x - p.x, y: it.y - p.y }, // the sticker's centre, seen from where the pointer holds it
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      byClick: false, // set when the press ended as the lift of CF-C018 rather than as a carry or a drop
    };
    listen(window, 'pointermove', move);
    listen(window, 'pointerup', up);
    listen(window, 'pointercancel', cancel);
    listen(window, 'keydown', key);
    listen(window, 'blur', cancel);
    // A pan is decided from touch-action before any handler runs, so the stage leaves the panning rules for as long
    // as the press holds; cancelling touchmove is the fallback for a gesture this did not reach in time.
    stage.style.touchAction = 'none';
    listen(window, 'touchmove', noScroll, { passive: false });
    listen(window, 'selectstart', noSelect);
    listen(window, 'dragstart', noSelect);

    // The question ending under a carried sticker ends the carry: results, the report, the intro, "Start again".
    const ended = () => {
      if (!answering()) cancel();
    };
    const mode = new MutationObserver(ended);
    mode.observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    const report = new MutationObserver(ended);
    report.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    stopWatching = () => {
      mode.disconnect();
      report.disconnect();
    };
  };

  stage.addEventListener('pointerdown', down);

  stage.addEventListener('click', (event) => {
    if (event.button !== 0) return; // a primary click only
    if (!answering()) return;
    if (!isFreeSpot(event.target)) return;
    const selection = window.getSelection?.();
    if (selection && !selection.isCollapsed) return; // the click ended a text selection
    const held = hand.get();
    if (!held) return; // nothing in the hand to drop, so a double click drops one

    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // A spot nearer to a control than the keep-off is no place for a sticker: the click is taken for nothing, so no
    // shape falls and the hand keeps the one it holds.
    if (!placeFor(event.clientX, event.clientY)) return;
    const item = {
      x: round4((event.clientX - rect.left) / rect.width),
      y: round4((event.clientY - rect.top) / rect.height),
      shape: held.shape,
      color: held.color,
      tilt: randomTilt(),
    };
    if (item.x < 0 || item.x > 1 || item.y < 0 || item.y > 1) return;

    item.el = stickerEl(item);
    layer.append(item.el);
    const { list, evicted } = addSticker(items, item);
    items = list;
    if (evicted) fadeOut(evicted.el);

    // The hand lets go of what it dropped and takes the same shape up again in a moment.
    hand.open();
    hand.takeUpAgain();
  });

  return {
    clear() {
      if (press) {
        // Every sticker is about to leave the page, so there is nothing to put back and no click to swallow.
        forget();
        wear(null, null);
      }
      hideBin(); // "Start again" ends a carry, and the bin is not something a fresh stage shows
      items = [];
      layer.replaceChildren(bin); // the bin is the layer's own, not a sticker: it stays for the next carry
    },
  };
}
