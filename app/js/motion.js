/**
 * Motion system for the CRAFT-IT4SD tool: tokens, a few pure helpers, and a
 * small DOM API on top of the Web Animations API (no dependencies).
 *
 * Rules every helper follows:
 * - Only transform-family properties (transform, translate, rotate, scale),
 *   opacity, filter and stroke-dashoffset are animated. Nothing that causes
 *   layout per frame.
 * - Base styles are the FINAL state. Animations run "from" an offset state
 *   with fill: 'backwards', so when motion is off (prefers-reduced-motion, or
 *   while printing) a helper simply does nothing and the page is complete.
 * - Idle loops (drift) are registered so printing can stop them.
 * - Every helper is short (<= 600 ms) and never blocks input by itself.
 *
 * The pure helpers (cubicBezier, staggerDelay, tokenize, emphasisMask,
 * particles) have no DOM access and are unit-tested in tests/motion.test.mjs.
 */

/* ------------------------------------------------------------------ */
/* Tokens (mirrored as CSS custom properties in css/style.css)          */
/* ------------------------------------------------------------------ */

export const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  in: 'cubic-bezier(0.55, 0, 1, 0.45)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

export const DUR = { xs: 180, s: 320, m: 560, l: 900 };

/* ------------------------------------------------------------------ */
/* Pure helpers                                                         */
/* ------------------------------------------------------------------ */

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * A CSS cubic-bezier() as a function of progress t (0..1), for rAF-driven
 * animations (count-up) that should share the CSS easing curves.
 */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  const solveT = (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return t;
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return sampleY(solveT(t));
  };
}

/** Parse "cubic-bezier(a, b, c, d)" into an easing function (linear if invalid). */
export function easingFn(css) {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css || '');
  const n = m ? m[1].split(',').map(Number) : [];
  return n.length === 4 && n.every(Number.isFinite) ? cubicBezier(...n) : (t) => clamp(t, 0, 1);
}

/** Delay for the i-th item of a stagger, capped so long lists stay snappy. */
export function staggerDelay(i, { each = 50, from = 0, max = 600 } = {}) {
  return Math.min(from + i * each, max);
}

/** Split text into words (whitespace-separated, empty pieces dropped). */
export function tokenize(text) {
  return String(text ?? '').split(/\s+/).filter(Boolean);
}

/** Normalise a word for matching: lower case, no punctuation, no possessive 's. */
function norm(word) {
  return word
    .toLowerCase()
    .replace(/[’']s$/u, '')
    .replace(/[^\p{L}\p{N}-]+/gu, '');
}

/**
 * Which words to emphasise. `phrases` are words or multi-word phrases
 * ("build on"); matching ignores case, punctuation and a possessive 's.
 * At most `max` phrases are marked (first come, first served), so emphasis
 * stays rare.
 *
 * @returns {number[]}  per word: the phrase group (0, 1, ...) or -1
 */
export function emphasisMask(words, phrases = [], max = 2) {
  const mask = words.map(() => -1);
  const targets = phrases.map((p) => tokenize(p).map(norm)).filter((p) => p.length > 0);
  const normed = words.map(norm);
  let group = 0;
  for (let i = 0; i < words.length && group < max; i++) {
    const hit = targets.find((p) => p.every((w, k) => normed[i + k] === w));
    if (!hit) continue;
    for (let k = 0; k < hit.length; k++) mask[i + k] = group;
    group += 1;
    i += hit.length - 1;
  }
  return mask;
}

/** Small seeded PRNG (mulberry32): same burst for the same seed. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Geometry for a burst: `n` particles spread evenly around the circle with
 * some jitter. Alternates round dots and thin fibres.
 *
 * @returns {Array<{angle: number, dist: number, size: number, kind: 'dot'|'fibre', delay: number}>}
 */
export function particles(n, seed = 1) {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => ({
    angle: ((i + r() * 0.6) / n) * Math.PI * 2,
    dist: 34 + r() * 30,
    size: 4 + r() * 4,
    kind: i % 2 === 0 ? 'dot' : 'fibre',
    delay: Math.round(r() * 60),
  }));
}

/* ------------------------------------------------------------------ */
/* Environment                                                          */
/* ------------------------------------------------------------------ */

const hasWindow = typeof window !== 'undefined';
let printing = false;

/** Where the in-app choice lives. `reduce` or `full`, or nothing at all when the person never chose. */
export const MOTION_KEY = 'craftit.motion.v1';

/** The effective mode from the two inputs alone: a stored choice decides, and only with no choice does the device. */
export function effectiveMotion(stored, deviceReduce) {
  if (stored === 'reduce' || stored === 'full') return stored;
  return deviceReduce ? 'reduce' : 'full';
}

/** The choice on this device, or null when nothing is stored or storage cannot be read (it may be blocked). */
export function storedMotionChoice() {
  if (!hasWindow) return null;
  try {
    const stored = window.localStorage.getItem(MOTION_KEY);
    return stored === 'reduce' || stored === 'full' ? stored : null;
  } catch {
    return null;
  }
}

/** The mode the page is in: the attribute the head script wrote, or the same answer computed from storage and device. */
export function motionMode() {
  if (!hasWindow) return 'reduce';
  const root = typeof document === 'undefined' ? null : document.documentElement;
  const attr = root ? root.getAttribute('data-motion') : null;
  if (attr === 'reduce' || attr === 'full') return attr;
  let deviceReduce = false;
  try {
    deviceReduce = !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    deviceReduce = false;
  }
  return effectiveMotion(storedMotionChoice(), deviceReduce);
}

/** The choice, on the root and in storage. Storage may be blocked; the page still switches. */
export function setMotionMode(mode) {
  document.documentElement.setAttribute('data-motion', mode);
  try {
    window.localStorage.setItem(MOTION_KEY, mode);
  } catch {
    /* nothing stored: this visit runs on the choice, the next one opens on the device */
  }
}

/** True when animations should not run: the reduced mode, or printing. */
export function motionOff() {
  if (!hasWindow || typeof Element === 'undefined' || !Element.prototype.animate) return true;
  if (printing) return true;
  const mq = window.matchMedia;
  if (mq && mq('print').matches) return true;
  return motionMode() === 'reduce';
}

/** True for a mouse or trackpad (pointer reactions are desktop only). */
export function finePointer() {
  return hasWindow && !!window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Resolve after the next paint (bounded, so a hidden tab cannot stall a flow). */
export function nextFrame() {
  return Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    wait(100),
  ]);
}

/** Resolve when an animation ends (or at once for null); never rejects. */
export function done(anim) {
  if (!anim) return Promise.resolve();
  const list = Array.isArray(anim) ? anim : [anim];
  return Promise.all(list.map((a) => (a ? a.finished.catch(() => {}) : null)));
}

/* ------------------------------------------------------------------ */
/* DOM API                                                              */
/* ------------------------------------------------------------------ */

/**
 * Element.animate with the house defaults (ease-out, 560 ms, fill backwards).
 * Returns null when motion is off: the element simply keeps its final style.
 */
export function animate(el, keyframes, opts = {}) {
  if (!el || motionOff()) return null;
  return el.animate(keyframes, { duration: DUR.m, easing: EASE.out, fill: 'backwards', ...opts });
}

/** Rise (or slide) into place, optionally from a slight blur. */
export function reveal(el, { y = 24, x = 0, blur = 0, scale = 1, delay = 0, duration = DUR.m, easing = EASE.out } = {}) {
  const from = { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${scale})` };
  const to = { opacity: 1, transform: 'none' };
  if (blur) {
    from.filter = `blur(${blur}px)`;
    to.filter = 'blur(0)';
  }
  return animate(el, [from, to], { duration, delay, easing });
}

/** The reverse of reveal: move up, fade, blur. Resolves when done. */
export function leave(el, { y = -24, blur = 6, duration = DUR.s, easing = EASE.in } = {}) {
  if (!el || motionOff()) return Promise.resolve();
  const a = el.animate(
    [
      { opacity: 1, transform: 'none', filter: 'blur(0)' },
      { opacity: 0, transform: `translateY(${y}px)`, filter: `blur(${blur}px)` },
    ],
    { duration, easing, fill: 'forwards' },
  );
  return done(a);
}

/** reveal() a list with a stagger. */
export function stagger(list, { each = 50, delay = 0, max = 600, ...opts } = {}) {
  return Array.from(list).map((el, i) => reveal(el, { ...opts, delay: staggerDelay(i, { each, from: delay, max }) }));
}

/**
 * Split an element's text into word spans for a masked word-by-word reveal.
 * Screen readers get the original text once (a visually hidden copy); the
 * animated words are aria-hidden. A matched emphasis phrase ("build on")
 * becomes one unit with one underline; its trailing punctuation stays
 * outside the underline.
 *
 * Markup: .split > (.w > .w-i (moves) [> .w-t (emphasised text) + punctuation]) + .w-sp (space) ...
 *
 * @returns {HTMLElement[]} the inner unit spans (the parts that move)
 */
export function splitWords(el, { emph = [], max = 2 } = {}) {
  const doc = el.ownerDocument;
  const text = el.textContent;
  const words = tokenize(text);
  const mask = emphasisMask(words, emph, max);
  // Group consecutive words of one emphasis phrase into a single unit.
  const units = [];
  words.forEach((w, i) => {
    const prev = units[units.length - 1];
    if (mask[i] >= 0 && prev && prev.group === mask[i]) prev.words.push(w);
    else units.push({ words: [w], group: mask[i] });
  });
  el.textContent = '';
  const sr = doc.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text.trim();
  el.appendChild(sr);
  const visual = doc.createElement('span');
  visual.className = 'split';
  visual.setAttribute('aria-hidden', 'true');
  const inner = [];
  units.forEach((u, i) => {
    const unitText = u.words.join(' ');
    const outer = doc.createElement('span');
    const span = doc.createElement('span');
    span.className = 'w-i';
    if (u.group >= 0) {
      outer.className = 'w w-emph';
      outer.setAttribute('data-emph', String(u.group));
      const m = /^(.*?)([.,:;!?\u2026]*)$/u.exec(unitText);
      const t = doc.createElement('span');
      t.className = 'w-t';
      t.textContent = m[1];
      span.appendChild(t);
      if (m[2]) span.appendChild(doc.createTextNode(m[2]));
      span.setAttribute('data-len', String(m[1].length));
    } else {
      outer.className = 'w';
      span.textContent = unitText;
    }
    outer.appendChild(span);
    visual.appendChild(outer);
    inner.push(span);
    if (i < units.length - 1) {
      // A real, non-collapsing space between units: a bare text node between
      // inline-blocks can be squeezed (and vanish beside a grown word).
      const sp = doc.createElement('span');
      sp.className = 'w-sp';
      sp.textContent = ' ';
      visual.appendChild(sp);
    }
  });
  el.appendChild(visual);
  el.classList?.add('is-split');
  return inner;
}

/**
 * Peak scale for an emphasised word: about 1.12, less for long words so the
 * growth (estimated from the character count, no layout read) never covers
 * the neighbouring spaces.
 */
export function emphPeak(chars) {
  return Math.min(1.12, 1 + 0.8 / Math.max(1, chars));
}

/**
 * Reveal split words: each slides up out of its mask, staggered. With
 * `words: false` the element rises as one block instead (cheaper: one
 * layer), for running text. Emphasised words then grow, flash `color` (a
 * readable tint of the strand colour), and settle with an underline in
 * `underline` (CSS var --emph). Without motion the words are simply there,
 * emphasis already underlined.
 */
export function revealWords(el, { delay = 0, each = 55, color = null, underline = null, words = true } = {}) {
  if (!el) return Promise.resolve();
  const inner = Array.from(el.querySelectorAll('.w-i'));
  if (underline || color) el.style.setProperty('--emph', underline || color);
  if (motionOff()) {
    el.classList.add('is-revealed');
    return Promise.resolve();
  }
  el.classList.remove('is-revealed');
  let anims;
  let landed;
  if (words) {
    anims = inner.map((span, i) =>
      span.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }], {
        duration: DUR.m,
        delay: delay + staggerDelay(i, { each, max: 500 }),
        easing: EASE.out,
        fill: 'backwards',
      }),
    );
    landed = delay + staggerDelay(inner.length - 1, { each, max: 500 }) + DUR.m;
  } else {
    anims = [reveal(el, { y: 14, delay, duration: DUR.m })];
    landed = delay + DUR.s;
  }
  el.querySelectorAll('.w-emph .w-i').forEach((span, i) => {
    const peak = emphPeak(Number(span.getAttribute('data-len')) || span.textContent.length);
    // Colour only in the middle keyframe: the ends use the element's own colour.
    const mid = color ? { scale: String(peak), color, offset: 0.45 } : { scale: String(peak), offset: 0.45 };
    span.animate([{ scale: '1' }, mid, { scale: '1' }], {
      duration: DUR.l,
      delay: landed - 200 + i * 80,
      easing: EASE.inOut,
    });
  });
  // The underline draws once the emphasis has peaked (CSS transition).
  setTimeout(() => el.classList.add('is-revealed'), Math.max(0, landed + 150));
  return done(anims);
}

/** A quick scale pop with overshoot (e.g. a score landing). */
export function pop(el, { scale = 1.14, duration = DUR.s } = {}) {
  return animate(el, [{ scale: '1' }, { scale: String(scale), offset: 0.4 }, { scale: '1' }], {
    duration,
    easing: EASE.inOut,
    fill: 'none',
  });
}

/**
 * Stamp a shape: it spins by `turn` degrees with a scale overshoot and keeps
 * the new angle (so repeated stamps keep turning it).
 */
export function stamp(el, { turn = 150, duration = DUR.m } = {}) {
  if (!el) return null;
  const from = Number(el.dataset.rot || 0);
  const to = from + turn;
  el.dataset.rot = String(to);
  el.style.rotate = `${to}deg`;
  return animate(
    el,
    [
      { rotate: `${from}deg`, scale: '1' },
      { rotate: `${to + 12}deg`, scale: '1.22', offset: 0.55 },
      { rotate: `${to}deg`, scale: '1' },
    ],
    { duration, easing: EASE.out, fill: 'none' },
  );
}

/**
 * A burst at a viewport point: the shape stamped in the middle, plus dots and
 * fibres flying out and fading. Lives in a fixed, pointer-events-none layer
 * and removes itself (<= 600 ms).
 *
 * @param {number} x  clientX
 * @param {number} y  clientY
 * @param {{color?: string, shape?: string, shapeSVG?: Function, seed?: number, count?: number}} opts
 */
export function burst(x, y, { color = '#1d1d1b', shape = 'asterisk', shapeSVG = null, seed = 1, count = 12 } = {}) {
  if (motionOff() || typeof document === 'undefined') return Promise.resolve();
  const layer = document.createElement('div');
  layer.className = 'burst';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = `${x}px`;
  layer.style.top = `${y}px`;
  layer.style.color = color;
  const anims = [];
  if (shapeSVG) {
    const holder = document.createElement('div');
    holder.className = 'burst-stamp';
    holder.innerHTML = shapeSVG(shape);
    layer.appendChild(holder);
    anims.push(
      holder.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.3) rotate(-30deg)' },
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(1.2) rotate(120deg)', offset: 0.45 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1) rotate(150deg)' },
        ],
        { duration: DUR.m, easing: EASE.out, fill: 'forwards' },
      ),
    );
  }
  for (const p of particles(count, seed)) {
    const bit = document.createElement('span');
    bit.className = p.kind === 'dot' ? 'burst-dot' : 'burst-fibre';
    const deg = (p.angle * 180) / Math.PI;
    const dx = Math.cos(p.angle) * p.dist;
    const dy = Math.sin(p.angle) * p.dist;
    if (p.kind === 'dot') {
      bit.style.width = bit.style.height = `${p.size}px`;
    }
    layer.appendChild(bit);
    const rot = p.kind === 'fibre' ? ` rotate(${deg}deg)` : '';
    anims.push(
      bit.animate(
        [
          { opacity: 1, transform: `translate(-50%, -50%)${rot} scale(0.4)` },
          { opacity: 0, transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))${rot} scale(1)` },
        ],
        { duration: 520, delay: p.delay, easing: EASE.out, fill: 'forwards' },
      ),
    );
  }
  document.body.appendChild(layer);
  return done(anims).then(() => layer.remove());
}

/**
 * FLIP: animate `el` from a previous rect (before a DOM change) to where it
 * is now, using only transform.
 */
export function flip(first, el, { duration = DUR.m, easing = EASE.out, delay = 0 } = {}) {
  if (!first || !el) return null;
  const last = el.getBoundingClientRect();
  if (!last.width || !last.height) return null;
  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const sx = first.width / last.width;
  const sy = first.height / last.height;
  return animate(
    el,
    [
      { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      { transformOrigin: '0 0', transform: 'none' },
    ],
    { duration, easing, delay },
  );
}

/**
 * A fixed-position copy of a node that travels from one rect to another
 * (used where the source disappears in a re-render). Removes itself.
 *
 * @param {Element} node  what to fly (appended to the body for the trip)
 */
export function fly(node, from, to, { duration = DUR.m, easing = EASE.inOut, spin = 0 } = {}) {
  if (motionOff() || !from || !to) return Promise.resolve();
  node.classList.add('flyer');
  Object.assign(node.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.appendChild(node);
  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const s = to.width / from.width;
  const a = node.animate(
    [
      { transform: 'none' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) rotate(${spin / 2}deg) scale(${(1 + s) / 2 + 0.1})`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(${s})` },
    ],
    { duration, easing, fill: 'forwards' },
  );
  return done(a).then(() => node.remove());
}

/**
 * Count a number up to `to` with the house ease, then pop it. The final
 * number is in the DOM immediately when motion is off.
 */
export function countUp(node, to, { duration = DUR.l, onDone = null } = {}) {
  if (motionOff()) {
    node.textContent = String(to);
    onDone?.();
    return;
  }
  const ease = easingFn(EASE.out);
  const start = performance.now();
  const frame = (now) => {
    const t = clamp((now - start) / duration, 0, 1);
    node.textContent = String(Math.round(to * ease(t)));
    if (t < 1) requestAnimationFrame(frame);
    else {
      pop(node);
      onDone?.();
    }
  };
  requestAnimationFrame(frame);
}

/**
 * Roll a short text (a step number) to a new value: the old one slides up
 * out of a mask while the new one rises in. `el` must have the class "roll".
 */
export function roll(el, text, { direction = 1 } = {}) {
  const old = el.querySelector('.roll-i');
  if (old && old.textContent === String(text)) return;
  const next = el.ownerDocument.createElement('span');
  next.className = 'roll-i';
  next.textContent = String(text);
  if (!old || motionOff()) {
    el.textContent = '';
    el.appendChild(next);
    return;
  }
  old.classList.add('is-out');
  el.appendChild(next);
  const d = direction >= 0 ? 1 : -1;
  old
    .animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-100 * d}%)`, opacity: 0 }], {
      duration: DUR.s,
      easing: EASE.in,
      fill: 'forwards',
    })
    .finished.catch(() => {})
    .then(() => old.remove());
  next.animate([{ transform: `translateY(${100 * d}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: DUR.m,
    delay: 80,
    easing: EASE.out,
    fill: 'backwards',
  });
}

/* ------------------------------------------------------------------ */
/* Idle motion                                                          */
/* ------------------------------------------------------------------ */

const idle = new Set();

/**
 * A slow, endless drift and rotation (alternating), for decorative shapes.
 * Registered so printing can stop it; animations of removed elements are
 * dropped on the next call.
 */
export function drift(el, { x = 10, y = 14, r = 8, duration = 12000, delay = 0 } = {}) {
  return loop(
    el,
    [{ transform: 'translate(0, 0) rotate(0deg)' }, { transform: `translate(${x}px, ${-y}px) rotate(${r}deg)` }],
    { duration, delay },
  );
}

/** A slow Ken Burns push on a photo (scale and a small pan, alternating). */
export function kenBurns(el, { duration = 18000, delay = 0, pan = 2 } = {}) {
  return loop(
    el,
    [{ transform: 'scale(1.06) translate(0, 0)' }, { transform: `scale(1.14) translate(${-pan}%, ${-pan / 2}%)` }],
    { duration, delay },
  );
}

/** Any endless alternating loop, registered as idle motion. `delay` starts it part-way in. */
export function loop(el, keyframes, { duration = 12000, delay = 0 } = {}) {
  for (const a of idle) if (!a.effect?.target?.isConnected) idle.delete(a);
  if (!el || motionOff()) return null;
  const a = el.animate(keyframes, {
    duration,
    delay: -delay,
    iterations: Infinity,
    direction: 'alternate',
    easing: EASE.inOut,
  });
  idle.add(a);
  return a;
}

/**
 * Layers follow the pointer by a few px (desktop only). Each layer moves by
 * its data-depth (px at the edge of the container). Uses the `translate`
 * property, so it composes with a drift on the same element. rAF-throttled;
 * the loop stops once settled.
 */
export function parallax(container, layers) {
  if (!container || motionOff() || !finePointer()) return;
  const items = Array.from(layers).map((l) => ({ el: l, depth: Number(l.dataset.depth || 6), x: 0, y: 0 }));
  let tx = 0;
  let ty = 0;
  let raf = 0;
  const tick = () => {
    let moving = false;
    for (const it of items) {
      const nx = lerp(it.x, tx * it.depth, 0.08);
      const ny = lerp(it.y, ty * it.depth, 0.08);
      if (Math.abs(nx - it.x) > 0.05 || Math.abs(ny - it.y) > 0.05) moving = true;
      it.x = nx;
      it.y = ny;
      it.el.style.translate = `${nx.toFixed(2)}px ${ny.toFixed(2)}px`;
    }
    raf = moving && container.isConnected ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  container.addEventListener(
    'pointermove',
    (e) => {
      const r = container.getBoundingClientRect();
      tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      kick();
    },
    { passive: true },
  );
  container.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
    kick();
  });
}

/* ------------------------------------------------------------------ */
/* Print                                                                */
/* ------------------------------------------------------------------ */

/**
 * Before printing: finish every running animation (final states), cancel
 * idle loops. After printing: restart the idle loops.
 */
export function settleForPrint() {
  printing = true;
  if (typeof document === 'undefined' || !document.getAnimations) return;
  for (const a of document.getAnimations()) {
    const it = a.effect?.getTiming?.().iterations;
    if (it === Infinity) a.cancel();
    else {
      try {
        a.finish();
      } catch {
        a.cancel();
      }
    }
  }
}

export function resumeAfterPrint() {
  printing = false;
  if (motionOff()) return;
  for (const a of idle) if (a.effect?.target?.isConnected) a.play();
}

if (hasWindow) {
  window.addEventListener('beforeprint', settleForPrint);
  window.addEventListener('afterprint', resumeAfterPrint);
}
