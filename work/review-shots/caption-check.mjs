/** Run from the repo root: node work/review-shots/caption-check.mjs
 *  ONLY=business,390x844 node work/review-shots/caption-check.mjs   (walk part of the matrix while the tile is moved)
 *  ALPHA=0.66 node work/review-shots/caption-check.mjs              (measure the matrix with another tile alpha)
 *
 * The stage caption is smoked glass with white type (CF-C009). The owner's complaint was that the tile was hard to
 * read on dark photographs — navy ink on see-through glass over a dark picture — so this check asks the same question
 * the other way round: can the white type, down to its smallest line, stand on the brightest place that can appear
 * behind it?
 *
 * For the screen the journey opens on, the network question and each of the six stops — at 1440x900, 1280x720,
 * 1920x1080, 1000x570 and 390x844, at every beat the camera comes to rest on — the caption's own text is hidden and
 * its box is screenshotted (the photograph, the tile and the backdrop filter it paints, exactly as they land), blurred
 * 3px like contrast-check.mjs does, and read for its MAXIMUM luminance, clear of the rounded corners. White against
 * that has to reach 4.5:1, and the worst frame of the lot is printed per scene. `ALPHA=<a>` paints the tile at that
 * alpha instead of the one in the stylesheet and prints the ratio on every line, so the value is chosen by running
 * this and not by trusting the mock-up: the lowest alpha that passes everywhere, plus 0.03.
 *
 * It also asserts, per size and scene, that every text in the tile computes to white at alpha 1, carries no white
 * bloom and is claimed by no rule of the halo's list; that the tile paints the smoked surface and that nothing of the
 * page's `--glass` still reaches it (the vendor form of the filter is read in the stylesheet, since Chrome's CSSOM
 * folds it into the canonical name); that the source link is underlined in its own colour, turns the project's sky
 * blue on hover and on the keyboard, and draws a ring that stands off the tile under it by 3:1; that the story chips
 * still read as they did (navy on the page's clear glass — only the caption moved); that the tile's box is the
 * same as it was while it was clear glass — the check paints the base surface back over the caption with the
 * stylesheet's own variables and compares the two boxes, so nothing is hard-coded and no second checkout is needed;
 * and that the tile's box and the question card's box do not intersect anywhere they are both painted, since a
 * caption the card covers is a caption nobody can read. The gap, or the overlap, is printed on every frame line.
 * For the box to be the photograph and the tile alone, every other piece of stage UI that could sit over it at a short
 * size is put out of the frame while the pixels are read; the override comes off again before the next thing is
 * looked at.
 *
 * Nothing is slept: each step waits on the page's own state — the review hook, the rendered question, the story
 * layer's `settled` flag and its `beat`, the decoded picture, `document.fonts.ready`, `document.getAnimations()` for
 * the tile and the photograph, and `document.activeElement` for the keyboard. Nine frames for the lead go to
 * work/review-shots at device scale 2 — `caption-<stop>.png` for the six stops, `caption-network.png` and
 * `caption-390.png` — each the tile with some of its photograph around it. Ends CAPTION CHECK PASS, or
 * CAPTION CHECK FAIL (n) with a non-zero exit code.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

let pw;
for (const p of [process.env.PLAYWRIGHT_MODULE, 'playwright', '/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'].filter(Boolean)) {
  try {
    pw = await import(p.startsWith('/') ? pathToFileURL(p) : p);
    break;
  } catch {
    /* try the next location */
  }
}
if (!pw) throw Error('Set PLAYWRIGHT_MODULE to an installed Playwright module.');

const NEED = 4.5; // white small text against the brightest place behind the tile
const RING_NEED = 3; // WCAG non-text contrast, for the focus ring on the tile
const CORNERS = 3; // px clear of the rounded corner, on top of the radius, for the reading area
const SIZES = [[1440, 900], [1280, 720], [1920, 1080], [1000, 570], [390, 844]];
const STOPS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'];
const SCENES = ['intro', 'network', ...STOPS];
const SKY = '#8ec5ea'; // var(--sky): what the link turns on hover and on the keyboard
const cssOf = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const WHITE_RGB = 'rgb(255, 255, 255)';
const SKY_RGB = cssOf(SKY);
const INK_RGB = 'rgb(11, 28, 45)'; // var(--ink), still the colour of the story chips
const CHIP_GLASS = 'rgba(255, 255, 255, 0.88)'; // the chip's own backing, untouched by this change

const root = resolve('app');
const shots = resolve('work/review-shots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = createServer(async (req, res) => {
  try {
    let path = new URL(req.url, 'http://x').pathname;
    if (path === '/') path = '/self-assessment-tool.html';
    const file = resolve(root, '.' + decodeURIComponent(path));
    if (!file.startsWith(root + '/')) throw Error();
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

/** Which scenes have a page to point at: read from the story's own data, so a scene that names no source is not
 *  asked for a link and a scene that does is not allowed to lose one. */
const story = JSON.parse(await readFile(resolve(root, 'data/story.json'), 'utf8'));
const wantsLink = (scene) => !!story.scenes[sceneName(scene)]?.source?.url;

const srgb = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const lumOf = (r, g, b) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
const against = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
/** 'rgba(11, 28, 45, 0.6)' as numbers; null for anything else. */
const rgbOf = (css) => {
  const m = /rgba?\(([^)]*)\)/.exec(css || '');
  if (!m) return null;
  const parts = m[1].trim().split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  return parts;
};
/** Compare the three colour channels only: the alpha of a surface is what a line is about, never its hue. */
const sameRgb = (a, b) => Array.isArray(a) && a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= 2);

/** Two boxes in viewport pixels: the rectangle they share, if any, and how far apart they stand where they do not
 *  overlap — below, if one is under the other; beside, if they are side by side. */
const cross = (a, b) => {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? [w, h] : null;
};
const clearance = (a, b) => Math.max(b[1] - (a[1] + a[3]), b[0] - (a[0] + a[2]));
const fmtBox = (b) => `[${b.map((v) => v.toFixed(1)).join(', ')}]`;

const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map((s) => s.trim()) : null;
/** ONLY names the part of the matrix to walk: every word has to appear in the line, so ONLY=business,390x844 is one
 *  scene at one size. The frames for the lead are written whatever the walk. */
const keep = (label) => !ONLY || ONLY.every((w) => label.includes(w));
/* The tile's alpha comes from the stylesheet, not from a number remembered here. ALPHA=<a> overrides it for a run
   that is looking for the lowest one that reaches 4.5:1 everywhere. */
const css = await readFile(resolve(root, 'css/style.css'), 'utf8');
const declared = /--caption-glass:\s*rgba\(11,\s*28,\s*45,\s*([\d.]+)\)/.exec(css);
if (!declared && !process.env.ALPHA) throw Error('The stylesheet declares no --caption-glass navy alpha to measure against.');
const alpha = process.env.ALPHA ? Number(process.env.ALPHA) : Number(declared[1]);

/** The caption's surface painted back the way the page paints every other glass tile: the base of CF-C009, taken
 *  from the stylesheet's own variables so that no measurement and no earlier checkout has to be remembered here. */
const BASE_SURFACE = `#stage-caption.stage-caption{
  background:var(--glass)!important;
  backdrop-filter:var(--glass-blur)!important;
  -webkit-backdrop-filter:var(--glass-blur)!important;
  border:1px solid var(--glass-edge)!important;
  box-shadow:var(--glass-shadow)!important;
  color:var(--ink)!important;
  text-shadow:var(--halo)!important}
#stage-caption.stage-caption>span{color:var(--ink)!important}`;

/** Only the tile's alpha moves, when a run is measuring the matrix at another one. */
const ALPHA_SURFACE = () => `#stage-caption.stage-caption{background:rgba(11, 28, 45, ${alpha})!important}`;

/** The crop has to be the photograph and the tile alone, and at a short size the question card or the rail can sit
 *  over the caption: everything else in the stage is put out of the picture, and every word inside the tile with it. */
const HIDE = `.jr-stage>:not(.jr-media):not(.jr-scrim):not(.stage-caption){visibility:hidden!important}
.stage-caption,.stage-caption *{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;outline:none!important}`;

const sceneName = (scene) => (scene === 'network' || scene === 'intro' ? 'intro' : scene);

/* --------------------------------------------------------------------------------------------- in the page -- */

/** Every element of the caption that paints words of its own, plus the tile when the words are directly its. */
function captionRows() {
  const parse = (c) => {
    const m = /rgba?\(([^)]*)\)/.exec(c || '');
    if (!m) return null;
    const parts = m[1].trim().split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (parts.length < 3) return null;
    const a = parts.length > 3 ? (m[1].includes('%') ? parts[3] / 100 : parts[3]) : 1;
    return [parts[0], parts[1], parts[2], Math.min(1, a)];
  };
  const isWhite = (c) => !!c && c[0] === 255 && c[1] === 255 && c[2] === 255;
  /** A white bloom: a text-shadow layer in white with more than a single crisp pixel of blur behind it. */
  const blooms = (shadow) =>
    (shadow === 'none' ? [] : shadow.split(/,(?![^(]*\))/))
      .map((layer) => {
        const m = /(rgba?\([^)]*\)|#[0-9a-f]{3,8})\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/i.exec(layer);
        if (!m) return null;
        const c = parse(m[1]);
        return isWhite(c) && c[3] > 0 && Math.abs(parseFloat(m[4])) > 1 ? layer.trim() : null;
      })
      .filter(Boolean);
  const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent).join(' ');
  const name = (el) => (el.id ? `#${el.id}` : el.tagName.toLowerCase() + (el.className ? `.${String(el.className).trim().split(/\s+/).join('.')}` : ''));
  const tile = document.querySelector('#stage-caption');
  if (!tile) return [];
  const rows = [];
  const add = (el, text) => {
    const s = getComputedStyle(el);
    const colour = parse(s.color);
    rows.push({
      tag: name(el),
      text: text.replace(/\s+/g, ' ').trim().slice(0, 40),
      colour: s.color,
      white: isWhite(colour) && colour[3] === 1,
      blooms: blooms(s.textShadow),
      shadow: s.textShadow,
      line: s.textDecorationLine,
      underline: s.textDecorationLine.includes('underline') ? s.textDecorationColor : null,
      underlineSame: s.textDecorationLine.includes('underline') ? s.textDecorationColor === s.color : null,
    });
  };
  if (own(tile).trim()) add(tile, own(tile));
  for (const el of tile.querySelectorAll('*')) {
    if (!el.getBoundingClientRect().height) continue;
    const t = own(el);
    if (t.trim()) add(el, t);
  }
  return rows;
}

/** What the tile paints, which rules still claim it, and whether the story chip moved with it. */
function captionSurface() {
  const tile = document.querySelector('#stage-caption');
  const s = getComputedStyle(tile);
  const parts = [tile, ...tile.querySelectorAll('*')];
  const rules = [];
  const walk = (list) => {
    for (const rule of list) {
      if (rule.cssRules && rule.cssRules.length) walk(rule.cssRules);
      if (!rule.selectorText || !rule.style) continue;
      rules.push(rule);
    }
  };
  for (const sheet of document.styleSheets) if (sheet.cssRules) walk(sheet.cssRules);
  const claims = (test) => {
    const out = [];
    for (const rule of rules) {
      if (!test(rule.style)) continue;
      for (const bit of rule.selectorText.split(',')) {
        // A selector with a state the element is not in now is no evidence about the tile at rest.
        const plain = bit.trim().replace(/:(hover|active|visited|focus|focus-visible|focus-within)\b/g, '');
        if (!plain) continue;
        let hit = false;
        try {
          hit = parts.some((el) => el.matches(plain));
        } catch {
          continue;
        }
        if (hit) out.push(`${(rule.parentStyleSheet?.href || 'inline').split('/').pop()}: ${bit.trim()} { ${rule.style.cssText.slice(0, 90)} }`);
      }
    }
    return out;
  };
  const chip = document.querySelector('.story-chip');
  const cs = chip ? getComputedStyle(chip) : null;
  return {
    background: s.backgroundColor,
    blur: s.backdropFilter,
    border: [s.borderTopWidth, s.borderTopStyle, s.borderTopColor].join(' '),
    shadow: s.boxShadow,
    colour: s.color,
    textShadow: s.textShadow,
    haloed: claims((style) => !!style.textShadow && /var\(--halo\)|rgba\(255, 255, 255, |rgb\(255, 255, 255\)/.test(style.textShadow)),
    glassy: claims((style) => ['background', 'backgroundColor', 'backdropFilter', 'webkitBackdropFilter', 'border', 'borderColor', 'boxShadow'].some((k) => /var\(--glass/.test(style[k] || ''))),
    chip: cs ? { colour: cs.color, background: cs.backgroundColor, blur: cs.backdropFilter } : null,
  };
}

/** The source link: its colour, its underline, and the ring it would draw. The point to hover is the middle of the
 *  first line box — an inline element that wraps has nothing painted between its lines. */
function captionLink() {
  const el = document.querySelector('#stage-caption .story-source a');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const first = el.getClientRects()[0] || r;
  const s = getComputedStyle(el);
  return {
    text: el.textContent.trim().slice(0, 30),
    shown: r.height > 0,
    centre: [first.x + first.width / 2, first.y + first.height / 2],
    // the box the ring is drawn around, with the ring's own offset and width and a little outside it
    area: [first.x - 10, first.y - 10, first.width + 20, first.height + 20],
    colour: s.color,
    line: s.textDecorationLine,
    underline: s.textDecorationColor,
    ring: { style: s.outlineStyle, width: s.outlineWidth, colour: s.outlineColor, offset: s.outlineOffset },
    focusVisible: el.matches(':focus-visible'),
  };
}

function clearFocus() {
  const a = document.activeElement;
  if (a && a.blur) a.blur();
  return document.activeElement === document.body;
}

/** The two boxes that must not touch: the tile as painted, and the question card it could sit under. */
function captionAndCard() {
  const box = (el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { shown: s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1, rect: [r.x, r.y, r.width, r.height] };
  };
  const n = document.querySelector('#stage-caption');
  const q = document.querySelector('#panel:not([hidden]) .jr-q');
  return { caption: n ? box(n) : null, card: q ? box(q) : null };
}

/* ------------------------------------------------------------------------------------ waiting on the page -- */

/** The caption and the photograph behind it painted and still: never a wall clock. */
const atRest = (page) =>
  page.waitForFunction(() => {
    const parts = [document.querySelector('#stage-caption'), document.querySelector('#stage-media img')].filter(Boolean);
    if (!parts.every((el) => Number(getComputedStyle(el).opacity) === 1)) return false;
    const img = document.querySelector('#stage-media img');
    if (img && !(img.complete && img.currentSrc)) return false;
    return !document.getAnimations().some((a) => (a.playState === 'running' || a.playState === 'pending') && a.effect && a.effect.target instanceof Element && parts.some((el) => el === a.effect.target || el.contains(a.effect.target) || a.effect.target.contains(el)));
  }, null, { timeout: 60000 });

/** The story layer has drawn this scene's beat and come to rest on it. */
const settled = (page, scene, beat) =>
  page.waitForFunction(([s, b]) => {
    const l = document.querySelector('.story-layer');
    if (!l || l.dataset.scene !== s) return false;
    if (b && l.dataset.beat !== b) return false;
    return l.dataset.settled === '1';
  }, [sceneName(scene), beat], { timeout: 60000 });

/** Open the network question, or the stop's first beat, on a page of its own. The intro scene is not opened by a
 *  question at all: it is the screen the journey starts on, before anyone presses Begin. */
async function openScene(page, scene) {
  await page.goto(`${base}/?review=caption`);
  await page.waitForFunction(() => !!window.craftitReview, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  if (scene === 'intro') await settled(page, 'intro');
  else await showBeat(page, scene, 0);
  if (process.env.ALPHA) await page.addStyleTag({ content: ALPHA_SURFACE() });
}

/** Where the opening screen came to rest: its scene, its beat, and whether the tile is painted on it at all. */
const introState = () => {
  const l = document.querySelector('.story-layer');
  const n = document.querySelector('#stage-caption');
  const s = n ? getComputedStyle(n) : null;
  return { mode: document.querySelector('.jr')?.dataset.mode || '', scene: l?.dataset.scene || '', beat: l?.dataset.beat || '', shown: !!s && s.display !== 'none' && s.visibility !== 'hidden' && n.getBoundingClientRect().height > 0 };
};

/** Back to the stop's opening question and answer this far into it; says what the camera came to rest on. */
async function showBeat(page, scene, index) {
  await page.evaluate((s) => {
    const bank = window.craftitReview.bank;
    window.craftitReview.show(s === 'network' ? 'scope' : bank.scenarios.find((x) => x.id.startsWith(`${s}.`)).id);
  }, scene);
  await page.waitForSelector('.jr-q-prompt', { state: 'visible', timeout: 30000 });
  await settled(page, scene, 'arrive');
  for (let step = 0; step < index; step++) await answer(page);
  await atRest(page);
  return page.evaluate(() => ({ scene: document.querySelector('.story-layer')?.dataset.scene || '', beat: document.querySelector('.story-layer')?.dataset.beat || '', report: document.body.classList.contains('has-report') }));
}

/** Give the standing answer and wait for the camera to have landed on the beat it moves to. */
async function answer(page) {
  const before = await page.evaluate(() => document.querySelector('.jr-q-prompt').textContent);
  await page.locator('.jr-opt[data-id="regular"]').first().click();
  await page.waitForFunction((t) => document.body.classList.contains('has-report') || (document.querySelector('.jr-q-prompt') && document.querySelector('.jr-q-prompt').textContent !== t && document.querySelector('.story-layer')?.dataset.settled === '1'), before, { timeout: 60000 });
}

/** The beats the camera rests on in this stop: arrive, then one for each answer the stop takes. */
async function beatsOfStop(page, scene) {
  if (scene === 'network') return ['arrive'];
  const seen = [];
  for (let index = 0; index < 4; index++) {
    const now = await showBeat(page, scene, index);
    if (now.report || now.scene !== sceneName(scene) || !now.beat || seen.includes(now.beat)) break;
    seen.push(now.beat);
  }
  return seen;
}

/** The tile's box as painted glass: its words hidden, the box photographed, the brightest thing behind them read.
 *  `local` asks for one more reading, of the patch under a rectangle given in viewport pixels — what a ring drawn
 *  around the source link actually sits on, which is not the brightest place in the whole tile. */
async function measureTile(page, local) {
  const geo = await page.evaluate(() => {
    const el = document.querySelector('#stage-caption');
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, radius: parseFloat(getComputedStyle(el).borderRadius) || 0, vw: innerWidth, vh: innerHeight };
  });
  if (geo.w < 8 || geo.h < 8) return null;
  const clip = { x: Math.max(0, geo.x), y: Math.max(0, geo.y), width: Math.min(geo.w, geo.vw - Math.max(0, geo.x)), height: Math.min(geo.h, geo.vh - Math.max(0, geo.y)) };
  const style = await page.addStyleTag({ content: HIDE });
  await atRest(page);
  const png = await page.screenshot({ clip });
  await style.evaluate((n) => n.remove());
  const read = await page.evaluate(
    async ({ src, inset, area, clipX, clipY }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.filter = 'blur(3px)';
      ctx.drawImage(img, 0, 0);
      const edge = Math.min(inset, Math.floor(Math.min(w, h) / 3));
      const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const brightest = (x, y, bw, bh) => {
        const left = Math.max(edge, Math.floor(x));
        const top = Math.max(edge, Math.floor(y));
        const right = Math.min(w - edge, Math.ceil(x + bw));
        const bottom = Math.min(h - edge, Math.ceil(y + bh));
        if (right <= left || bottom <= top) return null;
        const data = ctx.getImageData(left, top, right - left, bottom - top).data;
        let out = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * f(data[i]) + 0.7152 * f(data[i + 1]) + 0.0722 * f(data[i + 2]);
          if (l > out) out = l;
        }
        return out;
      };
      return { all: brightest(edge, edge, w - 2 * edge, h - 2 * edge), local: area ? brightest(area[0] - clipX, area[1] - clipY, area[2], area[3]) : null };
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), inset: geo.radius + CORNERS, area: local || null, clipX: clip.x, clipY: clip.y },
  );
  if (read.all === null) return null;
  return { box: [geo.x, geo.y, geo.w, geo.h], radius: geo.radius, max: read.all, under: read.local };
}

/** The same box while the tile is painted as clear glass again — the base, measured here and now.
 * The override changes only what the tile paints, never its layout, so the box is read straight away and the
 * background is read again afterwards to prove the smoked tile is back for the measurement that follows. */
async function baseBox(page) {
  const style = await page.addStyleTag({ content: BASE_SURFACE });
  const now = await page.evaluate(() => {
    const r = document.querySelector('#stage-caption').getBoundingClientRect();
    return { box: [r.x, r.y, r.width, r.height], background: getComputedStyle(document.querySelector('#stage-caption')).backgroundColor };
  });
  await style.evaluate((n) => n.remove());
  const back = await page.evaluate(() => getComputedStyle(document.querySelector('#stage-caption')).backgroundColor);
  return { box: now.box, base: rgbOf(now.background), back: rgbOf(back) };
}

/** Tab to the source link, or say that the keyboard never gets there. */
async function tabToLink(page) {
  if (!(await page.evaluate(clearFocus))) return false;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement === document.querySelector('#stage-caption .story-source a'))) return true;
  }
  return false;
}

/* ----------------------------------------------------------------------------------------------------- run -- */

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
const lines = [];
const failures = [];
const worst = new Map();
const plans = new Map();
let frames = 0;
const fail = (where, what) => failures.push(`${where}: ${what}`);

/* Chrome's CSSOM answers only the canonical name — it folds the prefixed form into it — so the vendor form of the
 * filter is read where it is written: the caption's own rule has to declare both, or a browser that still wants the
 * old name gets a tile with nothing blurred behind its words. */
const captionRule = /#stage-caption\.stage-caption\s*\{([^}]*)\}/s.exec(css)?.[1] || '';
for (const name of ['backdrop-filter', '-webkit-backdrop-filter']) {
  if (!new RegExp(`(^|[^\\w-])${name}:\\s*var\\(--caption-blur\\)`).test(captionRule)) fail('app/css/style.css', `the caption rule declares no ${name} of its own`);
}

try {
  for (const [w, h] of SIZES) {
    const size = `${w}x${h}`;
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const scene of SCENES) {
      if (!keep(`${size} ${scene}`)) continue;
      await openScene(page, scene);
      /* The intro is one screen with one thing on it; a stop is the beats the camera rests on. Its plan is
         discovered once and re-checked as it is walked, so a size that lands elsewhere is rediscovered rather than
         measured against a stale beat. */
      const intro = scene === 'intro';
      if (intro && !(await page.evaluate(introState)).shown) {
        lines.push(`${size.padEnd(10)} ${scene.padEnd(11)} rest    the opening screen keeps its caption for the wider view, not for this one`);
        continue;
      }
      let plan = intro ? ['rest'] : plans.get(scene);
      for (let at = 0; at < (plan ? plan.length : 4); at++) {
        let beat = 'rest';
        if (!intro) {
          const now = await showBeat(page, scene, at);
          if (!now) break;
          if (!plan || plan[at] !== now.beat) {
            plan = await beatsOfStop(page, scene);
            plans.set(scene, plan);
            if (at >= plan.length) break;
            const again = await showBeat(page, scene, at);
            if (!again || again.beat !== plan[at]) {
              fail(`${size} ${scene}`, `beat ${at} of ${plan.join(', ')} will not show: it landed on ${again?.beat ?? 'nothing'}`);
              break;
            }
          }
          beat = plan[at];
        }
        frames++;
        /* A tile the card sits on is a caption nobody can read, and on a phone the two have always been close.
           Where both are painted, their boxes may not touch — at any size. */
        const two = await page.evaluate(captionAndCard);
        let apart = 'no card here';
        let covered = false;
        if (two.caption?.shown && two.card?.shown) {
          const hit = cross(two.caption.rect, two.card.rect);
          covered = !!hit;
          apart = hit
            ? `under the card ${hit[0].toFixed(1)}x${hit[1].toFixed(1)}px`
            : `clear of the card ${clearance(two.caption.rect, two.card.rect).toFixed(1)}px`;
          if (hit) fail(`${size} ${scene}/${beat}`, `the question card covers the caption by ${hit[0].toFixed(1)} x ${hit[1].toFixed(1)} px: caption ${fmtBox(two.caption.rect)}, card ${fmtBox(two.card.rect)}`);
        }
        const m = await measureTile(page);
        if (!m) {
          fail(`${size} ${scene}/${beat}`, 'the caption has no box to read');
          continue;
        }
        const ratio = against(1, m.max);
        if (!worst.has(scene) || ratio < worst.get(scene).ratio) worst.set(scene, { size, beat, ratio, max: m.max });
        const was = await baseBox(page);
        if (!sameRgb(was.base, [255, 255, 255]) || !sameRgb(was.back, [11, 28, 45]) || Math.abs(was.back[3] - alpha) > 0.001) {
          fail(`${size} ${scene}/${beat}`, `the tile could not be compared to its own past: under the base it painted ${was.base ? was.base.join(', ') : was.base}, after it ${was.back ? was.back.join(', ') : was.back}`);
        }
        const moved = Math.max(...m.box.map((v, i) => Math.abs(v - was.box[i])));
        lines.push(`${size.padEnd(10)} ${scene.padEnd(11)} ${beat.padEnd(7)} white ${ratio.toFixed(2)} (needs ${NEED}) on L ${m.max.toFixed(4)}  box ${m.box.map((v) => v.toFixed(1)).join(', ')}  ${apart}  vs clear glass ${moved.toFixed(2)}px  ${ratio >= NEED && moved <= 1 && !covered ? 'ok' : 'FAIL'}`);
        if (ratio < NEED) fail(`${size} ${scene}/${beat}`, `white reaches only ${ratio.toFixed(2)}:1 on L ${m.max.toFixed(4)}`);
        if (moved > 1) fail(`${size} ${scene}/${beat}`, `the tile sits ${moved.toFixed(1)} px off its clear-glass box ${was.box.map((v) => v.toFixed(1)).join(', ')}`);
      }

      /* How the tile and its words look, and what the stylesheets still say about them. */
      const where = `${size} ${scene}`;
      const rows = await page.evaluate(captionRows);
      if (!rows.length) fail(where, 'no text found in the caption');
      for (const r of rows) {
        if (!r.white) fail(where, `"${r.text}" (${r.tag}) is ${r.colour}, not white at alpha 1`);
        if (r.blooms.length) fail(where, `"${r.text}" (${r.tag}) carries a white glow: ${r.blooms.join(' / ')}`);
      }
      const surf = await page.evaluate(captionSurface);
      const painted = rgbOf(surf.background);
      if (!painted || painted[0] !== 11 || painted[1] !== 28 || painted[2] !== 45 || Math.abs(painted[3] - alpha) > 0.001) fail(where, `the tile paints ${surf.background}, not navy at ${alpha}`);
      if (surf.blur !== 'blur(16px) saturate(1.1)') fail(where, `the tile's backdrop-filter is ${surf.blur}, not blur(16px) saturate(1.1)`);
      if (surf.border !== '1px solid rgba(255, 255, 255, 0.3)') fail(where, `the tile's border is ${surf.border}`);
      if (surf.shadow !== 'rgba(11, 28, 45, 0.3) 0px 14px 40px 0px') fail(where, `the tile's shadow is ${surf.shadow}`);
      if (surf.colour !== WHITE_RGB) fail(where, `the tile paints its words in ${surf.colour}`);
      if (surf.textShadow !== 'rgba(0, 0, 0, 0.35) 0px 1px 2px') fail(where, `the tile's own shadow under the type is ${surf.textShadow}`);
      if (surf.haloed.length) fail(where, `a halo rule still reaches the caption: ${surf.haloed.join(' | ')}`);
      if (surf.glassy.length) fail(where, `the page glass still reaches the caption: ${surf.glassy.join(' | ')}`);
      if (surf.chip && (surf.chip.colour !== INK_RGB || surf.chip.background !== CHIP_GLASS)) fail(where, `a story chip moved with the caption: ${JSON.stringify(surf.chip)}`);

      const link = await page.evaluate(captionLink);
      if (!link) {
        if (wantsLink(scene)) fail(where, 'the caption carries no source link, though its photograph names a page');
        else lines.push(`${size.padEnd(10)} ${scene.padEnd(11)} source   no link in this scene, the source line says it in words`);
      } else {
        if (!wantsLink(scene)) fail(where, `the caption links "${link.text}" although its source names no page`);
        if (!link.underline || !link.line.includes('underline')) fail(where, `the source link is not underlined (${link.line})`);
        else if (link.underline !== link.colour) fail(where, `the link is ${link.colour} but underlined ${link.underline}`);
        if (!link.shown) lines.push(`${size.padEnd(10)} ${scene.padEnd(11)} source   hidden at this size, so no hover or keyboard to read`);
        else {
          await page.mouse.move(link.centre[0], link.centre[1]);
          const hover = await page.evaluate(captionLink);
          if (hover.colour !== SKY_RGB) fail(`${where} hover`, `the link is ${hover.colour}, not the sky blue`);
          if (hover.underline !== hover.colour) fail(`${where} hover`, `the link is ${hover.colour} but underlined ${hover.underline}`);
          await page.mouse.move(4, 4);
          if (!(await tabToLink(page))) fail(`${where} keyboard`, 'the source link cannot be reached with Tab');
          else {
            const ring = await page.evaluate(captionLink);
            if (!ring.focusVisible) fail(`${where} keyboard`, 'the focused link does not match :focus-visible');
            if (ring.colour !== SKY_RGB) fail(`${where} keyboard`, `the focused link is ${ring.colour}, not the sky blue`);
            if (ring.underline !== ring.colour) fail(`${where} keyboard`, `the focused link is ${ring.colour} but underlined ${ring.underline}`);
            const c = rgbOf(ring.ring.colour);
            if (ring.ring.style === 'none' || !c || parseFloat(ring.ring.width) < 2) fail(`${where} keyboard`, `nothing to see as a ring: ${JSON.stringify(ring.ring)}`);
            else {
              /* The ring's own colour is the design's business; what it has to do is stand off the tile it is drawn
                 on, and it is judged against that tile under the link, not against the brightest corner of the whole
                 panel: a 3:1 mark for a thing that is not text is about the edge it shows where it is drawn.
                 The page's own sky-deep ring is named here only because it is what the tile overrides. */
              if (ring.ring.colour === cssOf('#23699f') || ring.ring.colour === INK_RGB) fail(`${where} keyboard`, `the ring is still the page's own ${ring.ring.colour}, which is lost on this tile`);
              const under = await measureTile(page, ring.area);
              const on = under?.under ?? worst.get(scene).max;
              const off = against(lumOf(c[0], c[1], c[2]), on);
              lines.push(`${size.padEnd(10)} ${scene.padEnd(11)} ring    ${ring.ring.width} ${ring.ring.colour} reaches ${off.toFixed(2)}:1 (needs ${RING_NEED}) on the tile under it, L ${on.toFixed(4)}`);
              if (off < RING_NEED) fail(`${where} keyboard`, `the ring ${ring.ring.colour} reaches ${off.toFixed(2)}:1 on the tile under it, under ${RING_NEED}`);
            }
          }
        }
      }
    }
    if (errors.length) fail(size, `page errors: ${errors.join(' | ')}`);
    await page.close();
  }

  /* The frames for the lead: the tile with some of its photograph around it, at device scale 2. Skipped by a
     partial walk (ONLY), which is looking at numbers, not at pictures. */
  if (!ONLY) {
    const shot = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    for (const scene of SCENES) {
      await openScene(shot, scene);
      const clip = await shot.evaluate((pad) => {
        const r = document.querySelector('#stage-caption').getBoundingClientRect();
        return { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad * 0.75), width: Math.min(innerWidth - Math.max(0, r.x - pad), r.width + pad * 2), height: r.height + pad * 1.5 };
      }, 80);
      await shot.screenshot({ path: `${shots}/caption-${scene}.png`, clip });
    }
    await shot.close();
    /* Two phone crops: the tile as a 390 reader sees it, and the 360x740 heritage frame — the screen where the
       card used to cover the end of the sentence, and where contrast-check.mjs reads the kicker through the tile. */
    for (const [w, h, scene, name] of [[390, 844, 'business', 'caption-390'], [360, 740, 'heritage', 'caption-360-heritage']]) {
      const phone = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
      await openScene(phone, scene);
      const phoneClip = await phone.evaluate(() => {
        const r = document.querySelector('#stage-caption').getBoundingClientRect();
        const q = document.querySelector('.jr-q')?.getBoundingClientRect();
        return { x: Math.max(0, r.x - 40), y: Math.max(0, r.y - 40), width: Math.min(innerWidth, r.width + 80), height: r.height + 80 + (q ? Math.max(0, Math.min(40, q.y - r.y - r.height)) : 0) };
      });
      await phone.screenshot({ path: `${shots}/${name}.png`, clip: phoneClip });
      await phone.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(lines.join('\n'));
console.log('');
for (const [scene, r] of worst) console.log(`worst ${scene.padEnd(11)} ${r.ratio.toFixed(2)}:1 at ${r.size} on the ${r.beat} beat (tile alpha ${alpha}, needs ${NEED})`);
if (process.env.ALPHA) console.log(`\nALPHA=${alpha}: ${failures.length ? 'does not reach' : 'reaches'} ${NEED}:1 on every frame. The value for the stylesheet is the lowest that passes everywhere, plus 0.03.`);
console.log('');
if (failures.length) {
  console.log(`Offenders (${failures.length}):`);
  for (const f of failures.slice(0, 40)) console.log(`    ${f}`);
}
console.log(failures.length ? `CAPTION CHECK FAIL (${failures.length})` : `CAPTION CHECK PASS: white type reaches ${NEED}:1 on ${frames} frames, on a tile that did not move, with no glow on it`);
process.exitCode = failures.length ? 1 : 0;
