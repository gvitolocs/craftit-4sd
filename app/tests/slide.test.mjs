/**
 * The shared slide-in (app/js/slide.js): its timings, its answer to reduced motion, and what a page shows when
 * the script cannot run at all.
 *
 * The DOM is stubbed as little as possible: elements that record their classes and every animate() call, a
 * document that builds spans, and an IntersectionObserver a test fires by hand. motion.js reads the page
 * globals once, at import, to decide whether anything may move, so they are put in place before the modules are
 * loaded and the observer is the test's own.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/* ------------------------------------------------------------------ */
/* The page, as little of it as motion.js and slide.js read            */
/* ------------------------------------------------------------------ */

/** The mode the head script wrote on <html>: 'full' unless a test puts the page in reduced mode. */
const page0 = { mode: 'full' };

const anims = []; // every animate() call, in order: { el, frames, opts }
const observers = []; // every IntersectionObserver the script built

globalThis.window = {
  matchMedia: () => ({ matches: false }), // no print, no reduced-motion device
  addEventListener() {},
  removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {} },
};
globalThis.Element = class Element {
  animate() {
    return null;
  }
};
globalThis.document = { documentElement: { getAttribute: () => page0.mode } };

const { DUR, EASE } = await import('../js/motion.js');
const { initSlide } = await import('../js/slide.js');

class FakeText {
  constructor(text) {
    this.nodeName = '#text';
    this.textContent = text;
    this.parentElement = null;
  }
  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }
}

class FakeEl {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.nodeName = this.tagName;
    this.attrs = { ...attrs };
    this.className = '';
    this.childNodes = [];
    this.parentElement = null;
    this.ownerDocument = doc;
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (...names) => names.forEach((name) => self.classes.add(name)),
      remove: (...names) => names.forEach((name) => self.classes.delete(name)),
      contains: (name) => self.classes.has(name),
    };
  }
  get textContent() {
    return this.childNodes.map((child) => child.textContent).join('');
  }
  getAttribute(name) {
    return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null;
  }
  hasAttribute(name) {
    return Object.hasOwn(this.attrs, name);
  }
  appendChild(node) {
    return this.insertBefore(node, null);
  }
  /** A node has one parent, so appending one that already sits somewhere moves it: the old list is spliced, never replaced. */
  insertBefore(node, before) {
    node.remove();
    const at = before ? this.childNodes.indexOf(before) : -1;
    if (at > -1) this.childNodes.splice(at, 0, node);
    else this.childNodes.push(node);
    node.parentElement = this;
    return node;
  }
  removeChild(node) {
    const at = this.childNodes.indexOf(node);
    if (at > -1) this.childNodes.splice(at, 1);
    node.parentElement = null;
    return node;
  }
  replaceChildren(...nodes) {
    for (const child of Array.from(this.childNodes)) this.removeChild(child);
    for (const node of nodes) this.appendChild(node);
  }
  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }
  animate(frames, opts) {
    anims.push({ el: this, frames, opts });
    return { finished: Promise.resolve() };
  }
}

const doc = { createElement: (tag) => new FakeEl(tag) };

/** The two selectors slide.js asks for: [data-slide], and [data-slide="title"]. */
function matches(el, selector) {
  const m = /^\[data-slide(?:="([^"]*)")?\]$/.exec(selector);
  if (!m || !el.hasAttribute('data-slide')) return false;
  return m[1] === undefined || el.getAttribute('data-slide') === m[1];
}

/** A root holding `children`, with the query slide.js makes of it. */
function page(...children) {
  const el = new FakeEl('main');
  for (const child of children) el.appendChild(child);
  el.querySelectorAll = (selector) => {
    const found = [];
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (!(child instanceof FakeEl)) continue;
        if (matches(child, selector)) found.push(child);
        walk(child);
      }
    };
    walk(el);
    return found;
  };
  return el;
}

/** A heading with `lines` lines, wrapped the way markup wraps them: one <br> between two lines. */
function title(...lines) {
  const el = new FakeEl('h1', { 'data-slide': 'title' });
  lines.forEach((text, i) => {
    if (i) el.appendChild(new FakeEl('br'));
    el.appendChild(new FakeText(text));
  });
  return el;
}

/** One group: the wrapper carries data-slide-group, each of its `items` carries data-slide with no value. */
function group(...items) {
  const el = new FakeEl('div', { 'data-slide-group': '' });
  for (const text of items) el.appendChild(new FakeEl('p', { 'data-slide': '' }));
  return el;
}

/** An item standing alone: no group above it, so it is a group of one. */
function item() {
  return new FakeEl('p', { 'data-slide': '' });
}

class FakeIO {
  constructor(fn, options) {
    this.fn = fn;
    this.options = options;
    this.targets = [];
    observers.push(this);
  }
  observe(el) {
    this.targets.push(el);
  }
  unobserve(el) {
    this.targets = this.targets.filter((target) => target !== el);
  }
  /** What a browser sends for elements on screen: one entry each, delivered in a task as the real one does. */
  fire(...targets) {
    const entries = (targets.length ? targets : this.targets).map((target) => ({ target, isIntersecting: true }));
    queueMicrotask(() => this.fn(entries));
  }
}
globalThis.IntersectionObserver = FakeIO;

/** The observer's entries arriving. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const delays = () => anims.map((a) => a.opts.delay);
const reset = () => {
  anims.length = 0;
  observers.length = 0;
};
const hidden = (root) => root.querySelectorAll('[data-slide]').filter((el) => el.classList.contains('slide-pending'));

/* ------------------------------------------------------------------ */
/* The items                                                           */
/* ------------------------------------------------------------------ */

test('the items of one group come in 60 ms apart, and the group has begun within 500 ms', async () => {
  reset();
  const g = group('one', 'two', 'three', 'four', 'five', 'six', 'seven');
  const p = page(g);

  initSlide({ root: p, motion: () => false });

  assert.equal(observers.length, 1, 'one observer for the whole page');
  assert.deepEqual(observers[0].options, { rootMargin: '0px 0px -12% 0px', threshold: 0 }, 'the line sits at 88% of the viewport height');
  assert.equal(observers[0].targets.length, 7, 'every item is watched');
  assert.equal(hidden(p).length, 7, 'and every item is hidden until it is watched');

  observers[0].fire();
  await tick();

  assert.deepEqual(delays(), [0, 60, 120, 180, 240, 300, 360], '60 ms between two siblings of one group');
  assert.ok(Math.max(...delays()) <= 500, 'the whole group has begun within 500 ms');
  assert.equal(hidden(p).length, 0, 'and none is left hidden');
});

test('a long group is capped: no item waits past 500 ms', async () => {
  reset();
  const many = Array.from({ length: 12 }, (_, i) => `item ${i + 1}`);
  const p = page(group(...many));

  initSlide({ root: p, motion: () => false });
  observers[0].fire();
  await tick();

  assert.deepEqual(delays(), [0, 60, 120, 180, 240, 300, 360, 420, 480, 500, 500, 500], '60 ms steps, held at 500');
  assert.ok(Math.max(...delays()) <= 500, 'the group never spends more than 500 ms staggering');
  assert.ok(Math.max(...delays()) < 600, 'and never reaches the 600 ms the house stagger defaults to');
});

test('an item rises 24 px and fades in, on motion.js’s own tokens, in transform and opacity only', async () => {
  reset();
  const p = page(item());

  initSlide({ root: p, motion: () => false });
  observers[0].fire();
  await tick();

  assert.equal(anims.length, 1, 'one item, one animation');
  assert.equal(anims[0].opts.duration, DUR.m, 'the house duration');
  assert.equal(anims[0].opts.easing, EASE.out, 'the house ease-out');
  assert.equal(anims[0].opts.fill, 'backwards', 'so the from-state holds through the delay');
  assert.deepEqual(Object.keys(anims[0].frames[0]).sort(), ['opacity', 'transform'], 'nothing that lays out per frame');
  assert.equal(anims[0].frames[0].opacity, 0, 'it fades in from nothing');
  assert.match(anims[0].frames[0].transform, /translate\(0px, 24px\)/, 'the rise of reveal(): 24 px');
  assert.deepEqual(anims[0].frames[1], { opacity: 1, transform: 'none' }, 'and lands on its own style');
});

/* ------------------------------------------------------------------ */
/* The titles                                                          */
/* ------------------------------------------------------------------ */

test('the lines of a title slide up 80 ms apart, each out of its own mask', async () => {
  reset();
  const h = title('Build resilient', 'ecosystems', 'together');
  const p = page(h);

  initSlide({ root: p, motion: () => false });

  assert.equal(observers[0].targets.length, 1, 'the heading waits like any other element');
  assert.ok(h.classList.contains('slide-pending'), 'and is hidden until it does');
  assert.equal(h.childNodes.length, 3, 'one mask per line, the <br> wraps gone');
  assert.ok(h.childNodes.every((mask) => mask.className === 'slide-line' && mask.childNodes.length === 1), 'each mask holds one line');
  assert.deepEqual(h.childNodes.map((mask) => mask.childNodes[0].className), ['slide-line-i', 'slide-line-i', 'slide-line-i']);
  assert.deepEqual(h.childNodes.map((mask) => mask.textContent), ['Build resilient', 'ecosystems', 'together'], 'the words are the words that were written');

  observers[0].fire();
  await tick();

  assert.deepEqual(delays(), [0, 80, 160], '80 ms between two lines');
  for (const a of anims) {
    assert.equal(a.opts.duration, DUR.m);
    assert.equal(a.opts.easing, EASE.out);
    assert.deepEqual(a.frames, [{ transform: 'translateY(108%)' }, { transform: 'none' }], 'up out of the mask: no skew, no sideways move');
  }
  assert.equal(hidden(p).length, 0, 'and the heading is not left hidden');
});

/* ------------------------------------------------------------------ */
/* Motion off, and the script failing                                  */
/* ------------------------------------------------------------------ */

test('reduced motion: nothing is hidden, nothing is split, nothing moves', () => {
  reset();
  const h = title('Build resilient', 'ecosystems');
  const p = page(h, group('one', 'two'));

  initSlide({ root: p, motion: () => true });

  assert.equal(anims.length, 0, 'nothing is animated');
  assert.equal(observers.length, 0, 'no observer is built');
  assert.equal(h.childNodes.length, 3, 'the heading stays as it was written: two lines and one <br>');
  assert.equal(hidden(p).length, 0, 'no element carries the hidden class');
});

test('the page in reduced mode hides nothing either, on motion.js’s own answer', () => {
  reset();
  page0.mode = 'reduce';
  try {
    const h = title('Build resilient', 'ecosystems');
    const p = page(h, group('one', 'two'));

    initSlide({ root: p }); // the house default: motion.js's motionOff()

    assert.equal(anims.length, 0);
    assert.equal(observers.length, 0);
    assert.equal(h.childNodes.length, 3);
    assert.equal(hidden(p).length, 0, 'the text is there without the script having done anything');
  } finally {
    page0.mode = 'full';
  }
});

test('no IntersectionObserver: everything is shown at once', () => {
  reset();
  const saved = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = undefined;
  try {
    const h = title('Build resilient', 'ecosystems');
    const p = page(h, group('one', 'two', 'three'));

    initSlide({ root: p, motion: () => false });

    assert.equal(hidden(p).length, 0, 'nothing stays hidden');
    assert.equal(anims.length, 5, 'and all of it comes in at once: three lines and three items');
  } finally {
    globalThis.IntersectionObserver = saved;
  }
});

test('a throw inside initSlide leaves every item visible', () => {
  reset();
  const g = group('one', 'two', 'three');
  const p = page(g);
  g.childNodes[1].classList.add = () => {
    throw Error('the hidden class cannot be written');
  };

  initSlide({ root: p, motion: () => false });

  assert.equal(anims.length, 0, 'nothing is animated');
  assert.equal(hidden(p).length, 0, 'and no item is left hidden by the one that did get the class');
});

test('an element comes in once, and is never replayed', async () => {
  reset();
  const g = group('one', 'two');
  const p = page(g);

  initSlide({ root: p, motion: () => false });
  observers[0].fire();
  await tick();
  assert.equal(anims.length, 2);
  assert.equal(observers[0].targets.length, 0, 'nothing is watched any more');

  observers[0].fire(...g.childNodes); // a second pass at the same elements, as a scroll back up would send
  await tick();
  assert.equal(anims.length, 2, 'the same two animations, and no more');

  initSlide({ root: p, motion: () => false }); // the page calls it again
  assert.equal(anims.length, 2, 'and the second call finds the page already armed');
});

/* ------------------------------------------------------------------ */
/* The stylesheet                                                      */
/* ------------------------------------------------------------------ */

test('slide.css hides nothing by default: every rule that hides sits behind .slide-pending', () => {
  const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../css/slide.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /opacity:\s*0|translateY/.test(body));
  assert.ok(rules.length, 'the file does hide something, behind the class the script adds');
  for (const [selector] of rules) {
    assert.match(selector, /slide-pending/, `${selector.trim()} hides text with no class on it`);
  }
});