/** Run from the repo root: TMPDIR=$HOME/scratch/tmp node work/review-shots/playbook-b-check.mjs
 *
 * Version B of the playbook (/playbook-b), the physical workbench (Change CF-C072). One long table
 * scrolled top to bottom: an opener, a table the tools tumble onto and can be thrown about, five
 * stations — one full-width colour band per strand of app/data/playbook.json, in the order business,
 * legislation, digital, learning, heritage — then the six cards, then a closing with two questions.
 * The page scrolls natively: there is no smooth scroller and nothing on it is pinned. Below 760px each
 * chapter keeps open only its title, its objects and its one line, and the five sections of the report
 * — Why, What CRAFT-IT4SD did, What transfers, How to replicate, Resources — each sit behind a
 * button.b-sec; every word stays in the DOM either way.
 *
 * Everything is read against the page the run's brief describes, and against the report the data
 * file holds, never against words the page invents:
 *
 *  1  stations · five .b-station sections, each with its data-strand, its band class and its id, in
 *     the order of the data, each heading carrying the chapter title of that strand;
 *  2  content · one .b-note per replicate item of the strand and one .b-case per case of the strand,
 *     six .b-card, two questions, the opener, the table, the three prints lying on the table with the
 *     photographs app/data/playbook-photos.json names, and one .b-sec button per section of the
 *     chapter the data gives that strand;
 *  3  sections · on a phone every chapter section starts shut behind its button — aria-expanded false,
 *     the body holding the hidden attribute and so nothing of it on show — and a click on that button
 *     opens it in place: aria-expanded flips, the body leaves the hidden attribute, and every
 *     item inside it comes to opacity 1 with nothing lying over it; wider screens keep them open;
 *  4  scroll · the whole page walked with the wheel, then nothing wider than the window and no text
 *     element (h1, h2, h3, p, li, button) outside the window sideways or cut by an ancestor that
 *     hides what overflows it, save for text lying inside a screen-reader box, which is put out of
 *     sight on purpose and so is never being cut;
 *  5  no scroller and nothing pinned · no Lenis on window, and no element that holds its place in the
 *     window while the page is scrolled: none of them is position sticky or fixed, and each keeps its
 *     place in the document as the wheel moves the page;
 *  6  notes and cards · every .b-note and every .b-card at opacity 1 once the page has been read;
 *  7  station objects · the objects of each station come to rest inside that station's stage;
 *  8  table · the tools lie inside the table stage, and one of them can be dragged: the pointer
 *     carries it and its place changes;
 *  9  case tag · a case button flips aria-expanded and shows or hides its body on a click and on the
 *     keyboard, both ways, and is left as the page left it; on a phone the chapter section the tag sits
 *     behind is opened first, so the tag is somewhere the pointer can reach;
 * 10  shots · a full-page shot at every size and one shot of every station at 360 and at 1440;
 * 11  idle · six seconds of nothing happening change no transform anywhere: nothing loops;
 * 12  console · no page or console error, no failed request, no response of 400 or worse, and every
 *     request stays on the machine the bench runs on — read after all of the above, so an error
 *     raised while the page is dragged or toggled is caught too;
 * 13  reduced motion · html.still, every section and every case body open and readable, every
 *     paragraph of the report the data holds visible, and the console quiet;
 * 14  the closed page · at 375x812 with every chapter section shut the whole page is at most 15000px
 *     high, so a phone is never handed a band of empty colour to scroll through.
 *
 * The page is drawn by app/js/playbook-b/main.js from app/data/playbook.json, so every check waits
 * for the stations to be on the page before it reads anything. Where a check needs the page to be
 * still it says so in its line. The evidence, one line per check with its value, lands in
 * work/review-shots/playbook-b-check-out/report.txt, next to the shots.
 *
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

const root = resolve('app');
const OUT = 'work/review-shots/playbook-b-check-out';
const PAGE = '/playbook-b';
const DATA = JSON.parse(await readFile(resolve(root, 'data/playbook.json'), 'utf8'));
const PHOTOS = await readFile(resolve(root, 'data/playbook-photos.json'), 'utf8')
  .then((t) => JSON.parse(t))
  .catch(() => null);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
};

/* The sizes the page is read at: a phone, a tablet, a desk. */
const SIZES = [
  [360, 740],
  [800, 900],
  [1440, 900],
];

/* Marks spread down the page, read twice as the wheel moves it: a heading that holds its place in the
   window while the document scrolls under it is a pinned head, which this page is not to have. */
const MARKS = [
  'main#pb .b-open .b-title',
  'main#pb #table .b-h',
  ...DATA.strands.map((s) => `#station-${s.toolArea.id} .b-h`),
  'main#pb #cards .b-h',
  'main#pb #close .b-h',
];

/* The prose of the report, every paragraph of it, in the order the page draws it. */
const words = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const PARAS = [];
for (const s of DATA.strands) {
  for (const row of s.why || []) PARAS.push({ strand: s.toolArea.id, kind: 'why', text: row.text, page: row.page });
  for (const row of s.cases || []) PARAS.push({ strand: s.toolArea.id, kind: 'case', text: row.text, page: row.page });
  for (const row of s.transfers || []) PARAS.push({ strand: s.toolArea.id, kind: 'transfer', text: row.text, page: row.page });
  for (const row of s.replicate || []) PARAS.push({ strand: s.toolArea.id, kind: 'replicate', text: row.text, page: row.page });
}
const TOTAL_CASES = DATA.strands.reduce((n, s) => n + (s.cases || []).length, 0);
const TOTAL_NOTES = DATA.strands.reduce((n, s) => n + (s.replicate || []).length, 0);

/* The five sections of a chapter, as render.js draws them: one button each, and none at all where the
   data gives that chapter no rows to hold. */
const SECTIONS_PER_STRAND = DATA.strands.map((s) =>
  [
    (s.why || []).filter((r) => words(r?.text)).length,
    (s.cases || []).filter((r) => words(r?.text)).length,
    (s.transfers || []).filter((r) => words(r?.text)).length,
    (s.replicate || []).filter((r) => words(r?.text)).length,
    (s.resources || []).filter((r) => words(r?.title)).length,
  ].filter((n) => n > 0).length,
);
const TOTAL_SECTIONS = SECTIONS_PER_STRAND.reduce((a, b) => a + b, 0);

/* The width main.js folds a chapter away below. */
const PHONE = 760;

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
  const p = new URL(q.url, 'http://x').pathname;
  const hit = await serve(p === '/' ? '/index.html' : p);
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
const HERE = new URL(base).host;

const lines = [];
let failed = 0;
const check = async (name, fn) => {
  const box = { value: '' };
  let value;
  try {
    value = (await fn(box)) ?? box.value;
  } catch (e) {
    const first = String(e.message).split('\n')[0];
    value = box.value ? `${box.value} — ${first}` : first;
    failed++;
    console.log('FAIL', name, '-', value);
    lines.push(`FAIL  ${name} · ${value}`);
    return;
  }
  console.log('PASS', name, '-', value);
  lines.push(`PASS  ${name} · ${value}`);
};

/**
 * Opens /playbook-b and waits for the stations. Every request host is recorded and every console
 * word of error is kept, so the console check can read them after the page has been handled.
 */
const open = async (browser, width, height, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, ...opts });
  const log = { errors: [], failed: [], status: [], console: [] };
  const hosts = new Set();
  page.on('pageerror', (e) => log.errors.push(String(e.message || e)));
  page.on('requestfailed', (r) => log.failed.push(`${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.status.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') log.console.push(m.text().split('\n')[0]);
  });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'http:' || u.protocol === 'https:') hosts.add(u.host);
  });
  await page.goto(base + PAGE, { waitUntil: 'load' });
  const ready = await page
    .waitForSelector('main#pb .b-station', { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  const hold = await page.evaluate(() => {
    const pb = document.querySelector('main#pb');
    if (!pb) return null;
    return { stations: pb.querySelectorAll('.b-station').length, html: pb.innerHTML.replace(/\s+/g, ' ').trim().slice(0, 200) };
  });
  await page.mouse.move(Math.round(width / 2), Math.round(height / 2));
  return { page, log, hosts, ready, hold, width, height };
};

/** What to say when the page never drew its stations: what main#pb holds instead. */
const needStations = (ctx) => {
  if (ctx.ready) return;
  throw Error(
    ctx.hold
      ? `main#pb holds no .b-station; it holds ${ctx.hold.stations === 0 ? 'no stations' : ctx.hold.stations}, starting: ${ctx.hold.html || '(empty)'}`
      : 'there is no main#pb on /playbook-b',
  );
};

/** The place the window is scrolled to, and the furthest down the page will let it go. */
const scrollState = (page) =>
  page.evaluate(() => {
    const s = document.scrollingElement || document.documentElement;
    return { y: s.scrollTop, max: s.scrollHeight - s.clientHeight };
  });

/** Waits until the window has stopped moving. A wheel event answers while Chrome is still scrolling, so
 *  the place read straight after one is a place the page is on its way to, not a place it has come to:
 *  this answers with the place read the same twice running once the wheel has had its beat, or with the
 *  last one read after `ms`. */
const waitScrollStill = async (page, ms = 1500) => {
  await page.waitForTimeout(100);
  let prev = await scrollState(page);
  let same = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await page.waitForTimeout(60);
    const now = await scrollState(page);
    same = now.y === prev.y ? same + 1 : 0;
    prev = now;
    if (same >= 1) return now;
  }
  return prev;
};

/** Scrolls the window to a place with the wheel, the way a visitor does, and does not answer until the
 *  position is there: every wheel is followed by waitScrollStill, and the walk goes on for as long as the
 *  target is still away. It stops short only where the wheel moves the page no more at all, which is the
 *  page refusing and not the reading being impatient; the caller then sees where it actually got to. */
const scrollToY = async (page, height, target, opts = {}) => {
  const step = Math.max(240, Math.round(height * 0.8));
  const within = opts.within ?? 8;
  const until = Date.now() + (opts.ms ?? 30000);
  let m = await waitScrollStill(page);
  let stuck = 0;
  while (Math.abs(target - m.y) > within && Date.now() < until) {
    const d = target - m.y;
    await page.mouse.wheel(0, Math.sign(d) * Math.round(Math.min(Math.abs(d), step)));
    const next = await waitScrollStill(page);
    stuck = Math.abs(next.y - m.y) < 1 ? stuck + 1 : 0;
    m = next;
    if (stuck >= 3) break;
  }
  await page.waitForTimeout(120);
  return Math.round((await scrollState(page)).y);
};

/** The whole page down with the wheel, one settled position at a time, answered once it has come to the
 *  end of the page — or, if the wheel stops moving it well short of there, with `stalled` on it. */
const scrollThrough = async (page, height) => {
  const step = Math.max(240, Math.round(height * 0.7));
  let last = -1;
  let same = 0;
  let wheels = 0;
  const done = (m, extra) => ({ wheels, y: Math.round(m.y), max: Math.round(m.max), ...extra });
  let m = await waitScrollStill(page);
  for (let i = 0; i < 240; i++) {
    await page.mouse.wheel(0, step);
    wheels++;
    m = await waitScrollStill(page);
    if (m.y >= m.max - 2) return done(m);
    if (Math.abs(m.y - last) < 1) {
      if (++same >= 4) return done(m, { stalled: true });
    } else {
      same = 0;
      last = m.y;
    }
  }
  return done(m);
};

/** Waits until every image on the page has loaded or failed and the type has settled, so a height read
 *  is the height the page gives and not a picture still on its way. Bounded, because an image the
 *  browser has not thought to load yet never fires its load event. */
const settleImages = async (page, ms = 8000) => {
  await Promise.race([
    page.evaluate(async () => {
      await Promise.all(
        [...document.querySelectorAll('img')].map(
          (img) =>
            img.complete ||
            new Promise((done) => {
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
            }),
        ),
      );
      await document.fonts?.ready;
    }),
    page.waitForTimeout(ms),
  ]);
  await page.waitForTimeout(300);
};

/** Waits until the rects of `sel` stop changing, or for `ms`, whichever comes first. */
const settle = async (page, sel, ms = 4000) => {
  let prev = null;
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const now = await page.evaluate(
      (s) => [...document.querySelectorAll(s)].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height];
      }),
      sel,
    );
    if (prev && now.length === prev.length && now.every((r, i) => Math.abs(r[0] - prev[i][0]) < 0.6 && Math.abs(r[1] - prev[i][1]) < 0.6)) {
      return Date.now() - t0;
    }
    prev = now;
    await page.waitForTimeout(220);
  }
  return -1;
};

/** Brings the window back to the very top and answers once it is there. */
const scrollToTop = async (page, height) => scrollToY(page, height, 0, { within: 2 });

/** The whole page walked once, so every reveal has had its turn. */
const walk = async (page, height) => {
  await scrollToTop(page, height);
  const through = await scrollThrough(page, height);
  await page.waitForTimeout(700);
  return through;
};

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

/** The stations as the page draws them: id, band class, data-strand, heading, and what they hold. */
const readStations = (page) =>
  page.$$eval('main#pb .b-station', (els) => {
    const W = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    return els.map((el) => ({
      id: el.id,
      strand: el.dataset.strand ?? null,
      band: [...el.classList].find((c) => c.startsWith('band--')) ?? null,
      heading: (el.querySelector('h2')?.tagName || 'none').toLowerCase(),
      title: W(el.querySelector('h2')?.textContent),
      notes: el.querySelectorAll('.b-note').length,
      cases: el.querySelectorAll('.b-case').length,
      secs: el.querySelectorAll('.b-sec[aria-controls]').length,
      objs: el.querySelectorAll('.b-stage .b-obj').length,
    }));
  });

/** The page furniture the brief names: the opener, the table, the cards, the closing, the prints. */
const readFurniture = (page) =>
  page.evaluate(() => {
    const W = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    const t = (el) => W(el?.textContent);
    const root = document.querySelector('main#pb');
    const head = root?.querySelector('.b-open');
    const table = root?.querySelector('.b-table');
    const cards = root?.querySelectorAll('.b-card');
    const questions = root?.querySelectorAll('.b-questions > li');
    const prints = [...(root?.querySelectorAll('.b-print') ?? [])].map((f) => {
      const img = f.querySelector('img');
      const a = f.querySelector('figcaption a');
      return {
        src: img ? new URL(img.getAttribute('src'), location.href).pathname : null,
        alt: img ? W(img.getAttribute('alt')) : '',
        caption: t(f.querySelector('figcaption')),
        href: a ? new URL(a.getAttribute('href'), location.href).href : null,
      };
    });
    return {
      opener: head
        ? {
            kicker: t(head.querySelector('.b-kicker')),
            title: t(head.querySelector('.b-title')),
            tag: t(head.querySelector('.b-tag')),
            message: t(head.querySelector('.b-message')),
            facts: t(head.querySelector('.b-facts')),
            photo: (() => {
              const img = head.querySelector('figure img');
              return img ? new URL(img.getAttribute('src'), location.href).pathname : null;
            })(),
          }
        : null,
      table: table
        ? {
            head: t(table.querySelector('.b-h')),
            hint: t(table.querySelector('.b-hint')),
            stage: table.querySelectorAll('.b-table-stage .b-obj').length,
            list: table.querySelectorAll('.b-table-list li').length,
          }
        : null,
      cards: [...cards].map((c) => ({ words: t(c).length, found: t(c.querySelector('.b-card-found')), act: t(c.querySelector('.b-card-act')) })),
      questions: [...questions].map((q) => ({ words: t(q.querySelector('p')) })),
      prints,
      caseButtons: root ? root.querySelectorAll('button.b-tag').length : 0,
      caseBodies: root ? root.querySelectorAll('.b-case-body').length : 0,
      sections: root ? root.querySelectorAll('.b-sec[aria-controls]').length : 0,
      sectionBodies: root ? root.querySelectorAll('.b-sec-body').length : 0,
      details: root ? root.querySelectorAll('details').length : 0,
    };
  });

/** The horizontal story of the page: what is wider than the window, and what a hiding ancestor cuts.
 *  One thing is read out of the cut test: text inside a screen-reader box, the visually-hidden
 *  technique `html.motion .b-table-list` uses to keep the tool names for a screen reader while the
 *  pieces themselves carry the table. Only a box of 1px by 1px that holds its overflow counts as one,
 *  and no panel of the page is that small, so every clip that could be cutting words is still read. */
const readPlacement = (page) =>
  page.evaluate(() => {
    const W = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    const vw = document.documentElement.clientWidth;
    const SEL = 'h1,h2,h3,p,li,button';
    const name = (el) => {
      const c = String(el.className || '').trim().split(/\s+/)[0];
      return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}`;
    };
    const clips = (cs) => /hidden|clip/.test(cs.overflowX + ' ' + cs.overflowY);
    const res = { vw, seen: 0, wide: [], clipped: [], srHidden: 0 };
    for (const el of document.querySelectorAll(SEL)) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      res.seen++;
      const label = `${name(el)} "${W(el.textContent).slice(0, 44)}"`;
      if (r.right > vw + 1 || r.left < -1) res.wide.push(`${label} at ${Math.round(r.left)}..${Math.round(r.right)}`);
      let sheltered = false;
      let cut = '';
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (!clips(acs)) continue;
        const ar = a.getBoundingClientRect();
        /* a box of 1px by 1px that holds its overflow is the visually-hidden technique, not a panel */
        if (ar.width <= 1 && ar.height <= 1) sheltered = true;
        else if (!cut) {
          const over = Math.max(r.right - ar.right, ar.left - r.left, r.bottom - ar.bottom, ar.top - r.top);
          if (over > 2) cut = `${label} cut by ${name(a)} by ${Math.round(over)}px`;
        }
      }
      if (sheltered) res.srHidden++;
      else if (cut) res.clipped.push(cut);
    }
    const s = document.scrollingElement || document.documentElement;
    res.scroll = s.scrollWidth;
    return res;
  });

/** What is still at an opacity below 1 after the page has been read. */
const readOpacity = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('main#pb');
    const look = (sel) => {
      const list = [...(root?.querySelectorAll(sel) ?? [])];
      return { n: list.length, dim: list.filter((el) => Number(getComputedStyle(el).opacity) !== 1).map((el) => Number(getComputedStyle(el).opacity)) };
    };
    return { notes: look('.b-note'), cards: look('.b-card') };
  });

/** Every station object against the stage it lies on. */
const readStationsObjects = (page) =>
  page.evaluate(() => {
    const W = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    const rel = (r, s) => {
      const ix = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left));
      const iy = Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top));
      const area = r.width * r.height || 1;
      return {
        centre: r.left + r.width / 2 >= s.left - 4 && r.left + r.width / 2 <= s.right + 4 && r.top + r.height / 2 >= s.top - 4 && r.top + r.height / 2 <= s.bottom + 4,
        share: (ix * iy) / area,
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    };
    return [...document.querySelectorAll('main#pb .b-station')].map((st) => {
      const stage = st.querySelector('.b-stage');
      const out = { id: st.id, strand: st.dataset.strand ?? null, stage: !!stage, objs: [] };
      if (!stage) return out;
      const sr = stage.getBoundingClientRect();
      out.objs = [...stage.querySelectorAll('.b-obj')].map((el) => {
        const m = rel(el.getBoundingClientRect(), sr);
        return {
          label: W(el.getAttribute('data-label') || el.getAttribute('alt')),
          centre: m.centre,
          share: Number(m.share.toFixed(2)),
          w: m.w,
          h: m.h,
          stage: `${Math.round(sr.width)}x${Math.round(sr.height)}`,
        };
      });
      return out;
    });
  });

/** The tools on the table: where each lies, and whether the pointer is on it. */
const readTable = (page) =>
  page.evaluate(() => {
    const stage = document.querySelector('main#pb .b-table-stage');
    if (!stage) return null;
    const sr = stage.getBoundingClientRect();
    const objs = [...stage.querySelectorAll('.b-obj')].map((el, i) => {
      el.setAttribute('data-bc', String(i));
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      const ix = Math.max(0, Math.min(r.right, sr.right) - Math.max(r.left, sr.left));
      const iy = Math.max(0, Math.min(r.bottom, sr.bottom) - Math.max(r.top, sr.top));
      return {
        i,
        x: Math.round(cx),
        y: Math.round(cy),
        w: Math.round(r.width),
        h: Math.round(r.height),
        centre: cx >= sr.left - 4 && cx <= sr.right + 4 && cy >= sr.top - 4 && cy <= sr.bottom + 4,
        share: Number((((ix * iy) / (r.width * r.height || 1))).toFixed(2)),
        onTop: !!hit && (hit === el || el.contains(hit)),
      };
    });
    return { stage: { w: Math.round(sr.width), h: Math.round(sr.height) }, objs };
  });

/** One case button and the body it opens, with the focus. `button.b-tag`, since the opener's tagline
 *  is a `p.b-tag` and comes first in the page. */
const readCase = (page) =>
  page.evaluate(() => {
    const b = document.querySelector('main#pb button.b-tag');
    if (!b) return null;
    const id = b.getAttribute('aria-controls');
    const body = (id && document.getElementById(id)) || b.nextElementSibling;
    const r = body ? body.getBoundingClientRect() : null;
    const a = document.activeElement;
    return {
      expanded: b.getAttribute('aria-expanded'),
      controls: id,
      target: !!body,
      body: body
        ? {
            cls: String(body.className || '').trim(),
            hidden: body.hasAttribute('hidden'),
            display: getComputedStyle(body).display,
            height: Math.round(r.height),
            opacity: getComputedStyle(body).opacity,
          }
        : null,
      onButton: a === b,
      active: a ? `${a.tagName.toLowerCase()}${a === b ? '' : a.id ? '#' + a.id : ''}` : 'nothing',
    };
  });

/** The chapter sections: each button, the body it opens, and every item inside that body. Each item is
 *  brought to the middle of the window before it is read, so "on show" and "covered" are read where a
 *  reader would actually see it, and a shut section simply holds no item with a box of its own. */
const readSections = (page) =>
  page.evaluate(() => {
    const W = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    const name = (el) => {
      const c = String(el.className || '').trim().split(/\s+/)[0];
      return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}`;
    };
    const root = document.querySelector('main#pb');
    return [...(root?.querySelectorAll('.b-sec[aria-controls]') ?? [])].map((btn) => {
      const id = btn.getAttribute('aria-controls') || '';
      const body = document.getElementById(id);
      const br = btn.getBoundingClientRect();
      const state = {
        label: W(btn.querySelector('.b-sec-t')),
        count: W(btn.querySelector('.b-sec-n')),
        controls: id,
        target: !!body,
        expanded: btn.getAttribute('aria-expanded'),
        h: Math.round(br.height),
        body: null,
        items: 0,
        dim: [],
        covered: [],
      };
      if (!body) return state;
      state.body = {
        hidden: body.hasAttribute('hidden'),
        display: getComputedStyle(body).display,
        height: Math.round(body.getBoundingClientRect().height),
      };
      for (const el of [...body.querySelectorAll('p, li, button')]) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        state.items++;
        const cs = getComputedStyle(el);
        const shown =
          typeof el.checkVisibility === 'function'
            ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
            : cs.visibility !== 'hidden';
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const hit =
          cx >= 0 && cy >= 0 && cx <= window.innerWidth && cy <= window.innerHeight ? document.elementFromPoint(cx, cy) : null;
        const label = `${name(el)} "${W(el.textContent).slice(0, 40)}"`;
        if (Number(cs.opacity) !== 1 || !shown) state.dim.push(`${label} at opacity ${cs.opacity}${shown ? '' : ', not on show'}`);
        else if (!hit || !(hit === el || el.contains(hit))) state.covered.push(`${label} lies under ${hit ? name(hit) : 'nothing'}`);
      }
      return state;
    });
  });

/** How a section stands, read from its button and its body. Open: the button says true and the body sits
 *  on the page. Shut, which is how a phone starts every chapter section: the button says false, the body
 *  carries the hidden attribute, and the sheet's `[hidden]{display:none}` keeps it off the page. */
const sectionOpen = (s) => s.expanded === 'true' && !!s.body && !s.body.hidden && s.body.display !== 'none';
const sectionShut = (s) => s.expanded === 'false' && !!s.body && s.body.hidden && s.body.display === 'none';
const sectionState = (s) =>
  s.body ? `${s.body.hidden ? 'hidden' : `display ${s.body.display}`} at ${s.body.height}px` : 'no body behind it';

/** Every button of a kind, clicked one after another, each brought to the window first. Returns how
 *  many were clicked. */
const clickEach = async (page, sel) => {
  let n = 0;
  for (const btn of await page.$$(sel)) {
    if (!(await btn.isVisible())) continue;
    await btn.scrollIntoViewIfNeeded().catch(() => {});
    await btn.click();
    n++;
    await page.waitForTimeout(70);
  }
  return n;
};

/** Opens the chapter section a control sits behind, outermost first, and says how many it opened. On a
 *  phone every section of a chapter starts shut, so a case button lies inside one of them and cannot be
 *  clicked until its own `.b-sec` button has been: the hosts are marked, clicked for real, and unmarked. */
const openHostSections = async (page, sel) => {
  const marked = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return 0;
    const shut = [];
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (!a.id) continue;
      const btn = document.querySelector(`main#pb .b-sec[aria-controls="${CSS.escape(a.id)}"]`);
      if (btn && btn.getAttribute('aria-expanded') === 'false') shut.push(btn);
    }
    shut.reverse().forEach((btn, i) => btn.setAttribute('data-bc-open', String(i)));
    return shut.length;
  }, sel);
  for (let i = 0; i < marked; i++) {
    const btn = page.locator(`main#pb .b-sec[data-bc-open="${i}"]`).first();
    await btn.scrollIntoViewIfNeeded().catch(() => {});
    await btn.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => document.querySelectorAll('[data-bc-open]').forEach((el) => el.removeAttribute('data-bc-open')));
  return marked;
};

/** Where the marks of the page stand: the place each holds in the document, and the place it shows in
 *  the window. A pinned element keeps the second and lets the first grow with the scroll. */
const readMarks = (page) =>
  page.evaluate((sels) => {
    const s = document.scrollingElement || document.documentElement;
    const y = Math.round(s.scrollTop);
    return sels.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return { sel, found: false };
      const r = el.getBoundingClientRect();
      return { sel, found: true, abs: Math.round(r.top + y), view: Math.round(r.top) };
    });
  }, MARKS);

/** How the page scrolls: whether a smooth scroller is on the window, and whether anything holds its
 *  place in the window while the page moves under it. */
const readScrollMechanics = (page) =>
  page.evaluate(() => {
    const name = (el) => {
      const c = String(el.className || '').trim().split(/\s+/)[0];
      return `${el.tagName.toLowerCase()}${c ? '.' + c : ''}`;
    };
    const pinned = [];
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.position !== 'sticky' && cs.position !== 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      pinned.push(`${name(el)} is ${cs.position}`);
    }
    const s = document.scrollingElement || document.documentElement;
    return {
      lenis: typeof window.Lenis,
      lenisOn: [document.documentElement, document.body].filter((el) => el.classList.contains('lenis')).length,
      lenisPrevent: document.querySelectorAll('[data-lenis-prevent], [data-lenis-prevent-touch]').length,
      pinned,
      scroller: `${getComputedStyle(s).overflowY}`,
      smooth: getComputedStyle(s).scrollBehavior,
    };
  });

/** Every element that wears a transform, plus anything that could loop forever. */
const sampleMotion = (page) =>
  page.evaluate(() => {
    const els = [...document.querySelectorAll('body *')];
    const moved = [];
    for (const el of els) {
      const cs = getComputedStyle(el);
      const v = [cs.transform, cs.translate, cs.rotate, cs.scale];
      if (v.some((x) => x && x !== 'none' && x !== 'normal' && x !== '')) {
        const c = String(el.className || '').trim().split(/\s+/)[0];
        moved.push(`${el.tagName.toLowerCase()}${c ? '.' + c : ''}|${v.join('|')}`);
      }
    }
    const loops = document
      .getAnimations()
      .filter((a) => a.playState === 'running' && a.effect?.getTiming?.().iterations === Infinity).length;
    const cssLoops = els.filter((el) => {
      const cs = getComputedStyle(el);
      return cs.animationName !== 'none' && cs.animationIterationCount === 'infinite';
    }).length;
    return { n: els.length, moved, loops, cssLoops };
  });

/** Every paragraph of the report the data holds, found among the elements that are on show. */
const readStill = (page) =>
  page.evaluate((paras) => {
    const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
    const root = document.querySelector('main#pb');
    const visible = (el) =>
      typeof el.checkVisibility === 'function'
        ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        : !el.hasAttribute('hidden') && getComputedStyle(el).display !== 'none';
    const all = root ? [...root.querySelectorAll('p, li')] : [];
    const held = all.map((el) => ({ text: norm(el.textContent), shown: visible(el) }));
    const found = paras.map((p) => {
      const want = norm(p.text);
      const hits = held.filter((h) => h.text.includes(want));
      return {
        ...p,
        shown: hits.some((h) => h.shown),
        written: hits.length > 0,
        partial: !hits.length && held.some((h) => h.text.includes(want.slice(0, 48))),
      };
    });
    const bodies = root ? [...root.querySelectorAll('.b-case-body')] : [];
    const secs = root ? [...root.querySelectorAll('.b-sec[aria-controls]')] : [];
    const details = root ? [...root.querySelectorAll('details')] : [];
    return {
      still: document.documentElement.classList.contains('still'),
      motion: document.documentElement.classList.contains('motion'),
      dataMotion: document.documentElement.getAttribute('data-motion'),
      sections: {
        n: secs.length,
        shut: secs.filter((b) => {
          const body = document.getElementById(b.getAttribute('aria-controls') || '');
          return b.getAttribute('aria-expanded') !== 'true' || !body || body.hasAttribute('hidden') || getComputedStyle(body).display === 'none';
        }).length,
      },
      bodies: { n: bodies.length, shut: bodies.filter((b) => !visible(b)).length },
      details: { n: details.length, closed: details.filter((d) => !d.open).length },
      found,
    };
  }, PARAS);

/* ------------------------------------------------------------------ */
/* The bench                                                           */
/* ------------------------------------------------------------------ */

await mkdir(OUT, { recursive: true });
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });

/** The shots: a full page at every size, and every station at 360 and at 1440. */
const shoot = async (ctx, strands) => {
  const { page, width, height } = ctx;
  const files = [];
  await scrollToTop(page, height);
  await page.waitForTimeout(600);
  const full = resolve(OUT, `full-${width}.png`);
  try {
    await page.screenshot({ path: full, fullPage: true });
    files.push(`full-${width}.png`);
  } catch (e) {
    await page.screenshot({ path: full }).catch(() => {});
    files.push(`full-${width}.png (viewport, the full page refused: ${String(e.message).split('\n')[0].slice(0, 60)})`);
  }
  if (width === 360 || width === 1440) {
    for (const s of strands) {
      const id = `station-${s.toolArea.id}`;
      const at = await page.evaluate((sid) => {
        const el = document.getElementById(sid);
        if (!el) return null;
        const sc = document.scrollingElement || document.documentElement;
        return Math.max(0, Math.round(el.getBoundingClientRect().top + sc.scrollTop - 24));
      }, id);
      if (at === null) continue;
      await scrollToY(page, height, at);
      await page.waitForTimeout(1100);
      await page
        .screenshot({ path: resolve(OUT, `${id}-${width}.png`) })
        .catch(() => {});
      files.push(`${id}-${width}.png`);
    }
  }
  await scrollToTop(page, height);
  return files;
};

try {
  for (const [width, height] of SIZES) {
    const label = `${width}x${height}`;
    const ctx = await open(browser, width, height);
    const { page } = ctx;
    try {
      /* 1 — the five stations, in the order of the data, each with its chapter title */
      await check(`1 stations · ${label}`, async (box) => {
        needStations(ctx);
        const got = await readStations(page);
        box.value = `${got.length} stations (${got.map((s) => s.strand).join(', ')})`;
        assert.equal(got.length, 5, `${got.length} .b-station sections, the data has ${DATA.strands.length} strands`);
        DATA.strands.forEach((strand, i) => {
          const g = got[i];
          const want = words(strand.chapter.title);
          assert.ok(g, `no station ${i + 1}`);
          assert.equal(g.id, `station-${strand.toolArea.id}`, `station ${i + 1} is #${g.id}, the brief names #station-${strand.toolArea.id}`);
          assert.equal(g.strand, strand.toolArea.id, `station ${i + 1} carries data-strand "${g.strand}"`);
          assert.equal(g.band, `band--${strand.toolArea.id}`, `station ${i + 1} wears ${g.band}, not band--${strand.toolArea.id}`);
          assert.equal(g.heading, 'h2', `station ${i + 1} titles with a ${g.heading}, not an h2`);
          const lower = words(g.title).toLowerCase();
          assert.ok(
            lower.includes(want.toLowerCase()) || want.toLowerCase().includes(lower),
            `station ${i + 1} reads "${g.title}", the data names chapter ${strand.chapter.number} "${want}"`,
          );
        });
        return box.value;
      });

      /* 2 — one note per replicate item, one case per case, six cards, two questions, the photographs,
             one button per section of the chapter the data gives */
      await check(`2 content · ${label}`, async (box) => {
        needStations(ctx);
        const stations = await readStations(page);
        const furniture = await readFurniture(page);
        box.value = `${stations.map((s, i) => `${s.notes}n/${s.cases}c/${s.secs}s`).join(' ')}; ${furniture.cards.length} cards, ${furniture.questions.length} questions, ${furniture.prints.length} prints`;
        DATA.strands.forEach((strand, i) => {
          const g = stations[i];
          assert.ok(g, `no station ${i + 1}`);
          assert.equal(
            g.notes,
            (strand.replicate || []).length,
            `station ${i + 1} holds ${g.notes} .b-note for ${(strand.replicate || []).length} replicate items in the data`,
          );
          assert.equal(
            g.cases,
            (strand.cases || []).length,
            `station ${i + 1} holds ${g.cases} .b-case for ${(strand.cases || []).length} cases in the data`,
          );
          assert.equal(
            g.secs,
            SECTIONS_PER_STRAND[i],
            `station ${i + 1} holds ${g.secs} .b-sec buttons, the data gives that chapter ${SECTIONS_PER_STRAND[i]} sections`,
          );
        });
        assert.equal(furniture.sections, TOTAL_SECTIONS, `${furniture.sections} .b-sec buttons for ${TOTAL_SECTIONS} sections in the data`);
        assert.equal(furniture.sectionBodies, TOTAL_SECTIONS, `${furniture.sectionBodies} .b-sec-body for ${TOTAL_SECTIONS} sections in the data`);
        assert.equal(furniture.cards.length, 6, `${furniture.cards.length} .b-card, the brief names six`);
        const dull = furniture.cards.find((c) => !(c.words > 20 && c.found.length > 0 && c.act.length > 0));
        assert.ok(!dull, `a card is empty: ${dull ? `${dull.words} words, ${dull.found.length} found, ${dull.act.length} act` : ''}`);
        assert.equal(furniture.questions.length, 2, `${furniture.questions.length} questions in the closing, the brief names two`);
        assert.ok(furniture.questions.every((q) => q.words.length > 0), 'a question holds no words');
        assert.equal(furniture.caseButtons, TOTAL_CASES, `${furniture.caseButtons} button.b-tag for ${TOTAL_CASES} cases in the data`);
        assert.equal(furniture.caseBodies, TOTAL_CASES, `${furniture.caseBodies} .b-case-body for ${TOTAL_CASES} cases in the data`);
        assert.ok(furniture.opener, 'there is no header.b-open');
        assert.ok(furniture.opener.title.length > 0, 'the opener has no h1.b-title');
        assert.ok(furniture.opener.message.length > 0, 'the opener has no p.b-message');
        assert.ok(furniture.table, 'there is no section.b-table');
        assert.ok(furniture.table.stage >= 1, `the table stage holds ${furniture.table.stage} objects`);
        assert.ok(furniture.table.list >= 1, `the table list holds ${furniture.table.list} names`);
        assert.equal(furniture.prints.length, 3, `${furniture.prints.length} figure.b-print, the brief names three`);
        if (PHOTOS) {
          ['stop-2', 'stop-3', 'stop-4'].forEach((stop, i) => {
            const want = PHOTOS[stop].file;
            const got = furniture.prints[i]?.src;
            assert.ok(got && got.endsWith(want), `print ${i + 1} lies on ${got}, the data names ${want} (${stop})`);
            const wantHref = PHOTOS[stop].sourceUrl;
            assert.equal(furniture.prints[i]?.href, wantHref, `print ${i + 1} credits ${furniture.prints[i]?.href}, the data names ${wantHref}`);
          });
          const openPhoto = furniture.opener.photo;
          assert.ok(openPhoto && openPhoto.endsWith(PHOTOS['stop-1'].file), `the opener photo is ${openPhoto}, the data names ${PHOTOS['stop-1'].file}`);
        }
        return box.value;
      });

      /* 3 — the chapter sections: shut behind their buttons on a phone, opened by those buttons, and
             open already where the page has the room */
      await check(`3 sections · ${label}`, async (box) => {
        needStations(ctx);
        const phone = width < PHONE;
        const before = await readSections(page);
        assert.equal(before.length, TOTAL_SECTIONS, `${before.length} .b-sec buttons, the data gives ${TOTAL_SECTIONS} sections`);
        for (const s of before) {
          assert.ok(s.label.length > 0, 'a .b-sec button carries no label');
          assert.ok(s.target, `the button "${s.label}" controls nothing (aria-controls "${s.controls}")`);
          assert.ok(s.h >= 44, `the button "${s.label}" is ${s.h}px tall, the brief asks for at least 44`);
          assert.ok(s.expanded === 'true' || s.expanded === 'false', `the button "${s.label}" has aria-expanded "${s.expanded}"`);
        }

        if (!phone) {
          const shut = before.filter((s) => !sectionOpen(s));
          assert.deepEqual(
            shut.map((s) => `"${s.label}" is ${s.expanded} with its body ${sectionState(s)}`),
            [],
            `${shut.length} section is shut at ${width}px, where the page is to show every section open`,
          );
          assert.deepEqual(
            before.filter((s) => s.items < 1).map((s) => `"${s.label}" holds no item`),
            [],
            'a section on show holds nothing to read',
          );
          box.value = `${before.length} sections open at ${width}px, ${before.reduce((n, s) => n + s.items, 0)} items on show`;
          return box.value;
        }

        const unshut = before.filter((s) => !sectionShut(s));
        assert.deepEqual(
          unshut.map((s) => `"${s.label}" is ${s.expanded} with its body ${sectionState(s)}`),
          [],
          `${unshut.length} section starts open on a phone, where each chapter keeps only its title, its objects and its one line`,
        );

        const clicked = await clickEach(page, 'main#pb .b-sec[aria-controls]');
        const tags = await clickEach(page, 'main#pb button.b-tag[aria-controls]');
        await page.waitForTimeout(400);
        const after = await readSections(page);

        assert.equal(clicked, before.length, `${clicked} of ${before.length} section buttons took a click`);
        for (const [i, s] of after.entries()) {
          assert.equal(s.expanded, 'true', `section ${i + 1} "${s.label}" is still ${s.expanded} after its button was clicked`);
          assert.equal(s.body.hidden, false, `the body of "${s.label}" still carries the hidden attribute`);
          assert.notEqual(s.body.display, 'none', `the body of "${s.label}" is still display ${s.body.display}`);
          assert.ok(s.body.height > 0, `the body of "${s.label}" is ${s.body.height}px tall once open`);
          assert.ok(s.items > 0, `the open body of "${s.label}" holds no item to read`);
        }
        const dim = after.flatMap((s) => s.dim.map((d) => `"${s.label}": ${d}`));
        const covered = after.flatMap((s) => s.covered.map((d) => `"${s.label}": ${d}`));
        const items = after.reduce((n, s) => n + s.items, 0);
        box.value = `${before.length} sections opened by their buttons (${clicked} clicks, ${tags} case tags with them), ${items} items read, ${dim.length} dim, ${covered.length} covered`;
        assert.deepEqual(dim, [], `${dim.length} items inside an open section are not at opacity 1: ${dim.slice(0, 4).join(' | ')}`);
        assert.deepEqual(covered, [], `${covered.length} items inside an open section lie under something else: ${covered.slice(0, 4).join(' | ')}`);
        return box.value;
      });

      /* 4 — the page walked with the wheel: nothing wider than the window, no text cut or adrift */
      await check(`4 scroll · ${label}`, async (box) => {
        needStations(ctx);
        const through = await walk(page, height);
        const m = await readPlacement(page);
        box.value = `${through.wheels} wheels to ${through.y} of ${through.max}${through.stalled ? ' (stalled)' : ''}, ${m.seen} text elements${m.srHidden ? ` (${m.srHidden} of them in a screen-reader box, read for width only)` : ''}, scrollWidth ${m.scroll} of ${m.vw}`;
        assert.ok(!through.stalled, `the wheel stopped at ${through.y} of ${through.max} and never reached the end of the page`);
        assert.ok(m.scroll <= m.vw, `the page is ${m.scroll - m.vw}px wider than the window at ${width}px`);
        assert.deepEqual(m.wide, [], `${m.wide.length} text elements stick out of the window: ${m.wide.slice(0, 6).join(' | ')}`);
        assert.deepEqual(m.clipped, [], `${m.clipped.length} text elements are cut by an ancestor: ${m.clipped.slice(0, 6).join(' | ')}`);
        return box.value;
      });

      /* 5 — the page scrolls itself: no smooth scroller, and nothing holds its place while it moves */
      await check(`5 no scroller, nothing pinned · ${label}`, async (box) => {
        needStations(ctx);
        const mech = await readScrollMechanics(page);
        await settleImages(page);
        await scrollToTop(page, height);
        const y0 = await page.evaluate(() => Math.round((document.scrollingElement || document.documentElement).scrollTop));
        const a = await readMarks(page);
        const y1 = await scrollToY(page, height, Math.round(height * 2.5));
        const b = await readMarks(page);
        await scrollToTop(page, height);

        assert.equal(mech.lenis, 'undefined', `window.Lenis is a ${mech.lenis}: the page is not to carry a smooth scroller`);
        assert.equal(mech.lenisOn, 0, `${mech.lenisOn} of <html> and <body> wear the lenis class`);
        assert.equal(mech.lenisPrevent, 0, `${mech.lenisPrevent} element asks a scroller to stay out of it`);
        assert.deepEqual(mech.pinned, [], `${mech.pinned.length} element holds itself in the window: ${mech.pinned.slice(0, 6).join(' | ')}`);
        assert.ok(y1 > y0 + 100, `the wheel moved the page from ${y0} to only ${y1}`);

        const missing = a.filter((m) => !m.found || !b.find((x) => x.sel === m.sel && x.found));
        assert.deepEqual(missing.map((m) => m.sel), [], `${missing.length} mark of the page is not on the page`);
        const drift = [];
        for (const m of a) {
          const same = b.find((x) => x.sel === m.sel);
          if (!m.found || !same?.found) continue;
          if (Math.abs(m.abs - same.abs) > 2) drift.push(`${m.sel} holds ${m.abs}px in the document where it held ${same.abs}px`);
        }
        const moved = a.filter((m, i) => m.found && b[i].found && Math.abs(m.view - b[i].view) > 2).length;
        box.value = `${MARKS.length} marks read at ${y0} and ${y1}, ${drift.length} out of place in the document, ${moved} of them moved with the page, no sticky or fixed element, window.Lenis ${mech.lenis}, scrolling ${mech.scroller} ${mech.smooth}`;
        assert.deepEqual(drift, [], `${drift.length} element is pinned while the page scrolls: ${drift.slice(0, 4).join(' | ')}`);
        assert.ok(moved >= 1, 'no mark moved with the page, so the reading cannot say anything about pinning');
        return box.value;
      });

      /* 6 — every note and every card is on show once the page has been read */
      await check(`6 notes and cards · ${label}`, async (box) => {
        needStations(ctx);
        const m = await readOpacity(page);
        box.value = `read after the walk: ${m.notes.n} notes (${m.notes.dim.length} below 1), ${m.cards.n} cards (${m.cards.dim.length} below 1)`;
        assert.equal(m.notes.n, TOTAL_NOTES, `${m.notes.n} .b-note on the page for ${TOTAL_NOTES} replicate items in the data`);
        assert.deepEqual(m.notes.dim, [], `${m.notes.dim.length} .b-note are at an opacity below 1: ${m.notes.dim.join(', ')}`);
        assert.equal(m.cards.n, 6, `${m.cards.n} .b-card on the page`);
        assert.deepEqual(m.cards.dim, [], `${m.cards.dim.length} .b-card are at an opacity below 1: ${m.cards.dim.join(', ')}`);
        return box.value;
      });

      /* 7 — each station's objects come to rest on its stage */
      await check(`7 station objects · ${label}`, async (box) => {
        needStations(ctx);
        const notes = [];
        const bad = [];
        for (const [i, s] of DATA.strands.entries()) {
          const id = `station-${s.toolArea.id}`;
          const at = await page.evaluate((sid) => {
            const el = document.getElementById(sid);
            return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + (document.scrollingElement || document.documentElement).scrollTop - 24)) : null;
          }, id);
          assert.ok(at !== null, `no #${id} to scroll to`);
          await scrollToY(page, height, at);
          const ms = await settle(page, `#${id} .b-stage .b-obj`, 4000);
          if (ms < 0) notes.push(`${s.toolArea.id} never settled`);
          const read = await readStationsObjects(page);
          const one = read[i];
          assert.ok(one && one.stage, `#${id} has no .b-stage`);
          assert.ok(one.objs.length >= 1, `#${id} holds no .b-obj in its stage`);
          for (const o of one.objs) {
            if (!o.centre || o.share < 0.6) {
              bad.push(`#${id} ${o.label || 'object'} centre ${o.centre ? 'in' : 'outside'}, ${o.share} of it on the ${o.stage} stage`);
            }
          }
        }
        box.value = `${DATA.strands.length} stations, ${notes.length ? notes.join(', ') : 'every stage settled'}, ${bad.length} objects off their stage`;
        assert.deepEqual(bad, [], `${bad.length} station objects are off their stage: ${bad.slice(0, 4).join(' | ')}`);
        return box.value;
      });

      /* 8 — the tools lie on the table and one of them can be thrown */
      await check(`8 table · ${label}`, async (box) => {
        needStations(ctx);
        const at = await page.evaluate(() => {
          const el = document.querySelector('main#pb .b-table-stage');
          return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + (document.scrollingElement || document.documentElement).scrollTop - 24)) : null;
        });
        assert.ok(at !== null, 'there is no .b-table-stage');
        await scrollToY(page, height, at);
        const ms = await settle(page, '.b-table-stage .b-obj', 5000);
        const m = await readTable(page);
        assert.ok(m, 'the table stage holds no objects to read');
        const off = m.objs.filter((o) => !o.centre || o.share < 0.6);
        assert.deepEqual(off.map((o) => `tool ${o.i} centre ${o.centre ? 'in' : 'outside'} ${o.share} on the table`), [], `${off.length} tools lie off the table stage`);

        const room = (o) => (o.x + 130 < width - 20 ? 130 : -130);
        const candidates = m.objs.filter((o) => o.x > 24 && o.x < width - 24 && o.y > 40 && o.y < height - 40);
        const ordered = [...candidates.filter((o) => o.onTop), ...candidates.filter((o) => !o.onTop)];
        let drag = null;
        for (const c of ordered.slice(0, 4)) {
          await page.mouse.move(c.x, c.y);
          await page.mouse.down();
          let peak = 0;
          for (let i = 1; i <= 10; i++) {
            await page.mouse.move(c.x + (room(c) * i) / 10, c.y + 7);
            await page.waitForTimeout(45);
            const p = await page.evaluate((idx) => {
              const el = document.querySelector(`[data-bc="${idx}"]`);
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
            }, c.i);
            if (p) peak = Math.max(peak, Math.hypot(p.x - c.x, p.y - c.y));
          }
          await page.mouse.up();
          await page.waitForTimeout(700);
          const end = await page.evaluate((idx) => {
            const el = document.querySelector(`[data-bc="${idx}"]`);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
          }, c.i);
          drag = { peak, moved: end ? Math.hypot(end.x - c.x, end.y - c.y) : 0 };
          if (drag.peak > 8) break;
        }
        await page.evaluate(() => document.querySelectorAll('[data-bc]').forEach((el) => el.removeAttribute('data-bc')));
        assert.ok(drag, 'no tool on the table could be picked up');
        box.value = `${m.objs.length} tools on a ${m.stage.w}x${m.stage.h} stage, settled in ${ms}ms, dragged one ${Math.round(drag.peak)}px under the pointer, ${Math.round(drag.moved)}px from where it lay`;
        assert.ok(drag.peak > 8, `the pointer moved ${Math.round(drag.peak)}px over a tool and it did not follow`);
        return box.value;
      });

      /* 9 — a case button answers to a click and to the keyboard, its chapter section opened first,
             since on a phone the tag sits behind that section's button */
      await check(`9 case tag · ${label}`, async (box) => {
        needStations(ctx);
        const tag = page.locator('main#pb button.b-tag').first();
        const opened = await openHostSections(page, 'main#pb button.b-tag');
        await tag.scrollIntoViewIfNeeded().catch(() => {});
        const shown = (s) => !!s.body && !s.body.hidden && s.body.display !== 'none' && s.body.height > 0;
        const steps = [];
        let prev = await readCase(page);
        assert.ok(prev, 'there is no button.b-tag on the page');
        assert.ok(prev.target, `the first case button controls nothing (aria-controls "${prev.controls}")`);
        const start = prev.expanded;
        steps.push(`start ${start}`);
        const flip = async (how) => {
          const now = await readCase(page);
          assert.equal(now.expanded, prev.expanded === 'true' ? 'false' : 'true', `${how} left aria-expanded at ${now.expanded}`);
          assert.equal(shown(now), now.expanded === 'true', `${how}: the body is ${shown(now) ? 'open' : 'shut'} while aria-expanded is ${now.expanded}`);
          steps.push(`${how} → ${now.expanded}`);
          prev = now;
        };
        await tag.click();
        await page.waitForTimeout(400);
        await flip('a click');
        await tag.focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(400);
        await flip('Enter');
        await page.keyboard.press('Space');
        await page.waitForTimeout(400);
        await flip('Space');
        await page.keyboard.press('Space');
        await page.waitForTimeout(400);
        await flip('Space again');
        const last = await readCase(page);
        assert.equal(last.expanded, start, `the case was left ${last.expanded} where the page had it at ${start}`);
        box.value = `${steps.join(', ')}${opened ? ` (${opened} chapter section opened to reach the tag)` : ''}`;
        return box.value;
      });

      /* 10 — the shots */
      await check(`10 shots · ${label}`, async (box) => {
        needStations(ctx);
        const files = await shoot(ctx, DATA.strands);
        box.value = files.join(', ');
        assert.ok(files.length >= 1, 'no shot was written');
        return box.value;
      });

      /* 11 — six seconds of nothing change no transform: nothing loops */
      await check(`11 idle · ${label}`, async (box) => {
        needStations(ctx);
        await scrollToTop(page, height);
        await page.waitForTimeout(1500);
        const a = await sampleMotion(page);
        await page.waitForTimeout(6000);
        const b = await sampleMotion(page);
        const diff = [];
        if (a.n !== b.n) diff.push(`the page holds ${b.n} elements where it held ${a.n}`);
        const n = Math.min(a.moved.length, b.moved.length);
        for (let i = 0; i < n; i++) if (a.moved[i] !== b.moved[i]) diff.push(`${a.moved[i]} became ${b.moved[i]}`);
        if (a.moved.length !== b.moved.length) diff.push(`${a.moved.length} transformed elements became ${b.moved.length}`);
        box.value = `${a.moved.length} transformed elements over 6 s, ${diff.length} changed, ${b.loops} running loops, ${b.cssLoops} infinite CSS animations`;
        assert.deepEqual(diff, [], `something moved while nothing happened: ${diff.slice(0, 4).join(' | ')}`);
        assert.equal(b.loops, 0, `${b.loops} animations were still running with an infinite iteration count`);
        assert.equal(b.cssLoops, 0, `${b.cssLoops} elements wear an infinite CSS animation`);
        return box.value;
      });

      /* 12 — the page is quiet and stays on this machine */
      await check(`12 console · ${label}`, async (box) => {
        const away = [...ctx.hosts].filter((h) => h !== HERE);
        box.value = `${ctx.log.errors.length} page errors, ${ctx.log.failed.length} failed requests, ${ctx.log.status.length} responses >= 400, ${ctx.log.console.length} console errors, hosts ${[...ctx.hosts].join(', ') || 'none'}`;
        assert.deepEqual(ctx.log.errors, [], `page errors: ${ctx.log.errors.join(' | ')}`);
        assert.deepEqual(ctx.log.failed, [], `failed requests: ${ctx.log.failed.join(' | ')}`);
        assert.deepEqual(ctx.log.status, [], `HTTP >= 400: ${ctx.log.status.join(' | ')}`);
        assert.deepEqual(ctx.log.console, [], `console errors: ${ctx.log.console.join(' | ')}`);
        assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')}`);
        return box.value;
      });
    } finally {
      await page.close();
    }
  }

  /* 13 — with reduced motion the page is simply finished: nothing folded away at any width */
  await check('13 reduced motion · html.still, every section, every case body and every paragraph of the data', async (box) => {
    const notes = [];
    for (const [w, h] of [
      [1440, 900],
      [375, 812],
    ]) {
      const ctx = await open(browser, w, h, { reducedMotion: 'reduce' });
      const { page } = ctx;
      try {
        needStations(ctx);
        const m = await readStill(page);
        const missing = m.found.filter((f) => !f.shown);
        const why = (f) => (f.partial ? 'only its first words are there' : f.written ? 'it is in the page but not on show' : 'it is not in the page');
        const one = `${w}px: html.${m.still ? 'still' : m.motion ? 'motion' : 'neither'}, ${m.sections.n} sections (${m.sections.shut} shut), ${m.bodies.n} case bodies (${m.bodies.shut} shut), ${m.found.length - missing.length}/${m.found.length} paragraphs of the data on show`;
        notes.push(one);
        assert.equal(m.still, true, `${w}px: html carries ${m.motion ? 'motion' : 'neither motion nor still'} with reduced motion, it should carry still`);
        assert.equal(m.motion, false, `${w}px: html carries motion with reduced motion`);
        assert.equal(m.sections.n, TOTAL_SECTIONS, `${w}px: ${m.sections.n} .b-sec buttons for ${TOTAL_SECTIONS} sections in the data`);
        assert.equal(m.sections.shut, 0, `${w}px: ${m.sections.shut} chapter sections are shut with reduced motion`);
        assert.equal(m.bodies.n, TOTAL_CASES, `${w}px: ${m.bodies.n} .b-case-body for ${TOTAL_CASES} cases in the data`);
        assert.equal(m.bodies.shut, 0, `${w}px: ${m.bodies.shut} case bodies are shut with reduced motion`);
        assert.equal(m.details.closed, 0, `${w}px: ${m.details.closed} of ${m.details.n} details are shut with reduced motion`);
        assert.deepEqual(
          missing.map((f) => `${f.kind} ${f.strand} p. ${f.page}: ${why(f)}`),
          [],
          `${w}px: ${missing.length} of ${m.found.length} paragraphs of the data are not on show: ${missing.slice(0, 4).map((f) => `${f.kind} ${f.strand} p. ${f.page} (${why(f)})`).join(' | ')}`,
        );
        assert.deepEqual(ctx.log.errors, [], `${w}px: page errors under reduced motion: ${ctx.log.errors.join(' | ')}`);
        assert.deepEqual(ctx.log.console, [], `${w}px: console errors under reduced motion: ${ctx.log.console.join(' | ')}`);
      } finally {
        await page.close();
      }
    }
    return notes.join(' · ');
  });

  /* 14 — the folded page: at 375x812 with every chapter section shut, the whole page is still short */
  await check('14 the closed page at 375x812 · every chapter folded away, the page still short', async (box) => {
    const ctx = await open(browser, 375, 812);
    const { page, height } = ctx;
    try {
      needStations(ctx);
      /* the page walked once so every picture has had its turn, then the images and the type settled,
         so the height read is the height the page gives and not a picture still on its way */
      await walk(page, height);
      await settleImages(page);
      await scrollToTop(page, height);
      const closed = await readSections(page);
      const m = await page.evaluate(() => {
        const s = document.scrollingElement || document.documentElement;
        return { height: Math.round(s.scrollHeight), width: s.scrollWidth, vw: document.documentElement.clientWidth };
      });
      const unshut = closed.filter((s) => !sectionShut(s));
      box.value = `${closed.length} sections shut, the page ${m.height}px high at ${m.width}px wide`;
      assert.equal(closed.length, TOTAL_SECTIONS, `${closed.length} .b-sec buttons, the data gives ${TOTAL_SECTIONS} sections`);
      assert.deepEqual(
        unshut.map((s) => `"${s.label}" is ${s.expanded} with its body ${sectionState(s)}`),
        [],
        `${unshut.length} section is open at 375px, where every chapter keeps only its title, its objects and its one line`,
      );
      assert.ok(m.width <= m.vw, `the closed page is ${m.width - m.vw}px wider than the window`);
      assert.ok(m.height <= 15000, `the closed page is ${m.height}px high at 375x812, the brief asks for at most 15000`);
    } finally {
      await page.close();
    }
    return box.value;
  });
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(resolve(OUT, 'report.txt'), `${lines.join('\n')}\n${failed ? `PLAYBOOK B CHECK FAIL (${failed})` : 'PLAYBOOK B CHECK PASS'}\n`);
}
console.log(failed ? `PLAYBOOK B CHECK FAIL (${failed})` : 'PLAYBOOK B CHECK PASS');
process.exitCode = failed ? 1 : 0;