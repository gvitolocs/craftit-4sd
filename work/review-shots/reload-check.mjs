/** Run from the repo root: node work/review-shots/reload-check.mjs
 *
 * A reload in the same tab returns to the same question; a new visit (new page in the same browser) still opens on
 * the intro with the "Continue my saved visit" link; leaving the visit on purpose (Back to the intro, the report's
 * restart) makes a reload show the intro; blocked storage never breaks the page. Chrome at 1440x900 and 390x844.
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

const blockSession = () => {
  Object.defineProperty(window, 'sessionStorage', {
    get() {
      throw new DOMException('blocked', 'SecurityError');
    },
  });
};
// Init scripts run in the page, so each one has to be self-contained.
const blockBoth = () => {
  for (const name of ['sessionStorage', 'localStorage']) {
    Object.defineProperty(window, name, {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  }
};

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

const prompt = (page) => page.locator('.jr-q-prompt').innerText();
const waitPrompt = (page) => page.waitForSelector('.jr-q-prompt', { state: 'visible', timeout: 8000 });
const waitIntro = (page) => page.waitForSelector('#begin', { state: 'visible', timeout: 8000 });
const onReport = (page) => page.evaluate(() => document.body.classList.contains('has-report'));

/** Click the first option and wait for the next question (or the report). */
async function answerOne(page) {
  const before = await prompt(page);
  await page.locator('.jr-opt').first().click();
  await page.waitForFunction(
    (was) => document.body.classList.contains('has-report') || (document.querySelector('.jr-q-prompt')?.offsetParent && document.querySelector('.jr-q-prompt').innerText !== was),
    before,
    { timeout: 8000 },
  );
}

async function finish(page) {
  for (let i = 0; i < 25 && !(await onReport(page)); i++) await answerOne(page);
  await page.waitForFunction(() => document.body.classList.contains('has-report'));
}

async function open(browser, viewport, init) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', acceptDownloads: true });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${viewport.width}: ${e}`));
  await page.goto(base);
  await waitIntro(page);
  return { context, page };
}

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const size = `${width}x${height}`;
    const viewport = { width, height };

    await check(`${size}: begin, answer 7, reload: same question, no intro, answering continues`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      for (let i = 0; i < 7; i++) await answerOne(page);
      const before = await prompt(page);
      await page.reload();
      await waitPrompt(page);
      assert.equal(await prompt(page), before);
      assert.ok(await page.locator('#intro').isHidden(), 'intro is hidden');
      await answerOne(page);
      assert.notEqual(await prompt(page), before);
      await context.close();
    });

    await check(`${size}: begin, reload with no answer: seat question shown`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      const seat = await prompt(page);
      await page.reload();
      await waitPrompt(page);
      assert.equal(await prompt(page), seat);
      assert.ok(await page.locator('#intro').isHidden(), 'intro is hidden');
      assert.equal(await page.locator('.resume-link').count(), 0);
      await context.close();
    });

    await check(`${size}: reload on the report: report shown, Download CSV works`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      await finish(page);
      await page.reload();
      await page.waitForSelector('#download', { state: 'attached' });
      assert.ok(await onReport(page), 'body.has-report');
      assert.ok(await page.locator('#intro').isHidden(), 'intro is hidden');
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
      const csv = (await readFile(await download.path(), 'utf8')).replace(/^﻿/, '');
      assert.match(csv.split(/\r?\n/)[0], /^role,/);
      await context.close();
    });

    await check(`${size}: a new page in the same browser opens on the intro; Continue restores the question`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      for (let i = 0; i < 3; i++) await answerOne(page);
      const before = await prompt(page);
      const fresh = await context.newPage();
      fresh.on('pageerror', (e) => errors.push(`${width}: ${e}`));
      await fresh.goto(base);
      await waitIntro(fresh);
      assert.equal(await fresh.locator('.resume-link').count(), 1, 'resume link');
      assert.equal(await fresh.locator('.jr-q-prompt').isVisible(), false, 'no question yet');
      await fresh.click('.resume-link');
      await waitPrompt(fresh);
      assert.equal(await prompt(fresh), before);
      await context.close();
    });

    await check(`${size}: report restart, then reload: intro with no resume link`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      await finish(page);
      await page.locator('#restart').click();
      await waitIntro(page);
      await page.reload();
      await waitIntro(page);
      assert.equal(await page.locator('.resume-link').count(), 0);
      assert.equal(await onReport(page), false);
      await context.close();
    });

    await check(`${size}: Back from the seat question to the intro, then reload: intro`, async () => {
      const { context, page } = await open(browser, viewport);
      await page.click('#begin');
      await waitPrompt(page);
      await page.locator('[data-back]').click();
      await waitIntro(page);
      await page.reload();
      await waitIntro(page);
      assert.equal(await page.locator('.jr-q-prompt').isVisible(), false);
      await context.close();
    });

    for (const [label, init] of [['sessionStorage', blockSession], ['sessionStorage and localStorage', blockBoth]]) {
      await check(`${size}: ${label} throws: the page loads, the journey begins, a reload shows the intro`, async () => {
        const { context, page } = await open(browser, viewport, init);
        await page.click('#begin');
        await waitPrompt(page);
        await answerOne(page);
        await page.reload();
        await waitIntro(page);
        await page.click('#begin');
        await waitPrompt(page);
        await context.close();
      });
    }
  }

  await check('no pageerror in any case', () => assert.equal(errors.length, 0, errors.join(' | ')));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `RELOAD CHECK FAIL (${failed})` : 'RELOAD CHECK PASS');
process.exitCode = failed ? 1 : 0;
