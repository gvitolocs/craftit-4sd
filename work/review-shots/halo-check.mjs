/** Run from the repo root: node work/review-shots/halo-check.mjs
 *  PROBE=1 node work/review-shots/halo-check.mjs   (prints every candidate, the surface behind it and its glow)
 *
 * The rule (CF-C007): anything a visitor reads that is painted over a see-through surface carries the bright halo,
 * and a halo only goes on ink that can carry it — dark and solid.
 *
 * For every screen, at 1440x900 and at 390x844, each visible element that has text of its own and every visible
 * `img` / `svg` that is not `aria-hidden` decoration is asked three things:
 *
 *  1. What is behind it? The nearest surface in its own paint and its ancestors that paints a background, has a
 *     background image, has a `backdrop-filter`, or carries a painted `::before` / `::after` band (the rail's glass
 *     is a pseudo-element, so it would otherwise be missed). The walk stops at the first one it finds; the page's own
 *     background counts as solid. A surface is SEE-THROUGH when the alpha of what it paints is below OPAQUE_AT: for a
 *     gradient the stops are read and the layers of one stack are combined (the AU survey and the resources hero fade
 *     from sky to paper-white, and are solid), a photograph cannot be read from here and counts as see-through, and a
 *     surface that only blurs what is behind it has nothing of its own. A surface that paints OPAQUE_AT or more is
 *     solid and needs nothing.
 *  2. Does it have the glow? A computed `text-shadow` with a white layer blurred 8px or more (the `--halo` in
 *     style.css), or for art a `filter` of the same shape (the `--halo-art`). `text-shadow` inherits, so one rule on
 *     a tile covers everything inside it.
 *  3. Can its ink carry a glow? A text that has the glow must be painted in solid dark ink: a computed colour of at
 *     least INK_AT alpha and a relative luminance below DARK_AT. Inside the report `--muted` falls to 0.72 and the
 *     story lines sat at 0.62 and 0.55: a white bloom around ink that thin eats its edge instead of lifting it, which
 *     is what the caption tile did. Light ink on a dark sheet is the other way round — a white glow adds nothing to
 *     white on a dark pill — so it needs no glow at all (LIGHT_AT over DARK_AT together), and that is a rule of the
 *     check, not an exemption.
 *
 * Two things are offenders: a thing on a see-through surface without the glow, unless it is light ink on a dark
 * sheet, and a thing that carries the glow in ink that cannot hold it. The exemption list below stays at the two
 * mechanisms the lead allowed and holds neither of them. Everything else that seems exempt is reported instead.
 *
 * CF-C011 adds three readings, and they reach the assessment screens only:
 *
 *  - A THIN LIGHT TILE is white, sheerer than THIN_AT, and blurs nothing of its own — the answer tiles and the seat
 *    tiles of a frosted sheet. Such a tile does not end the walk for what sits on it: the walk goes one surface
 *    further, and when that surface is a DARK FROSTED SHEET (blurs what is behind it, paints less than OPAQUE_AT and
 *    is itself dark) the sheet is what is behind the line. Any other case is the verdict it always was, the first
 *    surface found. This only moves an element from "behind it is a light tile" to "behind it is a dark sheet", which
 *    can excuse a glow and never demand one.
 *  - LIGHT ON A DARK SHEET is the rule for art as well as for ink: a logo or a line icon painted light on a dark
 *    frosted sheet gains nothing from a white bloom around it. Out of the frost the sheets this site paints are light,
 *    so nothing that had to glow before stops having to glow now, and nothing on the report, the library, the survey
 *    or the pilot bar changes its verdict.
 *  - SOLID ACCENT INK is a line painted at ACCENT_AT or brighter with the full alpha of INK_AT — the light blue of the
 *    project, which is 0.52 and so falls below LIGHT_AT. On a dark frosted sheet a white bloom round it lifts nothing
 *    that the sheet does not already lift, so it is excused the glow there and only there; at every other surface
 *    LIGHT_AT goes on deciding exactly as it did.
 *
 * The rule CF-C008 adds, counted over the whole walk and reported once: an underlined link that carries the glow is
 * underlined in solid ink too — a computed `text-decoration-color` of at least INK_AT alpha. A 30% watermark of a line
 * under text that blooms white reads as a printing error, not as a link.
 *
 * Nothing is slept: every step waits on the page's own state (the review hook, the rendered question, the story
 * layer's `settled` flag, the dialog's `open`, the report's `has-report`, images decoded, and nothing fading out).
 * Four crops for the lead go to work/review-shots at device scale 2, each taken after the page has come to rest:
 * halo-caption.png and halo-header.png on the learning stop, halo-caption-ethics.png on the darkest picture (the
 * ethics stop) and halo-rail.png on the rail under the learning stop.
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

const OPAQUE_AT = 0.88; // a surface that paints this much is solid: the lead's line between glass and paper, at the
// exact alpha of the one thing the lead called opaque and told me to leave (`.story-chip`, rgba(255,255,255,0.88)).
// No other surface in the app lies between 0.88 and 0.9, so this line changes nothing else.
const MIN_BLUR = 8; // px, the `12px` layer of --halo; the 1px layer is only the crisp edge
const INK_AT = 0.9; // a glowing text painted with less alpha than this is faded: the white bloom eats its edge
const DARK_AT = 0.25; // WCAG relative luminance below this is dark ink (navy #0b1c2d is 0.012)
const LIGHT_AT = 0.6; // above this the ink is light (white is 1) and a white glow around it says nothing
const THIN_AT = 0.25; // a white tile that paints less than this is not a sheet of its own: the frost's answer tiles
// (CF-C011) are white at 0.09 to 0.20, and what is behind a line standing on one of them is the dark sheet under it.
const ACCENT_AT = 0.45; // CF-C011: the project's own light blue (#8ec5ea is 0.52) is an accent, not a mid tone — solid
// accent ink on a dark frosted sheet loses nothing to a white bloom, so the no-glow line for it sits here rather than
// at LIGHT_AT, which goes on deciding for every other ink.

const EXEMPT = [
  {
    sel: '.jr-opt .jr-opt-label, .jr-opt .jr-opt-sub',
    reason: "the answer tiles' bright patch: every label paints its own blurred tile of --glass-tile (style.css, \"Glow instead of patches\"). The owner reviewed this second mechanism; it keeps it and carries no halo.",
  },
  {
    sel: '.sr-only, .sr-only *',
    reason: 'screen-reader-only text: 1px and clipped, so it is never painted on the glass for a visitor to read.',
  },
];

const root = resolve('app');
const shots = resolve('work/review-shots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = createServer(async (q, s) => {
  try {
    let p = new URL(q.url, 'http://x').pathname;
    if (p === '/') p = '/self-assessment-tool.html';
    const f = resolve(root, '.' + decodeURIComponent(p));
    if (!f.startsWith(root + '/')) throw Error();
    s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' });
    s.end(await readFile(f));
  } catch {
    s.writeHead(404);
    s.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

/** The whole of the measuring, run in the page. Returns one row per candidate. */
const SURVEY = ([exemptSel, opaqueAt, minBlur, inkAt, darkAt, lightAt, thinAt, accentAt]) => {
  const alphaOf = (c) => {
    if (!c || c === 'none' || c === 'transparent') return 0;
    const inside = /\(([^)]*)\)/.exec(c);
    if (!inside) return 1; // #ffffff, rgb(...), a keyword colour: solid
    const parts = inside[1].trim().split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 4) return 1;
    const a = parseFloat(parts[3]);
    return parts[3].endsWith('%') ? a / 100 : Math.min(1, a);
  };
  /** WCAG relative luminance of a computed colour: 0.012 for the navy ink, 1 for white. */
  const lumOf = (c) => {
    const inside = /\(([^)]*)\)/.exec(c || '');
    if (!inside) return 1; // a colour we cannot read is not evidence of a dark ink
    const parts = inside[1].trim().split(/[\s,/]+/).filter(Boolean).map(parseFloat).slice(0, 3);
    if (parts.length < 3 || parts.some(Number.isNaN)) return 1;
    const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(parts[0]) + 0.7152 * f(parts[1]) + 0.0722 * f(parts[2]);
  };
  const backdrops = (s) => [s.backdropFilter, s.webkitBackdropFilter].some((v) => v && v !== 'none');
  /** The comma-separated layers of a `background-image` value: only a comma outside brackets divides two layers. */
  const layersOf = (css) => {
    const out = [];
    let depth = 0;
    let current = '';
    for (const ch of css) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        out.push(current);
        current = '';
        continue;
      }
      current += ch;
    }
    if (current.trim()) out.push(current);
    return out;
  };
  /** How much one image layer lets through: the least alpha of a gradient's stops, and nothing for a photograph,
   *  whose pixels cannot be read from here. */
  const layerAlpha = (layer) => {
    if (/url\(/i.test(layer)) return 0;
    const stops = [...layer.matchAll(/(rgba?\([^)]*\)|#[0-9a-f]{3,8})/gi)].map((m) => alphaOf(m[1]));
    return stops.length ? Math.min(...stops) : 0;
  };
  /** A stack of layers covers what is behind it as one sheet: what gets through is what none of them painted. */
  const imageAlpha = (css) => 1 - layersOf(css).reduce((shows, layer) => shows * (1 - layerAlpha(layer)), 1);
  const paints = (s) => {
    const colour = alphaOf(s.backgroundColor);
    const image = !!(s.backgroundImage && s.backgroundImage !== 'none');
    const blur = backdrops(s);
    const layer = image ? imageAlpha(s.backgroundImage) : 0;
    // The background colour is the last layer of the stack, so what shows through is what none of them painted.
    const alpha = 1 - (1 - colour) * (1 - layer);
    if (!blur && !image && alpha <= 0) return null;
    // How dark the surface itself is: a white glow around light ink on a dark sheet is no help to anyone.
    const lum = colour > 0 ? lumOf(s.backgroundColor) : lumOf(s.backgroundImage);
    return { alpha, lum, image, blur, how: alpha >= opaqueAt ? `paints ${alpha.toFixed(2)}` : image && layer === 0 ? 'a background image' : blur && colour === 0 ? 'only a backdrop filter' : `paints ${alpha.toFixed(2)}` };
  };
  const short = (n) => {
    if (n.id) return `#${n.id}`;
    const cls = [...n.classList].filter((c) => !c.startsWith('is-') && !c.startsWith('has-')).slice(0, 2);
    return cls.length ? `${n.tagName.toLowerCase()}.${cls.join('.')}` : n.tagName.toLowerCase();
  };
  /** A selector a person can read and grep: the element and the two surfaces above that have a name. */
  const pathOf = (el) => {
    const bits = [];
    for (let n = el; n && n.tagName && bits.length < 3; n = n.parentElement) {
      if (n === el || n.id || n.classList.length) bits.unshift(short(n));
      if (n.id) break;
    }
    return bits.join(' ');
  };
  const quiet = (s) => {
    if (!s || s === 'none') return [];
    return [...s.matchAll(/(rgba?\([^)]*\)|#[0-9a-f]{3,8}|\w+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/g)].map((m) => ({
      colour: m[1],
      blur: Math.abs(parseFloat(m[4])),
    }));
  };
  /** drop-shadow(...) layers of a computed `filter`, with the parentheses inside the colour kept. */
  const shadows = (s) => {
    const out = [];
    if (!s || s === 'none') return out;
    for (let i = s.indexOf('drop-shadow('); i >= 0; i = s.indexOf('drop-shadow(', i + 12)) {
      let depth = 0;
      let j = i + 11;
      for (; j < s.length; j++) {
        if (s[j] === '(') depth++;
        else if (s[j] === ')' && --depth === 0) break;
      }
      const inner = s.slice(i + 12, j);
      const m = /(rgba?\([^)]*\)|#[0-9a-f]{3,8}|[a-z]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/i.exec(inner);
      out.push(m ? { colour: m[1], blur: Math.abs(parseFloat(m[4])) } : { colour: inner, blur: 0 });
    }
    return out;
  };
  const bright = (layers) => layers.some((l) => /255\s*,\s*255\s*,\s*255/.test(l.colour) && l.blur >= minBlur);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false; // includes the 1px screen-reader clip
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.02) return false;
    for (let n = el; n; n = n.parentElement) {
      const p = getComputedStyle(n);
      if (p.display === 'none' || p.visibility === 'hidden') return false;
    }
    return true;
  };
  const hiddenFromView = (el) => {
    for (let n = el; n; n = n.parentElement) if (n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true') return true;
    return false;
  };
  /** Art carries the glow only when it says something: a name for the visitor, not an empty alt or a bare shape. */
  const named = (el) => {
    if (el.tagName.toLowerCase() === 'img') return !!el.getAttribute('alt')?.trim();
    if (el.getAttribute('role') === 'img' && el.getAttribute('aria-label')?.trim()) return true;
    return [...el.children].some((c) => c.tagName.toLowerCase() === 'title' && c.textContent.trim());
  };
  /** A named graphic is measured once, as a whole: its paths, its parts and its own words belong to it. */
  const insideGraphic = (el) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const t = n.tagName.toLowerCase();
      if ((t === 'svg' || t === 'img' || t === 'picture') && named(n)) return true;
    }
    return false;
  };
  const ownText = (el) =>
    [...el.childNodes]
      .filter((n) => n.nodeType === 3 && n.textContent.trim())
      .map((n) => n.textContent.trim())
      .join(' ')
      .trim();
  /** A thin light tile: white of its own, sheer, blurring nothing of its own. The inner tile of a frosted sheet. */
  const thinTile = (p) => !!p && !p.blur && !p.image && p.alpha < thinAt && p.lum > lightAt;
  /** A dark frosted sheet: it blurs what is behind it, paints less than OPAQUE_AT of itself, and is dark. */
  const darkSheet = (p) => !!p && p.blur && p.alpha < opaqueAt && p.lum < darkAt;
  /** Art painted light: a filter that inverts it to white, or a stroke or fill that is already light and solid. */
  const artLight = (s) =>
    /invert\((1|100%)\)/.test(s.filter || '') ||
    [s.stroke, s.fill].some((c) => c && c !== 'none' && alphaOf(c) >= inkAt && lumOf(c) > lightAt);
  /** The first surface behind the element, in its own paint and then up its ancestors. A thin light tile does not
   *  end the walk: one surface further decides, and a dark frosted sheet there is the backing. Everything else is
   *  the first surface found, as it has always been. */
  const backing = (el) => {
    let thin = null;
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      const here = (p, node) => ({ ...p, node, hops: n === el ? 'itself' : pathOf(n) });
      let found = paints(s) ? here(paints(s), short(n)) : null;
      if (!found) {
        for (const pseudo of ['::before', '::after']) {
          const ps = getComputedStyle(n, pseudo);
          if (!ps.content || ps.content === 'none') continue;
          const layer = paints(ps);
          if (layer) {
            found = here(layer, `${short(n)}${pseudo}`);
            break;
          }
        }
      }
      if (!found) continue;
      if (!thin) {
        if (!thinTile(found)) return found;
        thin = found;
        continue;
      }
      return darkSheet(found) ? found : thin;
    }
    return thin || { alpha: 1, lum: 1, how: 'the page background', node: 'html', hops: 'html', blur: false, image: false };
  };

  const rows = [];
  const add = (el, kind, text) => {
    const b = backing(el);
    const s = getComputedStyle(el);
    const glow = kind === 'art' ? shadows(s.filter) : quiet(s.textShadow);
    const hasGlow = bright(glow);
    // The second half of the rule: a white glow only helps dark, solid ink, and light ink on a dark sheet needs none.
    const ink = { alpha: alphaOf(s.color), lum: lumOf(s.color) };
    // CF-C011: the same is true of a light shape drawn on a dark frosted sheet — a bloom of white round white says
    // nothing. And the project's own light blue, painted solid, is an accent rather than a mid tone: on a dark frosted
    // sheet it needs no bloom either. Every other verdict is the one that was already made.
    const lightOnDark =
      (kind === 'text' && ink.lum > lightAt && b.lum < darkAt) ||
      (kind === 'text' && ink.alpha >= inkAt && ink.lum >= accentAt && darkSheet(b)) ||
      (kind === 'art' && darkSheet(b) && artLight(s));
    const why = kind !== 'text' || !hasGlow ? null : ink.alpha < inkAt ? 'in a faded ink' : ink.lum >= darkAt ? (lightOnDark ? 'as light ink on a dark sheet' : 'in ink too light for a white bloom') : null;
    // CF-C008's third rule: the underline of a link that carries the glow is part of what glows, so it is solid too.
    const underline = kind === 'text' && el.tagName === 'A' && (s.textDecorationLine || '').includes('underline') && hasGlow;
    rows.push({
      kind,
      sel: pathOf(el),
      text: (text || '').replace(/\s+/g, ' ').slice(0, 44),
      seeThrough: b.alpha < opaqueAt,
      surface: `${b.node} ${b.how}`,
      hops: b.hops,
      exempt: exemptSel.some((e) => el.matches(e) || el.closest(e)),
      hasGlow,
      colour: s.color,
      faded: why !== null,
      why,
      lightOnDark,
      underline,
      decor: s.textDecorationColor,
      thin: underline && alphaOf(s.textDecorationColor) < inkAt,
    });
  };

  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'img' || tag === 'svg') {
      if (hiddenFromView(el) || insideGraphic(el) || !named(el)) continue; // decoration, or part of a graphic
      add(el, 'art', el.getAttribute('alt') || el.getAttribute('aria-label'));
      continue;
    }
    if (el.namespaceURI && el.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      if (hiddenFromView(el) || insideGraphic(el)) continue;
      const t = ownText(el);
      if (!t) continue;
      add(el, 'text', t); // <text> of a drawing that is not itself named
      continue;
    }
    const t = ownText(el);
    if (!t) continue;
    add(el, 'text', t);
  }
  return rows;
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
const lines = [];
const offenders = [];
let underlined = 0; // the glowing links seen, on every screen
const thinUnderlines = []; // of them, the ones whose underline is not solid ink
let failed = 0;
const exemptSel = EXEMPT.map((e) => e.sel);

const survey = (page) => page.evaluate(SURVEY, [exemptSel, OPAQUE_AT, MIN_BLUR, INK_AT, DARK_AT, LIGHT_AT, THIN_AT, ACCENT_AT]);

/** Judge one screen: the glass half of the rule, then the ink half. */
async function screen(page, size, name) {
  if (!keep(`${size} ${name}`)) return;
  const rows = await survey(page);
  const onGlass = rows.filter((r) => r.seeThrough);
  const bad = onGlass.filter((r) => !r.hasGlow && !r.exempt && !r.lightOnDark);
  const faded = rows.filter((r) => r.faded && !r.exempt);
  if (process.env.PROBE) {
    for (const r of onGlass) console.log(`probe ${size} ${name}  ${r.seeThrough ? 'GLASS' : 'solid'} ${r.exempt ? 'EXEMPT' : '      '} ${r.hasGlow ? 'glow' : 'NONE'}  ${r.lightOnDark ? 'light-on-dark' : '             '}  ${r.sel.padEnd(42)} ${r.surface.padEnd(26)} ${r.kind.padEnd(4)} ${r.colour.padEnd(26)} "${r.text}"`);
  }
  const ok = bad.length === 0 && faded.length === 0;
  if (!ok) {
    failed++;
    lines.push(`FAIL ${size} ${name}: ${bad.length} of ${onGlass.length} texts on glass without the glow, ${faded.length} glowing in ink that cannot carry it`);
    for (const r of bad) offenders.push(`    ${size} ${name}\n      ${r.kind} ${r.sel}  on ${r.surface} (behind: ${r.hops})\n      first words: "${r.text}"`);
    for (const r of faded) offenders.push(`    ${size} ${name}\n      ${r.kind} ${r.sel}  glowing ${r.why}: ${r.colour}\n      first words: "${r.text}"`);
  } else {
    lines.push(`PASS ${size} ${name}: ${onGlass.length} texts on glass, all with the glow, and every glowing text is dark solid ink`);
  }
  // The third rule, counted over every screen and reported once: an underline that glows is ink, not a watermark.
  for (const r of rows.filter((x) => x.underline)) {
    underlined += 1;
    if (r.thin && !r.exempt) thinUnderlines.push(`    ${size} ${name}\n      link ${r.sel}  underlined in ${r.decor} while it carries the glow\n      first words: "${r.text}"`);
  }
}

/** Wait for the page to come to rest: the film of the stop has landed on this scene, nothing that makes the frame
 *  is half faded, and no animation or transition still runs on it. Never a sleep: the story layer says when it is
 *  settled, and `document.getAnimations()` says when the rest has come to rest. */
const atRest = (page, scene = null) =>
  page.waitForFunction((s) => {
    const layer = document.querySelector('.story-layer');
    if (layer && (layer.dataset.settled !== '1' || (s && layer.dataset.scene !== s))) return false;
    const parts = [
      document.querySelector('#panel'),
      document.querySelector('.stage-caption'),
      ...document.querySelectorAll('.story-mark'),
      ...document.querySelectorAll('.story-chip'),
      ...document.querySelectorAll('#stage-media img'),
      ...document.querySelectorAll('dialog'),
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
  }, scene, { timeout: 60000 });

/** Show one scenario through the review hook and wait for the page to say it is there. */
async function show(page, id) {
  const stop = id === 'seat' || id === 'scope' ? 'intro' : id.split('.')[0];
  await page.evaluate((i) => window.craftitReview.show(i), id);
  await page.waitForFunction((i) => {
    const prompt = document.querySelector('.jr-q-prompt');
    if (i === 'seat') return !!document.querySelector('.seat-col-title') && document.querySelectorAll('.seat-col .jr-opt').length === 12;
    if (i === 'scope') return !!prompt && !document.querySelector('#journey').dataset.stop && document.querySelectorAll('.jr-opt').length > 0;
    return !!prompt && document.querySelector('#journey').dataset.stop === i.split('.')[0] && document.querySelectorAll('.jr-opt').length > 0;
  }, id, { timeout: 30000 });
  await atRest(page, stop);
}

/** Click through to the end of the journey, by state only. */
async function finish(page) {
  await page.click('#begin');
  for (let i = 0; i < 30; i++) {
    if (await page.evaluate(() => document.body.classList.contains('has-report'))) break;
    await page.waitForSelector('.jr-opt', { state: 'visible', timeout: 10000 });
    const before = await page.locator('.jr-q-prompt').textContent();
    const regular = page.locator('.jr-opt[data-id="regular"]');
    const target = (await regular.count()) ? regular.first() : page.locator('.jr-opt').first();
    await target.click();
    await page.waitForFunction((t) => document.body.classList.contains('has-report') || (document.querySelector('.jr-q-prompt') && document.querySelector('.jr-q-prompt').textContent !== t), before, { timeout: 15000 });
  }
  await page.waitForFunction(() => document.body.classList.contains('has-report'), null, { timeout: 30000 });
  await atRest(page, 'results');
}

const STOPS = [
  ['learning', 'learning.share', 'learning.share.make'],
  ['business', 'business.circular', 'business.circular.make'],
  ['legislation', 'legislation.hear', 'legislation.hear.make'],
  ['digital', 'digital.access', 'digital.access.make'],
  ['heritage', 'heritage.source', 'heritage.source.make'],
  ['ethics', 'ethics.fair', 'ethics.fair.business'],
];

/** ONLY=1440x900,report walks a part of the route while a screen is being fixed; the full walk is the default. */
const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map((s) => s.trim()) : null;
const keep = (label) => !ONLY || ONLY.some((w) => label.includes(w));

try {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const size = `${w}x${h}`;
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(`${base}/?review=1`);
    await page.waitForFunction(() => !!window.craftitReview, null, { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await atRest(page, 'intro');
    await screen(page, size, 'intro');

    await page.click('#definition-open');
    await page.waitForFunction(() => document.querySelector('#definition')?.open === true, null, { timeout: 15000 });
    await atRest(page, 'intro');
    await screen(page, size, 'dialog');
    await page.evaluate(() => document.querySelector('#definition').close());
    await page.waitForFunction(() => document.querySelector('#definition')?.open === false, null, { timeout: 10000 });

    await show(page, 'seat');
    await screen(page, size, 'seat');

    await show(page, 'scope');
    await screen(page, size, 'scope');

    for (const [stop, first, follow] of STOPS) {
      await show(page, first);
      await screen(page, size, `travel/${stop}`);
      await show(page, follow);
      await screen(page, size, `travel/${stop} follow-up`);
    }

    await page.goto(`${base}/`);
    await page.waitForSelector('#begin');
    await finish(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await screen(page, size, 'results');
    await screen(page, size, 'report');
    await page.click('.size-opt[data-size="medium"]');
    await page.waitForFunction(() => document.querySelectorAll('.size-opt[aria-pressed="true"]').length === 1, null, { timeout: 20000 });
    await atRest(page, 'results');
    await screen(page, size, 'report size answered');

    for (const [file, waiter] of [
      ['resources.html', () => document.querySelectorAll('.res-card').length > 0],
      ['privacy.html', () => document.querySelectorAll('.plain-card').length > 0],
      ['responses.html', () => document.querySelector('#records-file')],
    ]) {
      await page.goto(`${base}/${file}`);
      await page.waitForFunction(waiter, null, { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);
      await atRest(page);
      await screen(page, size, file.replace('.html', ''));
    }

    if (errors.length) {
      failed++;
      lines.push(`FAIL ${size}: ${errors.length} page errors`);
      offenders.push(`    page errors: ${errors.join(' | ')}`);
    }
    await page.close();
  }

  if (thinUnderlines.length) {
    failed++;
    lines.push(`FAIL underlines: ${thinUnderlines.length} of ${underlined} glowing underlined links are underlined in ink that is not solid`);
    for (const t of thinUnderlines) offenders.push(t);
  } else {
    lines.push(`PASS underlines: ${underlined} glowing underlined links, every one of them underlined in solid ink`);
  }

  /* The four pictures for the lead, at device scale 2 and each after the page has come to rest: the caption tile, the
   * header and the rail on the learning stop, and the caption tile on the ethics stop, whose photograph is the darkest
   * of the six. `show` waits for the rest, so every one of them is a frame of a page that has stopped moving. */
  const shot = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await shot.goto(`${base}/?review=1`);
  await shot.waitForFunction(() => !!window.craftitReview, null, { timeout: 30000 });
  await show(shot, STOPS[0][1]);
  await shot.locator('#stage-caption').screenshot({ path: `${shots}/halo-caption.png` });
  await shot.locator('.stage-header').screenshot({ path: `${shots}/halo-header.png` });
  await shot.locator('#rail').screenshot({ path: `${shots}/halo-rail.png` });
  await show(shot, STOPS[5][1]);
  await shot.locator('#stage-caption').screenshot({ path: `${shots}/halo-caption-ethics.png` });
  await shot.close();
} finally {
  await browser.close();
  server.close();
}

console.log(lines.join('\n'));
if (offenders.length) console.log(`\nOffenders:\n${offenders.join('\n')}`);
console.log(failed ? `HALO CHECK FAIL (${failed})` : 'HALO CHECK PASS');
process.exitCode = failed ? 1 : 0;
