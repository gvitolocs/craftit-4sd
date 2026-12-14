/** Run from the repo root: node work/review-shots/story-check.mjs
 * The picture story on the live page, walked on a business-desk route through all six stops at 1440x900 and
 * 1920x1080. Proof, per beat: the photograph still covers the stage and never zooms past what its own scene
 * allows (`maxScale`, and a plain scene sits at the push-in with nothing translated at all), and the detail it
 * rests on lies in the free area beside the card; every mark is a ring on the spot the frame maths gives it, and
 * every chip on it is legible (ink on the stage's clear glass), sits 28 px or more from its ring, stays 16 px
 * inside the stage and touches nothing 12 px wide: no ring, no other chip, the caption, the rail, the logo, the
 * header link or the glass card; the opening frame of every stop carries at least one fixed label, so a stop
 * never starts on a picture with nothing to say about it; a label the closer beat tells is drawn together with
 * the gold chip wherever the same maths finds a side with room, and is only missing when no side has any; the
 * gold chip says the word for the answer just given, goes when Back takes that answer back, and comes back the
 * same after a reload mid-stop; the saved journey does not move while the camera moves; reduced motion runs no
 * animation at all; a phone gets the caption line, the plain push-in and no marks; and nothing errors. Every
 * screenshot waits for the page to come to rest — the card and every chip at full opacity, and no animation or
 * transition of theirs still running, or the check fails by name — and goes to work/review-shots/story-*.png.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import { createJourney, answer, scores } from '../../app/js/pathfinder.js';
import {
  frameSpot,
  pictureRect,
  covers,
  freeStrip,
  toldWord,
  stageWord,
  plainFrame,
  zoomLimit,
  chipPlace,
  keepOffRects,
  ringBox,
  seenSides,
  MARGIN,
  PAD,
  PUSH,
  MARK_LIMIT,
  CHIP_GAP,
  CHIP_CLEAR,
  STAGE_EDGE,
  RING,
  RESULT_LIMIT,
} from '../../app/js/journey/story.js';

const pw = await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const KEY = 'craftit.journey.v1';
const CHIP_MAX = 240; // the widest a chip may be, so a long label wraps instead of running across the picture
const GOLD = '#d9b13b';
const INK = '#0b1c2d';
const root = resolve('app');
const shots = resolve('work/review-shots');
const story = JSON.parse(await readFile('app/data/story.json', 'utf8'));
const bank = JSON.parse(await readFile('app/data/journey.json', 'utf8'));
const strands = JSON.parse(await readFile('app/data/strands.json', 'utf8'));

/** '#d9b13b' as the browser computes it. */
const css = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const INK_RGB = css(INK);
const GOLD_RGB = css(GOLD);

// Seat "10 to 49 people" (the business desk), scope regional: two questions per stop, and the strong second
// answer at Learning asks the one follow-up, so every stop is seen at arrive and closer and Learning at third.
const ROUTE = [
  ['learning', 'arrive', 'regular'],
  ['learning', 'closer', 'embedded'],
  ['learning', 'third', 'regular'],
  ['business', 'arrive', 'regular'],
  ['business', 'closer', 'regular'],
  ['legislation', 'arrive', 'regular'],
  ['legislation', 'closer', 'regular'],
  ['digital', 'arrive', 'regular'],
  ['digital', 'closer', 'regular'],
  ['heritage', 'arrive', 'regular'],
  ['heritage', 'closer', 'regular'],
  ['ethics', 'arrive', 'regular'],
  ['ethics', 'closer', 'regular'],
];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = createServer(async (q, s) => { try { let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/self-assessment-tool.html'; const f = resolve(root, '.' + decodeURIComponent(p)); if (!f.startsWith(root + '/')) throw Error(); s.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }); s.end(await readFile(f)); } catch { s.writeHead(404); s.end(); } });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '-', e.message.split('\n')[0]); } };
const watch = (page, errors) => { page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e)); };

/** Every detail a scene can put the camera on, by id. */
const detailsOf = (key) => {
  const map = new Map();
  const scene = story.scenes[key] || {};
  for (const list of [scene.arrive, scene.closer, scene.third]) for (const c of list || []) if (!map.has(c.id)) map.set(c.id, c);
  return map;
};

/** The stage-local geometry, camera, rings and chips of the beat on screen. */
const readBeat = (page) => page.evaluate(([edge]) => {
  const jr = document.querySelector('#journey');
  const sr = jr.querySelector('.jr-stage').getBoundingClientRect();
  const still = [...document.querySelectorAll('#stage-media picture.jr-still')].at(-1);
  const img = still?.querySelector('img') || null;
  const style = img && getComputedStyle(img);
  const parts = String(style?.translate || '0 0').trim().split(/\s+/).map(parseFloat);
  const scale = parseFloat(style?.scale);
  const mode = jr.dataset.mode;
  const layer = document.querySelector('.story-layer');
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return null;
    return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
  };
  const cards = mode === 'intro'
    ? [box(document.querySelector('#intro'))]
    : mode === 'results'
      ? [box(document.querySelector('.radar-glass')), box(document.querySelector('.result-focus'))]
      : [box(document.querySelector('#panel'))];
  // Everything the story paints over that a chip has no business sitting on.
  const blocks = [
    ['the caption', box(document.querySelector('.stage-caption'))],
    ['the rail', box(document.querySelector('.jr-rail'))],
    ['the logo', box(document.querySelector('.stage-header .brand'))],
    ...[...document.querySelectorAll('.stage-header > .quiet-link')].map((el) => ['the header link', box(el)]),
  ].filter(([, r]) => !!r);
  const marks = [...(layer?.querySelectorAll('.story-mark') || [])].map((m) => {
    const ring = m.querySelector('.story-ring').getBoundingClientRect();
    return {
      detail: m.dataset.detail,
      on: m.classList.contains('is-on'),
      colour: getComputedStyle(m).getPropertyValue('--mark').trim(),
      ring: { x: ring.left - sr.left, y: ring.top - sr.top, w: ring.width, h: ring.height },
      centre: { x: ring.left + ring.width / 2 - sr.left, y: ring.top + ring.height / 2 - sr.top },
      chips: [...m.querySelectorAll('.story-chip')].map((c) => {
        const r = c.getBoundingClientRect();
        const s = getComputedStyle(c);
        const label = c.querySelector('.story-label');
        const shape = c.querySelector('.story-shape');
        const sr2 = shape?.getBoundingClientRect();
        return {
          detail: m.dataset.detail,
          kind: c.dataset.kind,
          on: m.classList.contains('is-on'),
          label: label?.textContent || '',
          text: c.textContent,
          rect: { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height },
          colour: getComputedStyle(label).color,
          background: s.backgroundColor,
          blur: s.backdropFilter || s.webkitBackdropFilter || '',
          radius: s.borderTopLeftRadius,
          size: s.fontSize,
          padding: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`,
          edge: { w: s.borderLeftWidth, style: s.borderLeftStyle, colour: s.borderLeftColor },
          ring: { x: ring.left - sr.left, y: ring.top - sr.top, w: ring.width, h: ring.height },
          centre: { x: ring.left + ring.width / 2 - sr.left, y: ring.top + ring.height / 2 - sr.top },
          shape: sr2 ? { svg: !!shape.querySelector('svg'), colour: getComputedStyle(shape).color, w: sr2.width, h: sr2.height } : null,
          stems: m.querySelectorAll('.story-stem').length,
        };
      }),
    };
  });
  const z = (el) => (el ? getComputedStyle(el).zIndex : null);
  const lineEl = document.querySelector('.stage-caption .story-line');
  const sourceEl = document.querySelector('.stage-caption .story-source');
  const anchor = sourceEl?.querySelector('a') || null;
  // The stage's clear glass, the value the question card paints: the chip is meant to be made of the same stuff.
  const stageVars = getComputedStyle(document.querySelector('.jr') || document.documentElement);
  return {
    mode,
    scene: layer?.dataset.scene || '',
    beat: layer?.dataset.beat || '',
    detail: layer?.dataset.detail || '',
    stage: { w: sr.width, h: sr.height },
    cards: cards.filter(Boolean),
    blocks,
    edge,
    image: img ? { w: img.naturalWidth || 1600, h: img.naturalHeight || 900 } : { w: 1600, h: 900 },
    cam: { scale: Number.isFinite(scale) ? scale : 1, tx: Number.isFinite(parts[0]) ? parts[0] : 0, ty: Number.isFinite(parts[1]) ? parts[1] : 0 },
    marks,
    glass: { blur: (stageVars.getPropertyValue('--glass-blur') || '').trim() },
    line: lineEl?.textContent || '',
    lineShown: !!lineEl && lineEl.getBoundingClientRect().height > 0 && getComputedStyle(lineEl).display !== 'none',
    source: sourceEl
      ? {
          text: sourceEl.textContent,
          shown: sourceEl.getBoundingClientRect().height > 0 && getComputedStyle(sourceEl).display !== 'none',
          link: anchor
            ? {
                text: anchor.textContent,
                href: anchor.getAttribute('href'),
                target: anchor.getAttribute('target'),
                rel: anchor.getAttribute('rel'),
                clickable: getComputedStyle(anchor).pointerEvents !== 'none',
                cursor: getComputedStyle(anchor).cursor,
                rect: box(anchor),
              }
            : null,
        }
      : null,
    animations: img ? img.getAnimations().length : -1,
    stack: { media: z(jr.querySelector('.jr-media')), scrim: z(jr.querySelector('.jr-scrim')), layer: z(layer), card: z(document.querySelector('#panel')), sticker: z(jr.querySelector('.sticker-layer')), pointer: layer ? getComputedStyle(layer).pointerEvents : null, hidden: layer?.getAttribute('aria-hidden') || null },
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  };
}, [STAGE_EDGE]);

const settle = (page, scene, beat) => page.waitForFunction(([s, b]) => {
  const l = document.querySelector('.story-layer');
  return !!l && l.dataset.scene === s && l.dataset.beat === b && l.dataset.settled === '1';
}, [scene, beat], { timeout: 25000 });

/**
 * Wait until the page is at rest before a frame is photographed: the glass card, the caption, every mark, every
 * chip and the picture itself fully opaque, and no animation or transition still running on any of them. The
 * report's own art loops for ever, so the wait looks at what the frame is made of rather than at every animation
 * on the page. A beat that will not settle is a failure of this check, named — not a screenshot taken in the
 * middle of a fade.
 */
const atRest = async (page, name) => {
  const quiet = await page
    .waitForFunction(
      () => {
        const parts = [
          document.querySelector('#panel'),
          document.querySelector('.stage-caption'),
          ...document.querySelectorAll('.story-mark'),
          ...document.querySelectorAll('.story-chip'),
          ...document.querySelectorAll('#stage-media img'),
        ].filter(Boolean);
        if (!parts.every((el) => Number(getComputedStyle(el).opacity) === 1)) return false;
        return !document
          .getAnimations()
          .some(
            (a) =>
              (a.playState === 'running' || a.playState === 'pending') &&
              a.effect &&
              a.effect.target instanceof Element &&
              parts.some((el) => el === a.effect.target || el.contains(a.effect.target) || a.effect.target.contains(el)),
          );
      },
      null,
      { timeout: 15000 },
    )
    .then(() => true)
    .catch(() => false);
  assert.ok(quiet, `${name}: the page never came to rest — the card or a chip was still moving when the frame was taken`);
};

/** How big a chip carrying this label would be, measured with the page's own chip styles. */
const labelBox = (page, text) =>
  page.evaluate((t) => {
    const chip = document.createElement('span');
    const label = document.createElement('span');
    label.className = 'story-label';
    label.textContent = t;
    chip.className = 'story-chip is-seen';
    chip.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden';
    chip.append(label);
    const layer = document.querySelector('.story-layer') || document.body;
    layer.append(chip);
    const box = { w: chip.offsetWidth, h: chip.offsetHeight };
    chip.remove();
    return box;
  }, text);

const freeOf = (b) => freeStrip({ w: b.stage.w, h: b.stage.h }, b.cards, MARGIN);
const framed = (spot, free) => !!free && spot.x >= free.x + PAD && spot.x <= free.x + free.w - PAD && spot.y >= free.y + PAD && spot.y <= free.y + free.h - PAD;
const inStage = (r, b) => r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= b.stage.w + 0.5 && r.y + r.h <= b.stage.h + 0.5;
const hitsCard = (r, b) => b.cards.some((c) => r.x < c.x + c.w && c.x < r.x + r.w && r.y < c.y + c.h && c.y < r.y + r.h);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
/** How far apart two rectangles are; negative by the depth of their overlap. */
const clearOf = (a, b) =>
  Math.max(
    Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)),
    Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h)),
  );
/** From one point — a ring — to the nearest corner or edge of a rectangle. */
const gapFrom = (p, r) =>
  Math.hypot(
    Math.max(r.x - p.x, 0, p.x - (r.x + r.w)),
    Math.max(r.y - p.y, 0, p.y - (r.y + r.h)),
  );
const alphaOf = (rgba) => {
  const m = /rgba?\(([^)]+)\)/.exec(rgba || '');
  if (!m) return 1;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  return p.length > 3 ? p[3] : 1;
};
const chipsOn = (b) => b.marks.filter((m) => m.on).flatMap((m) => m.chips);

/** Answer the two context questions; the film is still on its opening frame. */
async function context(page, ids) {
  for (const id of ['sme', 'regional']) {
    const before = await page.locator('.jr-q-prompt').textContent();
    await page.click(`.jr-opt[data-id="${id}"]`);
    ids.push(id);
    await page.waitForFunction((t) => document.querySelector('.jr-q-prompt')?.textContent !== t, before, { timeout: 8000 });
  }
}

/** What the report's own scores say, in stop order: the words its chips may carry. */
function expectedReportLabels(ids) {
  let state = createJourney(bank);
  for (const id of ids) state = answer(bank, state, id);
  const marks = scores(bank, state);
  return strands.filter((s) => typeof marks[s.id] === 'number').map((s) => `${s.short} · ${stageWord(marks[s.id])}`);
}

/** What the caption has to say about this scene's photograph, and where its link goes. */
const expectSource = (spec) => {
  const s = spec?.source || {};
  const url = typeof s.url === 'string' ? s.url : '';
  const title = typeof s.title === 'string' ? s.title : '';
  if (url && title) return { text: `From: ${title} ↗`, href: url, target: '_blank', rel: 'noopener noreferrer' };
  return { text: String(s.by || ''), href: null };
};

/** What a `cursor` value is really asking for: the gesture the drawn glove names, or the plain cursor. */
const drawn = (value) => {
  const m = /url\("data:image\/svg\+xml,([^"]+)"\) (\d+) (\d+)/.exec(value || '');
  if (!m) return { gesture: null, as: value };
  const g = /data-gesture="([a-z]+)"/.exec(decodeURIComponent(m[1]));
  return { gesture: g ? g[1] : '(unnamed)', as: value };
};

/** The seen labels a beat is allowed to put on the picture. */
/** Which side of its ring a chip sits on, named the way the placement maths names it. */
const sideOf = (rect, centre) => {
  const dx = rect.x + rect.w / 2 - centre.x;
  const dy = rect.y + rect.h / 2 - centre.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'down' : 'up';
};

const labelsAt = (scene, beat) =>
  (story.scenes[scene]?.seen || []).filter((item) => !item.beat || item.beat === beat).map((item) => item.label);

const checkSource = (tag, scene, b) => {
  const want = expectSource(story.scenes[scene]);
  check(`${tag} ${scene}: the caption says where the photograph came from`, () => {
    assert.ok(b.source, 'no source line in the caption');
    assert.ok(b.source.shown, 'the source line is not shown');
    if (want.href) {
      assert.equal(b.source.text, want.text, 'the source line is not the article this picture came from');
      assert.ok(b.source.link, 'the source is not a link');
      assert.deepEqual(
        [b.source.link.href, b.source.link.target, b.source.link.rel],
        [want.href, want.target, want.rel],
        JSON.stringify(b.source.link),
      );
      assert.ok(b.source.link.clickable, 'the link sits in a layer that takes no clicks');
      assert.equal(drawn(b.source.link.cursor).gesture, 'point', `the source link is not the pointing hand: ${b.source.link.cursor}`);
      assert.ok(b.source.link.rect, 'the link has no box a visitor could click');
      assert.ok(!hitsCard(b.source.link.rect, b), 'the glass card sits on the link');
    } else {
      assert.equal(b.source.link, null, `${scene} has no url, yet the caption links one anyway`);
      assert.equal(b.source.text, want.text, 'the source does not say who this photograph is by');
    }
  });
};

/** The four rules the chips have to keep, in one place because they hold at every beat and on the report too. */
function checkChips(tag, b, chips) {
  check(`${tag}: every chip is legible, ink on the stage's clear glass`, () => {
    for (const c of chips) {
      assert.equal(c.text, c.label, `the chip says "${c.text}" beside its words`);
      assert.ok(c.rect.w <= CHIP_MAX + 0.51, `${c.label}: ${c.rect.w.toFixed(0)} px wide, past ${CHIP_MAX}`);
      assert.equal(c.colour, INK_RGB, `${c.label}: text is ${c.colour}, not the ink`);
      const a = alphaOf(c.background);
      assert.ok(a >= 0.85, `${c.label}: ${a.toFixed(2)} of background is not enough to read on`);
      assert.ok(/255[^0-9]*255[^0-9]*255/.test(c.background), `${c.label}: ${c.background} is not the caption's white`);
      assert.ok(/blur\(/.test(c.blur), `${c.label}: no blur behind it (${c.blur})`);
      assert.equal(c.blur, b.glass.blur, `${c.label}: ${c.blur} is not the stage's clear glass (${b.glass.blur})`);
      assert.deepEqual([c.size, c.radius, c.padding], ['13px', '8px', '6px 10px 6px 10px'], `${c.label}: ${c.size} / ${c.radius} / ${c.padding}`);
    }
  });
  check(`${tag}: no chip covers what it points at, or anything else`, () => {
    const rings = b.marks.filter((m) => m.on).map((m) => ({ name: `the ring of ${m.detail}`, rect: m.ring }));
    const blocked = rings.concat(
      b.cards.map((rect, i) => ({ name: `the glass card ${i + 1}`, rect })),
      b.blocks.map(([name, rect]) => ({ name: `the ${name.replace(/^the /, '')}`, rect })),
    );
    for (const c of chips) {
      for (const other of blocked.concat(chips.filter((x) => x !== c).map((x) => ({ name: 'another chip', rect: x.rect })))) {
        const gap = clearOf(c.rect, other.rect);
        assert.ok(gap >= CHIP_CLEAR - 0.51, `${c.label} comes within ${gap.toFixed(1)} px of ${other.name}`);
      }
      assert.ok(c.rect.x >= b.edge - 0.51 && c.rect.y >= b.edge - 0.51, `${c.label}: ${c.rect.x.toFixed(1)},${c.rect.y.toFixed(1)} is not ${b.edge} px inside the stage`);
      assert.ok(c.rect.x + c.rect.w <= b.stage.w - b.edge + 0.51, `${c.label}: ${c.rect.w.toFixed(0)} px wide ends ${c.rect.x.toFixed(0)} px in, past the ${b.edge} px margin`);
      assert.ok(c.rect.y + c.rect.h <= b.stage.h - b.edge + 0.51, `${c.label}: ${c.rect.h.toFixed(0)} px tall ends ${c.rect.y.toFixed(0)} px down, past the ${b.edge} px margin`);
    }
  });
  check(`${tag}: every chip keeps ${CHIP_GAP} px or more off its own ring`, () => {
    for (const c of chips) {
      const gap = gapFrom(c.centre, c.rect);
      assert.ok(gap >= CHIP_GAP - 0.51, `${c.label}: ${gap.toFixed(1)} px from the ring of ${c.detail}`);
    }
  });
  check(`${tag}: a told chip wears the stop's shape and gold, a seen chip wears neither`, () => {
    for (const c of chips) {
      const told = c.kind === 'told';
      const { w, style, colour } = c.edge;
      if (told) {
        assert.deepEqual([w, style, colour], ['3px', 'solid', GOLD_RGB], `${c.label}: gold edge is ${w} ${style} ${colour}`);
        assert.ok(c.shape?.svg, `${c.label}: no shape`);
        assert.deepEqual([c.shape.w, c.shape.h], [18, 18], `${c.label}: shape ${c.shape.w}x${c.shape.h}`);
      } else {
        assert.ok(parseFloat(w) === 0, `${c.label}: a seen chip with a ${w} left edge`);
        assert.equal(c.shape, null, `${c.label}: a seen chip wearing a shape`);
      }
      assert.ok(c.stems >= 1, `${c.label}: nothing joins it to its ring`);
    }
  });
}

async function walk(page, tag, shot) {
  const ids = [];
  await page.goto(base);
  await page.waitForSelector('#begin');
  await page.waitForFunction(() => document.querySelector('.story-layer')?.dataset.settled === '1', null, { timeout: 20000 });
  const intro = await readBeat(page);
  if (shot) { await atRest(page, `${tag}: the intro frame`); await page.screenshot({ path: `${shots}/story-intro.png` }); }
  check(`${tag}: the marks layer sits above the photograph and the scrim, below the glass card and the stickers`, () => {
    const s = intro.stack;
    assert.ok(
      Number(s.media) < Number(s.scrim) && Number(s.scrim) < Number(s.layer) && Number(s.layer) < Number(s.card),
      JSON.stringify(s),
    );
    assert.ok(Number(s.layer) < Number(s.sticker), `the story layer ${s.layer} is not below the sticker layer ${s.sticker}`);
    assert.deepEqual({ pointer: s.pointer, hidden: s.hidden }, { pointer: 'none', hidden: 'true' });
  });
  check(`${tag}: the caption carries the story's own line`, () => assert.equal(intro.line, story.scenes.intro.line));
  checkSource(tag, 'intro', intro);

  await page.click('#begin');
  await page.waitForSelector('.jr-opt[data-id="sme"]');
  await context(page, ids);

  const seen = new Map();
  const read = () => page.evaluate((k) => localStorage.getItem(k), KEY);
  let pending = null; // the journey in storage, read straight after the answer that moved the camera
  const save = async (id) => {
    ids.push(id);
    await page.click(`.jr-opt[data-id="${id}"]`);
    await page.waitForFunction(([k, n]) => { try { return JSON.parse(localStorage.getItem(k) || '[]').length === n; } catch { return false; } }, [KEY, ids.length], { timeout: 10000 });
    pending = await read();
  };
  const drawn = [];
  const plainCam = new Map(); // the one frame each plain scene is allowed to keep
  const sources = new Set(); // a scene says where its picture came from once, whatever the beat
  for (const [scene, beat, id] of ROUTE) {
    await settle(page, scene, beat);
    if (pending !== null) {
      const after = await read();
      check(`${tag} ${scene}/${beat}: the saved journey does not move while the camera moves`, () => assert.equal(after, pending));
    }
    const b = await readBeat(page);
    seen.set(`${scene}/${beat}`, b);
    const spec = story.scenes[scene];
    const marks = b.marks.filter((m) => m.on);
    const chips = chipsOn(b);
    const free = freeOf(b);
    const details = detailsOf(scene);
    if (shot) { await atRest(page, `${tag} ${scene}/${beat}`); await page.screenshot({ path: `${shots}/story-${scene}-${beat}.png` }); }
    drawn.push(`${scene}/${beat}: ${chips.length ? chips.map((c) => `${c.kind === 'told' ? 'told ' : ''}${c.detail} "${c.label}"`).join(' + ') : 'no marks'}`);
    if (!sources.has(scene)) {
      sources.add(scene);
      checkSource(tag, scene, b);
    }

    check(`${tag} ${scene}/${beat}: the photograph covers the stage, so no edge is left open`, () => {
      assert.ok(covers(pictureRect({ w: b.stage.w, h: b.stage.h }, b.cam), { w: b.stage.w, h: b.stage.h }), JSON.stringify({ cam: b.cam, stage: b.stage }));
      assert.ok(b.cam.scale >= 1 - 0.005, `scale ${b.cam.scale}`);
    });
    check(`${tag} ${scene}/${beat}: the picture is never zoomed past what its own photograph carries`, () => {
      const cap = zoomLimit(spec.maxScale);
      assert.ok(b.cam.scale <= cap + 0.005, `scale ${b.cam.scale} past this scene's ${cap}`);
      if (spec.plain) {
        assert.deepEqual(b.cam, plainFrame(spec.maxScale), 'a plain scene is the push-in on the middle and nothing else');
        assert.ok(Math.abs(b.cam.scale - spec.maxScale) < 0.005, `a plain scene sits at ${spec.maxScale}, not ${b.cam.scale}`);
        assert.ok(b.cam.tx === 0 && b.cam.ty === 0, `a plain scene translates towards nothing, and moved ${b.cam.tx}, ${b.cam.ty}`);
        const before = plainCam.get(scene);
        if (before) assert.deepEqual(b.cam, before, 'every beat of a plain scene is the same frame');
        else plainCam.set(scene, { ...b.cam });
      }
    });
    if (b.detail && !spec.plain) {
      check(`${tag} ${scene}/${beat}: the detail it rests on (${b.detail}) is inside the free area beside the card`, () => {
        const spot = frameSpot(details.get(b.detail).at, { w: b.stage.w, h: b.stage.h }, b.image, b.cam);
        assert.ok(framed(spot, free), JSON.stringify({ spot, free }));
      });
    } else {
      console.log(`       ${tag} ${scene}/${beat}: ${spec.plain ? 'a plain scene, pushed in on the middle' : 'nothing to frame'}, scale ${b.cam.scale.toFixed(2)}`);
    }
    check(`${tag} ${scene}/${beat}: no more than ${MARK_LIMIT} marks`, () => {
      assert.ok(marks.length <= MARK_LIMIT, JSON.stringify(marks.map((m) => m.detail)));
      assert.ok(chips.length <= MARK_LIMIT, JSON.stringify(chips.map((c) => c.label)));
    });
    check(`${tag} ${scene}/${beat}: every ring is inside the stage and clear of the card`, () => {
      for (const m of marks) {
        assert.ok(inStage(m.ring, b), `outside the stage: ${JSON.stringify(m.ring)}`);
        assert.ok(!hitsCard(m.ring, b), `over the card: ${JSON.stringify(m.ring)}`);
        assert.deepEqual([m.ring.w, m.ring.h], [RING, RING], `${m.detail}: a ${m.ring.w}x${m.ring.h} ring, not ${RING}`);
      }
    });
    check(`${tag} ${scene}/${beat}: each ring sits on the spot the frame maths gives its detail`, () => {
      for (const m of marks) {
        const d = details.get(m.detail);
        assert.ok(d, `unknown detail ${m.detail}`);
        const spot = frameSpot(d.at, { w: b.stage.w, h: b.stage.h }, b.image, b.cam);
        assert.ok(dist(spot, m.centre) <= 3, `${m.detail}: ring ${JSON.stringify(m.centre)}, maths ${JSON.stringify(spot)}`);
      }
    });
    checkChips(`${tag} ${scene}/${beat}`, b, chips);
    const offPeople = keepOffRects(spec, { w: b.stage.w, h: b.stage.h }, b.image, b.cam);
    check(`${tag} ${scene}/${beat}: a fixed label covers none of the people the photograph shows`, () => {
      for (const c of chips.filter((x) => x.kind === 'seen')) {
        const on = offPeople.find((r) => clearOf(c.rect, r) < CHIP_CLEAR);
        assert.ok(!on, `"${c.label}" at ${JSON.stringify(c.rect)} sits on a person`);
      }
    });
    const words = chips.filter((c) => c.kind === 'seen').map((c) => c.label);
    check(`${tag} ${scene}/${beat}: every seen label is one this beat tells`, () => {
      const allowed = labelsAt(scene, beat);
      for (const label of words) assert.ok(allowed.includes(label), `"${label}" is not a label of the ${beat} beat`);
      assert.equal(new Set(words).size, words.length, 'the same sentence drawn twice over one picture');
    });
    if (beat === 'arrive') {
      check(`${tag} ${scene}/arrive: the stop opens with a label on the picture`, () =>
        assert.ok(words.length > 0, `the opening frame carries ${JSON.stringify(chips.map((c) => c.label))}, no fixed label`),
      );
    }
    const atStop = ROUTE.filter((r) => r[0] === scene);
    const index = atStop.findIndex((r) => r[1] === beat);
    if (index > 0) {
      const word = toldWord(atStop[index - 1][2]);
      check(`${tag} ${scene}/${beat}: the told mark says "${word}"`, () => {
        const told = chips.filter((c) => c.kind === 'told');
        if (!b.detail) return assert.deepEqual(told.map((c) => c.label), []);
        assert.deepEqual(told.map((c) => [c.label, c.colour, c.detail]), [[word, INK_RGB, b.detail]], JSON.stringify(chips));
        assert.equal(marks.find((m) => m.detail === b.detail)?.colour, GOLD, 'the ring of the told mark is not gold');
      });
    } else {
      check(`${tag} ${scene}/${beat}: nothing has been told at this stop yet, so no gold mark`, () => {
        assert.deepEqual(chips.filter((c) => c.kind === 'told').map((c) => c.label), []);
        assert.deepEqual(marks.filter((m) => m.colour === GOLD).map((m) => m.detail), []);
      });
    }
    const shared = marks.filter((m) => m.chips.length > 1);
    if (shared.length) {
      check(`${tag} ${scene}/${beat}: the two chips of one ring sit on opposite sides of it`, () => {
        for (const m of shared) {
          const [a, c] = m.chips;
          const dx = Math.sign(a.rect.x + a.rect.w / 2 - m.centre.x);
          const dc = Math.sign(c.rect.x + c.rect.w / 2 - m.centre.x);
          const dy = Math.sign(a.rect.y + a.rect.h / 2 - m.centre.y);
          const dcy = Math.sign(c.rect.y + c.rect.h / 2 - m.centre.y);
          assert.notDeepEqual([dx, dy], [dc, dcy], `${m.detail}: both chips on the same side`);
          assert.deepEqual([a.kind, c.kind].sort(), ['seen', 'told'], `${m.detail}: two chips that are not the told and the seen`);
        }
      });
    }
    if (beat === 'closer') {
      const told = chips.find((c) => c.kind === 'told');
      const toldMark = told && marks.find((m) => m.detail === told.detail);
      const gold = told && toldMark ? sideOf(told.rect, toldMark.centre) : null;
      const base = [
        ...b.cards,
        ...b.blocks.map(([, r]) => r),
        ...b.marks.map((m) => ringBox(m.centre)),
        ...keepOffRects(spec, { w: b.stage.w, h: b.stage.h }, b.image, b.cam),
      ];
      // A label of this beat whose ring is on screen but which was not drawn has to earn its absence: the same
      // maths the page runs, over the same things in the way, must find no room on any side.
      for (const item of (spec.seen || []).filter((s) => !s.beat || s.beat === beat)) {
        if (chips.some((c) => c.kind === 'seen' && c.label === item.label)) continue;
        const mark = marks.find((m) => m.detail === item.spot);
        if (!mark) continue;
        const shares = told && told.detail === item.spot;
        const box = await labelBox(page, item.label);
        const avoid = base.concat(shares && told ? [told.rect] : []);
        let room = null;
        let where = '';
        for (const side of seenSides(shares ? gold : null)) {
          room = chipPlace({ spot: mark.centre, box, free: freeOf(b), stage: { w: b.stage.w, h: b.stage.h }, avoid, side });
          if (room) {
            where = `${room.side}/${room.dir}`;
            break;
          }
        }
        const why = room ? `it fits on the ${where} of the ring at ${JSON.stringify(mark.centre)}` : 'no side has room';
        check(`${tag} ${scene}/closer: the label "${item.label}" is dropped only with no room on any side`, () =>
          assert.equal(room, null, `${item.label}: ${why}`),
        );
      }
    }
    if (shot && scene === 'business' && beat === 'closer') {
      const was = seen.get('business/arrive');
      await page.click('[data-back]');
      ids.pop();
      await settle(page, 'business', 'arrive');
      const back = await readBeat(page);
      check(`${tag}: Back takes the answer out of the picture too (no gold chip left)`, () => assert.deepEqual(chipsOn(back).filter((c) => c.kind === 'told').map((c) => c.label), []));
      check(`${tag}: Back returns the camera to the frame of the question now shown`, () => {
        assert.equal(back.detail, was.detail);
        assert.ok(Math.abs(back.cam.scale - was.cam.scale) < 0.005 && dist({ x: was.cam.tx, y: was.cam.ty }, { x: back.cam.tx, y: back.cam.ty }) < 2, JSON.stringify({ back: back.cam, was: was.cam }));
      });
      await save('regular');
      await settle(page, 'business', 'closer');
      const backAgain = await readBeat(page);
      check(`${tag}: answering again brings the gold chip back`, () => assert.deepEqual(chipsOn(backAgain).filter((c) => c.kind === 'told').map((c) => c.label), ['Regularly']));
      checkChips(`${tag} ${scene}/closer again`, backAgain, chipsOn(backAgain));
    }

    if (shot && scene === 'heritage' && beat === 'closer') {
      const marks0 = chipsOn(b).map((c) => ({ detail: c.detail, label: c.label }));
      const cam0 = { ...b.cam };
      await page.reload();
      await settle(page, 'heritage', 'closer');
      const again = await readBeat(page);
      check(`${tag}: a reload in the middle of a stop brings back the same marks`, () => assert.deepEqual(chipsOn(again).map((c) => ({ detail: c.detail, label: c.label })), marks0));
      check(`${tag}: and the same frame`, () => assert.ok(Math.abs(again.cam.scale - cam0.scale) < 0.005 && Math.abs(again.cam.tx - cam0.tx) < 2 && Math.abs(again.cam.ty - cam0.ty) < 2, JSON.stringify({ again: again.cam, was: cam0 })));
    }
    await save(id);
  }
  if (shot) console.log(`       ${tag} marks drawn: ${drawn.join(' | ')}`);

  await page.waitForFunction(() => document.body.classList.contains('has-report'), null, { timeout: 10000 });
  await settle(page, 'results', 'arrive');
  const onReport = await read();
  check(`${tag}: the report's own camera does not move the saved journey either`, () => assert.equal(onReport, pending));
  check(`${tag}: the journey in storage is exactly the answers given`, () => assert.equal(onReport, JSON.stringify(ids)));
  if (shot) await atRest(page, `${tag}: the report`);
  const r = await readBeat(page);
  if (shot) await page.screenshot({ path: `${shots}/story-results.png` });
  check(`${tag}: the report opens on the wide frame again, still covering the stage`, () => {
    assert.ok(Math.abs(r.cam.scale - 1) < 0.005, `scale ${r.cam.scale}`);
    assert.ok(r.cam.scale <= zoomLimit(story.scenes.results.maxScale) + 0.005, `scale ${r.cam.scale}`);
    assert.ok(covers(pictureRect({ w: r.stage.w, h: r.stage.h }, r.cam), { w: r.stage.w, h: r.stage.h }), JSON.stringify(r.cam));
  });
  const rmarks = r.marks.filter((m) => m.on);
  const rchips = chipsOn(r);
  check(`${tag}: the report keeps the source line off the page`, () => assert.ok(!r.source || !r.source.shown, 'a source line in the report'));
  console.log(`       ${tag} results: ${rchips.length} chip(s)${rchips.length ? ': ' + rchips.map((c) => c.label).join(' / ') : ' (fewer than three of the six spots fit beside the report)'}`);
  check(`${tag}: the report shows at most ${RESULT_LIMIT} marks, inside the stage and clear of its cards`, () => {
    assert.ok(rmarks.length <= RESULT_LIMIT, JSON.stringify(rmarks.map((m) => m.detail)));
    for (const m of rmarks) {
      assert.ok(inStage(m.ring, r), JSON.stringify(m.ring));
      assert.ok(!hitsCard(m.ring, r), JSON.stringify(m.ring));
      assert.equal(m.colour, GOLD, JSON.stringify({ detail: m.detail, colour: m.colour }));
    }
  });
  checkChips(`${tag} results`, r, rchips);
  if (rchips.length) {
    check(`${tag}: each report chip names its stop and stage at its spot`, () => {
      const wanted = expectedReportLabels(ids);
      let last = -1;
      rmarks.forEach((m, i) => {
        const spot = frameSpot(story.scenes.results.toldSpots[i], { w: r.stage.w, h: r.stage.h }, r.image, { scale: 1, tx: 0, ty: 0 });
        assert.ok(dist(spot, m.centre) <= 3, `${m.detail}: ${JSON.stringify({ spot, ring: m.centre })}`);
        for (const c of m.chips) {
          assert.equal(c.kind, 'told', `${c.label}: a report chip that was not told`);
          const at = wanted.indexOf(c.label);
          assert.ok(at > last, `${c.label} is not a stop answer in report order (${wanted.join(' / ')})`);
          last = at;
        }
      });
    });
  }
  const stops = await page.evaluate(() => document.querySelectorAll('.report-stop').length);
  check(`${tag}: the route still ends at the report, with all six stops`, () => assert.equal(stops, bank.stops.length));
}

try {
  for (const [w, h] of [[1440, 900], [1920, 1080]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    watch(page, errors);
    await walk(page, `${w}`, w === 1440);
    check(`${w}: no page or console errors`, () => assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []));
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    watch(page, errors);
    const ids = [];
    await page.goto(base);
    await page.waitForSelector('#begin');
    await page.click('#begin');
    await page.waitForSelector('.jr-opt[data-id="sme"]');
    await context(page, ids);
    await settle(page, 'learning', 'arrive');
    const b = await readBeat(page);
    check('reduced motion: the picture runs no animation at all', () => assert.equal(b.animations, 0));
    check('reduced motion: the picture is the one shown before the story existed', () => assert.deepEqual(b.cam, { scale: 1, tx: 0, ty: 0 }));
    check('reduced motion: the marks sit on the un-zoomed spots', () => {
      const details = detailsOf('learning');
      for (const m of b.marks.filter((x) => x.on)) {
        const spot = frameSpot(details.get(m.detail).at, { w: b.stage.w, h: b.stage.h }, b.image, { scale: 1, tx: 0, ty: 0 });
        assert.ok(dist(spot, m.centre) <= 3, `${m.detail}: ${JSON.stringify({ spot, ring: m.centre })}`);
      }
    });
    checkChips('reduced motion', b, chipsOn(b));
    checkSource('reduced motion', 'learning', b);
    check('reduced motion: the photograph still covers the stage', () => assert.ok(covers(pictureRect({ w: b.stage.w, h: b.stage.h }, b.cam), { w: b.stage.w, h: b.stage.h })));
    check('reduced motion: no page or console errors', () => assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []));
    await atRest(page, 'reduced motion');
    await page.screenshot({ path: `${shots}/story-reduced-motion.png` });
    await page.close();
  }

  {
    // CF-C004 against CF-R002: the story paints under the stickers, and its source link is a control, so a click
    // on it opens the article instead of dropping a shape.
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    watch(page, errors);
    const ids = [];
    await page.goto(base);
    await page.waitForSelector('#begin');
    await page.click('#begin');
    await page.waitForSelector('.jr-opt[data-id="sme"]');
    await context(page, ids);
    const answer = async (id) => {
      ids.push(id);
      await page.click(`.jr-opt[data-id="${id}"]`);
      await page.waitForFunction(([k, n]) => { try { return JSON.parse(localStorage.getItem(k) || '[]').length === n; } catch { return false; } }, [KEY, ids.length], { timeout: 10000 });
    };
    for (const [scene, beat, id] of ROUTE.slice(0, 4)) {
      await settle(page, scene, beat);
      await answer(id);
    }
    await settle(page, 'business', 'closer');
    await page.waitForTimeout(400);
    const bare = await readBeat(page);
    const shape = (b) => ({
      cam: { ...b.cam },
      marks: b.marks.map((m) => ({ detail: m.detail, on: m.on, centre: m.centre, chips: m.chips.map((c) => `${c.kind}:${c.label}`) })),
    });
    const stickerCount = async () => page.evaluate(() => document.querySelectorAll('.sticker-layer .jr-sticker').length);
    const journey = async () => page.evaluate((k) => localStorage.getItem(k) || '[]', KEY);
    const noneYet = await stickerCount();
    check('stickers: the walk starts with nothing on the stage', () => assert.deepEqual([noneYet, bare.scene, bare.beat], [0, 'business', 'closer']));
    const box = await page.evaluate(() => {
      const r = document.querySelector('.jr-stage').getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    for (const [fx, fy] of [[0.08, 0.3], [0.3, 0.14], [0.06, 0.62], [0.34, 0.55]]) {
      await page.mouse.click(Math.round(box.x + box.w * fx), Math.round(box.y + box.h * fy));
      await page.waitForTimeout(650); // the hand takes its shape back up after 450 ms; a click before that drops nothing
    }
    const dropped = await stickerCount();
    check('stickers: four clicks on the photograph put four shapes on the stage', () => assert.equal(dropped, 4, `only ${dropped}`));
    const withStickers = await readBeat(page);
    check('stickers: the marks and the camera are the same with shapes on the stage', () =>
      assert.deepEqual(shape(withStickers), shape(bare), JSON.stringify({ now: shape(withStickers).cam })));
    check('stickers: the story layer sits under the glass card and the sticker layer', () => {
      const s = withStickers.stack;
      assert.ok(Number(s.layer) < Number(s.card) && Number(s.card) < Number(s.sticker), JSON.stringify(s));
    });
    await page.reload();
    await settle(page, 'business', 'closer');
    await page.waitForTimeout(400);
    const after = await readBeat(page);
    const kept = await stickerCount();
    check('stickers: a reload leaves the story where it was and no shape on the stage', () => {
      assert.equal(kept, 0, `${kept} shapes were on the stage after the reload`);
      assert.deepEqual(shape(after), shape(bare), 'the story is on the same beat');
    });
    await atRest(page, 'stickers: business/closer after a reload, which leaves no shapes');
    await page.screenshot({ path: `${shots}/story-with-stickers.png` });
    const want = expectSource(story.scenes.business);
    const before = await stickerCount();
    const opening = page.waitForEvent('popup', { timeout: 8000 });
    await page.click('.stage-caption .story-source a');
    const tab = await opening;
    const tabUrl = tab.url();
    await tab.close();
    await page.waitForTimeout(300);
    const afterClick = await stickerCount();
    const said = await journey();
    check('stickers: the source link opens the article it names, in a new tab', () => {
      assert.equal(after.source.link.href, want.href, 'the link does not name the article of this photograph');
      assert.deepEqual([after.source.link.target, after.source.link.rel], ['_blank', 'noopener noreferrer'], JSON.stringify(after.source.link));
      assert.equal(tabUrl, want.href, `the tab opened at ${tabUrl}`);
    });
    check('stickers: a click on the source link drops no shape', () => assert.equal(afterClick, before, `${before} -> ${afterClick}`));
    check('stickers: and it answers nothing either', () => assert.equal(said, JSON.stringify(ids)));
    check('stickers: no page or console errors', () => assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []));
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    watch(page, errors);
    const ids = [];
    await page.goto(base);
    await page.waitForSelector('#begin');
    await page.click('#begin');
    await page.waitForSelector('.jr-opt[data-id="sme"]');
    await context(page, ids);
    await settle(page, 'learning', 'arrive');
    await atRest(page, 'phone 390: the learning frame');
    const b = await readBeat(page);
    await page.screenshot({ path: `${shots}/story-390.png` });
    check('phone 390: no marks on the stage', () => assert.equal(b.marks.length, 0));
    check('phone 390: the story line is shown under the caption', () => assert.deepEqual([b.lineShown, b.line], [true, story.scenes.learning.line]));
    check('phone 390: the source line is kept for the wider page', () => assert.equal(b.source?.shown, false));
    check('phone 390: the camera only pushes in plainly', () => assert.ok(Math.abs(b.cam.scale - PUSH) < 0.01, `scale ${b.cam.scale}`));
    check('phone 390: nothing overflows sideways', () => assert.ok(b.overflow <= 0, `${b.overflow}px`));
    check('phone 390: no page or console errors', () => assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []));
    await page.close();
  }

  {
    // CF-R019 / FB-9: a story label that is on screen while the camera travels must sit on the box it names, not
    // on where that box used to be. Every beat transition of every stop is recorded frame by frame while the camera
    // moves; at each sample any mark still visible is measured against the spot its detail occupies under the
    // camera of that very frame. A label with no room is taken away before the move, so it is never left floating.
    const PAN_TOL = 6; // px a ring centre may sit off its live spot mid-move, past the 3 px the at-rest check allows
    const PAN_VISIBLE = 0.35; // layer x mark opacity at or above which a label counts as on screen
    const camSame = (a, b) => Math.abs(a.scale - b.scale) < 0.001 && Math.abs(a.tx - b.tx) < 0.5 && Math.abs(a.ty - b.ty) < 0.5;
    const FOLLOWUP = { learning: 'learning.proof', business: 'business.proof', legislation: 'legislation.proof', digital: 'digital.datashare', heritage: 'heritage.proof', ethics: 'ethics.mover' };

    // An in-page recorder: it samples the live camera and every mark's ring centre each animation frame, and stops
    // once the camera has moved (settled flips away and back) and the beat has come to rest.
    const armRecorder = () => {
      const sr = document.querySelector('#journey .jr-stage').getBoundingClientRect();
      const layer = document.querySelector('.story-layer');
      const still = [...document.querySelectorAll('#stage-media picture.jr-still')].at(-1);
      const img = still && still.querySelector('img');
      const cam = () => {
        const cs = getComputedStyle(img);
        const p = String(cs.translate || '0 0').trim().split(/\s+/).map(parseFloat);
        return { scale: parseFloat(cs.scale) || 1, tx: p[0] || 0, ty: p[1] || 0 };
      };
      const frames = [];
      let sawMove = false;
      window.__panP = new Promise((resolve) => {
        const finish = () =>
          resolve({
            stage: { w: sr.width, h: sr.height },
            image: { w: (img && img.naturalWidth) || 1600, h: (img && img.naturalHeight) || 900 },
            frames,
          });
        const tick = () => {
          const c = cam();
          const layerOp = layer ? Number(getComputedStyle(layer).opacity) : 0;
          const marks = layer
            ? [...layer.querySelectorAll('.story-mark')].map((m) => {
                const ring = m.querySelector('.story-ring').getBoundingClientRect();
                return {
                  detail: m.dataset.detail,
                  op: layerOp * Number(getComputedStyle(m).opacity),
                  centre: { x: ring.left + ring.width / 2 - sr.left, y: ring.top + ring.height / 2 - sr.top },
                };
              })
            : [];
          const settled = layer ? layer.dataset.settled : '1';
          frames.push({ beat: (layer && layer.dataset.beat) || '', settled, cam: c, marks });
          if (settled === '0') sawMove = true;
          if (sawMove && settled === '1' && frames.length > 6) return finish();
          if (frames.length > 500) return finish();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    };

    const evalPan = (tag, scene, step, res) => {
      const { stage, image, frames } = res;
      const details = detailsOf(scene);
      const first = frames[0] && frames[0].cam;
      const last = frames[frames.length - 1] && frames[frames.length - 1].cam;
      const moved = !!first && !!last && !camSame(first, last);
      const during = frames.filter((f) => f.settled === '0').length;
      let maxDetach = 0;
      let worst = null;
      let visible = 0;
      for (const f of frames) {
        for (const m of f.marks) {
          if (!(m.op >= PAN_VISIBLE)) continue; // hidden: it is not on screen, so it may be anywhere
          const d0 = details.get(m.detail);
          if (!d0) continue;
          visible++;
          const spot = frameSpot(d0.at, stage, image, f.cam);
          const dd = dist(spot, m.centre);
          if (dd > maxDetach) {
            maxDetach = dd;
            worst = { detail: m.detail, beat: f.beat, cam: f.cam, centre: m.centre, spot };
          }
        }
      }
      check(`${tag} ${scene}: a label on screen during the ${step} move sits on the box it names`, () => {
        assert.ok(
          maxDetach <= PAN_TOL,
          worst
            ? `${worst.detail} at ${worst.beat}: ring ${JSON.stringify(worst.centre)} is ${maxDetach.toFixed(1)}px off its live spot ${JSON.stringify(worst.spot)} under cam ${JSON.stringify(worst.cam)} (${visible} visible samples)`
            : 'no visible label during the move',
        );
      });
      if (moved) {
        check(`${tag} ${scene}: the ${step} move was sampled mid-pan (${during} frames while the camera travelled)`, () =>
          assert.ok(during >= 5, `only ${during} frames sampled during the move (${frames.length} total)`),
        );
      }
      return { moved, during, maxDetach, visible, frames: frames.length };
    };

    const panAdjoin = async (page, tag, embed) => {
      await page.goto(`${base}/${embed ? '?review=1&embed=1' : '?review=1'}`);
      await page.waitForFunction(() => !!window.craftitReview, null, { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);
      for (const [scene, , arriveId] of ROUTE.filter((r) => r[1] === 'arrive')) {
        const firstId = await page.evaluate((s) => {
          const b = window.craftitReview.bank;
          return (b.scenarios.find((x) => x.id.startsWith(`${s}.`) && x.kind !== 'followup') || {}).id;
        }, scene);
        await page.evaluate(([id]) => window.craftitReview.show(id, 'regional'), [firstId]);
        await page.waitForSelector('.jr-q-prompt', { state: 'visible', timeout: 30000 });
        await settle(page, scene, 'arrive');
        // arrive -> closer: a real answer click pans the camera within the same photograph.
        await page.evaluate(armRecorder);
        const opt = page.locator(`.jr-opt[data-id="${arriveId}"]`);
        if (await opt.count()) await opt.first().click();
        else await page.locator('.jr-opt:not([data-id="unsure"])').first().click();
        evalPan(tag, scene, 'arrive->closer', await page.evaluate(() => window.__panP));
        await settle(page, scene, 'closer');
        // closer -> third: force this stop's follow-up, which the camera travels to.
        await page.evaluate(armRecorder);
        await page.evaluate(([id]) => window.craftitReview.show(id, 'regional'), [FOLLOWUP[scene]]);
        const third = await page.evaluate(() => window.__panP);
        if (third.frames.some((f) => f.beat === 'third')) evalPan(tag, scene, 'closer->third', third);
        else console.log(`       ${tag} ${scene}: no third beat on this route, nothing to sample`);
      }
    };

    for (const [tag, w, h, opt] of [
      ['1440x900', 1440, 900, {}],
      ['1280x800', 1280, 800, {}],
      ['390x844', 390, 844, {}],
      ['360x740', 360, 740, {}],
      ['1440x900 embed', 1440, 900, { embed: true }],
      ['1440x900 reduced', 1440, 900, { reduced: true }],
    ]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, ...(opt.reduced ? { reducedMotion: 'reduce' } : {}) });
      const errors = [];
      watch(page, errors);
      await panAdjoin(page, tag, !!opt.embed);
      check(`${tag}: the label-adjoin-the-box walk raised no page or console errors`, () => assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []));
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `STORY CHECK FAIL (${failed})` : 'STORY CHECK PASS');
process.exitCode = failed ? 1 : 0;
