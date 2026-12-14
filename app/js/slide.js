/**
 * The slide-in every page shares (CF-C080): one way for a page to bring its words in.
 *
 * The markup, and the one call:
 *
 *   <h1 data-slide="title">Build resilient<br>ecosystems</h1>
 *   <div data-slide-group><p data-slide>…</p><p data-slide>…</p></div>
 *   initSlide();
 *
 * A title is cut at the `<br>` wraps already in its markup and each line slides up out of its own mask, 80 ms
 * after the line above it. An item rises 24 px and fades in, 60 ms after the item before it, and a group has
 * spent at most 500 ms staggering however many items it holds. Each element waits for its own top to pass 88%
 * of the viewport and comes in once: never replayed, never tied to the scroll position.
 *
 * The timings are motion.js's own (EASE.out, DUR.m, the rise of reveal(), staggerDelay), never copied here.
 * The hidden state is a class this script adds (css/slide.css), so a page with no script, with reduced motion,
 * in print, or where anything below throws shows all its text.
 */

import { EASE, DUR, motionOff, reveal, staggerDelay } from './motion.js';

const TITLE_STEP = 80; // ms between two lines of one title
const ITEM_STEP = 60; // ms between two siblings of one group
const GROUP_MAX = 500; // ms a group may spend staggering: the last item has begun by then, however many it holds
const EDGE = '0px 0px -12% 0px'; // the root shrinks by 12% at the bottom, so an element fires as its top passes 88% of the viewport
const PENDING = 'slide-pending';

/** Elements this page has already armed, so nothing is split, hidden or slid in twice. */
const armed = new WeakSet();

/**
 * Arm `root`, once per page. `motion` is the page's answer to "may things move" (motion.js's motionOff by
 * default); when it is true nothing is hidden and nothing moves. Whatever goes wrong below, the text stays.
 */
export function initSlide({ root = document, motion = motionOff } = {}) {
  if (!root) return;
  try {
    if (motion()) return;
    arm(root);
  } catch {
    showAll(root);
  }
}

function arm(root) {
  const titles = [];
  const groups = new Map(); // the group, or the item standing alone -> its items, in document order
  for (const el of root.querySelectorAll('[data-slide]')) {
    if (armed.has(el)) continue;
    armed.add(el);
    const kind = el.getAttribute('data-slide');
    if (kind === 'title') titles.push(el);
    else if (kind === '') {
      const key = groupOf(el);
      const items = groups.get(key);
      if (items) items.push(el);
      else groups.set(key, [el]);
    }
  }
  if (!titles.length && !groups.size) return;

  const waits = new Map(); // element -> how to bring it in, kept until the element is on screen
  let io = null;
  const enter = (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const bring = waits.get(entry.target);
      if (!bring) continue; // already in: never replayed
      waits.delete(entry.target);
      io?.unobserve(entry.target);
      bring();
    }
  };
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver(enter, { rootMargin: EDGE, threshold: 0 });
  }

  const queue = (el, bring) => {
    if (!io) {
      bring(); // no observer to wait for: it comes in now
      return;
    }
    el.classList.add(PENDING);
    waits.set(el, bring);
    io.observe(el);
  };

  for (const el of titles) {
    const lines = splitLines(el);
    if (lines.length) queue(el, () => slideLines(el, lines));
  }
  for (const items of groups.values()) {
    items.forEach((el, i) => queue(el, () => rise(el, staggerDelay(i, { each: ITEM_STEP, max: GROUP_MAX }))));
  }
}

/** The group an item belongs to: the nearest `data-slide-group` above it, or itself when it stands alone. */
function groupOf(el) {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (node.hasAttribute('data-slide-group')) return node;
  }
  return el;
}

/**
 * Cut a title at its `<br>` wraps and put one masked line around each part. The nodes move into the line, so
 * the words a screen reader reads are the words that were written. Returns the lines that move.
 */
function splitLines(el) {
  const doc = el.ownerDocument;
  const lines = [];
  let part = [];
  const cut = () => {
    if (!part.length) return;
    const mask = doc.createElement('span');
    mask.className = 'slide-line';
    const line = doc.createElement('span');
    line.className = 'slide-line-i';
    for (const node of part) line.appendChild(node);
    mask.appendChild(line);
    el.appendChild(mask);
    lines.push(line);
    part = [];
  };
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeName === 'BR') {
      cut();
      node.remove();
    } else {
      part.push(node);
    }
  }
  cut();
  return lines;
}

/** A title: each line slides up out of its mask, one after another. No skew, no sideways move. */
function slideLines(el, lines) {
  el.classList.remove(PENDING);
  lines.forEach((line, i) => {
    line.animate(
      [{ transform: 'translateY(108%)' }, { transform: 'none' }],
      { duration: DUR.m, delay: staggerDelay(i, { each: TITLE_STEP }), easing: EASE.out, fill: 'backwards' },
    );
  });
}

/** One item: up 24 px and faded in (motion.js's reveal), with the stagger of its group. */
function rise(el, delay) {
  el.classList.remove(PENDING);
  reveal(el, { delay });
}

/** Whatever went wrong: nothing stays hidden, so the text is on the page. */
function showAll(root) {
  try {
    for (const el of root.querySelectorAll('[data-slide]')) el.classList.remove(PENDING);
  } catch {
    /* a node that broke cannot be repaired here: the page keeps what it has */
  }
}