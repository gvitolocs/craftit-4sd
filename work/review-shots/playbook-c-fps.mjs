/** Run from the repo root: TMPDIR=$HOME/scratch/tmp node work/review-shots/playbook-c-fps.mjs
 *
 * The frame rate /playbook-c keeps while the reader scrolls, at 4x CPU slowdown — the number M3 of CF-C087
 * asks for: at least 45 frames a second at 375x812 and at 1280x800.
 *
 * The page is served the way the other checkers serve it (the same local static server with cleanUrls, no
 * network) on 127.0.0.1, opened in the installed headless google-chrome, and the throttle is the DevTools
 * command itself: Emulation.setCPUThrottlingRate { rate: 4 }, which slows the renderer's main thread — where
 * the boards' rAF loop runs and where the piece shadows and the turbulence are painted.
 *
 * One pass scrolls the whole book top to bottom in PASS_MS, driving window.scrollTo from inside a
 * requestAnimationFrame loop, so the frames counted are the frames the page managed to produce while every
 * board glided past — the same frames a reader sees. A warm-up pass runs first, so the first pass's cold
 * paint (fonts, the slide-in, the first filter compile) is not what gets reported. Alongside the frame rate
 * the run reports the share of frames slower than 1/45 s, the worst single gap, and how many transform writes
 * the boards made — zero writes would mean the page was standing still and the reading is worthless.
 *
 * The numbers are a floor, not the machine's: headless chrome paints with software raster, which a phone's
 * GPU is not. Exits non-zero if either size reads under FLOOR.
 *
 * PASS_MS=9000 THROTTLE=4 FLOOR=45 SIZES=375x812,1280x800 override the run.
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

const root = resolve('app');
const RATE = Number(process.env.THROTTLE || 4);
const PASS_MS = Number(process.env.PASS_MS || 9000);
const FLOOR = Number(process.env.FLOOR || 45);
const SIZES = (process.env.SIZES || '375x812,1280x800')
  .split(',')
  .map((s) => s.split('x').map(Number))
  .filter(([w, h]) => w > 0 && h > 0);

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf', '.txt': 'text/plain',
};

/** cleanUrls, as app/vercel.json turns them on: an extensionless path is that .html file. */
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

/** One scroll of the whole book, counted in frames. Read inside the page. */
const MEASURE = async (ms) => {
  const el = document.documentElement;
  const was = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  const span = Math.max(1, el.scrollHeight - window.innerHeight);
  const gaps = [];
  let frames = 0;
  let start = 0;
  let last = 0;
  await new Promise((done) => {
    const step = (t) => {
      if (!start) start = t;
      if (last) gaps.push(t - last);
      last = t;
      const e = t - start;
      window.scrollTo(0, (Math.min(e, ms) / ms) * span);
      frames += 1;
      if (e < ms) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
  el.style.scrollBehavior = was;
  window.scrollTo(0, 0);
  const sorted = gaps.slice().sort((a, b) => a - b);
  const at = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);
  return {
    frames,
    took: last - start,
    fps: sorted.length ? (frames - 1) / ((last - start) / 1000) : 0,
    p50: at(0.5),
    p95: at(0.95),
    worst: sorted.length ? sorted[sorted.length - 1] : 0,
    slow: gaps.filter((g) => g > 1000 / 45).length,
    writes: window.__toyWrites || 0,
  };
};

/** Counts the boards' own transform writes, so a fast but motionless page cannot pass for a fast one. */
const armCounter = () => {
  window.__toyWrites = 0;
  for (const n of document.querySelectorAll('.c-toy-piece, .c-toy-turn')) {
    const set = n.setAttribute.bind(n);
    n.setAttribute = (k, v) => {
      if (k === 'transform') window.__toyWrites += 1;
      return set(k, v);
    };
  }
  return document.querySelectorAll('.c-toy svg').length;
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
const rows = [];
let under = 0;
try {
  for (const [w, h] of SIZES) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message || e)));
    await page.goto(`${base}/playbook-c`, { waitUntil: 'load' });
    await page.waitForSelector('main#pc .c-chapter .c-toy svg', { timeout: 25000 });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(1200);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });

    const boards = await page.evaluate(armCounter);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    await page.evaluate(MEASURE, PASS_MS); /* the warm-up: cold paint, fonts, the first filter compile */

    const run = await page.evaluate(MEASURE, PASS_MS);
    rows.push({ size: `${w}x${h}`, boards, errors: errors.length, ...run });
    if (run.fps < FLOOR) under += 1;
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1);
for (const r of rows) {
  console.log(
    `${r.size} at ${RATE}x — ${fmt(r.fps)} fps over ${fmt(r.took / 1000)} s and ${r.frames} frames, ` +
      `frame p50 ${fmt(r.p50)} ms p95 ${fmt(r.p95)} ms worst ${fmt(r.worst)} ms, ` +
      `${r.slow} of ${r.frames - 1} frames over 22.2 ms, ${r.boards} boards, ${r.writes} transform writes` +
      (r.errors ? `, ${r.errors} page error(s)` : ''),
  );
}
console.log(`${under ? 'UNDER' : 'OVER'} the floor of ${FLOOR} fps — ${rows.map((r) => `${r.size} ${fmt(r.fps)}`).join(', ')}`);
process.exitCode = under ? 1 : 0;
