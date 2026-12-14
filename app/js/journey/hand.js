/**
 * While answering, the pointer is a hand pinching the stop's shape between thumb and index finger.
 * Choosing an answer lets go: the index finger and thumb turn apart, the hand is empty, and the shape drops from where
 * it was held onto the tile, where it stays as a sticker. The next question puts a new shape in the hand.
 *
 * The hand is the OpenMoji 1F90F "pinching hand" by HfG Schwäbisch Gmünd (openmoji.org), CC BY-SA 4.0
 * (https://creativecommons.org/licenses/by-sa/4.0/), adapted: its line art is split into palm, index finger and thumb,
 * drawn as a white glove with an ink outline and a white halo, and the index finger and thumb turn apart at the web
 * between them when the hand lets go. The adapted drawing is shared under the same licence (docs/media-credits.md).
 *
 * The cursor is a standalone SVG image (a data URL): cursor images cannot load anything else, so the shape's paths are
 * written into it. The hotspot is the held shape's centre, so the sticker starts exactly where the shape was.
 * The glove itself — the two-pass drawing and the cursor image around it — is shared with the page gestures in
 * js/cursors.js, so the pinching hand and the wave, the open hand, the point and the thumb are one and the same hand.
 */
import { SHAPE_VIEWBOX, shapeMarkup, shapeSVG } from '../shapes.js';
import { motionOff, EASE } from '../motion.js';
import { SIZE, cursorValue, gloveMarkup } from '../cursors.js';

const VIEW = { x: -10, y: 3, size: 67 }; // the cursor's viewBox, in the drawing's units (OpenMoji's 72-unit grid)
const HELD = { cx: 3, cy: 41, size: 25 }; // the held shape: centre and size, drawing units (between the fingertips)
const px = (u) => (u * SIZE) / VIEW.size;
const HOT = [HELD.cx, HELD.cy]; // hotspot: the held shape's centre, drawing units
const HELD_PX = px(HELD.size); // the held shape's size on screen, px
const STICKER_PX = 40; // .jr-sticker in style.css
// The sticker's white die-cut edge, as in .jr-sticker (style.css); the drop animates the shadow under it.
const EDGE =
  'drop-shadow(1.6px 0 0 #fff) drop-shadow(-1.6px 0 0 #fff) drop-shadow(0 1.6px 0 #fff) drop-shadow(0 -1.6px 0 #fff)';

const INDEX_TURN = 24; // degrees the index finger lifts when the hand is fully open
const THUMB_TURN = -20; // degrees the thumb drops

// Each part: `fill` is closed (white), `edge` is the ink line. The finger fills reach into the palm so turning them
// leaves no gap. Path data from OpenMoji 1F90F, made absolute and split.
const PARTS = [
  {
    turn: 0, // palm with the middle, ring and little fingers
    edge:
      'M18.789 54.293L24.638 60.142S31.61 65.058 35.435 65.037C47.498 64.971 54.987 49.242 55 45.472' +
      'A21.652 21.652 0 0 0 54.72 42.185A19.036 19.036 0 0 0 53.943 39.179' +
      'M53.931 39.173A3.243 3.243 0 0 0 53.96 38.637S53.028 22.318 52.795 18.398A5.272 5.272 0 0 0 52.238 16.221' +
      'A2.464 2.464 0 0 0 49.676 14.724C48.044 14.911 47.519 16.6 47.4 18.506' +
      'M48.093 31.395C46.709 25.877 42.018 10.197 41.93 9.972A2.778 2.778 0 0 0 38.496 7.919' +
      'C36.712 8.592 36.476 10.61 36.757 12.378L37.733 19.066' +
      'M32.437 29.922L25.01 15.208C24.135 13.13 23.499 11.662 25.01 10.521C26.521 9.371 28.001 10.16 29.151 11.671' +
      'C29.307 11.876 37.7 24.687 40.235 28.937M39.675 28.081L43.166 33.594',
    fill:
      'M18.789 54.293L24.638 60.142S31.61 65.058 35.435 65.037C47.498 64.971 54.987 49.242 55 45.472' +
      'A21.652 21.652 0 0 0 54.72 42.185A19.036 19.036 0 0 0 53.943 39.179' +
      'L53.96 38.637S53.028 22.318 52.795 18.398A5.272 5.272 0 0 0 52.238 16.221' +
      'A2.464 2.464 0 0 0 49.676 14.724C48.044 14.911 47.519 16.6 47.4 18.506L46.834 26.731' +
      'C45.45 21.213 42.018 10.33 41.93 10.106A2.778 2.778 0 0 0 38.496 8.053C36.712 8.726 36.476 10.744 36.757 12.512' +
      'L38.746 26.651C36.212 22.401 29.307 12.01 29.151 11.805C28.001 10.294 26.521 9.505 25.01 10.655' +
      'C23.499 11.795 24.598 13.266 25.472 15.344L32.392 29.836L35.164 35.535L36.476 36.588L31.736 42.143Z',
  },
  {
    turn: INDEX_TURN, // index finger
    edge:
      'M31.736 42.143L24.638 35.771M24.504 35.694L15.995 37.725A3.431 3.431 0 0 1 11.566 35.693' +
      'C11.372 33.81 12.028 33.288 13.424 32.303A6.011 6.011 0 0 1 14.527 31.826L24.151 28.776' +
      'A3.699 3.699 0 0 1 25.976 28.72M25.01 28.613A4.333 4.333 0 0 1 27.359 29.243A3.404 3.404 0 0 1 28.146 29.894L36.476 36.588',
    fill:
      'M31.736 42.143L24.504 35.694L15.995 37.725A3.431 3.431 0 0 1 11.566 35.693' +
      'C11.372 33.81 12.028 33.288 13.424 32.303A6.011 6.011 0 0 1 14.527 31.826L24.151 28.776' +
      'A3.699 3.699 0 0 1 25.976 28.72L27.359 29.243L28.146 29.894L36.476 36.588L41 42L36 47Z',
  },
  {
    turn: THUMB_TURN, // thumb
    edge:
      'M31.736 42.143C30.867 44.658 30.616 46.49 29.937 47.734A2.193 2.193 0 0 1 27.355 48.757' +
      'A47.197 47.197 0 0 0 21.149 47.302A2.15 2.15 0 0 1 20.458 47.06C16.363 44.817 11.949 43.652 11 44.601' +
      'A2.347 2.347 0 0 0 10.224 47.565C10.988 49.859 17.452 52.779 18.789 54.293',
    fill:
      'M31.736 42.143C30.867 44.658 30.616 46.49 29.937 47.734A2.193 2.193 0 0 1 27.355 48.757' +
      'A47.197 47.197 0 0 0 21.149 47.302A2.15 2.15 0 0 1 20.458 47.06C16.363 44.817 11.949 43.652 11 44.601' +
      'A2.347 2.347 0 0 0 10.224 47.565C10.988 49.859 17.452 52.779 18.789 54.293L24 56L36 50Z',
  },
];

/** The hand, `open` from 0 (pinching) to 1 (index finger and thumb fully apart), drawn by cursors.js. */
const glove = (open) => gloveMarkup(PARTS, (part) => open * part.turn);

const pinch = (inner) => cursorValue(inner, { view: VIEW, hot: HOT, gesture: 'pinch', fallback: 'pointer' });

/** The CSS cursor value for a hand pinching `shape` in `color`; the fingertips are drawn over the shape's edge. */
export function handCursor(shape, color) {
  const x = HELD.cx - HELD.size / 2;
  const y = HELD.cy - HELD.size / 2;
  return pinch(
    `<svg x="${x}" y="${y}" width="${HELD.size}" height="${HELD.size}" viewBox="${SHAPE_VIEWBOX}">` +
      `<g fill="${color}" stroke="#ffffff" stroke-width="20" stroke-linejoin="round" paint-order="stroke">${shapeMarkup(shape)}</g></svg>` +
      glove(0),
  );
}

/**
 * The CSS cursor value for the same hand with nothing in it, right after it let go of its shape. `open` (0..1) is how
 * far the index finger and thumb have turned apart.
 */
export function emptyHand(open = 1) {
  return pinch(glove(open));
}

/** A random die-cut tilt for a sticker, degrees. */
export function randomTilt() {
  return Math.round((Math.random() * 2 - 1) * 14);
}

/**
 * The sticker element: the shape with its white die-cut edge, `tilt` degrees off upright. The caller places it
 * (its own `left` and `top` inside something positioned) and passes it to dropSticker.
 */
export function makeSticker(shape, color, tilt) {
  const holder = document.createElement('span');
  holder.className = 'jr-sticker';
  holder.style.color = color;
  holder.style.setProperty('--tilt', `${tilt}deg`);
  holder.innerHTML = shapeSVG(shape);
  return holder;
}

/**
 * The drop: the shape leaves the hand at the size it was held, falls and lands flat with its tilt. Does nothing
 * when motion is off, so the sticker simply sits where it was placed.
 */
export function dropSticker(holder, { held = HELD_PX / STICKER_PX } = {}) {
  if (motionOff()) return;
  const tilt = parseFloat(holder.style.getPropertyValue('--tilt')) || 0;
  const at = (lift, scale, turn) =>
    `translate(-50%,-50%) translateY(${lift}px) rotate(${turn}deg) scale(${scale})`;
  holder.animate(
    [
      // in the hand: same place, same size, upright like the cursor's shape; lifted, so its shadow is long
      { transform: at(0, held, 0), filter: `${EDGE} drop-shadow(0 9px 7px rgba(11,28,45,0.3))`, easing: 'cubic-bezier(.5,0,.9,.6)' },
      // falls and spreads flat, a slight squash on landing
      { transform: at(1.5, 1.06, tilt + 3), filter: `${EDGE} drop-shadow(0 2px 2px rgba(11,28,45,0.3))`, offset: 0.62, easing: EASE.out },
      { transform: at(0, 1, tilt), filter: `${EDGE} drop-shadow(0 3px 4px rgba(11,28,45,0.28))` },
    ],
    { duration: 340 },
  );
}

/**
 * Drop the held shape onto the chosen tile: it leaves the hand where the pointer is, at the size it was held, and
 * lands flat as a sticker (on the tile's right side for a key press, where there is no hand).
 */
export function sticker(event, button, shape, color) {
  const rect = button.getBoundingClientRect();
  const byPointer = event && event.detail > 0;
  const x = byPointer ? event.clientX - rect.left : rect.width - 30;
  const y = byPointer ? event.clientY - rect.top : rect.height / 2;

  const holder = makeSticker(shape, color, randomTilt());
  holder.style.left = `${x}px`;
  holder.style.top = `${y}px`;
  button.append(holder);
  dropSticker(holder, { held: byPointer ? HELD_PX / STICKER_PX : 1.3 });
}

/** ms a free drop leaves the hand open before it holds the same shape again. */
const BACK_IN_HAND = 450;

/**
 * The hand over the stage: `--hand` on `el` is its cursor. A question puts a shape in it, an answer or a free drop
 * lets go of it, and a free drop takes the same shape up again. It is empty in between.
 */
export function createHand(el) {
  let change = 0; // counts every write that replaces what the hand holds
  let held = null; // what the hand holds now, null while it is empty
  let last = null; // what it held before it last opened, so a free drop can take it up again

  return {
    /** The shape in the hand: {shape, color}, or null when the hand is empty. */
    get: () => held,
    /** A new question puts a shape in the hand. */
    hold(next) {
      change += 1;
      held = next;
      last = next;
      el.style.setProperty('--hand', handCursor(next.shape, next.color));
    },
    /** Let go: the index finger and thumb turn apart in two steps, at once when motion is off. */
    open() {
      change += 1;
      held = null;
      if (motionOff()) {
        el.style.setProperty('--hand', emptyHand());
        return;
      }
      const at = change;
      el.style.setProperty('--hand', emptyHand(0.5));
      setTimeout(() => {
        // Only if the hand is still half open: a new question may already have put a new shape in it.
        if (change === at) el.style.setProperty('--hand', emptyHand());
      }, 70);
    },
    /** After a free drop the same shape is back in the hand, unless a question or an answer came in between. */
    takeUpAgain() {
      const at = change;
      setTimeout(() => {
        if (change !== at || !last) return;
        held = last;
        el.style.setProperty('--hand', handCursor(last.shape, last.color));
      }, BACK_IN_HAND);
    },
  };
}
