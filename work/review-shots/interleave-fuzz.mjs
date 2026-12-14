/** Run from the repo root: node work/review-shots/interleave-fuzz.mjs [runs=60] [seed=1]
 *
 * The properties model-checked in tools/interleavings, tested on the real app in Chrome with random event orders and
 * timings. The data files are delayed by a random 0 to 1.5 s on every load, so taps can land before init() has
 * finished. Events:
 * - tap Begin (also while loading), a tap on an answer, a fast double tap on an answer, Back;
 * - reload (also during the panel animation), the resume link, restart from the report, a new tab.
 *
 * After every event, once the page has settled, it checks:
 * 1. saved answers match the screen: the question on screen is the one the saved option ids lead to (pathfinder.js
 *    imported in the page), or the report when they lead to the end;
 * 2. Begin never shows an old visit: right after Begin settles, the saved ids are empty and the seat question shows;
 * 3. an early tap is never lost: a Begin tapped while loading ends on a question without another tap;
 * 4. one change at a time: a double tap on an answer advances one question, not two;
 * 5. no page errors.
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

const RUNS = Number(process.argv[2] || 60);
let seed = Number(process.argv[3] || 1);
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (list) => list[Math.floor(rand() * list.length)];

const root = resolve('app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
const base = `http://127.0.0.1:${server.address().port}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const failures = [];
const counts = {};
const fail = (run, trace, what) => failures.push(`run ${run}: ${what}\n    after: ${trace.join(' → ')}`);

/** What the page shows, and what the saved option ids say it should show. */
async function observe(page) {
  return page.evaluate(async () => {
    const { replay, getSituation, isComplete } = await import('/js/pathfinder.js');
    const bank = await (await fetch('/data/journey.json')).json();
    let ids = [];
    try {
      ids = JSON.parse(localStorage.getItem('craftit.journey.v1') || '[]');
    } catch {
      ids = ['<unreadable>'];
    }
    const mode = document.querySelector('.jr')?.dataset.mode || '';
    const prompt = document.querySelector('.jr-q-prompt')?.textContent?.trim() || '';
    const state = replay(bank, ids);
    const expected = isComplete(state) ? '<report>' : getSituation(bank, state).prompt;
    return { mode, prompt, ids, expected, report: document.body.classList.contains('has-report') };
  });
}

/** Wait until no panel animation runs and the page shows one of its modes. */
async function settle(page) {
  for (let i = 0; i < 60; i++) {
    // Busy while a panel animation runs, or while a chosen tile is held on screen for its sticker (the answer is
    // already saved then, and the next question is on its way).
    const busy = await page
      .evaluate(
        () =>
          document.getAnimations().some((a) => a.playState === 'running' && a.effect?.target?.closest?.('.jr-q, #panel')) ||
          !!document.querySelector('#panel .jr-opt.is-chosen'),
      )
      .catch(() => true);
    const mode = await page.evaluate(() => document.querySelector('.jr')?.dataset.mode).catch(() => '');
    if (!busy && mode) return;
    await sleep(100);
  }
}

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (let run = 1; run <= RUNS; run++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    // Delay the data and, sometimes, the code: a tap can land before app.js and its imports have run.
    await context.route('**/data/*.json', async (route) => {
      await sleep(Math.floor(rand() * 1500));
      await route.continue();
    });
    const slowCode = rand() < 0.5;
    await context.route('**/js/**/*.js', async (route) => {
      if (slowCode) await sleep(Math.floor(rand() * 120));
      await route.continue();
    });
    let page = await context.newPage();
    const errors = [];
    const watch = (p) => p.on('pageerror', (e) => errors.push(e.message));
    watch(page);
    const trace = [];
    // Half of the runs start with an old visit saved on the device.
    if (rand() < 0.5) {
      await context.addInitScript(() => {
        if (!sessionStorage.getItem('fuzz.seeded')) {
          sessionStorage.setItem('fuzz.seeded', '1');
          if (!localStorage.getItem('craftit.journey.v1')) localStorage.setItem('craftit.journey.v1', JSON.stringify(['craftsperson', 'regional']));
        }
      });
      trace.push('old visit saved');
    }
    await page.goto(base, { waitUntil: 'commit' });

    for (let step = 0; step < 18; step++) {
      const loaded = await page.evaluate(() => typeof document.querySelector('#begin')?.onclick === 'function').catch(() => false);
      const mode = await page.evaluate(() => document.querySelector('.jr')?.dataset.mode || '').catch(() => '');
      const options = ['answer', 'answer', 'answer', 'double', 'back', 'reload', 'reload-mid', 'newtab'];
      if (mode === 'intro' || !loaded) options.push('begin', 'begin', 'begin');
      if (mode === 'intro' && loaded) options.push('resume');
      if (mode === 'results') options.push('restart', 'restart');
      const ev = pick(options);
      trace.push(ev);
      counts[ev] = (counts[ev] || 0) + 1;
      try {
        // Watchdog: a step that takes over 45 s is recorded with its trace, and whether the page still answers
        // (an unresponsive page would be an app hang, not a slow machine).
        let timer;
        const stalled = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('STALL')), 45000);
        });
        await Promise.race([stalled, step_(ev, loaded, mode)]).finally(() => clearTimeout(timer));
      } catch (e) {
        if (e.message === 'STALL') {
          const alive = await Promise.race([page.evaluate(() => 1).then(() => true, () => false), sleep(5000).then(() => false)]);
          fail(run, trace, `stalled 45 s; page ${alive ? 'still answers (harness or machine load)' : 'does not answer (app hang?)'}`);
        } else fail(run, trace, `harness: ${e.message.split('\n')[0]}`);
        break;
      }
    }
    async function step_(ev, loaded, mode) {
      {
        if (ev === 'begin') {
          const early = !loaded;
          await page.locator('#begin').click({ timeout: 3000 });
          await page.waitForFunction(() => typeof document.querySelector('#begin')?.onclick === 'function', null, { timeout: 15000 });
          await settle(page);
          const o = await observe(page);
          if (o.mode === 'intro') fail(run, trace, `${early ? 'early ' : ''}tap on Begin was lost (still on the intro)`);
          // A reload in an active tab may resume instead; otherwise Begin must show a fresh journey.
          else if (o.ids.length !== 0 && !trace.slice(0, -1).some((t) => t.startsWith('reload')))
            fail(run, trace, `Begin did not start fresh: saved ${JSON.stringify(o.ids)}`);
        } else if (ev === 'answer' || ev === 'double') {
          const opts = page.locator('.jr-opt');
          if (mode === 'intro' || mode === 'results' || !(await opts.count())) return;
          const before = (await observe(page)).ids.length;
          const n = await opts.count();
          const target = opts.nth(Math.floor(rand() * n));
          if (ev === 'double') await target.dblclick({ timeout: 3000 }).catch(() => {});
          else await target.click({ timeout: 3000 }).catch(() => {});
          await settle(page);
          const after = (await observe(page)).ids.length;
          if (after - before > 1) fail(run, trace, `a ${ev} tap advanced ${after - before} questions`);
        } else if (ev === 'back') {
          const back = page.locator('.jr-q-foot .quiet-link, #results-back').first();
          if (await back.count()) await back.click({ timeout: 3000 }).catch(() => {});
        } else if (ev === 'reload') {
          await page.reload({ waitUntil: 'commit' });
        } else if (ev === 'reload-mid') {
          const opts = page.locator('.jr-opt');
          if (await opts.count()) await opts.first().click({ timeout: 3000, noWaitAfter: true }).catch(() => {});
          await sleep(Math.floor(rand() * 400));
          await page.reload({ waitUntil: 'commit' });
        } else if (ev === 'resume') {
          const link = page.locator('.resume-link');
          if (await link.count()) await link.click({ timeout: 3000 }).catch(() => {});
        } else if (ev === 'restart') {
          const restart = page.getByText(/start again|restart|new assessment/i).first();
          if (await restart.count()) await restart.click({ timeout: 3000 }).catch(() => {});
        } else if (ev === 'newtab') {
          await page.close();
          page = await context.newPage();
          watch(page);
          await page.goto(base, { waitUntil: 'commit' });
        }
        await page.waitForFunction(() => typeof document.querySelector('#begin')?.onclick === 'function', null, { timeout: 15000 });
        await settle(page);
        const o = await observe(page);
        if (o.mode !== 'intro') {
          // The prompt is split into animated word spans and repeated for screen readers, so compare without spaces
          // and accept the expected text anywhere in what is shown.
          const flat = (t) => String(t).replace(/\s+/g, '');
          const shown = o.report ? '<report>' : o.prompt;
          if (!(o.report ? o.expected === '<report>' : flat(shown).includes(flat(o.expected)))) fail(run, trace, `screen and saved answers differ: shows "${shown.slice(0, 60)}", saved ids lead to "${String(o.expected).slice(0, 60)}"`);
        }
      }
    }
    for (const e of errors) fail(run, trace, `page error: ${e}`);
    await Promise.race([context.close(), sleep(10000)]);
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`runs ${RUNS}; events ${JSON.stringify(counts)}`);
if (failures.length) {
  console.log(`INTERLEAVE FUZZ FAIL (${failures.length})`);
  for (const f of failures.slice(0, 15)) console.log('  ' + f);
  process.exit(1);
}
console.log('INTERLEAVE FUZZ PASS');
