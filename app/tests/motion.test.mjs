import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  EASE,
  DUR,
  cubicBezier,
  easingFn,
  staggerDelay,
  tokenize,
  emphasisMask,
  particles,
  splitWords,
  emphPeak,
  motionOff,
  effectiveMotion,
  MOTION_KEY,
} from '../js/motion.js';
import { imageSources, normalizeManifest } from '../js/media.js';

/* ------------------------------------------------------------------ */
/* A minimal DOM, just enough for splitWords                            */
/* ------------------------------------------------------------------ */
class FakeNode {
  constructor(tag, doc, text = null) {
    this.tagName = tag;
    this.ownerDocument = doc;
    this.children = [];
    this.attrs = {};
    this.className = '';
    this.text = text;
    const self = this;
    this.classList = {
      add(c) {
        self.className = self.className ? `${self.className} ${c}` : c;
      },
    };
  }
  get textContent() {
    return this.text !== null ? this.text : this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children = [];
    this.text = this.tagName === '#text' ? v : null;
    if (this.tagName !== '#text' && v) this.children.push(new FakeNode('#text', this.ownerDocument, v));
  }
  appendChild(c) {
    this.children.push(c);
    return c;
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }
  find(pred) {
    if (pred(this)) return [this];
    return this.children.flatMap((c) => c.find(pred));
  }
}
const doc = {
  createElement: (t) => new FakeNode(t, doc),
  createTextNode: (t) => new FakeNode('#text', doc, t),
};
const element = (text) => {
  const n = new FakeNode('h1', doc);
  n.textContent = text;
  return n;
};

/* ------------------------------------------------------------------ */
/* Tokens                                                               */
/* ------------------------------------------------------------------ */
test('tokens: durations and easings', () => {
  assert.deepEqual(DUR, { xs: 180, s: 320, m: 560, l: 900 });
  for (const e of Object.values(EASE)) assert.match(e, /^cubic-bezier\(/);
  assert.ok(Math.max(...Object.values(DUR)) <= 900);
});

test('motionOff is true outside a browser (node)', () => {
  assert.equal(motionOff(), true);
});

/* ------------------------------------------------------------------ */
/* The one source of truth for motion                                   */
/* ------------------------------------------------------------------ */

test('MOTION_KEY is the key the setting is stored under', () => {
  assert.equal(MOTION_KEY, 'craftit.motion.v1');
});

test('effectiveMotion: a stored choice decides, whatever the device asks for', () => {
  for (const device of [true, false]) {
    assert.equal(effectiveMotion('reduce', device), 'reduce');
    assert.equal(effectiveMotion('full', device), 'full');
  }
});

test('effectiveMotion: with no stored choice the device decides', () => {
  assert.equal(effectiveMotion(null, true), 'reduce');
  assert.equal(effectiveMotion(null, false), 'full');
});

test('effectiveMotion: an unreadable or unknown value is no choice at all', () => {
  for (const stored of [undefined, '', 'reduced', 'REDUCE', 'auto', 0, 1, {}, []]) {
    assert.equal(effectiveMotion(stored, true), 'reduce', `${String(stored)} on a device that asks`);
    assert.equal(effectiveMotion(stored, false), 'full', `${String(stored)} on a device that does not`);
  }
});

/* ------------------------------------------------------------------ */
/* Easing                                                               */
/* ------------------------------------------------------------------ */
test('cubicBezier: endpoints, linear, monotonic ease-out', () => {
  const lin = cubicBezier(0, 0, 1, 1);
  for (const t of [0, 0.25, 0.5, 0.9, 1]) assert.ok(Math.abs(lin(t) - t) < 1e-4, `linear at ${t}`);
  const out = easingFn(EASE.out);
  assert.equal(out(0), 0);
  assert.equal(out(1), 1);
  assert.ok(out(0.5) > 0.8, 'ease-out is well past halfway at t = 0.5');
  let prev = -1;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const v = out(t);
    assert.ok(v >= prev - 1e-9, 'monotonic');
    prev = v;
  }
});

test('cubicBezier: the spring overshoots, then lands on 1', () => {
  const spring = easingFn(EASE.spring);
  const peak = Math.max(...Array.from({ length: 101 }, (_, i) => spring(i / 100)));
  assert.ok(peak > 1.05, `overshoot (${peak.toFixed(3)})`);
  assert.equal(spring(1), 1);
});

test('easingFn: invalid input falls back to linear (clamped)', () => {
  const f = easingFn('ease-in-out');
  assert.equal(f(0.3), 0.3);
  assert.equal(f(2), 1);
});

/* ------------------------------------------------------------------ */
/* Stagger                                                              */
/* ------------------------------------------------------------------ */
test('staggerDelay: linear with an offset, capped', () => {
  assert.equal(staggerDelay(0), 0);
  assert.equal(staggerDelay(3, { each: 50 }), 150);
  assert.equal(staggerDelay(2, { each: 40, from: 100 }), 180);
  assert.equal(staggerDelay(100, { each: 50, max: 600 }), 600);
});

/* ------------------------------------------------------------------ */
/* Words and emphasis                                                   */
/* ------------------------------------------------------------------ */
test('tokenize splits on whitespace and drops empties', () => {
  assert.deepEqual(tokenize('  Where   to\nfocus '), ['Where', 'to', 'focus']);
  assert.deepEqual(tokenize(''), []);
  assert.deepEqual(tokenize(null), []);
});

test('emphasisMask: case, punctuation and possessive insensitive', () => {
  const words = tokenize('See where your Ecosystem’s strengths are, and where to focus.');
  const mask = emphasisMask(words, ['ecosystem', 'focus']);
  assert.equal(mask[words.indexOf('Ecosystem’s')], 0);
  assert.equal(mask[words.indexOf('focus.')], 1);
  assert.equal(mask.filter((m) => m >= 0).length, 2);
});

test('emphasisMask: multi-word phrases are one group', () => {
  const words = tokenize('Build on: Ensuring Ethical Collaboration');
  assert.deepEqual(emphasisMask(words, ['build on']), [0, 0, -1, -1, -1]);
  assert.deepEqual(emphasisMask(tokenize('Explore next: Heritage'), ['explore next']), [0, 0, -1]);
});

test('emphasisMask: at most `max` phrases (restraint)', () => {
  const words = tokenize('ecosystem focus development strengths');
  const all = ['ecosystem', 'focus', 'development', 'strengths'];
  assert.equal(emphasisMask(words, all).filter((m) => m >= 0).length, 2);
  assert.equal(emphasisMask(words, all, 1).filter((m) => m >= 0).length, 1);
  assert.deepEqual(emphasisMask(words, []), [-1, -1, -1, -1]);
});

test('splitWords keeps the text once for screen readers and hides the animated copy', () => {
  const text = 'See where your ecosystem stands, and where to focus next.';
  const el = element(text);
  const inner = splitWords(el, { emph: ['ecosystem', 'focus'] });

  const sr = el.find((n) => n.className === 'sr-only');
  assert.equal(sr.length, 1);
  assert.equal(sr[0].textContent, text, 'screen-reader copy is the original text');

  const visual = el.find((n) => n.className === 'split')[0];
  assert.equal(visual.getAttribute('aria-hidden'), 'true', 'animated words are hidden from AT');
  assert.equal(visual.textContent, text, 'the visual words join back to the original text');

  assert.deepEqual(inner.map((n) => n.textContent), tokenize(text));
  const emph = el.find((n) => n.className === 'w-t').map((n) => n.textContent);
  assert.deepEqual(emph, ['ecosystem', 'focus'], 'underlined text has no punctuation');
  assert.match(el.className, /is-split/);
});

test('splitWords keeps the whitespace around emphasised words', () => {
  const el = element('See where your ecosystem stands, and where to focus next.');
  splitWords(el, { emph: ['ecosystem', 'focus'] });
  const parts = el.find((n) => n.className === 'split')[0].children;
  parts.forEach((p, i) => {
    if (p.className !== 'w w-emph') return;
    assert.ok(i > 0 && i < parts.length - 1, 'an inner word');
    for (const side of [parts[i - 1], parts[i + 1]]) {
      assert.equal(side.className, 'w-sp', 'a real space element on each side');
      assert.equal(side.textContent, ' ');
    }
  });
  // Every gap between two words is exactly one space element.
  for (let i = 0; i < parts.length; i++) assert.equal(parts[i].className === 'w-sp', i % 2 === 1, `part ${i}`);
});

test('splitWords: an emphasis phrase is one unit, punctuation outside the underline', () => {
  const el = element('Build on: Ensuring Ethical Collaboration');
  const inner = splitWords(el, { emph: ['build on'], max: 1 });
  assert.deepEqual(inner.map((n) => n.textContent), ['Build on:', 'Ensuring', 'Ethical', 'Collaboration']);
  assert.deepEqual(el.find((n) => n.className === 'w-t').map((n) => n.textContent), ['Build on']);
  assert.equal(el.find((n) => n.className === 'split')[0].textContent, 'Build on: Ensuring Ethical Collaboration');
});

test('emphPeak: about 1.12 for short words, smaller for long ones', () => {
  assert.equal(emphPeak(5), 1.12);
  assert.equal(emphPeak(0), 1.12);
  assert.ok(emphPeak(9) > 1.08 && emphPeak(9) < 1.1, 'ecosystem');
  assert.ok(emphPeak(15) > 1.05 && emphPeak(15) < 1.06, 'sustainability?');
  // Growth per side stays under ~0.45em for any word (chars * ~0.55em wide).
  // (The space beside an emphasised word is about 0.3em wide.)
  for (let n = 1; n < 30; n++) assert.ok(((emphPeak(n) - 1) * n * 0.55) / 2 <= 0.25);
});

test('splitWords on a single word and on empty text', () => {
  const one = element('Results');
  assert.equal(splitWords(one).length, 1);
  const none = element('');
  assert.equal(splitWords(none).length, 0);
});

/* ------------------------------------------------------------------ */
/* Burst geometry                                                       */
/* ------------------------------------------------------------------ */
test('particles: deterministic, spread around the circle, small', () => {
  const a = particles(12, 42);
  const b = particles(12, 42);
  assert.deepEqual(a, b, 'same seed, same burst');
  assert.notDeepEqual(particles(12, 43), a, 'another seed, another burst');
  assert.equal(a.length, 12);
  assert.deepEqual([...new Set(a.map((p) => p.kind))].sort(), ['dot', 'fibre']);
  const angles = a.map((p) => p.angle);
  for (let i = 1; i < angles.length; i++) assert.ok(angles[i] > angles[i - 1], 'angles increase');
  assert.ok(angles[angles.length - 1] < Math.PI * 2);
  for (const p of a) {
    assert.ok(p.dist >= 34 && p.dist <= 64, 'travel distance stays small');
    assert.ok(p.delay >= 0 && p.delay <= 60);
  }
  assert.deepEqual(particles(0), []);
});

/* ------------------------------------------------------------------ */
/* Media manifest parsing                                               */
/* ------------------------------------------------------------------ */
test('imageSources: string or by-format object, best format first', () => {
  assert.deepEqual(imageSources('a/b.jpg'), [{ type: 'image/jpeg', src: 'a/b.jpg' }]);
  assert.deepEqual(imageSources({ webp: 'x.webp', avif: 'x.avif' }), [
    { type: 'image/avif', src: 'x.avif' },
    { type: 'image/webp', src: 'x.webp' },
  ]);
  assert.deepEqual(imageSources(null), []);
  assert.deepEqual(imageSources({}), []);
});

test('normalizeManifest drops broken parts and returns null when nothing is usable', () => {
  assert.equal(normalizeManifest(null), null);
  assert.equal(normalizeManifest({}), null);
  assert.equal(normalizeManifest({ strands: { learning: { alt: 'x' } } }), null);
  const m = normalizeManifest({
    intro: { mp4: 'i.mp4', posterLast: 'l.webp' },
    strands: { learning: { wide: 'l.jpg' }, broken: {} },
    results: { portrait: 'only-portrait.jpg' },
  });
  assert.deepEqual(Object.keys(m.strands), ['learning']);
  assert.equal(m.results, null, 'results need a wide image');
  assert.equal(m.intro.mp4, 'i.mp4');
});

/* ------------------------------------------------------------------ */
/* The header control, as the page writes it                            */
/* ------------------------------------------------------------------ */

const here = path.dirname(fileURLToPath(import.meta.url));
const page = readFileSync(path.join(here, '../self-assessment-tool.html'), 'utf8');
const toggle = (page.match(/<button[^>]*id="motion-toggle"[^>]*>[\s\S]*?<\/button>/) ?? [''])[0];
const glyph = (toggle.match(/<svg[^>]*class="motion-icon"[^>]*>[\s\S]*?<\/svg>/) ?? [''])[0];

test('the Reduce motion button carries the house glyph and keeps its own words as its name', () => {
  assert.ok(toggle, 'index.html has the motion toggle');
  assert.ok(glyph, 'the toggle opens with the .motion-icon svg');
  assert.match(glyph, /viewBox="0 0 32 32"/, 'the 32x32 grid every house drawing is drawn on');
  assert.match(glyph, /aria-hidden="true"/, 'the glyph is decoration: the words name the control');
  assert.match(glyph, /focusable="false"/, 'and it takes no focus of its own');
  assert.match(glyph, /class="acc"/, 'one gold accent, as the seat icons and the bin each carry');
  assert.match(glyph, /class="motion-trail"/, 'the trails are marked, which is what the pressed state fades');
  assert.doesNotMatch(glyph, /<title/, 'no title element, so the accessible name stays the label');
  assert.equal(toggle.replace(/<svg[\s\S]*?<\/svg>/, '').replace(/<[^>]*>/g, '').trim(), 'Reduce motion');
});
