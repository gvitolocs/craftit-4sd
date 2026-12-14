/** Run from the repo root: node work/review-shots/map-check.mjs
 *
 * "/map" is the map of replication ecosystems: pins on the map, one row per ecosystem beside it, a chip per strand.
 * At a desktop and at a phone size:
 *
 * a. each patch has a labelled, tabbable list button (the SVG is aria-hidden);
 * b. clicking a row selects its patch;
 * c. Enter on a row selects the same patch;
 * d. chip filters hide and restore rows;
 * e. Escape clears the selection;
 * f. only devices allowing motion get the opening sequence;
 * g. no request leaves 127.0.0.1;
 * h. the footer link goes to "/", not to the assessment.
 *
 * The stitched map, at a desktop size, one line each:
 *
 * i. nine patch-groups in the patch layer, no two of them at the same place;
 * j. five replication circles and four pilot rects;
 * k. a label with words, and a stitch path, in every group;
 * l. two legend rows and the Natural Earth line in the legend;
 * m. two group headings in the list, the pilot clusters before the replication ecosystems;
 * n. a denim sea, with the denim pattern defined in the page;
 * o. clicking a patch presses that group's row in the list.
 *
 * CF-C099 is the owner's mobile finding, and it is read at three windows on pages of its own — 375x812 upright,
 * 844x390 held sideways on a touch screen, and 1440x900 at the desk:
 *
 * CF-C099. choosing a place opens #eco-card as a fixed sheet on the foot of the screen that takes no more than
 *     SHEET_SHARE of the window, so the map keeps its ground above it, with its Close on show; that Close clears the
 *     selection, takes the sheet down and hands the focus back to the row that opened it; Escape takes it down too; and
 *     a wheel over the longest of the nine profiles runs the sheet's own scroll alone, leaving the map's box and the page
 *     behind it exactly where they were. At the desk the card is the tile in the column it has always been, with no sheet
 *     over the page.
 *
 * Served with the host's cleanUrls, as app/vercel.json turns them on for the pilot: /map is app/map.html.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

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

/* The parts of app/map.html this check reads. If the page names them differently, they change here and nowhere else. */
const GROUP = '.patch-group';
const ROW = '.eco-row';
const CHIP = '.chip';
const ID = 'data-id'; // the ecosystem id, on the pin and on the row of the same ecosystem
/* The stitched parts. Same rule: if the page names them differently, they change here and nowhere else. */
const LAYER = ['#patch-layer', '.patch-layer', '#patches', '.patches', '#patch-groups']; // the layer the patches are drawn on
const REPLICATION = '.patch.replication';
const PILOT = '.patch.pilot';
const PLABEL = '.patch-label';
const STITCH = '.stitch';
const LEGEND = ['#map-legend', '.map-legend', '#legend', '.legend', 'figcaption'];
const LEGEND_TAG = '.legend-item';
const GROUP_TAG = '.tag.group';
const SEA = '#sea';
const DESKTOP = [1280, 800];
/* The half-height sheet (CF-C099, the owner's mobile finding on /map-b and /map): the card, its Close, the room the
   profile runs in, and the map the sheet has to leave its ground above. */
const CARD = '#eco-card';
const SHEET_CLOSE = '.eco-card-close';
const SHEET_BODY = '.eco-card-body';
const MAP = '#map-wrap';
const SHEET_SHARE = 0.55; // the greatest share of the window the sheet may take
const SHEET_WHEEL = 400; // px of wheel over the profile, to prove it has a scroll of its own and the page has none
/* The room a capped sheet is owed under the tallest profile, so that what it scrolls is a real scroll and not the last
   pixel of a rounding. The window the scroll is read at is made out of it (runSheet): at a phone's own height a profile
   shorter than half the window leaves the sheet the size of its content, and a sheet with nothing more in it than it
   shows has no scroll to read — which is the page behaving, not the sheet failing. SHEET_SCROLL_MIN is the shortest
   window that may be asked for, so a short profile cannot ask for a window too small to be a phone. */
const SHEET_SCROLL_ROOM = 40;
const SHEET_SCROLL_MIN = 420;
const SHEET_SIZES = [
  { label: 'sheet phone upright', size: [375, 812], touch: true },
  { label: 'sheet phone sideways', size: [844, 390], touch: true },
  { label: 'sheet desk', size: [1440, 900], touch: false },
];

const root = resolve('app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png' };
/* cleanUrls, as app/vercel.json turns them on for the pilot: an extensionless path is that .html file. */
const serve = async (p) => {
  for (const c of extname(p) ? [p] : [p, p + '.html']) {
    try {
      const f = resolve(root, '.' + decodeURIComponent(c));
      if (!f.startsWith(root + '/')) throw Error();
      return { bytes: await readFile(f), type: types[extname(f)] || 'application/octet-stream' };
    } catch {
      /* next candidate */
    }
  }
  return null;
};
const server = createServer(async (q, s) => {
  let p = new URL(q.url, 'http://x').pathname;
  if (p === '/') p = '/index.html';
  const hit = await serve(p);
  if (!hit) {
    s.writeHead(404);
    s.end();
    return;
  }
  s.writeHead(200, { 'Content-Type': hit.type });
  s.end(hit.bytes);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const errors = [];
let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log('PASS', name);
  } catch (e) {
    failed++;
    console.log('FAIL', name, '-', String(e.message).split('\n')[0]);
  }
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });

/** Opens /map at one size. Every request host is recorded. A page that never shows a pin is still handed back, so
 * the check that wanted one can report what the page does hold. `touch` opens the page as a whole phone — a touch
 * context and the mobile emulation that goes with it — since a phone held sideways is seen by the page's `(pointer:
 * coarse)` and by nothing else, and that is what the sheet's own query is drawn on (CF-C099). */
const openMap = async (size, reducedMotion = 'reduce', extra = {}) => {
  const page = await browser.newPage({
    viewport: { width: size[0], height: size[1] },
    reducedMotion,
    ...(extra.touch ? { hasTouch: true, isMobile: true } : {}),
  });
  const hosts = new Set();
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'http:' || u.protocol === 'https:') hosts.add(u.host);
  });
  page.on('pageerror', (e) => errors.push(`${size[0]}x${size[1]}: ${String(e).split('\n')[0]}`));
  try {
    page.setDefaultTimeout(5000);
    const res = await page.goto(base + '/map');
    assert.ok(res && res.status() < 400, `GET /map answered ${res ? res.status() : 'nothing'}: app/map.html is not served`);
    await page.waitForSelector(GROUP);
    return { page, hosts };
  } catch (e) {
    await page.close();
    throw e;
  }
};

const rowState = (page) =>
  page.$$eval(ROW, (els, ID) => ({
    visible: els.filter((e) => !e.hasAttribute('hidden')).length,
    hidden: els.filter((e) => e.hasAttribute('hidden')).length,
    ids: els.map((e) => e.getAttribute(ID)),
    pressed: els.map((e) => e.getAttribute('aria-pressed')),
    text: els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
  }), ID);


const isTheSame = (row, pin) => !!row.id && row.id === pin.id;

/** The index of the first row that has a pin of its own, so a selection can be made and read back. */
const firstRowWithPin = async (page) => {
  const [rs, ps] = [await rowState(page), await groupState(page)];
  const i = rs.text.findIndex((text, k) => ps.some((p) => isTheSame({ id: rs.ids[k], text }, p)));
  assert.ok(i >= 0, `one of the ${rs.text.length} ${ROW} matches a ${GROUP}, so a selection can be made`);
  return i;
};

/** Tabs through the document and returns the id of every button the keyboard reaches. */
const tabbedRows = async (page, total) => {
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const seen = [];
  for (let i = 0; i < 200 && seen.length < total; i++) {
    await page.keyboard.press('Tab');
    const label = await page.evaluate((sel) => {
      const el = document.activeElement;
      return el && el.matches(sel) ? (el.dataset.id || '').trim() : null;
    }, ROW);
    if (label !== null && !seen.includes(label)) seen.push(label);
  }
  return seen;
};

/** Reads the stitched map in one pass: the patch layer with its groups and shapes, the legend, the list's headings,
 * the sea and the denim defs. Page-side, so it only ever reports what the served page actually holds. */
const readStitched = (s) => {
  const txt = (e) => ((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
  const tag = (e) => e.tagName.toLowerCase();
  const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  const find = (sels) => {
    for (const sel of sels) {
      const e = document.querySelector(sel);
      if (e) return e;
    }
    return null;
  };
  const matched = (sels) => {
    for (const sel of sels) if (document.querySelector(sel)) return sel;
    return '';
  };
  /** Where the page put a group: its transform, its offsets, its x/y, the box a CSS transform paints, or its box. */
  const xy = (e) => {
    const tr = /translate\s*\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?/.exec(e.getAttribute('transform') || '');
    if (tr) return { x: num(tr[1]), y: tr[2] === undefined ? 0 : num(tr[2]), how: 'the transform' };
    const style = e.style || {};
    if (style.left || style.top) return { x: num(style.left), y: num(style.top), how: 'left/top' };
    if (e.getAttribute('x') !== null || e.getAttribute('y') !== null) return { x: num(e.getAttribute('x')), y: num(e.getAttribute('y')), how: 'x/y' };
    const cs = getComputedStyle(e).transform;
    const m = cs && cs !== 'none' ? /matrix[a-z]?\(([^)]+)\)/.exec(cs) : null;
    if (m) {
      const parts = m[1].split(',').map(Number);
      return { x: parts[4], y: parts[5], how: 'a CSS transform' };
    }
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), how: 'its box' };
  };
  const layer = find(s.layerSels);
  const scope = layer || document;
  const groups = Array.from(scope.querySelectorAll(s.group)).map((e, i) => {
    const labels = Array.from(e.querySelectorAll(s.plabel)).map(txt);
    const stitches = Array.from(e.querySelectorAll(s.stitch));
    const path = stitches.map((x) => (tag(x) === 'path' ? x : x.querySelector('path'))).find(Boolean);
    return {
      at: labels[0] || txt(e.querySelector('title')) || (e.getAttribute('aria-label') || '').trim() || e.getAttribute(s.ecoId) || `${s.group} ${i + 1}`,
      pos: xy(e),
      labels,
      stitches: stitches.length,
      stitchTags: [...new Set(stitches.map(tag))].join('+') || 'none',
      d: path ? (path.getAttribute('d') || '').trim() : '',
    };
  });
  const shapes = (sel) => {
    const els = Array.from(scope.querySelectorAll(sel));
    return { n: els.length, circle: els.filter((e) => tag(e) === 'circle').length, rect: els.filter((e) => tag(e) === 'rect').length, tags: [...new Set(els.map(tag))].join('+') || 'none' };
  };
  const legend = find(s.legendSels);
  const list = document.getElementById('eco-list') || find(['.eco-list', '#list']);
  const sea = document.querySelector(s.sea);
  const denim = document.getElementById('denim');
  const texDenim = document.getElementById('tex-denim');
  return {
    scope: layer ? matched(s.layerSels) : `none of ${s.layerSels.join(', ')}: the whole page`,
    groups,
    groupsAny: document.querySelectorAll(s.group).length,
    replication: shapes(s.replication),
    pilot: shapes(s.pilot),
    legend: legend ? matched(s.legendSels) : '',
    legendTags: legend ? Array.from(legend.querySelectorAll(s.legendTag)).map(txt) : [],
    legendAny: document.querySelectorAll(s.legendTag).length,
    list: list ? list.id || list.className || tag(list) : '',
    groupTags: list ? Array.from(list.querySelectorAll(s.groupTag)).map(txt) : [],
    groupTagsAny: [...document.querySelectorAll(s.groupTag)].map(txt),
    sea: sea ? { fill: sea.getAttribute('fill') || '', computed: getComputedStyle(sea).fill, cls: sea.getAttribute('class') || '' } : null,
    denim: denim ? `${tag(denim)} #denim` : '',
    texDenim: texDenim ? `${tag(texDenim)} #tex-denim` : '',
  };
};

const STITCHED = { group: GROUP, plabel: PLABEL, stitch: STITCH, replication: REPLICATION, pilot: PILOT, layerSels: LAYER, legendSels: LEGEND, legendTag: LEGEND_TAG, groupTag: GROUP_TAG, sea: SEA, ecoId: ID };

/** /map at a desktop size, after the patch layer has loaded. */
const openStitched = async () => {
  const { page } = await openMap(DESKTOP);
  return page;
};

/**
 * What the sheet owes and what it gives (CF-C099), read in one pass over the page: whether #eco-card is the sheet a
 * phone is given and where it stands, how much of the window it takes, where its Close is, how much of its profile is
 * out of sight, where the map's box is and how far the page is scrolled — the last three so that a scroll of the sheet
 * can be read against them and not on its own.
 */
const sheetRead = (page) =>
  page.evaluate(
    (sel) => {
      const card = document.querySelector(sel.card);
      if (!card) return { why: `no ${sel.card} to read` };
      const round = (r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
      const box = card.getBoundingClientRect();
      const cs = getComputedStyle(card);
      const close = card.querySelector(sel.close);
      const cr = close && close.getBoundingClientRect();
      const body = card.querySelector(sel.body);
      const map = document.querySelector(sel.map);
      return {
        why: null,
        sheet: card.classList.contains('eco-card--sheet'),
        position: cs.position,
        box: round(box),
        close: cr && cr.width > 0 && cr.height > 0 ? round(cr) : null,
        body: body
          ? { scroll: Math.round(body.scrollTop), span: Math.round(body.scrollHeight - body.clientHeight), box: round(body.getBoundingClientRect()) }
          : null,
        map: map ? round(map.getBoundingClientRect()) : null,
        scrollY: Math.round(window.scrollY),
        win: [window.innerWidth, window.innerHeight],
        coarse: window.matchMedia('(pointer: coarse)').matches,
        pressed: document.querySelectorAll(sel.row + '[aria-pressed="true"]').length,
      };
    },
    { card: CARD, close: SHEET_CLOSE, body: SHEET_BODY, map: MAP, row: ROW },
  );

/** Chooses the row at one index and waits for the sheet to be up on it, on the page's own word — #eco-card wearing
 * .eco-card--sheet — and not on a fixed wait. Whatever the check before left standing is cleared first, since a sheet
 * still up would sit over the row about to be clicked and a click the sheet is over is a click that never lands. The row
 * that opened it comes back, so a closing can be read against the focus it owes back. */
const sheetUpRow = async (page, index) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const rows = await page.$$(ROW);
  assert.ok(rows.length > index, `the page has ${rows.length} ${ROW}, so none stands at ${index}`);
  await rows[index].click();
  await page.waitForSelector(`${CARD}.eco-card--sheet`, { timeout: 6000 });
  await page.waitForTimeout(400); // the sheet settled into its rows
  return rows[index];
};

/** The first row: the place the height, the Close and the Escape are read on. */
const sheetUp = (page) => sheetUpRow(page, 0);

/**
 * How long every profile is, in one pass. Each row is chosen in the page's own hands and the body's content height read
 * after it — the choosing refills the card and the reading forces the layout — so all of them are measured without a
 * sheet coming up and down for each. They are chosen rather than clicked because at a phone's height the sheet stands
 * over the list, and a click meant for a row under it lands on the sheet instead; the pass leaves a place chosen, which
 * the caller clears. What comes back is each profile's own height — the body's scrollHeight, which is the content and
 * never the room the sheet left it — so the tallest is the one a scroll of the sheet has the most to run through.
 */
const profileHeights = (page) =>
  page.$$eval(
    ROW,
    (rows, sel) =>
      rows.map((row, i) => {
        row.click();
        const body = document.querySelector(`${sel.card} ${sel.body}`);
        return {
          i,
          id: row.dataset.id || row.textContent.replace(/\s+/g, ' ').trim(),
          content: body ? Math.round(body.scrollHeight) : 0,
        };
      }),
    { card: CARD, body: SHEET_BODY },
  );

/** CF-C099: the half-height sheet, at a phone upright, a phone held sideways on a touch screen and a desk. */
const runSheet = async ({ label, size, touch }) => {
  const { page } = await openMap(size, 'reduce', { touch });
  const phone = size[0] <= 760 || (touch && size[1] <= 520);
  try {
    if (!phone) {
      /* The desk is owed the card it has always had: a tile in the column, and no sheet taken out of the page. */
      await check(`${label}: the desk keeps the card in the column, with no sheet over the page`, async () => {
        const rows = await page.$$(ROW);
        assert.ok(rows.length > 0, `the page has ${ROW} to click`);
        await rows[0].click();
        await page.waitForSelector(`${CARD} .eco-card-title`, { timeout: 6000 });
        const r = await sheetRead(page);
        assert.ok(!r.why, r.why);
        assert.ok(!r.sheet, `the desk's ${CARD} wears the sheet a phone is given`);
        assert.notEqual(r.position, 'fixed', `the desk's ${CARD} is taken out of the column (position "${r.position}")`);
        await page.keyboard.press('Escape');
        const cleared = await sheetRead(page);
        assert.equal(cleared.pressed, 0, `no row is pressed after Escape (${cleared.pressed} are)`);
        assert.ok(!cleared.sheet, `the sheet is not up on the desk after Escape`);
      });
      return;
    }

    await check(
      `${label}: choosing a place opens the sheet, and it takes no more than ${Math.round(SHEET_SHARE * 100)}% of the window`,
      async () => {
        if (size[1] <= 520) {
          const seen = await page.evaluate(() => ({ coarse: window.matchMedia('(pointer: coarse)').matches, short: window.innerHeight <= 520 }));
          assert.ok(seen.coarse, `the window is ${size[1]} px tall, but the page reads a fine pointer here, so a phone held sideways is never seen`);
          assert.ok(seen.short, `the window is ${size[1]} px tall, which is not the short window a phone held sideways is`);
        }
        await sheetUp(page);
        const r = await sheetRead(page);
        assert.ok(!r.why, r.why);
        assert.ok(
          r.sheet && r.position === 'fixed',
          `${CARD} is not the fixed sheet a phone is given (position "${r.position}", the sheet class ${r.sheet ? 'worn' : 'not worn'})`,
        );
        const owedPx = SHEET_SHARE * r.win[1];
        assert.ok(
          r.box[3] <= owedPx,
          `the sheet is ${r.box[3]} px of a ${r.win[1]} px window, over the ${Math.round(SHEET_SHARE * 100)}% (${owedPx} px) that leaves the map its ground`,
        );
        assert.ok(
          r.box[1] + r.box[3] >= r.win[1] - 1,
          `the sheet does not sit on the foot of the screen (its box is ${r.box.join(', ')} in a ${r.win.join('x')} window)`,
        );
        assert.ok(r.close, `the sheet's Close draws no box to read (it reads ${JSON.stringify(r.close)})`);
        assert.equal(r.pressed, 1, `one row is pressed, so the sheet is up on a place (${r.pressed} are)`);
        console.log(
          `     ${label}: the sheet is ${r.box[2]}x${r.box[3]} at ${r.box[0]},${r.box[1]} of a ${r.win.join('x')} window, its Close at ${r.close.join(', ')}, the map's box ${r.map ? r.map.join(', ') : 'nowhere to be read'} and the page at ${r.scrollY}`,
        );
      },
    );

    await check(`${label}: its Close clears the selection, takes the sheet down and gives the focus back`, async () => {
      const opener = await sheetUp(page);
      await page.locator(SHEET_CLOSE).click();
      const r = await sheetRead(page);
      assert.ok(!r.sheet, `the sheet is still up after its Close was pressed`);
      assert.equal(r.pressed, 0, `no row is pressed after the Close (${r.pressed} are)`);
      const back = await opener.evaluate((node) => document.activeElement === node);
      assert.ok(back, `the focus did not go back to the ${ROW} that opened the sheet`);
    });

    await check(`${label}: Escape takes the sheet down`, async () => {
      await sheetUp(page);
      await page.keyboard.press('Escape');
      const r = await sheetRead(page);
      assert.ok(!r.sheet, `the sheet is still up after Escape`);
      assert.equal(r.pressed, 0, `no row is pressed after Escape (${r.pressed} are)`);
    });

    /* The scroll is read at a window of its own, because at a phone's own height even the tallest profile can come in
       under half of it: the sheet is then the size of its content and has nothing in it to run through, which is the
       page behaving and not the sheet failing. The nine profiles are measured first, the tallest is taken, and the window
       is made tall enough to be a phone and short enough that half of it is the tallest profile less SHEET_SCROLL_ROOM —
       so the cap binds by exactly that much, whatever the data says. Nothing here is loosened: the sheet still has to
       move a real scrollTop, and still has to leave the map's box and the page behind it exactly where they were. */
    await check(`${label}: the longest profile scrolls on its own and leaves the map and the page where they were`, async () => {
      const heights = await profileHeights(page);
      assert.ok(heights.length > 0, `the page has ${ROW} to take a profile from`);
      const tallest = heights.reduce((a, b) => (b.content > a.content ? b : a));
      assert.ok(tallest.content > 0, `no ${ROW} fills the card with a profile: ${heights.length} read, the tallest ${tallest.content} px`);
      const owed = Math.min(size[1], Math.max(SHEET_SCROLL_MIN, (tallest.content - SHEET_SCROLL_ROOM) * 2));
      const refit = size[1] !== owed;
      try {
        if (refit) {
          await page.setViewportSize({ width: size[0], height: owed });
          await page.waitForTimeout(600); // the sheet capped to the new height
        }
        await sheetUpRow(page, tallest.i);
        const before = await sheetRead(page);
        assert.ok(!before.why, before.why);
        assert.ok(before.body, `the sheet holds no ${SHEET_BODY} for the profile to run in`);
        assert.ok(
          before.body.span > 0,
          `${tallest.id} is the tallest of the ${heights.length} profiles at ${tallest.content} px of content, yet the sheet has nothing to scroll ` +
            `(${before.body.scroll} px gone through ${before.body.span} px of room, its box ${before.body.box.join(', ')} in a ${before.win.join('x')} window)`,
        );
        const at = [before.body.box[0] + before.body.box[2] / 2, before.body.box[1] + before.body.box[3] / 2];
        await page.mouse.move(at[0], at[1]);
        await page.mouse.wheel(0, SHEET_WHEEL);
        await page.waitForTimeout(500);
        const after = await sheetRead(page);
        assert.ok(after.body.scroll > 0, `the wheel over the profile left it where it was (scrollTop ${after.body.scroll})`);
        assert.deepEqual(after.map, before.map, `the map's box moved under a wheel over the sheet: ${before.map} and ${after.map}`);
        assert.equal(after.scrollY, before.scrollY, `the page behind the sheet moved under a wheel over it: ${before.scrollY} and ${after.scrollY}`);
        console.log(
          `     ${label}: ${tallest.id} is the tallest of the ${heights.length} at ${tallest.content} px, capped into a ${before.win.join('x')} window with ${before.body.span} px to run through and ${after.body.scroll} px gone`,
        );
        await page.keyboard.press('Escape');
      } finally {
        if (refit) {
          await page.setViewportSize({ width: size[0], height: size[1] });
          await page.waitForTimeout(300);
        }
      }
    });
  } finally {
    await page.close();
  }
};

const stitched = (page) => page.evaluate(readStitched, STITCHED);

/** What each patch-group says it is, and whether the page has it pressed. */
const groupState = (page) =>
  page.$$eval(
    GROUP,
    (els, [id, plabel]) =>
      els.map((e) => ({
        id: e.getAttribute(id) || e.id || '',
        label: (((e.querySelector(plabel) || {}).textContent) || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(),
        pressed: e.getAttribute('aria-pressed'),
      })),
    [ID, PLABEL],
  );

try {
  for (const [label, size] of [
    ['desktop 1280x800', [1280, 800]],
    ['phone 390x844', [390, 844]],
  ]) {
    await check(`${label}: Tab reaches every named ecosystem button`, async () => {
      const { page } = await openMap(size);
      try {
        const ids = (await groupState(page)).map(p => p.id).sort();
        const places = JSON.parse(await readFile(resolve(root, 'data/ecosystems.json'), 'utf8'));
        const labels = await page.$$eval('.eco-row', rows =>
          Object.fromEntries(rows.map(row => [row.dataset.id, row.querySelector('.eco-name').textContent])));
        for (const { id, city, country } of places) {
          assert.equal(labels[id], [city, country].join(', ').toLocaleUpperCase('en'));
        }
        assert.equal(new Set(ids).size, 9);
        assert.deepEqual((await rowState(page)).ids.sort(), ids);
        assert.deepEqual((await tabbedRows(page, ids.length)).sort(), ids);
        assert.equal(await page.getByRole('button', { name: /.+/ }).and(page.locator(ROW)).count(), 9);
      } finally {
        await page.close();
      }
    });

    /* b — a click on a row selects the pin of that ecosystem. */
    await check(`${label}: clicking an eco-row selects its pin`, async () => {
      const { page } = await openMap(size);
      try {
        const rows = await page.$$(ROW);
        assert.ok(rows.length > 0, `the page has ${ROW} to click`);
        const i = await firstRowWithPin(page);
        await rows[i].click();
        const [rs, ps] = [await rowState(page), await groupState(page)];
        const onRows = rs.text.map((text, k) => ({ id: rs.ids[k], text, pressed: rs.pressed[k] })).filter((r) => r.pressed === 'true');
        const onPins = ps.filter((p) => p.pressed === 'true');
        assert.equal(onRows.length, 1, `one row is pressed, ${onRows.length} are`);
        assert.equal(onPins.length, 1, `one pin is pressed, ${onPins.length} are`);
        assert.ok(isTheSame(onRows[0], onPins[0]), `the pressed pin (${onPins[0].label}) is the pressed row (${onRows[0].text.slice(0, 40)})`);
      } finally {
        await page.close();
      }
    });

    await check(`${label}: Enter on a row selects its patch`, async () => {
      const { page } = await openMap(size);
      try {
        const row = page.locator(ROW).first();
        await row.press('Enter');
        assert.equal(await row.getAttribute('aria-pressed'), 'true');
        const pressed = (await groupState(page)).filter(p => p.pressed === 'true');
        assert.deepEqual(pressed.map(p => p.id), [await row.getAttribute(ID)]);
      } finally {
        await page.close();
      }
    });

    /* d — a chip toggles and hides rows. */
    await check(`${label}: a chip hides rows and hides them again`, async () => {
      const { page } = await openMap(size);
      try {
        const chips = await page.$$(CHIP);
        assert.ok(chips.length > 0, `the page has ${CHIP} to press`);
        const before = await rowState(page);
        assert.ok(before.visible > 0, `${before.visible} rows are shown before any chip`);
        let toggled = false;
        for (const chip of chips.slice(0, 8)) {
          await chip.click();
          const after = await rowState(page);
          if (after.visible < before.visible) {
            toggled = true;
            await chip.click();
            const back = await rowState(page);
            assert.ok(back.visible >= before.visible, `pressing it again brings the rows back (${back.visible} of ${before.visible})`);
            break;
          }
          await chip.click(); // back to the start before trying the next chip
        }
        assert.ok(toggled, `no chip hid a row (${Math.min(chips.length, 8)} of ${chips.length} chips tried, ${before.visible} rows shown)`);
      } finally {
        await page.close();
      }
    });

    /* e — Escape clears. */
    await check(`${label}: Escape clears the selection`, async () => {
      const { page } = await openMap(size);
      try {
        const rows = await page.$$(ROW);
        const i = await firstRowWithPin(page);
        await rows[i].click();
        assert.equal((await groupState(page)).filter((p) => p.pressed === 'true').length, 1, 'a pin is pressed to begin with');
        await page.keyboard.press('Escape');
        const [rs, ps] = [await rowState(page), await groupState(page)];
        assert.equal(ps.filter((p) => p.pressed === 'true').length, 0, 'no pin is pressed after Escape');
        assert.equal(rs.pressed.filter((p) => p === 'true').length, 0, 'no row is pressed after Escape');
      } finally {
        await page.close();
      }
    });

    await check(`${label}: reduced motion skips the opening`, async () => {
      for (const motion of ['reduce', 'no-preference']) {
        const { page } = await openMap(size, motion);
        try {
          await page.waitForFunction(() => document.querySelector('#land').getAttribute('d'));
          const skip = page.locator('.skip-opening');
          if (motion === 'no-preference') {
            await skip.click();
            await skip.waitFor({ state: 'detached' });
          }
          assert.equal(await skip.count(), 0);
          assert.equal(await page.evaluate(() => !!sessionStorage.getItem('craftit.map.opening.v1')), motion === 'no-preference');
        } finally {
          await page.close();
        }
      }
    });

    /* g — nothing leaves 127.0.0.1. */
    await check(`${label}: every request stays on 127.0.0.1`, async () => {
      const { page, hosts } = await openMap(size);
      try {
        await page.waitForTimeout(600);
        const away = [...hosts].filter((h) => h !== new URL(base).host);
        assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')} (of ${[...hosts].join(', ')})`);
      } finally {
        await page.close();
      }
    });

    /* h — the footer goes home, not to the assessment. */
    await check(`${label}: the footer link goes to "/"`, async () => {
      const { page } = await openMap(size);
      try {
        const hrefs = await page.$$eval('footer a', (els) => els.map((a) => a.getAttribute('href')));
        assert.ok(hrefs.length > 0, 'the footer has a link');
        const paths = hrefs.map((h) => (h ? new URL(h, base + '/map').pathname : null));
        assert.ok(paths.includes('/'), `a footer link goes to "/": ${paths.join(', ')}`);
        assert.ok(!paths.some((p) => p && p.includes('self-assessment')), `no footer link goes to the assessment: ${paths.join(', ')}`);
      } finally {
        await page.close();
      }
    });
  }

  /* i — nine patch-groups, no two of them at the same place. */
  await check('patches: nine patch-groups, no two of them at the same place', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.equal(st.groups.length, 9, `nine ${GROUP} in the patch layer (${st.groups.length} in ${st.scope}, ${st.groupsAny} anywhere in the page)`);
      const seen = new Map();
      for (const g of st.groups) {
        const key = `${g.pos.x}|${g.pos.y}`;
        assert.ok(!seen.has(key), `no two groups share a place: ${seen.get(key)} and ${g.at} both sit at x ${g.pos.x}, y ${g.pos.y} (${g.pos.how})`);
        seen.set(key, g.at);
      }
    } finally {
      await page.close();
    }
  });

  /* j — five replication circles and four pilot rects. */
  await check('patches: five replication circles and four pilot rects', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.equal(st.replication.circle, 5, `five ${REPLICATION} circles (${st.replication.circle} of ${st.replication.n} ${REPLICATION} is a <circle>, tags in ${st.scope}: ${st.replication.tags})`);
      assert.equal(st.pilot.rect, 4, `four ${PILOT} rects (${st.pilot.rect} of ${st.pilot.n} ${PILOT} is a <rect>, tags in ${st.scope}: ${st.pilot.tags})`);
    } finally {
      await page.close();
    }
  });

  /* k — every group says what it is and has a stitch to follow. */
  await check('patches: every group carries its label and a stitch', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.ok(st.groups.length > 0, `there are ${GROUP} elements to read (${st.groups.length} in ${st.scope})`);
      for (const g of st.groups) assert.equal(g.labels.length, 1, `${g.at} holds one ${PLABEL} (${g.labels.length} of them)`);
      for (const g of st.groups) assert.ok(g.labels[0], `${g.at}: its ${PLABEL} carries the marker's words (the text reads "${g.labels[0]}")`);
      for (const g of st.groups) assert.ok(g.d, `${g.at}: it holds a ${STITCH} path with a d (${g.stitches} ${STITCH}, tags: ${g.stitchTags}, d: "${g.d}")`);
    } finally {
      await page.close();
    }
  });

  /* l — the legend says what the two marks mean, and where the land came from. */
  await check('legend: two legend rows and the Natural Earth line', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.ok(st.legend, `the page has a legend (none of ${LEGEND.join(', ')})`);
      assert.equal(st.legendTags.length, 2, `two ${LEGEND_TAG} rows in ${st.legend} (${st.legendTags.length} there, ${st.legendAny} in the page: ${st.legendTags.join(' / ') || 'none'})`);
      assert.match(await page.locator('.map-caption').innerText(), /Natural Earth/i);
    } finally {
      await page.close();
    }
  });

  /* m — the list is in two groups, the pilots first. */
  await check('list: two group headings, the pilot clusters before the replication ecosystems', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.ok(st.list, `the page has the ecosystem list to head (${st.groupTagsAny.length} ${GROUP_TAG} anywhere: ${st.groupTagsAny.join(' / ') || 'none'})`);
      assert.equal(st.groupTags.length, 2, `two ${GROUP_TAG} headings in ${st.list} (${st.groupTags.length} there: ${st.groupTags.join(' / ') || 'none'})`);
      assert.match(st.groupTags[0], /original\s+pilot\s+clusters/i, `the first heading names the original pilot clusters ("${st.groupTags[0]}")`);
      assert.match(st.groupTags[1], /replication\s+ecosystems/i, `the second heading names the replication ecosystems ("${st.groupTags[1]}")`);
    } finally {
      await page.close();
    }
  });

  /* n — the sea is denim, and the denim is where the page can reach it. */
  await check('sea: a denim sea and the denim pattern defined in the page', async () => {
    const page = await openStitched();
    try {
      const st = await stitched(page);
      assert.ok(st.sea, `${SEA} is drawn (the page defines ${[st.denim, st.texDenim].filter(Boolean).join(' and ') || 'no denim pattern at all'})`);
      const wears = /url\(\s*['"]?#(?:tex-)?denim\s*\)/i;
      assert.ok(wears.test(st.sea.fill) || wears.test(st.sea.computed) || /(^|\s)sea(\s|$)/.test(st.sea.cls), `#sea has fill url(#denim) or the sea class (fill "${st.sea.fill}", computed "${st.sea.computed}", class "${st.sea.cls}")`);
      assert.ok(st.denim || st.texDenim, `the denim pattern is defined in the page as #denim or #tex-denim (app/assets/map/textures.svg holds it, so it has to be written into the map or inlined)`);
    } finally {
      await page.close();
    }
  });

  await check('patches: clicking a patch selects its row', async () => {
    const page = await openStitched();
    try {
      await page.keyboard.press('Escape');
      const gs = await groupState(page);
      assert.ok(gs.length > 0, `the page has ${GROUP} to focus (${gs.length})`);
      const rs = await rowState(page);
      const rows = rs.text.map((text, k) => ({ id: rs.ids[k], text, pressed: rs.pressed[k] }));
      const i = gs.findIndex((g) => (g.id || g.label) && rows.some((r) => isTheSame(r, g)));
      assert.ok(i >= 0, `one of the ${gs.length} ${GROUP}s matches a ${ROW}, so its row can be read back (${gs.map((g) => g.label || g.id || 'no words').join(' / ').slice(0, 160)})`);
      await page.locator(GROUP).nth(i).locator('.patch-hit').click();
      const after = await rowState(page);
      const pressed = after.ids.map((id, k) => ({ id, text: after.text[k], pressed: after.pressed[k] })).filter((r) => r.pressed === 'true');
      assert.equal(pressed.length, 1, `one row is pressed after clicking (${pressed.length} are)`);
      assert.ok(isTheSame(pressed[0], gs[i]), `the pressed row is the group's (${pressed[0].text.slice(0, 40)} / ${gs[i].label})`);
    } finally {
      await page.close();
    }
  });

  /* CF-C099: the half-height sheet, at a phone upright, a phone held sideways on a touch screen and a desk, each on a
     page of its own. */
  for (const each of SHEET_SIZES) {
    await runSheet(each);
  }

  await check('no page error on any of the pages', async () => {
    assert.deepEqual(errors, [], errors.join(' | '));
  });
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `MAP CHECK FAIL (${failed})` : 'MAP CHECK PASS');
process.exitCode = failed ? 1 : 0;