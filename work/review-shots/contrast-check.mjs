/** Run from the repo root: node work/review-shots/contrast-check.mjs
 *  SOLVE=1 node work/review-shots/contrast-check.mjs   (prints, per screen, the lowest panel tint and the highest tile
 *                                                        alpha that pass)
 *
 * Measured legibility of the type on the glass stage, element by element. For each text element: read the ink it
 * actually paints (its computed `color`, or `fill` where the element is SVG text), hide the text, screenshot exactly
 * that element's box (photo + glass + backdrop filter), blur it slightly, and compute the contrast of that ink against
 * the worst of what is behind it. Only the pixels inside the element's own rounded border box are behind it, so the
 * corners that its `border-radius` leaves out are left out of the worst case (CF-R013).
 *
 * Which end of the backdrop is the worst depends on which end the ink is:
 *   ink with relative luminance <= 0.2 (dark type on light glass) -> the MINIMUM backdrop luminance, as always;
 *   ink with relative luminance >= 0.7 (white type on frosted glass) -> the MAXIMUM backdrop luminance;
 *   anything between (CF-C011) is measured at BOTH ends of the backdrop — the minimum and the maximum — and has to
 *     pass at each, which is the worst case a mid-tone ink can be put in; the light blue second line of the two big
 *     headings is a mid tone, and is measured as an element of its own.
 *
 * Thresholds follow WCAG AA: 3:1 for large text (the question and big headings), 4.5:1 for small text.
 * The panel as a whole may be clearer than 4.5:1, because no small text sits directly on it.
 * The shade under the text is deliberately not counted: this measures the worst case.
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

const root = resolve('app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    let path = new URL(req.url, 'http://x').pathname;
    if (path === '/') path = '/self-assessment-tool.html';
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
    res.end(await readFile(resolve(root, '.' + path)));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const channel = (c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = (r, g, b) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
/** `rgb(11, 28, 45)` / `rgba(255, 255, 255, 1)` as painted. */
const parse = (c) => {
  const m = /rgba?\(([^)]+)\)/.exec(c || '');
  if (!m) return null;
  const [r, g, b, a] = m[1].split(',').map((n) => Number.parseFloat(n));
  return { r, g, b, a: a === undefined ? 1 : a, l: lum(r, g, b), css: c };
};
const DARK_INK = 0.2;
const LIGHT_INK = 0.7;
/** Contrast of an ink against the worst of the backdrop it was measured against. */
const contrast = (ink, bg) => (ink.l > bg ? (ink.l + 0.05) / (bg + 0.05) : (bg + 0.05) / (ink.l + 0.05));

const HIDE = `.jr-stage *{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}
.radar *{fill:transparent!important;stroke:transparent!important}
.jr-opt,.jr-opt:before,.jr-q-kicker:before{border-color:transparent!important;background-image:none!important}
.jr-q-kicker:before{background:transparent!important}`;

const QUESTION = [['.jr-q-prompt', 3], ['.jr-opt-label', 4.5], ['.jr-opt-sub', 4.5], ['.jr-q-detail', 4.5], ['.jr-q-kicker', 4.5], ['.jr-q-foot .quiet-link', 4.5]];
const SEAT = [...QUESTION, ['.seat-col-title', 4.5]];
const INTRO = [['.jr-intro h1', 3], ['.jr-intro h1 span', 3], ['.jr-intro .jr-kicker', 4.5], ['.jr-intro .definition-link', 4.5], ['.intro-foot', 4.5]];
// CF-R013 pass 3: the radar's own type joins the results screen at the small-text threshold — each visible label, the
// panel's kicker and the panel's note. The `.radar-glass` row stays.
const RESULTS = [['.result-focus h1', 3], ['.result-focus h1 span', 3], ['.focus-item', 3], ['.result-focus h2', 4.5], ['.result-focus .jr-kicker', 4.5], ['.result-focus .quiet-link', 4.5], ['.radar-glass', 4.5], ['.radar text', 4.5], ['.radar-glass .jr-kicker', 4.5], ['.radar-note', 4.5]];
const STOPS = [['learning', 'learning.share.make'], ['business', 'business.circular.make'], ['legislation', 'legislation.hear.make'], ['digital', 'digital.access.make'], ['heritage', 'heritage.source.make'], ['ethics', 'ethics.fair']];

/** The extreme luminance (after a blur) of one PNG, measured inside the browser so no image library is needed.
 *  CF-R013 pass 3: pixels of the screenshot that lie outside the element's own rounded border box are not behind the
 *  element, so they are left out — masked before the blur with the far end of the scale (black when looking for the
 *  brightest place, white when looking for the darkest) so no bright corner can bleed back in through the blur, and
 *  skipped again in the scan. The mask is the box shrunk by nothing: the four computed corner radii are used as they
 *  are, scaled if they overlap, as the browser scales them. The inset and the blur are as they were. */
async function edgeLuminance(page, png, edge, geo) {
  return page.evaluate(async ([b64, want, g]) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const k = w / g.w;
    let rr = g.radii.map((r) => r * k);
    const f = Math.min(w / Math.max(rr[0] + rr[1], rr[3] + rr[2], 1), h / Math.max(rr[0] + rr[3], rr[1] + rr[2], 1), 1);
    rr = rr.map((r) => r * f);
    const inRound = (x, y) => {
      if (x < rr[0] && y < rr[0]) return (x - rr[0]) ** 2 + (y - rr[0]) ** 2 < rr[0] ** 2;
      if (x > w - rr[1] && y < rr[1]) return (x - (w - rr[1])) ** 2 + (y - rr[1]) ** 2 < rr[1] ** 2;
      if (x > w - rr[2] && y > h - rr[2]) return (x - (w - rr[2])) ** 2 + (y - (h - rr[2])) ** 2 < rr[2] ** 2;
      if (x < rr[3] && y > h - rr[3]) return (x - rr[3]) ** 2 + (y - (h - rr[3])) ** 2 < rr[3] ** 2;
      return true;
    };
    const a = document.createElement('canvas');
    a.width = w;
    a.height = h;
    const actx = a.getContext('2d', { willReadFrequently: true });
    actx.drawImage(img, 0, 0);
    const raw = actx.getImageData(0, 0, w, h);
    const fill = want === 'max' ? 0 : 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (inRound(x, y)) continue;
        const i = (y * w + x) * 4;
        raw.data[i] = fill;
        raw.data[i + 1] = fill;
        raw.data[i + 2] = fill;
      }
    }
    actx.putImageData(raw, 0, 0);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.filter = 'blur(3px)';
    ctx.drawImage(a, 0, 0);
    const inset = Math.min(4, Math.floor(Math.min(w, h) / 4));
    const data = ctx.getImageData(inset, inset, w - 2 * inset, h - 2 * inset).data;
    const f2 = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    let out = want === 'min' ? 1 : 0;
    for (let i = 0; i < data.length; i += 4) {
      const p = i / 4;
      const x = (p % (w - 2 * inset)) + inset;
      const y = Math.floor(p / (w - 2 * inset)) + inset;
      if (!inRound(x, y)) continue;
      const l = 0.2126 * f2(data[i]) + 0.7152 * f2(data[i + 1]) + 0.0722 * f2(data[i + 2]);
      if (want === 'min' ? l < out : l > out) out = l;
    }
    return out;
  }, [png.toString('base64'), edge, geo]);
}

/** One entry per visible box of a selector: its own box, the ink it paints and the four corners of its border box.
 *  An SVG text paints with `fill`, not with `color`, so the ink of a chart label is read where it is actually painted. */
async function boxes(page, sel) {
  return page.evaluate((s) => [...document.querySelectorAll(s)]
    .filter((e) => e.offsetParent || e.ownerSVGElement)
    .map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      const x = Math.max(0, r.x);
      const y = Math.max(0, r.y);
      return {
        box: { x, y, width: Math.min(r.width, innerWidth - x), height: Math.min(r.height, innerHeight - y) },
        color: e.ownerSVGElement && cs.fill !== 'none' ? cs.fill : cs.color,
        radii: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Number.parseFloat(v) || 0),
      };
    })
    .filter((b) => b.box.width > 8 && b.box.height > 8), sel);
}

/** Worst ratio of (contrast / threshold) over the given elements, which element it was, and any ink whose colour cannot
 *  be read as a colour at all. A mid-tone ink is measured at both ends of its backdrop and is not listed here. */
async function measure(page, elements) {
  const inks = new Map();
  for (const [sel] of elements) inks.set(sel, await boxes(page, sel));
  const style = await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(120);
  let worst = { ratio: Infinity, sel: '', c: 0, need: 0, ink: '' };
  const mid = [];
  for (const [sel, need] of elements) {
    for (const { box, color, radii } of inks.get(sel) || []) {
      const ink = parse(color);
      if (!ink) {
        mid.push(`${sel} (${color})`);
        continue;
      }
      const png = await page.screenshot({ clip: box });
      const geo = { w: box.width, radii };
      let bg;
      let c;
      if (ink.l > DARK_INK && ink.l < LIGHT_INK) {
        // CF-C011: an ink in the middle is not unmeasurable — its worst case is both ends of what lies behind it, and
        // it has to hold at each. The light blue second line of the two big headings is measured this way.
        const lo = await edgeLuminance(page, png, 'min', geo);
        const hi = await edgeLuminance(page, png, 'max', geo);
        bg = contrast(ink, lo) <= contrast(ink, hi) ? lo : hi;
        c = Math.min(contrast(ink, lo), contrast(ink, hi));
      } else {
        bg = await edgeLuminance(page, png, ink.l > DARK_INK ? 'max' : 'min', geo);
        c = contrast(ink, bg);
      }
      if (c / need < worst.ratio) worst = { ratio: c / need, sel, c, need, ink: color, bg };
    }
  }
  await style.evaluate((n) => n.remove());
  return { ...worst, mid };
}

const override = (tint, tile) => `.jr.jr.jr,.jr.jr.jr[data-stop],.jr.jr.jr[data-mode]{--frost-tint:${tint}!important;--frost-tile:${tile}!important}`;

/** Lowest panel tint that passes every element of the screen with the tile at its token value, then the highest tile
 *  alpha that still passes at that tint. Both are the middle of a binary search, so what is printed is a value that
 *  passes rather than the exact edge. */
async function solve(page, elements) {
  const probe = async (css) => {
    const st = await page.addStyleTag({ content: css });
    const r = await measure(page, elements);
    await st.evaluate((n) => n.remove());
    return r.ratio >= 1 && !r.mid.length;
  };
  let lo = 0.08;
  let hi = 0.95;
  for (let k = 0; k < 6; k++) {
    const mid = (lo + hi) / 2;
    if (await probe(override(mid.toFixed(3), 0.11))) hi = mid;
    else lo = mid;
  }
  const tint = hi;
  lo = 0.02;
  hi = 0.6;
  for (let k = 0; k < 6; k++) {
    const mid = (lo + hi) / 2;
    if (await probe(override(tint.toFixed(3), mid.toFixed(3)))) lo = mid;
    else hi = mid;
  }
  return { tint, tile: lo };
}

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
const rows = [];
let fail = 0;
async function report(page, size, name, elements) {
  const r = await measure(page, elements);
  let ok = r.ratio >= 1;
  if (r.mid.length) {
    ok = false;
    rows.push(`${size.padEnd(10)} ${name.padEnd(12)} ink that cannot be read as a colour, so not measurable: ${r.mid.join('; ')}`);
  }
  if (!ok) fail++;
  let note = '';
  if (process.env.SOLVE) {
    const s = await solve(page, elements);
    note = `  needs tint ${s.tint.toFixed(2)} tile at most ${s.tile.toFixed(2)}`;
  }
  rows.push(`${size.padEnd(10)} ${name.padEnd(12)} worst ${r.c.toFixed(2)} (needs ${r.need}) ${r.sel.padEnd(26)} ${r.ink.padEnd(20)} ${ok ? 'ok' : 'FAIL'}${note}`);
}
try {
  for (const [w, h] of [[1440, 900], [1280, 720], [1920, 1080], [1000, 570], [390, 844], [360, 740]]) {
    const size = `${w}x${h}`;
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.goto(`${base}/?review=1`);
    await page.waitForFunction(() => !!window.craftitReview);
    await page.waitForTimeout(500);
    await report(page, size, 'intro', INTRO);
    await page.evaluate(() => window.craftitReview.show('seat'));
    await page.waitForTimeout(600);
    await report(page, size, 'seat', SEAT);
    for (const [stop, id] of STOPS) {
      await page.evaluate((i) => window.craftitReview.show(i, 'regional'), id);
      await page.waitForTimeout(700);
      await report(page, size, stop, QUESTION);
    }
    await page.goto(`${base}/`);
    await page.waitForSelector('#begin');
    await page.click('#begin');
    for (let i = 0; i < 25; i++) {
      if (await page.evaluate(() => document.body.classList.contains('has-report'))) break;
      await page.waitForSelector('.jr-opt', { state: 'visible', timeout: 5000 });
      await page.locator('.jr-opt').first().click();
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(600);
    await page.evaluate(() => window.scrollTo(0, 0));
    await report(page, size, 'results', RESULTS);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(rows.join('\n'));
console.log(fail ? `CONTRAST FAIL (${fail})` : 'CONTRAST PASS: large text >= 3, small text >= 4.5');
process.exit(fail ? 1 : 0);
