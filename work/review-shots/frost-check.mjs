/** Run from the repo root: node work/review-shots/frost-check.mjs
 *  PROBE=1 node work/review-shots/frost-check.mjs   (prints every surface, every line of type and its numbers)
 *
 * CF-C011: the assessment screens are frosted glass with white type, and everything else is not.
 *
 * A sheet of the frost is measured as the look is specified:
 *
 *  - it blurs what stands behind it: a `backdrop-filter` with a blur of MIN_BLUR px or more;
 *  - it tints that blurred photograph with a dark neutral: a `background-color` whose relative luminance is under
 *    SHEET_LUM and whose alpha lies in the band SHEET_ALPHA (0.20 to 0.62, the brief's ceiling);
 *  - it has a light edge: a border of EDGE_PX or more in a colour that is light;
 *  - everything written on it is white at alpha 1 (TEXT_LUM) or one of the two accents the brief names — the gold and
 *    the light blue of a heading's second line — and no line of it carries a white glow: no `text-shadow` layer that is
 *    white and blurred GLOW_PX or more. The dark type shade is not a glow and stays.
 *
 * A tile inside a sheet — an answer, a seat, a row of the focus list — paints no dark tint and blurs nothing of its
 * own: it is the sheet's white film (TILE_ALPHA, 0.06 to 0.20 at rest) with a light edge, and what stands behind it is
 * the sheet it stands on, which is measured with the sheet's own blur rule.
 *
 * The logo and the line icons are drawn, not written, so they are read as art: the logo is inverted to white, and every
 * icon stroke on a frosted sheet is light, with the one gold accent stroke still gold.
 *
 * Two surfaces the visitor sees on these screens are deliberately NOT of the frost, and this check says so with their
 * own numbers instead of exempting them silently:
 *
 *  - `#stage-caption`, the smoked tile under the photograph: navy at 0.62, `blur(16px) saturate(1.1)`, an edge of
 *    white at 0.3, its shadow and its dark type shade. caption-check.mjs:532-536 compares each of those strings, and
 *    its 539 pins the chip beside it, so they are asserted here as they are and not as a frost panel.
 *  - `.story-chip`, the words of a story mark: white at 0.88 with the stage's `--glass-blur` behind it and navy words
 *    on it. story-check.mjs:372 and :377 pin the ink and the blur.
 *
 * What is out of scope is asserted the same way, from the other side: with the report open, on the resources page and
 * on the privacy page, every surface the brief leaves alone is expected to paint EXACTLY the values read off the base
 * commit 49fce49 (a `git archive` of it, served and measured with the same navigation). Those values are the desktop
 * sheet's: a phone page is already shaped differently on the base commit, so on 390x844 the sheets are held to the
 * rule that cannot be a responsive difference — a light sheet under dark ink, and no frost tint anywhere near them.
 * Light glass, navy ink, the white glow — if any of these numbers move, this check says so.
 *
 * The bin is only on screen while a shape is carried, so the check carries one: a click on a free spot of the
 * photograph, a press on the shape that lands there and a travel past the carry threshold. It is read at rest and
 * armed, and its red ring is expected to survive the frost. Nothing is slept for: as in halo-check.mjs every step
 * waits on the page's own state — the review hook, the rendered question, the story layer's `settled` flag, the
 * dialog's `open`, the report's `has-report`, and nothing still animating.
 *
 * Fifteen pictures go to work/review-shots: frost-intro, frost-dialog, frost-seat, frost-network, frost-<stop> for
 * each of the six stops and frost-results at 1440x900, and frost-phone-intro, frost-phone-seat, frost-phone-learning
 * and frost-phone-results at 390x844.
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

const MIN_BLUR = 24; // px, of the panel backdrop the look is built on: blur(30px)
const SHEET_LUM = 0.05; // a sheet's own colour is dark below this (rgba(28,30,38,·) is 0.0135)
const SHEET_ALPHA = [0.2, 0.62]; // the brief's band: 0.30 to start, no screen above 0.62
const TILE_ALPHA = [0.06, 0.2]; // the white film of an inner tile, at rest
const EDGE_PX = 1; // a hairline of light around every sheet and tile
const EDGE_ALPHA = 0.15; // …that is there: white at the 0.18 of a tile is the thinnest of them
const TEXT_LUM = 0.85; // white type; the accents are matched by value instead
const GLOW_PX = 8; // a white text-shadow layer blurred this much is the glow the frost must not carry
const GOLD = 'rgb(217, 177, 59)'; // var(--gold), and a heading's rule and dot
const SKY = 'rgb(142, 197, 234)'; // var(--sky), the second line of the two big headings

/** The accents, matched on their computed value. Anything else has to be white. */
const ACCENTS = [GOLD, SKY];

/** What every screen of the assessment shows, and which of its surfaces are sheets and which are tiles. The bin is
 *  not in a screen's list: it is read in its own pass, because a carry brings it out. */
const HEAD = ['a.brand', '.stage-header > .quiet-link'];
const RAIL = '#rail::before';
const SCREENS = [
  { name: 'intro', group: 'intro', sheets: [...HEAD, '#intro'], tiles: [], shot: 'frost-intro.png', phone: 'frost-phone-intro.png' },
  { name: 'dialog', group: 'intro', sheets: [...HEAD, '#intro', 'dialog#definition'], tiles: [], shot: 'frost-dialog.png', phone: null },
  { name: 'seat', group: 'seat', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-seat.png', phone: 'frost-phone-seat.png' },
  { name: 'network', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-network.png', phone: null },
  { name: 'learning', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-learning.png', phone: 'frost-phone-learning.png' },
  { name: 'business', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-business.png', phone: null },
  { name: 'legislation', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-legislation.png', phone: null },
  { name: 'digital', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-digital.png', phone: null },
  { name: 'heritage', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-heritage.png', phone: null },
  { name: 'ethics', group: 'stop', sheets: [...HEAD, 'section.jr-q', RAIL], tiles: ['button.jr-opt'], shot: 'frost-ethics.png', phone: null },
  { name: 'results', group: 'results', sheets: [...HEAD, '.radar-glass', '.result-focus'], tiles: ['.focus-item'], shot: 'frost-results.png', phone: 'frost-phone-results.png' },
];

/** The solid things of the frost scope that are objects rather than glass: they keep the project's navy type. */
const SOLID = [
  { sel: '.jr-intro .btn', background: 'rgb(217, 177, 59)', colour: 'rgb(11, 28, 45)', textShadow: 'none' },
];

/** The two surfaces of the stage that are not of the frost, with the numbers that pin them (see the header). */
const PINNED = [
  {
    sel: '#stage-caption',
    background: 'rgba(11, 28, 45, 0.62)',
    blur: 'blur(16px) saturate(1.1)',
    border: '1px rgba(255, 255, 255, 0.3)',
    shadow: 'rgba(11, 28, 45, 0.3) 0px 14px 40px 0px',
    colour: 'rgb(255, 255, 255)',
    textShadow: 'rgba(0, 0, 0, 0.35) 0px 1px 2px',
    why: 'caption-check.mjs:532-536',
  },
  {
    sel: '.story-chip',
    background: 'rgba(255, 255, 255, 0.88)',
    blur: 'blur(9px) saturate(1.08) brightness(1.16)',
    colour: 'rgb(11, 28, 45)',
    why: 'caption-check.mjs:539 and story-check.mjs:372,:377',
  },
];

/* CF-R013: the frost tints the panels and nothing else. Every element or pseudo-element that lies over more than half
   of the stage — the scrim, the media box and its inline preview, the photograph itself, the layers drawn over it, the
   containers — is read here against the five computed values measured ON 49fce49 with this same walk and this same
   navigation, and written below as constants. `null` is Chrome's own computed value for nothing: `background-image:
   none`, `filter: none`. The tuples that differ between the screens or the two sizes are keyed "group/size". */
const WASH_COVER = 0.5; // more than half of the stage
const T = (backgroundImage, backgroundColor, display = 'block', extra = {}) => ({ backgroundImage, backgroundColor, opacity: '1', filter: null, display, ...extra });
const CLEAR = [null, 'rgba(0, 0, 0, 0)']; // paints nothing, filters nothing
const WASH = {
  'div.jr-scrim': {
    'intro/*': T('linear-gradient(90deg, rgba(255, 255, 255, 0.3), rgba(0, 0, 0, 0) 60%)', 'rgba(0, 0, 0, 0)'),
    'seat/*': T(null, 'rgba(255, 255, 255, 0.18)'),
    'stop/1440x900': T('linear-gradient(0deg, rgba(255, 255, 255, 0.55), rgba(0, 0, 0, 0) 16%)', 'rgba(0, 0, 0, 0)'),
    'stop/390x844': T('linear-gradient(0deg, rgba(255, 255, 255, 0.45), rgba(0, 0, 0, 0) 40%)', 'rgba(0, 0, 0, 0)'),
    'results/*': T(null, 'rgba(255, 255, 255, 0.3)'),
  },
  'div#stage-media.jr-media': { '*': T(...CLEAR) },
  // The inline blurred preview the page paints before the photograph decodes; the rest of the value is the data URI
  // written in index.html, which the frost does not own.
  'div#stage-media.jr-media::before': { '*': T('url("data:image/webp;base64,UklGRiABAABXRUJQVlA4IBQBAAAwBwCdASogABIAPt1apkyopSOiMAgBEBuJbACdMoMcvRn6Gpai', 'rgba(0, 0, 0, 0)', 'block', { filter: 'blur(30px)', prefix: true }) },
  'picture.jr-still': { '*': T(...CLEAR) },
  img: { '*': T(...CLEAR) },
  'div#effects': { '*': T(...CLEAR) },
  'div.sticker-layer': { '*': T(...CLEAR) },
  'div.story-layer.is-on': { '*': T(...CLEAR) },
  'div#panel.jr-panel.is-chooser': { '*': T(...CLEAR, 'flex') },
  'div#panel.jr-panel': { '*': T(...CLEAR, 'flex') },
  'div#results.jr-results': { '*': T(...CLEAR, 'grid') },
  'fieldset.jr-opts.is-columns': { 'seat/1440x900': T(...CLEAR, 'grid'), 'seat/390x844': T(...CLEAR, 'flex') },
  'section.jr-stage': { '*': T(null, 'rgb(234, 245, 252)'), 'stop/390x844': T(null, 'rgb(234, 245, 252)', 'flex'), 'results/390x844': T(null, 'rgb(234, 245, 252)', 'flex') },
};

/** The surfaces of the frost that may lie over the stage and are measured by the rules above instead of these. */
const WASH_EXEMPT = ['#stage-caption', '.sticker-bin', '.jr-rail', '.story-chip', '.story-ring', '.story-stem'];
const WASH_RULES = { cover: WASH_COVER, exempt: WASH_EXEMPT }; // carried into the page, where the module scope is not

const washTuple = (name, group, size) => {
  const entry = WASH[name];
  if (!entry) return null;
  return entry[`${group}/${size}`] || entry[`${group}/*`] || entry['*'] || null;
};

/** The look of everything the brief leaves alone, read off 49fce49 with this same navigation. `blur: null` means no
 *  backdrop-filter; `glow: true` means the white halo text-shadow of the light glass, layer for layer. */
const OUT = {
  report: [
    { sel: '.report-hero-glass', sheet: true, background: 'rgba(255, 255, 255, 0.82)', colour: 'rgb(11, 28, 45)', glow: true, blur: 'blur(16px) saturate(1.1)', border: '1px rgba(255, 255, 255, 0.8)', shadow: 'rgba(11, 28, 45, 0.16) 0px 18px 50px 0px', radius: '14px' },
    { sel: '.size-step', sheet: true, background: 'rgba(255, 255, 255, 0.82)', colour: 'rgb(11, 28, 45)', glow: true, blur: 'blur(16px) saturate(1.1)', border: '1px rgba(11, 28, 45, 0.16)', shadow: 'rgba(11, 28, 45, 0.1) 0px 18px 50px 0px', radius: '14px' },
    { sel: '.size-opt:not([aria-pressed="true"])', background: 'rgb(255, 255, 255)', colour: 'rgb(11, 28, 45)', glow: false, blur: null, border: '1px rgba(11, 28, 45, 0.24)', radius: '3px' },
    { sel: '.size-opt[aria-pressed="true"]', background: 'rgb(11, 28, 45)', colour: 'rgb(255, 255, 255)', glow: false, blur: null, border: '1px rgb(11, 28, 45)', radius: '3px' },
    { sel: '.pilot-bar', sheet: true, background: 'rgba(255, 255, 255, 0.44)', colour: 'rgb(11, 28, 45)', glow: true, blur: 'blur(9px) saturate(1.08) brightness(1.16)' },
    { sel: '.au-survey', sheet: true, background: 'rgba(0, 0, 0, 0)', bgImage: 'linear-gradient(rgb(234, 245, 252), rgb(255, 255, 255) 140px', colour: 'rgb(11, 28, 45)', blur: null, border: '1px rgba(11, 28, 45, 0.24)', radius: '14px' },
    { sel: '.au-legend', background: 'rgba(142, 197, 234, 0.16)', colour: 'rgb(11, 28, 45)', glow: true, blur: null, radius: '10px' },
    { sel: '.au-tag', background: 'rgba(217, 177, 59, 0.14)', colour: 'rgb(11, 28, 45)', glow: true, blur: null, border: '1px rgba(11, 28, 45, 0.55)', radius: '999px' },
  ],
  resources: [
    { sel: '.res-glass', sheet: true, background: 'rgba(255, 255, 255, 0.86)', colour: 'rgb(11, 28, 45)', glow: true, blur: 'blur(14px) saturate(1.05)', border: '1px rgba(255, 255, 255, 0.8)', shadow: 'rgba(11, 28, 45, 0.16) 0px 10px 30px 0px', radius: '10px' },
    { sel: '.res-pill', background: 'rgb(217, 177, 59)', colour: 'rgb(11, 28, 45)', glow: false, blur: null, radius: '999px' },
    { sel: '.res-stock-type', background: 'rgba(11, 28, 45, 0.46)', colour: 'rgb(255, 255, 255)', glow: false, blur: 'blur(6px)', radius: '999px' },
    { sel: '.res-card', sheet: true, background: 'rgb(234, 245, 252)', colour: 'rgb(11, 28, 45)', glow: false, blur: null, border: '1px rgba(11, 28, 45, 0.24)', radius: '14px' },
  ],
  privacy: [
    { sel: '.plain-card', sheet: true, background: 'rgba(255, 255, 255, 0.44)', colour: 'rgb(11, 28, 45)', glow: true, blur: null, border: '1px rgba(255, 255, 255, 0.6)', shadow: 'rgba(11, 28, 45, 0.14) 0px 14px 40px 0px', radius: '12px' },
  ],
};

const GLOW_TEXT = 'rgba(255, 255, 255, 0.9) 0px 0px 1px, rgba(255, 255, 255, 0.85) 0px 0px 12px';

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

/** One walk of one screen, in the page. Returns the sheets, the tiles, the lines of type inside them, the art, the
 *  values of any selector asked for by name (the pinned surfaces, the solid objects, the out-of-scope table), and the
 *  five painted values of everything that lies over more than half of the stage (the wash, against 49fce49). */
const LOOK = ([screens, asks, solidSels, group, size, washRules]) => {
  const num = (c) => {
    const m = /\(([^)]*)\)/.exec(c || '');
    if (!m) return null;
    const parts = m[1].trim().split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (parts.length < 3 || parts.slice(0, 3).some(Number.isNaN)) return null;
    return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
  };
  const lum = (c) => {
    const p = num(c);
    if (!p) return null;
    const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
  };
  const alphaOf = (c) => {
    const p = num(c);
    return p ? p[3] : c === 'transparent' ? 0 : c ? 1 : null;
  };
  const blurOf = (s) => {
    let best = 0;
    for (const v of [s.backdropFilter, s.webkitBackdropFilter]) {
      for (const m of String(v || '').matchAll(/blur\(([\d.]+)px\)/g)) best = Math.max(best, parseFloat(m[1]));
    }
    return best;
  };
  const px = (v) => parseFloat(v) || 0;
  const onScreen = (el, c) => {
    const r = el.getBoundingClientRect();
    return r.width > 3 && r.height > 3 && c.visibility !== 'hidden' && c.display !== 'none' && Number(c.opacity) > 0.01;
  };
  const isFrostFree = (el) => !el.closest('#report,.stage-caption,.story-layer,.sticker-layer,.sr-only,[aria-hidden="true"]');
  // A solid object that stands on a sheet — the gold button of the intro — keeps the project's navy type, and is read
  // by the SOLID table instead. Its shade is not a glow, so it is dropped from the art walk too.
  const solidS = solidSels.join(',');
  const onSolid = (el) => {
    try {
      return solidS ? !!el.closest(solidS) : false;
    } catch {
      return false;
    }
  };
  // The name reads as the rule: what comes back is the part of the shadow that must not be there. A layer whose colour
  // cannot be read, or that is dark (the type shade the frost carries), comes back empty and is not a glow.
  const noHalo = (s) => {
    if (!s || s === 'none') return '';
    return s
      .split(/,\s(?![^(]*\))/)
      .filter((layer) => {
        const col = layer.match(/rgba?\([^)]*\)/)?.[0];
        if (!col) return false;
        const blurred = Math.max(...[...layer.matchAll(/(\d+(?:\.\d+)?)px/g)].map((m) => parseFloat(m[1])), 0);
        return lum(col) > 0.85 && alphaOf(col) > 0.1 && blurred >= 8; // 8 = GLOW_PX, the threshold this file judges by
      })
      .join(', ');
  };
  const surface = (el, sel, pseudo) => {
    const c = getComputedStyle(el, pseudo);
    const box = el.getBoundingClientRect();
    const edge = [[c.borderTopWidth, c.borderTopColor], [c.borderBottomWidth, c.borderBottomColor]]
      .map(([w, col]) => ({ w: px(w), a: alphaOf(col), l: lum(col) }))
      .filter((e) => e.w > 0 && e.a !== null && e.a >= 0.02)
      .sort((x, y) => y.a * y.l - x.a * x.l)[0];
    return {
      sel,
      host: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''),
      box: [Math.round(box.width), Math.round(box.height)],
      on: onScreen(el, c),
      background: c.backgroundColor,
      bgLum: lum(c.backgroundColor),
      bgAlpha: alphaOf(c.backgroundColor),
      blur: blurOf(c),
      edgeWidth: edge ? edge.w : 0,
      edgeColour: edge ? edge.a * edge.l : 0,
      edgeRaw: edge ? `${edge.w}px` : 'none',
      radius: c.borderTopLeftRadius,
      shadow: c.boxShadow === 'none' ? null : c.boxShadow,
    };
  };
  const textsOf = (host) => {
    const out = [];
    for (const el of host.querySelectorAll('*')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own || !isFrostFree(el) || onSolid(el)) continue;
      const c = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || c.visibility === 'hidden' || Number(c.opacity) < 0.01) continue;
      const shade = c.textShadow === 'none' ? null : c.textShadow;
      out.push({
        in: null,
        sel: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''),
        text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 48),
        colour: c.color,
        lum: lum(c.color),
        alpha: alphaOf(c.color),
        shade,
        halo: noHalo(shade),
      });
    }
    return out;
  };
  const artOf = (host) => {
    const out = [];
    for (const el of host.querySelectorAll('img,svg')) {
      if (!isFrostFree(el) || onSolid(el)) continue;
      const c = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width < 3 || r.height < 3) continue;
      out.push({ kind: el.tagName.toLowerCase(), sel: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''), filter: c.filter === 'none' ? null : c.filter, stroke: c.stroke === 'none' ? null : c.stroke, strokeLum: c.stroke && c.stroke !== 'none' ? lum(c.stroke) : null, colour: c.color, halo: noHalo(c.textShadow) });
    }
    return out;
  };

  const sheets = [];
  const tiles = [];
  const texts = [];
  const art = [];
  const hosts = new Map();
  for (const screen of screens) {
    for (const [list, kind] of [[screen.sheets, 'sheet'], [screen.tiles, 'tile']]) {
      for (const sel of list) {
        const pseudo = /::(before|after)$/.exec(sel);
        const hostSel = pseudo ? sel.replace(/::(before|after)$/, '') : sel;
        const host = document.querySelector(hostSel);
        if (!host) continue;
        const row = surface(host, sel, pseudo ? `::${pseudo[1]}` : null);
        hosts.set(row, host);
        row.kind = kind;
        row.screen = screen.name;
        (kind === 'sheet' ? sheets : tiles).push(row);
        for (const t of textsOf(host)) if (t.lum !== null) texts.push({ ...t, screen: screen.name, in: sel });
        for (const a of artOf(host)) art.push({ ...a, screen: screen.name, in: sel });
      }
    }
  }
  const read = [];
  for (const ask of asks) {
    for (const el of document.querySelectorAll(ask.sel)) {
      const c = getComputedStyle(el);
      read.push({
        group: ask.group,
        sel: ask.sel,
        on: onScreen(el, c),
        background: c.backgroundColor,
        bgImage: c.backgroundImage === 'none' ? null : c.backgroundImage.slice(0, 70),
        colour: c.color,
        textShadow: c.textShadow === 'none' ? null : c.textShadow,
        blur: c.backdropFilter !== 'none' ? c.backdropFilter : c.webkitBackdropFilter !== 'none' ? c.webkitBackdropFilter : null,
        border: `${c.borderTopWidth} ${c.borderTopColor}`,
        shadow: c.boxShadow === 'none' ? null : c.boxShadow,
        radius: c.borderTopLeftRadius,
        filter: c.filter === 'none' ? null : c.filter,
      });
    }
  }
  // What stands behind a tile: the nearest ancestor that blurs something of its own.
  const sheetBehind = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const c = getComputedStyle(p);
      const b = blurOf(c);
      if (b) return { sel: p.tagName.toLowerCase() + (p.id ? `#${p.id}` : ''), blur: b, background: c.backgroundColor, bgLum: lum(c.backgroundColor), bgAlpha: alphaOf(c.backgroundColor) };
    }
    return null;
  };
  for (const t of tiles) t.behind = sheetBehind(hosts.get(t));

  /* The wash over the photograph: everything that lies over more than half of the stage, read as five computed values
     so that the frost can tint the panels and nothing else. A surface of the frost itself is not part of this walk —
     the sheets and tiles of the screen are measured by the rules above. */
  const wash = [];
  const stage = document.querySelector('.jr-stage');
  if (stage && screens.length) {
    const sb = stage.getBoundingClientRect();
    const surfaces = [];
    for (const s of screens) for (const sel of s.sheets.concat(s.tiles)) surfaces.push(sel.replace(/::(before|after)$/, ''));
    const exempt = surfaces.concat(washRules.exempt).filter(Boolean).join(',');
    const tag = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : '');
    const isSurface = (el) => {
      try {
        return !!exempt && el.matches(exempt);
      } catch {
        return false;
      }
    };
    const row = (el, pseudo) => {
      const c = getComputedStyle(el, pseudo);
      if (pseudo && (!c.content || c.content === 'none')) return;
      if (c.display === 'none') return;
      const r = el.getBoundingClientRect();
      const w = Math.min(r.right, sb.right) - Math.max(r.left, sb.left);
      const h = Math.min(r.bottom, sb.bottom) - Math.max(r.top, sb.top);
      if (w <= 0 || h <= 0) return;
      const cover = (w * h) / (sb.width * sb.height);
      if (cover <= washRules.cover) return;
      if (isSurface(el)) return;
      wash.push({
        name: tag(el) + (pseudo || ''),
        cover: Number(cover.toFixed(2)),
        backgroundImage: c.backgroundImage === 'none' ? null : c.backgroundImage,
        backgroundColor: c.backgroundColor,
        opacity: c.opacity,
        filter: c.filter === 'none' ? null : c.filter,
        display: c.display,
      });
    };
    row(stage, null);
    for (const el of stage.querySelectorAll('*')) {
      row(el, null);
      row(el, '::before');
      row(el, '::after');
    }
  }
  return { sheets, tiles, texts, art, read, wash };
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
const lines = [];
const fail = (where, what) => {
  lines.push(`FAIL ${where}: ${what}`);
};
const pass = (where, what) => lines.push(`PASS ${where}: ${what}`);
let failed = 0;

const ask = [];
for (const [group, list] of Object.entries(OUT)) for (const o of list) ask.push({ group, sel: o.sel });
for (const p of PINNED) ask.push({ group: 'pinned', sel: p.sel });
for (const s of SOLID) ask.push({ group: 'solid', sel: s.sel });
ask.push({ group: 'logo', sel: 'a.brand img' });

/** Judge one screen from the rows the page measured. */
function judge(size, screen, rows) {
  const where = `${size} ${screen}`;
  const bad = [];
  const sheets = rows.sheets.filter((s) => s.screen === screen && s.on);
  const tiles = rows.tiles.filter((t) => t.screen === screen && t.on);
  for (const s of sheets) {
    if (s.blur < MIN_BLUR) bad.push(`${s.sel} blurs ${s.blur}px, under ${MIN_BLUR}`);
    if (!(s.bgLum < SHEET_LUM)) bad.push(`${s.sel} paints ${s.background} (L ${s.bgLum === null ? '?' : s.bgLum.toFixed(4)}), not a dark tint`);
    if (s.bgAlpha < SHEET_ALPHA[0] || s.bgAlpha > SHEET_ALPHA[1]) bad.push(`${s.sel} tints at ${s.bgAlpha}, outside ${SHEET_ALPHA.join('-')}`);
    if (s.edgeWidth < EDGE_PX || s.edgeColour < EDGE_ALPHA) bad.push(`${s.sel} has no light edge (${s.edgeRaw}, ${s.edgeColour.toFixed(2)} of light)`);
    if (s.shadow && /rgba?\(255, 255, 255[^)]*\)[^,]*(?:\b(?:[89]|[1-9]\d+)px)/.test(s.shadow)) bad.push(`${s.sel} glows white behind its own edge: ${s.shadow}`);
  }
  for (const t of tiles) {
    const white = num255(t.background);
    if (!white) bad.push(`${t.sel} paints ${t.background}, not a white film`);
    else if (t.bgAlpha < TILE_ALPHA[0] || t.bgAlpha > TILE_ALPHA[1]) bad.push(`${t.sel} films at ${t.bgAlpha}, outside ${TILE_ALPHA.join('-')}`);
    if (t.blur >= MIN_BLUR) bad.push(`${t.sel} blurs for itself (${t.blur}px): a tile shows its sheet`);
    if (t.edgeWidth < EDGE_PX || t.edgeColour < EDGE_ALPHA) bad.push(`${t.sel} has no light edge (${t.edgeRaw})`);
    if (!t.behind) bad.push(`${t.sel} stands on nothing that blurs`);
    else if (t.behind.blur < MIN_BLUR) bad.push(`${t.sel} stands on ${t.behind.sel} at ${t.behind.blur}px, under ${MIN_BLUR}`);
  }
  const texts = rows.texts.filter((t) => t.in && sheets.concat(tiles).some((s) => s.sel === t.in));
  for (const t of texts) {
    const accent = ACCENTS.includes(t.colour);
    if (!accent && !(t.lum >= TEXT_LUM && t.alpha === 1)) bad.push(`"${t.text}" (${t.sel}) is ${t.colour}, L ${t.lum.toFixed(3)} at ${t.alpha} — neither white at 1 nor an accent`);
    if (t.halo.length) bad.push(`"${t.text}" (${t.sel}) carries a white glow: ${t.halo}`);
  }
  const logo = rows.read.filter((r) => r.group === 'logo' && r.on);
  for (const l of logo) if (!/invert\((1|100%)\)/.test(l.filter || '')) bad.push(`the logo is not painted light (${l.filter || 'no filter'})`);
  const art = rows.art;
  const strokes = art.filter((a) => a.kind === 'svg' && a.stroke);
  for (const a of strokes) if (!(a.strokeLum >= TEXT_LUM || a.stroke === GOLD)) bad.push(`icon ${a.in} ${a.sel} strokes in ${a.stroke}, not light and not the gold accent`);
  const glows = art.filter((a) => a.halo.length);
  for (const a of glows) bad.push(`art ${a.sel} glows white: ${a.halo}`);
  if (bad.length) for (const b of bad) fail(where, b);
  else pass(where, `${sheets.length} sheets blurred ${sheets.map((s) => s.blur).join('/')} px under tints of ${[...new Set(sheets.map((s) => s.bgAlpha))].join('/')}, ${tiles.length} tiles, ${texts.length} lines of white type with no glow`);
  return { sheets, tiles, texts };
}

const DESKTOP = '1440x900'; // the size the base-commit values of the out-of-scope table were read at

/** WCAG relative luminance, on the Node side for the tables that are judged here rather than in the page. */
function lum1(c) {
  const m = /\(([^)]*)\)/.exec(c || '');
  if (!m) return null;
  const p = m[1].trim().split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (p.length < 3 || p.slice(0, 3).some(Number.isNaN)) return null;
  const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
}

const num255 = (c) => {
  const m = /rgba?\(([^)]*)\)/.exec(c || '');
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (p.length < 3) return null;
  return Math.round(p[0]) === 255 && Math.round(p[1]) === 255 && Math.round(p[2]) === 255;
};

const pinnedSeen = new Map();

/** The two surfaces that are not of the frost, and the gold button, read on the screen that carries them. A screen
 *  that does not show one is not a failure — the results screen has no caption — so the values are compared wherever
 *  the surface is found, and the count of screens that found it is checked once the walk of a size is over. */
function judgePinned(where, size, rows) {
  const seen = (sel) => pinnedSeen.set(`${size} ${sel}`, (pinnedSeen.get(`${size} ${sel}`) || 0) + 1);
  for (const p of PINNED) {
    const got = rows.read.find((r) => r.group === 'pinned' && r.sel === p.sel && r.on);
    if (!got) continue;
    seen(p.sel);
    const wrong = [];
    if (got.background !== p.background) wrong.push(`background ${got.background}`);
    if (got.blur !== p.blur) wrong.push(`backdrop ${got.blur}`);
    if (p.border && got.border !== p.border) wrong.push(`border ${got.border}`);
    if (p.shadow && got.shadow !== p.shadow) wrong.push(`shadow ${got.shadow}`);
    if (got.colour !== p.colour) wrong.push(`ink ${got.colour}`);
    if (p.textShadow && got.textShadow !== p.textShadow) wrong.push(`type shade ${got.textShadow}`);
    if (wrong.length) fail(where, `${p.sel} is not the surface ${p.why} pins: ${wrong.join(', ')}`);
  }
  for (const s of SOLID) {
    const got = rows.read.find((r) => r.group === 'solid' && r.sel === s.sel && r.on);
    if (!got) continue;
    seen(s.sel);
    const wrong = [];
    if (got.background !== s.background) wrong.push(`background ${got.background}`);
    if (got.colour !== s.colour) wrong.push(`ink ${got.colour}`);
    if ((got.textShadow || 'none') !== s.textShadow) wrong.push(`text-shadow ${got.textShadow || 'none'}`);
    if (wrong.length) fail(where, `${s.sel} is not a solid thing with dark ink: ${wrong.join(', ')}`);
  }
}

/** Each of the three must have been read somewhere on the way: a caption that vanished from the stage is a change to
 *  a surface this file promises to leave alone. The chips are a desktop story layer; under 760px the phone hides it. */
function checkPinnedSeen(size) {
  const wants = [['#stage-caption', 1], ['.jr-intro .btn', 1], ...(size === DESKTOP ? [['.story-chip', 1]] : [])];
  for (const [sel, min] of wants) {
    const n = pinnedSeen.get(`${size} ${sel}`) || 0;
    if (n < min) fail(`${size} pinned`, `${sel} was not on screen on any screen of the walk`);
    else pass(`${size} pinned`, `${sel} read on ${n} screen(s) at its pinned values`);
  }
}

function judgeOut(where, desktop, group, rows) {
  const list = OUT[group];
  if (!list) return;
  for (const o of list) {
    const got = rows.read.find((r) => r.group === group && r.sel === o.sel && r.on);
    if (!got) {
      fail(where, `${o.sel} is not on screen to be compared with the base commit`);
      continue;
    }
    if (!desktop) {
      // The table holds the values of the desktop sheet; a phone page is shaped differently already on the base
      // commit. What must hold at either size is the look the frost must not touch: a light sheet under dark ink.
      // The accents of those pages — a pressed size chip, the gold pill, the smoked stock-type film — are objects,
      // not sheets, and are compared by value where the table read them.
      if (!o.sheet) continue;
      const wrong = [];
      if (!(lum1(got.background) > 0.6 || got.bgImage)) wrong.push(`its sheet is not light (${got.background})`);
      if (lum1(got.colour) > 0.25) wrong.push(`its ink is not dark (${got.colour})`);
      if (/rgba\(28, 30, 38/.test(got.background)) wrong.push(`the frost tint reached it (${got.background})`);
      if (wrong.length) fail(where, `${o.sel} is not light glass with navy ink on the phone: ${wrong.join(', ')}`);
      continue;
    }
    const wrong = [];
    if (got.background !== o.background) wrong.push(`background ${got.background} not ${o.background}`);
    if (got.colour !== o.colour) wrong.push(`ink ${got.colour} not ${o.colour}`);
    if (o.bgImage && !(got.bgImage || '').startsWith(o.bgImage)) wrong.push(`background-image ${got.bgImage} not the base gradient`);
    if ((got.blur || null) !== (o.blur || null)) wrong.push(`backdrop ${got.blur} not ${o.blur}`);
    if (o.border && got.border !== o.border) wrong.push(`border ${got.border} not ${o.border}`);
    if (o.shadow && got.shadow !== o.shadow) wrong.push(`shadow ${got.shadow} not ${o.shadow}`);
    if (o.radius && got.radius !== o.radius) wrong.push(`radius ${got.radius} not ${o.radius}`);
    if (o.glow && got.textShadow !== GLOW_TEXT) wrong.push(`no white glow of the light glass (${got.textShadow})`);
    if (o.glow === false && got.textShadow && got.textShadow !== 'none' && /rgba?\(255, 255, 255[^)]*\)/.test(got.textShadow)) wrong.push(`a white glow appeared (${got.textShadow})`);
    if (wrong.length) fail(where, `${o.sel} moved off 49fce49: ${wrong.join('; ')}`);
  }
}

/** The wash over the photograph, screen by screen: what covers more than half of it must paint 49fce49's five values.
 *  A surface that is not in the table is allowed only when it paints nothing at all. */
function judgeWash(where, group, size, rows) {
  const seen = new Set();
  const wrong = [];
  for (const w of rows.wash) {
    seen.add(w.name);
    const want = washTuple(w.name, group, size);
    if (!want) {
      if (w.backgroundImage === null && w.backgroundColor === 'rgba(0, 0, 0, 0)' && w.filter === null) continue;
      wrong.push(`${w.name} covers ${(w.cover * 100).toFixed(0)}% of the stage and paints ${w.backgroundImage || w.backgroundColor}, which 49fce49 does not`);
      continue;
    }
    for (const f of ['backgroundImage', 'backgroundColor', 'opacity', 'filter', 'display']) {
      const got = w[f];
      const exp = want[f];
      if (f === 'backgroundImage' && want.prefix) {
        if (got === null || !got.startsWith(exp)) wrong.push(`${w.name} background-image ${got === null ? 'nothing' : got.slice(0, 60)}, not the base preview`);
        continue;
      }
      if (String(got) !== String(exp)) wrong.push(`${w.name} ${f} is ${got === null ? 'nothing' : got}, not ${exp === null ? 'nothing' : exp} as on 49fce49`);
    }
  }
  if (!seen.has('div.jr-scrim')) wrong.push('div.jr-scrim was not over half the stage to be read');
  if (wrong.length) for (const b of wrong) fail(where, b);
  else pass(where, `the wash over the photograph is 49fce49's on ${seen.size} surfaces that cover it (${rows.wash.filter((w) => w.name === 'div.jr-scrim').map((w) => `${w.backgroundImage || w.backgroundColor}`).join(' / ')})`);
}

/** Wait for the page to come to rest — the same waiting as halo-check.mjs, no sleeps. */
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

const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map((s) => s.trim()) : null;
const keep = (label) => !ONLY || ONLY.some((w) => label.includes(w));

/** The one walk of one screen: measure, judge, and take its picture. */
async function look(page, size, screen, shot) {
  if (!keep(`${size} ${screen.name}`)) return;
  const rows = await page.evaluate(LOOK, [SCREENS.filter((s) => s.name === screen.name), ask, SOLID.map((s) => s.sel), screen.group, size, WASH_RULES]);
  if (process.env.PROBE) {
    for (const s of rows.sheets) console.log(`probe ${size} ${screen.name} SHEET ${s.on ? 'on ' : 'off'} ${s.sel.padEnd(30)} ${s.background.padEnd(24)} blur ${s.blur} edge ${s.edgeRaw} ${s.edgeColour.toFixed(2)} r ${s.radius}`);
    for (const t of rows.tiles) console.log(`probe ${size} ${screen.name} TILE ${t.on ? 'on ' : 'off'} ${t.sel.padEnd(30)} ${t.background.padEnd(24)} blur ${t.blur} edge ${t.edgeRaw} behind ${t.behind ? `${t.behind.sel} ${t.behind.blur}` : 'nothing'}`);
    for (const t of rows.texts) console.log(`probe ${size} ${screen.name} TEXT ${String(t.lum ?? '?').padEnd(6)} ${String(t.alpha).padEnd(4)} ${(t.halo.length ? 'GLOW' : '    ')} ${t.sel.padEnd(28)} ${t.colour.padEnd(24)} "${t.text}"`);
    for (const w of rows.wash) console.log(`probe ${size} ${screen.name} WASH ${(w.cover * 100).toFixed(0)}% ${w.name.padEnd(34)} ${String(w.backgroundImage).slice(0, 62).padEnd(64)} ${w.backgroundColor} o ${w.opacity} f ${w.filter} d ${w.display}`);
  }
  judge(size, screen.name, rows);
  judgePinned(`${size} ${screen.name}`, size, rows);
  judgeWash(`${size} ${screen.name} wash`, screen.group, size, rows);
  if (shot) await page.screenshot({ path: `${shots}/${shot}` });
}

/** The bin, brought out by a carry the visitor makes. */
async function binPass(page, size) {
  if (!keep(`${size} bin`)) return;
  await show(page, 'learning.share');
  const spots = await page.evaluate(() => {
    const s = document.querySelector('#stage-media').getBoundingClientRect();
    return [[0.5, 0.72], [0.5, 0.2], [0.2, 0.3], [0.8, 0.3]].map(([fx, fy]) => ({ x: Math.round(s.x + s.width * fx), y: Math.round(s.y + s.height * fy) }));
  });
  let at = null;
  for (const spot of spots) {
    await page.mouse.click(spot.x, spot.y);
    const got = await page.waitForFunction(() => !!document.querySelector('.jr-sticker-free:not(.is-fading)'), null, { timeout: 3000 }).then(() => true, () => false);
    if (got) {
      at = await page.evaluate(() => {
        const r = document.querySelector('.jr-sticker-free').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      break;
    }
  }
  const where = `${size} bin`;
  if (!at) {
    fail(where, 'no shape could be placed, so the bin never comes out');
    return;
  }
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 30, at.y - 30, { steps: 6 });
  await page.waitForFunction(() => !!document.querySelector('.sticker-bin.is-out'), null, { timeout: 8000 });
  const rest = await page.evaluate(() => {
    const c = getComputedStyle(document.querySelector('.sticker-bin'));
    return { background: c.backgroundColor, blur: c.backdropFilter, border: `${c.borderTopWidth} ${c.borderTopColor}`, colour: c.color, textShadow: c.textShadow, radius: c.borderTopLeftRadius, stroke: getComputedStyle(document.querySelector('.sticker-bin svg')).stroke };
  });
  const bad = [];
  if (rest.background !== 'rgba(28, 30, 38, 0.5)') bad.push(`paints ${rest.background}`);
  if (!/blur\((3[0-9]|[2-9][4-9])px\)/.test(rest.blur)) bad.push(`blurs ${rest.blur}`);
  if (!/rgba\(255, 255, 255, 0\.2/.test(rest.border)) bad.push(`edge ${rest.border}`);
  if (rest.colour !== 'rgb(255, 255, 255)') bad.push(`its mark is ${rest.colour}`);
  if (rest.textShadow !== 'none') bad.push(`its words carry ${rest.textShadow}`);
  if (!/rgb\(255, 255, 255\)|rgba\(255, 255, 255/.test(rest.stroke)) bad.push(`its strokes are ${rest.stroke}`);
  if (bad.length) fail(where, `the bin is not a frosted sheet: ${bad.join('; ')}`);
  else pass(where, `the bin a carry brings out: ${rest.background} over ${rest.blur}, edge ${rest.border}, a light mark and no glow`);

  const box = await page.evaluate(() => {
    const b = document.querySelector('.sticker-bin').getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  await page.mouse.move(box.x, box.y, { steps: 4 });
  await page.waitForFunction(() => document.querySelector('.sticker-bin').classList.contains('is-armed'), null, { timeout: 8000 });
  const armed = await page.evaluate(() => getComputedStyle(document.querySelector('.sticker-bin')).borderTopColor);
  if (armed !== 'rgb(252, 54, 77)') fail(where, `armed, its ring is ${armed}, not the project's red`);
  else pass(where, 'armed, the ring is still the project red #fc364d');
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('.sticker-bin.is-out'), null, { timeout: 8000 }).catch(() => fail(where, 'the bin stayed out after the release'));
}

/** A keyboard ring on a frosted sheet: white, and 2 px or more. Reached with the keyboard, because a ring that only
 *  answers to a script is no ring for the person who needs it. */
async function ringPass(page, size) {
  if (!keep(`${size} ring`)) return;
  const where = `${size} ring`;
  await show(page, 'seat');
  let hops = 0;
  let ring = null;
  for (; hops < 24; hops++) {
    await page.keyboard.press('Tab');
    ring = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest('.jr-stage')) return null;
      const c = getComputedStyle(el);
      return { sel: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''), visible: el.matches(':focus-visible'), style: c.outlineStyle, width: parseFloat(c.outlineWidth) || 0, colour: c.outlineColor };
    });
    if (ring) break;
  }
  if (!ring) {
    fail(where, 'nothing in the stage answers to the keyboard in 24 tabs');
    return;
  }
  const m = /rgba?\(([^)]*)\)/.exec(ring.colour || '');
  const parts = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat) : null;
  const white = parts && parts[0] > 240 && parts[1] > 240 && parts[2] > 240;
  if (!ring.visible) fail(where, `${ring.sel} takes the focus but not the :focus-visible ring`);
  else if (ring.style === 'none' || ring.width < 2 || !white) fail(where, `${ring.sel} rings at ${ring.width}px ${ring.style} ${ring.colour}, not a white ring of 2-3px`);
  else pass(where, `after ${hops} tabs the first thing in the stage (${ring.sel}) rings at ${ring.width}px ${ring.colour}`);
}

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
    const desktop = w === 1440;
    const shotOf = (s) => (desktop ? s.shot : s.phone);

    await look(page, size, SCREENS[0], shotOf(SCREENS[0]));
    await page.click('#definition-open');
    await page.waitForFunction(() => document.querySelector('#definition')?.open === true, null, { timeout: 15000 });
    await atRest(page, 'intro');
    await look(page, size, SCREENS[1], shotOf(SCREENS[1]));
    await page.evaluate(() => document.querySelector('#definition').close());
    await page.waitForFunction(() => document.querySelector('#definition')?.open === false, null, { timeout: 10000 });

    await show(page, 'seat');
    await look(page, size, SCREENS[2], shotOf(SCREENS[2]));
    await show(page, 'scope');
    await look(page, size, SCREENS[3], shotOf(SCREENS[3]));
    for (const s of SCREENS.slice(4, 10)) {
      await show(page, `${s.name}.${{ learning: 'share', business: 'circular', legislation: 'hear', digital: 'access', heritage: 'source', ethics: 'fair' }[s.name]}`);
      await look(page, size, s, shotOf(s));
    }

    await binPass(page, size);
    await ringPass(page, size);

    await page.goto(`${base}/`);
    await page.waitForSelector('#begin');
    await finish(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await look(page, size, SCREENS[10], shotOf(SCREENS[10]));

    // The report, with its size step answered and the Original AU survey opened: everything the frost leaves alone.
    await page.click('.size-opt[data-size="medium"]');
    await page.waitForFunction(() => document.querySelectorAll('.size-opt[aria-pressed="true"]').length === 1, null, { timeout: 20000 });
    await page.evaluate(() => {
      document.querySelector('#au-survey').open = true;
      document.querySelector('.au-legend')?.scrollIntoView({ block: 'center' });
    });
    await page.waitForFunction(() => !!document.querySelector('.au-tag'), null, { timeout: 15000 });
    const reportRows = await page.evaluate(LOOK, [[], ask, SOLID.map((s) => s.sel), null, size, WASH_RULES]);
    judgeOut(`${size} report`, desktop, 'report', reportRows);
    if (desktop) pass(`${size} report`, 'the hero, the size step, the pilot bar and the opened survey paint their 49fce49 values');

    for (const [file, group] of [['resources.html', 'resources'], ['privacy.html', 'privacy']]) {
      await page.goto(`${base}/${file}`);
      await page.waitForFunction((g) => document.querySelectorAll(g === 'resources' ? '.res-card' : '.plain-card').length > 0, group, { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 }).catch(() => {});
      const rows = await page.evaluate(LOOK, [[], ask, SOLID.map((s) => s.sel)]);
      judgeOut(`${size} ${file}`, desktop, group, rows);
      if (desktop) pass(`${size} ${file}`, 'its glass paints its 49fce49 values');
    }

    checkPinnedSeen(size);

    if (errors.length) {
      lines.push(`FAIL ${size}: ${errors.length} page errors`);
      lines.push(`    page errors: ${errors.join(' | ')}`);
    }
    await page.close();
  }
} catch (e) {
  lines.push(`FAIL the walk stopped: ${String(e && e.stack ? e.stack.split('\n')[0] : e)}`);
} finally {
  await browser.close();
  server.close();
}

failed = lines.filter((l) => l.startsWith('FAIL')).length;
console.log(lines.join('\n'));
console.log(failed ? `FROST CHECK FAIL (${failed})` : 'FROST CHECK PASS');
process.exitCode = failed ? 1 : 0;
