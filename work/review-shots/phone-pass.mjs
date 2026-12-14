/** Run from the repo root: node work/review-shots/phone-pass.mjs
 *  ONLY=390x844 node work/review-shots/phone-pass.mjs     (one viewport)
 *
 * Regenerates the phone screenshots into work/review-shots/phone-<WxH>-<screen>.png and a contact sheet of the 390x844
 * set, work/review-shots/phone-sheet.jpg. Viewports: 390x844, 360x740, 430x932 and 844x390 (landscape). Each one is a
 * touch phone (isMobile, hasTouch). Screens: intro, seat, scope, one question per stop, a long question, a follow-up,
 * results, the whole report in viewport-high slices (resource cards and the opened Original AU survey included),
 * resources, privacy, responses, the definition dialog and the embed mode (?embed=1).
 *
 * Besides the pictures it prints, per screen, what a metric can catch: horizontal scroll, anything outside the
 * viewport edges, and tap targets under 44 px. Look at the pictures too: metrics alone do not show a bad layout.
 * Reduced motion is on so every shot is the settled state. Uses a locally installed Playwright/Chrome.
 */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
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
const out = resolve('work/review-shots');
await mkdir(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/self-assessment-tool.html' : url.pathname));
    if (!p.startsWith(root + '/')) throw Error();
    const bytes = await readFile(p);
    res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' });
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const bank = JSON.parse(await readFile('app/data/journey.json', 'utf8'));
const long = bank.scenarios.find((s) => s.prompt.length > 115);
const followup = bank.scenarios.find((s) => s.kind === 'followup');
const STOPS = ['learning.share.make', 'business.circular.make', 'legislation.hear.make', 'digital.access.make', 'heritage.source.make', 'ethics.fair'];
// A researcher on a regional route: a full report with estimated AU statements.
const { createJourney, answer, getSituation, isComplete, optionIds } = await import(pathToFileURL(resolve('app/js/pathfinder.js')));
let state = answer(bank, answer(bank, createJourney(bank), 'researcher'), 'regional');
for (let i = 0; !isComplete(state); i++) {
  const s = getSituation(bank, state);
  const want = ['regular', 'embedded', 'ad-hoc'][i % 3];
  state = answer(bank, state, s.options.some((o) => o.id === want) ? want : s.options[0].id);
}
const SAVED = JSON.stringify(optionIds(state));

const SIZES = [[390, 844], [360, 740], [430, 932], [844, 390]].filter(([w, h]) => !process.env.ONLY || process.env.ONLY === `${w}x${h}`);
const sheet = [];
const problems = [];

/** What a number can say about the screen: sideways scroll, off-screen boxes and small tap targets. */
async function audit(page, label, w) {
  const found = await page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && !e.closest('[hidden],.sr-only,dialog:not([open])');
    };
    const name = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : ''} "${(e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`;
    const small = [...document.querySelectorAll('button,a[href],summary,select,input:not([type=hidden]),[role=button]')]
      .filter((e) => visible(e) && !e.disabled)
      .map((e) => {
        // An invisible hit area (an absolutely positioned ::after) counts toward the tap target.
        const r = e.getBoundingClientRect();
        const after = getComputedStyle(e, '::after');
        const reach = after.position === 'absolute' && after.content !== 'none';
        return { e, r, w: Math.max(r.width, reach ? parseFloat(after.width) : 0), h: Math.max(r.height, reach ? parseFloat(after.height) : 0) };
      })
      .filter(({ r, w, h }) => r.bottom > 0 && r.top < vh && (h < 43.5 || w < 43.5))
      .map(({ e, w, h }) => `${name(e)} ${Math.round(w)}x${Math.round(h)}`);
    const outside = [...document.querySelectorAll('main *, body > *')]
      .filter((e) => visible(e) && !e.closest('#effects,.jr-media,.stage-ornament,video,svg *,.au-dots,.chip-group,.res-theme-shape,.hero-shape,.hero-thread'))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.right > vw + 1 || r.left < -1)
      .slice(0, 4)
      .map(({ e, r }) => `${name(e)} x ${Math.round(r.left)}..${Math.round(r.right)}`);
    return { sideways: document.documentElement.scrollWidth - vw, small, outside };
  });
  if (found.sideways > 0) problems.push(`${label}: horizontal scroll, ${found.sideways}px wider than the viewport`);
  if (found.outside.length) problems.push(`${label}: outside the viewport: ${found.outside.join('; ')}`);
  if (found.small.length) problems.push(`${label}: tap targets under 44px: ${[...new Set(found.small)].slice(0, 8).join('; ')}`);
}

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (const [w, h] of SIZES) {
    const size = `${w}x${h}`;
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700);
    };
    const shot = async (name, opts = {}) => {
      const file = `phone-${size}-${name}.png`;
      await page.screenshot({ path: resolve(out, file), ...opts });
      if (size === '390x844' && !opts.noSheet) sheet.push({ file, name });
      if (!opts.noAudit) await audit(page, `${size} ${name}`, w);
    };
    const review = async (id, scope) => {
      await page.goto(`${base}/?review=1`);
      await page.waitForFunction(() => !!window.craftitReview);
      await page.evaluate(([i, s]) => window.craftitReview.show(i, s), [id, scope]);
      await settle();
    };

    // Intro and the definition dialog.
    await page.goto(`${base}/?review=1`);
    await page.waitForSelector('#begin');
    await settle();
    await shot('intro');
    await page.click('#definition-open');
    await page.waitForTimeout(400);
    await shot('dialog');
    await page.keyboard.press('Escape');

    // The questions.
    await review('seat');
    await shot('seat');
    await review('scope');
    await shot('scope');
    for (const id of STOPS) {
      await review(id, 'regional');
      await shot(`stop-${id.split('.')[0]}`);
    }
    if (long) {
      await review(long.id, 'regional');
      await shot('question-long');
    }
    if (followup) {
      await review(followup.id, 'regional');
      await shot('followup');
    }

    // Results and the whole report, with the Original AU survey opened.
    await page.goto(`${base}/`);
    await page.evaluate((v) => localStorage.setItem('craftit.journey.v1', v), SAVED);
    await page.reload();
    await page.click('.resume-link');
    await page.waitForSelector('#au-survey');
    await settle();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('results');
    await page.evaluate(() => {
      document.querySelector('#au-survey').open = true;
    });
    await page.waitForTimeout(300);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    let n = 0;
    for (let y = h; y < total; y += h) {
      n += 1;
      // Scroll for real so sticky parts and the viewport-based audit see what a thumb would.
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(120);
      await shot(`report-${String(n).padStart(2, '0')}`, { noSheet: n > 4 });
    }
    await page.evaluate(() => window.scrollTo(0, 0));

    // Other pages.
    for (const [name, path] of [['resources', 'resources.html'], ['privacy', 'privacy.html'], ['responses', 'responses.html']]) {
      await page.goto(`${base}/${path}`);
      await settle();
      await shot(name);
      if (name === 'resources') {
        await page.evaluate(() => window.scrollBy(0, innerHeight * 0.9));
        await page.waitForTimeout(200);
        await shot('resources-2', { noSheet: true });
      }
    }

    // Embed mode. The resumed visit above left this tab marked as in a visit, so the app would reopen the report;
    // clear the mark to see the embed intro, as a new visit would.
    await page.evaluate(() => sessionStorage.removeItem('craftit.journey.active'));
    await page.goto(`${base}/?embed=1`);
    await page.waitForSelector('#begin');
    await settle();
    await shot('embed-intro');
    await page.click('#begin');
    await settle();
    await shot('embed-seat');

    if (errors.length) problems.push(`${size}: page errors: ${errors.join(' | ')}`);
    await context.close();
  }

  // Contact sheet of the 390x844 set: small, labelled, in flow order.
  if (sheet.length) {
    const cell = 200;
    const imgs = await Promise.all(sheet.map(async (s) => `<figure><img src="data:image/png;base64,${(await readFile(resolve(out, s.file))).toString('base64')}"><figcaption>${s.name}</figcaption></figure>`));
    const columns = 9;
    const html = `<style>body{margin:0;padding:14px;background:#18232f;font:11px/1.2 Arial,sans-serif;color:#cfe3f3;width:${columns * (cell + 10) + 14}px}
      main{display:grid;grid-template-columns:repeat(${columns},${cell}px);gap:14px 10px}figure{margin:0}img{display:block;width:${cell}px;border-radius:6px;box-shadow:0 0 0 1px #4c6377}figcaption{padding:4px 2px}</style><main>${imgs.join('')}</main>`;
    const page = await browser.newPage({ viewport: { width: columns * (cell + 10) + 14, height: 600 } });
    await page.setContent(html);
    await page.waitForTimeout(300);
    await page.screenshot({ path: resolve(out, 'phone-sheet.jpg'), type: 'jpeg', quality: 82, fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

await writeFile(resolve(out, 'phone-pass.txt'), problems.join('\n') + '\n');
console.log(problems.length ? problems.join('\n') : 'No metric problems found.');
console.log(`\nPHONE PASS: ${problems.length} metric findings (details in work/review-shots/phone-pass.txt). Look at the pictures too.`);
