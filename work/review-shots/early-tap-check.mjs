/** Run from the repo root: node work/review-shots/early-tap-check.mjs
 *
 * #begin is visible about 0.1-0.2 s after the page starts loading, but its onclick is only wired in init(),
 * after the data has loaded. Every data/*.json response is delayed by 1.5 s here, #begin is tapped as soon
 * as it is visible, and the tap must not be lost: the button shows aria-busy while waiting, the first
 * question appears by itself once the data lands (no second tap), a double tap starts the journey only
 * once (the seat question shows and the history is empty), and a failed load clears the busy state and
 * keeps the error message. Chrome at 1440x900 and 390x844.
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

const root = resolve('app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/self-assessment-tool.html' : url.pathname));
    if (!p.startsWith(root + '/')) throw Error();
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(p));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const DELAY = 1500;
/** Hold every data/*.json response back for DELAY ms, then let it through (or fail it). */
const holdData = (page, fail) =>
  page.route('**/data/*.json', async (route) => {
    await new Promise((r) => setTimeout(r, DELAY));
    if (fail) await route.abort();
    else await route.continue();
  });

let failed = 0;
const errors = [];
const check = async (name, fn) => {
  try {
    await fn();
    console.log('PASS', name);
  } catch (e) {
    failed++;
    console.log('FAIL', name, '-', e.message.split('\n')[0]);
  }
};

const waitBegin = (page) => page.waitForSelector('#begin', { state: 'visible', timeout: 8000 });
const waitPrompt = (page) => page.waitForSelector('.jr-q-prompt', { state: 'visible', timeout: 8000 });
const busy = (page) => page.getAttribute('#begin', 'aria-busy');
const mode = (page) => page.getAttribute('#journey', 'data-mode');
const activeMark = (page) => page.evaluate(() => sessionStorage.getItem('craftit.journey.active'));
/** Tap #begin the moment it is visible. dispatchEvent skips Playwright's actionability waits (the button
 * still settles for a moment after it appears), so the tap really lands in the pre-load window. */
const tapBegin = (page) => page.locator('#begin').dispatchEvent('click');

async function open(browser, viewport, { fail = false, review = false } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${viewport.width}: ${e}`));
  await holdData(page, fail);
  await page.goto(base + (review ? '?review=1' : ''));
  await waitBegin(page);
  return { context, page };
}

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const size = `${width}x${height}`;
    const viewport = { width, height };

    await check(`${size}: a tap before the data lands starts the journey by itself, no second tap`, async () => {
      const { context, page } = await open(browser, viewport);
      await tapBegin(page);
      assert.equal(await busy(page), 'true', 'aria-busy="true" while waiting');
      assert.match(await page.locator('#begin').innerText(), /Find your starting point/, 'the label stays');
      await waitPrompt(page); // the data lands, the recorded tap starts the journey
      assert.equal(await mode(page), 'seat', 'the first question is the seat question');
      assert.equal(await busy(page), null, 'aria-busy cleared once wired');
      assert.ok(await page.locator('#intro').isHidden(), 'intro is hidden');
      assert.equal(await activeMark(page), '1', 'the tab is marked as in a visit');
      await context.close();
    });

    await check(`${size}: a double tap while waiting starts the journey only once`, async () => {
      const { context, page } = await open(browser, viewport, { review: true });
      await tapBegin(page);
      await tapBegin(page);
      assert.equal(await busy(page), 'true', 'aria-busy="true" while waiting');
      await waitPrompt(page);
      assert.equal(await mode(page), 'seat', 'the seat question shows');
      const state = await page.evaluate(() => window.craftitReview.state);
      assert.equal(state.current, 'seat', 'still on the seat question');
      assert.deepEqual(state.history, [], 'history is empty: started once, nothing queued');
      assert.equal(await busy(page), null, 'aria-busy cleared once wired');
      assert.equal(await activeMark(page), '1', 'the tab is marked as in a visit');
      await context.close();
    });

    // Regression (2026-11-08): with an old visit saved, an early tap marked the tab active before the resume
    // check ran, so the old visit came back instead of a fresh journey. Found by tools/interleavings.
    await check(`${size}: an early tap with an old visit saved starts fresh, not the old visit`, async () => {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await context.addInitScript(() => {
        if (!sessionStorage.getItem('test.seeded')) {
          sessionStorage.setItem('test.seeded', '1');
          localStorage.setItem('craftit.journey.v1', JSON.stringify(['craftsperson', 'regional']));
        }
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${viewport.width}: ${e}`));
      await holdData(page, false);
      await page.goto(base);
      await waitBegin(page);
      await tapBegin(page);
      await waitPrompt(page);
      assert.equal(await mode(page), 'seat', 'the seat question, not the old visit');
      const saved = await page.evaluate(() => localStorage.getItem('craftit.journey.v1'));
      assert.equal(saved, '[]', 'the fresh journey is saved at once');
      await context.close();
    });

    // Regression (2026-11-08): Begin with an old visit saved, then a reload before the first answer, brought the
    // old visit back (the tab was active, the saved ids still the old ones).
    await check(`${size}: Begin with an old visit saved, then a reload, stays on the fresh journey`, async () => {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await context.addInitScript(() => {
        if (!sessionStorage.getItem('test.seeded')) {
          sessionStorage.setItem('test.seeded', '1');
          localStorage.setItem('craftit.journey.v1', JSON.stringify(['craftsperson', 'regional']));
        }
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${viewport.width}: ${e}`));
      await page.goto(base);
      await page.waitForFunction(() => typeof document.querySelector('#begin')?.onclick === 'function');
      await page.locator('#begin').click();
      await waitPrompt(page);
      await page.reload();
      await waitPrompt(page);
      assert.equal(await mode(page), 'seat', 'still the fresh seat question after the reload');
      await context.close();
    });

    await check(`${size}: a tap before the code itself has loaded is kept`, async () => {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${viewport.width}: ${e}`));
      await page.route('**/js/**/*.js', async (route) => {
        await new Promise((r) => setTimeout(r, 800));
        await route.continue();
      });
      await page.goto(base, { waitUntil: 'commit' });
      await waitBegin(page);
      await tapBegin(page);
      assert.equal(await busy(page), 'true', 'aria-busy at once, before app.js has run');
      await waitPrompt(page);
      assert.equal(await mode(page), 'seat', 'the journey started without a second tap');
      await context.close();
    });

    await check(`${size}: a failed load clears the busy state and keeps the error message`, async () => {
      const { context, page } = await open(browser, viewport, { fail: true });
      await tapBegin(page);
      assert.equal(await busy(page), 'true', 'aria-busy="true" while waiting');
      await page.waitForFunction(() => document.querySelector('#intro h1')?.textContent.includes('could not load'), null, { timeout: 8000 });
      assert.equal(await page.locator('#begin').count(), 0, 'the begin button is gone with the error');
      await context.close();
    });
  }

  await check('no pageerror in any case', () => assert.equal(errors.length, 0, errors.join(' | ')));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `EARLY TAP CHECK FAIL (${failed})` : 'EARLY TAP CHECK PASS');
process.exitCode = failed ? 1 : 0;
