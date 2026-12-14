/** Run from the repo root: node work/review-shots/a11y-check.mjs
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 *
 * Six numbered checks on the two partner-feedback items: the Reduce motion setting (1, 2, 3) and the one-screen rule
 * for assistive technology (4, 5, 6).
 *
 * 1. A device with no preference and nothing stored: a question reveals over time (the answers and the words of the
 *    prompt are not all painted at once).
 * 2. Pressing "Reduce motion" writes html[data-motion="reduce"] and craftit.motion.v1="reduce", the next question is
 *    fully visible within 100 ms of the screen changing, and the choice holds across a reload. The intro is measured
 *    on the way: heading, paragraph and start button inside the viewport, at a desktop and at a phone size.
 * 3. A device that asks for calm with nothing stored: the control reads as pressed; pressing it stores "full" and the
 *    next question reveals over time again.
 * 4. The accessibility tree holds one screen: the question screen has no "Find your starting point", no "What do we
 *    mean by ecosystem?" and no "Continue my saved visit", the results screen has no answer tile, and the intro has
 *    no question.
 * 5. After every screen change, document.activeElement is the new screen's heading or question text.
 * 6. ?embed=1 still posts craftit:height, and a visit saved under craftit.journey.v1 still resumes on reload.
 *
 * The height message is posted to window.parent, which is the page itself when it is not in a frame, so the check
 * listens on the page.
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
if (!pw) throw new Error('Set PLAYWRIGHT_MODULE to an installed Playwright module.');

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

const lines = [];
let failed = 0;
const say = (n, ok, text) => {
  if (!ok) failed++;
  lines.push(`${n} ${ok ? 'ok  ' : 'FAIL'} ${text}`);
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });

/** A page with no stored choice of its own. */
async function open(query = '', reducedMotion = 'no-preference', size = [1280, 800]) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, reducedMotion });
  page.on('pageerror', (error) => say('!', false, `page error: ${error}`));
  await page.goto(`${base}/${query}`);
  await page.waitForFunction(() => window.__craftitBeginWired === true);
  return page;
}

/**
 * Watch one screen change from inside the page and sample what is on screen at +0, +100 and +2400 ms after the new
 * question is in the DOM. `allVisible` is true when every answer tile and every word of the prompt is fully opaque
 * and untranslated; an answer tile that has not started its reveal is at opacity 0 (its animation runs backwards from
 * a style that is already the final one), and a word is still pushed below its line. The reveal of a whole question
 * takes about 1.4 s, so the settled sample is taken well past that. `settle` waits out the reveal of the question the
 * screen starts on, so the switch is not sampled while the old reveal is still running.
 */
async function switchSample(page, trigger, settle = 0) {
  if (settle) await page.waitForTimeout(settle);
  await page.evaluate(() => {
    window.__switch = new Promise((res) => {
      const panel = document.getElementById('panel');
      const before = panel.querySelector('.jr-q-prompt');
      const visible = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        const tr = cs.transform;
        return Number.parseFloat(cs.opacity) >= 0.99 && (tr === 'none' || tr === 'matrix(1, 0, 0, 1, 0, 0)');
      };
      const sample = () => {
        const opts = [...panel.querySelectorAll('.jr-opt')];
        const words = [...panel.querySelectorAll('.jr-q-prompt .w-i')];
        return { opts: opts.length, allVisible: opts.length > 0 && opts.every(visible) && words.every(visible) };
      };
      const at = (delay, t0) => new Promise((r) => setTimeout(() => r(sample()), Math.max(0, delay - (performance.now() - t0))));
      const mo = new MutationObserver(async () => {
        const now = panel.querySelector('.jr-q-prompt');
        if (!now || now === before) return;
        mo.disconnect();
        const t0 = performance.now();
        const early = await at(0, t0);
        const at100 = await at(100, t0);
        const later = await at(2400, t0);
        res({ early, at100, later });
      });
      mo.observe(panel, { childList: true, subtree: true });
      setTimeout(() => res(null), 12000);
    });
  });
  await trigger(page);
  const out = await page.evaluate(() => window.__switch);
  await page.evaluate(() => {
    delete window.__switch;
  });
  return out;
}

/** Sit through the journey to the report, answering the first option of every question. */
async function toResults(page) {
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-motion', 'reduce');
  });
  if (await page.locator('#begin').isVisible()) await page.click('#begin');
  for (let i = 0; i < 30; i++) {
    if (await page.evaluate(() => document.body.classList.contains('has-report'))) break;
    await page.waitForSelector('.jr-opt', { state: 'visible', timeout: 8000 });
    await page.locator('.jr-opt').first().click();
    await page.waitForTimeout(90);
  }
  await page.waitForFunction(() => document.body.classList.contains('has-report'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
}

const where = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return 'none';
    const mark = el.id ? `#${el.id}` : el.tagName.toLowerCase();
    const cls = el.className ? `.${String(el.className).split(' ').join('.')}` : '';
    return `${mark}${cls}`.slice(0, 60);
  });

const headingOf = (page, sel) =>
  page.evaluate((s) => {
    const el = document.activeElement;
    const want = document.querySelector(s);
    return !!want && el === want;
  }, sel);

try {
  /* 1 — a device with no preference and nothing stored: the question reveals over time. */
  {
    const page = await open();
    const stored = await page.evaluate(() => localStorage.getItem('craftit.motion.v1'));
    const attr = await page.evaluate(() => document.documentElement.getAttribute('data-motion'));
    await page.click('#begin');
    await page.waitForSelector('.jr-opt', { state: 'visible' });
    const s = await switchSample(page, (p) => p.locator('.jr-opt').first().click(), 2000);
    say('1', stored === null && attr === 'full' && !!s && !s.at100.allVisible && s.later.allVisible, `nothing stored (${stored}), attribute ${attr}, question ${s ? `still revealing at +100 ms (${s.at100.allVisible ? 'already all visible' : 'not all visible yet'}), settled by +2400 ms (${s.later.allVisible})` : 'never changed'}`);
    await page.close();
  }

  /* 2 — the control: what it writes, what the next question does, and what survives a reload. */
  for (const size of [[1280, 800], [390, 844]]) {
    const page = await open('', 'no-preference', size);
    const intro = await page.evaluate(() => {
      const parts = ['#intro h1', '#intro-foot', '#begin'].map((s) => document.querySelector(s));
      if (parts.some((el) => !el)) return { missing: true };
      const boxes = parts.map((el) => el.getBoundingClientRect());
      return {
        top: Math.min(...boxes.map((b) => b.top)),
        bottom: Math.max(...boxes.map((b) => b.bottom)),
        height: document.documentElement.scrollHeight,
        viewport: window.innerHeight,
        width: document.documentElement.scrollWidth,
        windowWidth: window.innerWidth,
      };
    });
    say(
      '2',
      !intro.missing && intro.top >= 0 && intro.bottom <= intro.viewport + 1 && intro.height <= intro.viewport + 1 && intro.width <= intro.windowWidth + 1,
      `${size[0]}x${size[1]} intro without scrolling: heading top ${Math.round(intro.top)}, last part bottom ${Math.round(intro.bottom)} of ${intro.viewport}px, page ${intro.height}px wide ${intro.width}/${intro.windowWidth}`,
    );
    await page.click('#motion-toggle');
    const after = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-motion'),
      stored: localStorage.getItem('craftit.motion.v1'),
      pressed: document.getElementById('motion-toggle').getAttribute('aria-pressed'),
    }));
    await page.click('#begin');
    await page.waitForSelector('.jr-opt', { state: 'visible' });
    const s = await switchSample(page, (p) => p.locator('.jr-opt').first().click());
    say('2', after.attr === 'reduce' && after.stored === 'reduce' && after.pressed === 'true', `pressing it: data-motion=${after.attr}, craftit.motion.v1=${after.stored}, aria-pressed=${after.pressed}`);
    say('2', !!s && s.at100.allVisible, `next question fully visible within 100 ms: ${s ? s.at100.allVisible : 'never changed'} (${s ? s.at100.opts : 0} answers)`);
    await page.reload();
    await page.waitForFunction(() => window.__craftitBeginWired === true);
    const held = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-motion'),
      pressed: document.getElementById('motion-toggle').getAttribute('aria-pressed'),
    }));
    say('2', held.attr === 'reduce' && held.pressed === 'true', `after a reload: data-motion=${held.attr}, aria-pressed=${held.pressed}`);
    await page.close();
  }

  /* 3 — a device that asks for calm: pressed until somebody says otherwise. */
  {
    const page = await open('', 'reduce');
    const first = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-motion'),
      pressed: document.getElementById('motion-toggle').getAttribute('aria-pressed'),
      stored: localStorage.getItem('craftit.motion.v1'),
    }));
    say('3', first.attr === 'reduce' && first.pressed === 'true' && first.stored === null, `device asks for calm: data-motion=${first.attr}, aria-pressed=${first.pressed}, nothing stored`);
    await page.click('#motion-toggle');
    const second = await page.evaluate(() => ({
      attr: document.documentElement.getAttribute('data-motion'),
      stored: localStorage.getItem('craftit.motion.v1'),
      pressed: document.getElementById('motion-toggle').getAttribute('aria-pressed'),
      transition: getComputedStyle(document.querySelector('.quiet-link')).transitionProperty,
    }));
    say('3', second.attr === 'full' && second.stored === 'full' && second.pressed === 'false', `pressing it stores full: data-motion=${second.attr}, craftit.motion.v1=${second.stored}, aria-pressed=${second.pressed}`);
    await page.click('#begin');
    await page.waitForSelector('.jr-opt', { state: 'visible' });
    const s = await switchSample(page, (p) => p.locator('.jr-opt').first().click(), 2000);
    say('3', !!s && !s.at100.allVisible && s.later.allVisible, `the question reveals over time again: still revealing at +100 ms (${s && s.at100.allVisible ? 'already all visible' : 'not all visible yet'}), settled by +2400 ms (${s && s.later.allVisible})`);
    await page.close();
  }

  /* 4 — the accessibility tree holds exactly one screen. */
  {
    const page = await open();
    const tree = async () => page.locator('#journey').ariaSnapshot();
    const introWords = ['Find your starting point', 'What do we mean by', 'Continue my saved visit'];

    // Give the intro a saved visit, so "Continue my saved visit" is a real control that has to disappear.
    await page.evaluate(() => localStorage.setItem('craftit.journey.v1', JSON.stringify(['craftsperson'])));
    await page.reload();
    await page.waitForFunction(() => window.__craftitBeginWired === true, null, { timeout: 15000 });
    const introTree = await tree();
    say('4', /- button[^\n]*Find your starting point/.test(introTree) && introTree.includes('Continue my saved visit'), `intro holds its own controls (start button ${/- button[^\n]*Find your starting point/.test(introTree)}, saved visit to continue ${introTree.includes('Continue my saved visit')})`);

    await page.click('#begin');
    await page.waitForSelector('.jr-opt', { state: 'visible' });
    // Three words from the last answer of this screen: it is a tile of the question panel and appears nowhere else.
    const frag = await page.evaluate(() => {
      const last = [...document.querySelectorAll('#panel .jr-opt')].map((el) => el.innerText.replace(/\s+/g, ' ').trim()).pop() || '';
      return last.split(' ').slice(2, 5).join(' ');
    });
    const seatTree = await tree();
    const leaked = introWords.filter((t) => seatTree.includes(t));
    say('4', !leaked.length && !!frag && seatTree.includes(frag), `question screen: ${leaked.length ? `intro controls still exposed: ${leaked.join(', ')}` : 'no intro control in the tree'}; its answers are in it (${!!frag && seatTree.includes(frag)}, "${frag}")`);

    // The moment that used to leak: the question is answered but still on screen, holding its tiles and fading out.
    await page.locator('.jr-opt').first().click();
    await page.waitForTimeout(120);
    const mid = await tree();
    const midLeft = await page.evaluate(() => {
      const q = document.querySelector('#panel .jr-q');
      return { mounted: !!q, inert: !!q && q.hasAttribute('inert'), shown: !!q && !!q.offsetParent };
    });
    say('4', mid.includes(frag) === false && !introWords.some((t) => mid.includes(t)), `+120 ms into the switch, while the old question is still mounted (mounted ${midLeft.mounted}, shown ${midLeft.shown}, inert ${midLeft.inert}): its answers in the tree ${mid.includes(frag)}`);

    await toResults(page);
    const resultsTree = await tree();
    const tiles = await page.evaluate(() => {
      const first = document.querySelector('#panel .jr-opt');
      return {
        count: document.querySelectorAll('#panel .jr-opt').length,
        shown: !!first && !!first.offsetParent,
        panelInert: document.getElementById('panel').hasAttribute('inert'),
        panelHidden: document.getElementById('panel').getAttribute('aria-hidden'),
      };
    });
    const panelSnap = (await page.locator('#panel').ariaSnapshot()).trim();
    say('4', tiles.panelInert && tiles.panelHidden === 'true' && !tiles.shown && !tiles.count && !panelSnap && !resultsTree.includes(frag), `results screen: ${tiles.count} answer tiles in the panel, shown ${tiles.shown}, inert ${tiles.panelInert}, aria-hidden ${tiles.panelHidden}, the panel's own tree is ${panelSnap.length ? `still there (${panelSnap.slice(0, 40)})` : 'empty'}, an answer of the last question in the page tree ${resultsTree.includes(frag)}`);
    say('4', /- heading "[^"]+" \[level=1\]/.test(resultsTree), 'results screen reports its own heading');

    await page.click('#restart');
    await page.waitForSelector('#begin', { state: 'visible' });
    const back = await tree();
    const questionLeft = await page.evaluate(() => {
      const q = document.querySelector('.jr-q');
      return !!q && !!q.offsetParent;
    });
    say('4', !questionLeft && !back.includes(frag) && /- button[^\n]*Find your starting point/.test(back), `intro again: the question is out of the tree (mounted and shown: ${questionLeft}, "${frag}" in the tree ${back.includes(frag)}) and the start button is back`);
    await page.close();
  }

  /* 5 — focus lands on the new screen. */
  {
    const page = await open();
    const mode = () => page.evaluate(() => document.getElementById('journey').dataset.mode);
    await page.click('#motion-toggle');
    await page.click('#begin');
    await page.waitForSelector('.jr-q-prompt', { state: 'visible' });
    const onSeat = await headingOf(page, '#panel .jr-q-prompt');
    await page.locator('.jr-opt').first().click();
    await page.waitForFunction(() => (document.getElementById('journey') || {}).dataset.mode === 'travel');
    const onTravel = await headingOf(page, '#panel .jr-q-prompt');
    for (let i = 0; i < 30 && (await mode()) !== 'results'; i++) {
      await page.waitForSelector('.jr-opt', { state: 'visible', timeout: 8000 });
      await page.locator('.jr-opt').first().click();
      await page.waitForTimeout(140);
    }
    await page.waitForFunction(() => document.body.classList.contains('has-report'), null, { timeout: 15000 });
    const onResults = await headingOf(page, '#results h1');
    await page.click('#results-back');
    await page.waitForSelector('.jr-q-prompt', { state: 'visible' });
    const backToAnswers = await headingOf(page, '#panel .jr-q-prompt');
    for (let i = 0; i < 30 && (await mode()) !== 'seat'; i++) {
      await page.click('[data-back]');
      await page.waitForTimeout(220);
    }
    await page.click('[data-back]');
    await page.waitForSelector('#begin', { state: 'visible' });
    const onIntro = await headingOf(page, '#intro h1');
    const last = await where(page);
    say(
      '5',
      onSeat && onTravel && onResults && backToAnswers && onIntro,
      `focus after each change: seat ${onSeat}, travel ${onTravel}, results ${onResults}, back to answers ${backToAnswers}, back to intro ${onIntro} (active element ${last})`,
    );
    await page.close();
  }

  /* 6 — the embed and the saved visit still work. */
  {
    // The height message only goes out when the page is really framed, so the check hosts it in an iframe of its own.
    const host = await browser.newPage({ viewport: { width: 1280, height: 1200 }, reducedMotion: 'reduce' });
    host.on('pageerror', (error) => say('!', false, `page error: ${error}`));
    await host.goto(`${base}/`);
    await host.waitForFunction(() => window.__craftitBeginWired === true, null, { timeout: 15000 });
    await host.evaluate(() => {
      window.__heights = [];
      window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'craftit:height') window.__heights.push(event.data.height);
      });
    });
    await host.evaluate((url) => {
      const frame = document.createElement('iframe');
      frame.id = 'emb';
      frame.style.cssText = 'width:1280px;height:760px;border:0';
      frame.src = url;
      document.body.append(frame);
    }, `${base}/?embed=1`);
    await host.waitForSelector('#emb');
    let inner = null;
    for (let i = 0; i < 40 && !inner; i++) {
      inner = host.frames().find((f) => f.url().includes('embed=1'));
      if (!inner) await host.waitForTimeout(250);
    }
    say('6', !!inner, inner ? 'the embedded page loads inside the iframe' : 'no ?embed=1 iframe ever appeared');
    if (inner) {
      await inner.waitForFunction(() => window.__craftitBeginWired === true, null, { timeout: 20000 });
      await toResults(inner);
      await host.waitForFunction(() => (window.__heights || []).length > 0, null, { timeout: 8000 }).catch(() => {});
      const heights = await host.evaluate(() => window.__heights);
      say('6', heights.length > 0 && heights.every((h) => h > 0), `?embed=1 inside an iframe posted craftit:height ${heights.length} time(s): ${heights.slice(0, 3).join(', ')}px`);
    }
    await host.close();

    const keep = await open();
    await keep.click('#begin');
    await keep.waitForSelector('.jr-opt', { state: 'visible' });
    await keep.locator('.jr-opt').first().click();
    await keep.waitForTimeout(400);
    const before = await keep.evaluate(() => ({ mode: document.getElementById('journey').dataset.mode, ids: localStorage.getItem('craftit.journey.v1') }));
    await keep.reload();
    await keep.waitForFunction(() => window.__craftitBeginWired === true, null, { timeout: 15000 });
    const after = await keep.evaluate(() => ({
      mode: document.getElementById('journey').dataset.mode,
      ids: localStorage.getItem('craftit.journey.v1'),
      answering: !!document.querySelector('.jr-q-prompt'),
    }));
    say('6', before.ids === after.ids && after.mode !== 'intro' && after.answering, `saved visit resumes: ${before.ids} -> mode ${after.mode} with a question on screen (${after.answering})`);
    await keep.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(lines.join('\n'));
console.log(failed ? `A11Y FAIL (${failed})` : 'A11Y PASS: one screen at a time, one motion setting, nothing lost');
process.exit(failed ? 1 : 0);
