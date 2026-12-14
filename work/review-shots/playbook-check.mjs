/** Run from the repo root: TMPDIR=$HOME/scratch/tmp node work/review-shots/playbook-check.mjs
 *
 * "/playbook" is the report read in the browser: the five spine stops, the download, the height
 * an embedding iframe is told, the page with reduced motion, the keyboard, and the ending of
 * chapter 9. Each of these is read at 1440x900 and at 390x844, except the embed (one frame) and
 * reduced motion (one pass at desktop).
 *
 * The bench checks (9 to 13) read the stations the workbench page sets on the table — a chapter
 * title, its step notes, one case tag per case of app/data/playbook.json — the keyboard that opens
 * and closes a case tag, the finished page under reduced motion, the width at 360, 768 and 1440, and
 * the hosts every request goes to.
 *
 * The page is filled by app/js/playbook/page.js from app/data/playbook.json, so the checks wait
 * for the rendered opening before they read anything. The download is read as deployed: whatever
 * answers at the href the opening carries, 200 or 206.
 *
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 * The evidence, one line per check with its value, lands in work/review-shots/playbook-check-out/report.txt.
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
const OUT = 'work/review-shots/playbook-check-out';
const DATA = JSON.parse(await readFile(resolve(root, 'data/playbook.json'), 'utf8'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.pdf': 'application/pdf' };

/** The frame that embeds the playbook. It listens for the height message before the frame is made. */
const HOST = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Playbook embed host</title></head>
<body>
<script>
window.__pbHeight = [];
addEventListener('message', function (e) {
  var d = e.data;
  if (d && d.type === 'craftit:height') window.__pbHeight.push(d.height);
});
var f = document.createElement('iframe');
f.id = 'pb-frame';
f.src = '/playbook?embed=1';
document.body.appendChild(f);
</script>
</body></html>`;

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
  if (p === '/__embed-host') {
    s.writeHead(200, { 'Content-Type': 'text/html' });
    s.end(HOST);
    return;
  }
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

/** True once page.js has filled the mount, or said why it could not. */
const RENDERED = '.pb-opening, .pb-error';

/**
 * The workbench markup a station is read out of. The run's brief names `.steps .note` and
 * `button.tag-case`; app/css/workbench.css styles the same things as `.wb-steps .wb-step`,
 * `button.wb-case-tag`, `.wb-station` and `.wb-piece`. Both namings are matched so the check reads
 * whichever the page was built with rather than failing on a name the page never took.
 */
const STATION = '.wb-station, .station';
const CASE_TAG = 'button.tag-case, button.wb-case-tag';

/** The words of one element, as one line, for a comparison that does not care about markup. */
const words = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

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

/** Opens /playbook and waits for the rendered page. Returns the page and everything the console said. */
const open = async (browser, width, height, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, ...opts });
  const log = { errors: [], requests: [], status: [], console: [] };
  page.on('pageerror', (e) => log.errors.push(String(e.message || e)));
  page.on('requestfailed', (r) => log.requests.push(`${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.status.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') log.console.push(m.text().split('\n')[0]);
  });
  await page.goto(base + '/playbook');
  await page.waitForSelector(RENDERED, { timeout: 20000 });
  const broken = await page.$('.pb-error');
  if (broken) throw Error(`the page reported an error: ${(await broken.textContent()).trim()}`);
  await page.waitForFunction(`document.querySelectorAll('nav.pb-spine a.pb-stop').length === 5`, null, { timeout: 10000 });
  return { page, log };
};

/**
 * Opens /playbook for the station checks. It waits for the stations themselves, or for whatever the
 * page says instead, so a page that never renders one reports what it holds rather than a timeout.
 * Every request host is recorded, as map-check records them.
 */
const openStations = async (browser, width, height, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, ...opts });
  const hosts = new Set();
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'http:' || u.protocol === 'https:') hosts.add(u.host);
  });
  await page.goto(base + '/playbook');
  await page.waitForSelector(`${RENDERED}, ${STATION}`, { timeout: 20000 }).catch(() => {});
  return { page, hosts };
};

/** Every station the page holds: its heading, its step notes, and one record per case tag. */
const readStations = (page) =>
  page.$$eval(STATION, (els) =>
    els.map((el) => {
      const h2 = el.querySelector('h2');
      return {
        tag: h2 ? h2.tagName.toLowerCase() : 'none',
        title: h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '',
        notes: [...el.querySelectorAll('.steps .note, .wb-steps .wb-step')].map((n) =>
          n.textContent.replace(/\s+/g, ' ').trim(),
        ),
        cases: [...el.querySelectorAll('button.tag-case, button.wb-case-tag')].map((b) => {
          const id = b.getAttribute('aria-controls');
          const body = (id && document.getElementById(id)) || b.nextElementSibling;
          return {
            text: b.textContent.replace(/\s+/g, ' ').trim(),
            expanded: b.getAttribute('aria-expanded'),
            body: body
              ? {
                  cls: String(body.className || ''),
                  hidden: body.hasAttribute('hidden'),
                  display: getComputedStyle(body).display,
                  height: Math.round(body.getBoundingClientRect().height),
                }
              : null,
          };
        }),
      };
    }),
  );

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (const [label, width, height] of [
    ['1440x900', 1440, 900],
    ['390x844', 390, 844],
  ]) {
    /* 1 — the console is quiet */
    await check(`1 console · /playbook ${label}`, async (box) => {
      const { page, log } = await open(browser, width, height);
      box.value = `${log.errors.length} page errors, ${log.requests.length} failed requests, ${log.status.length} responses >= 400, ${log.console.length} console errors`;
      assert.deepEqual(log.errors, [], `page errors: ${log.errors.join(' | ')}`);
      assert.deepEqual(log.requests, [], `failed requests: ${log.requests.join(' | ')}`);
      assert.deepEqual(log.status, [], `HTTP >= 400: ${log.status.join(' | ')}`);
      assert.deepEqual(log.console, [], `console errors: ${log.console.join(' | ')}`);
      await page.close();
      return box.value;
    });

    /* 2 — nothing scrolls sideways */
    await check(`2 overflow · /playbook ${label}`, async (box) => {
      const { page } = await open(browser, width, height);
      const m = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        view: document.documentElement.clientWidth,
        body: document.body.scrollWidth,
      }));
      box.value = `scrollWidth ${m.doc} of clientWidth ${m.view}, body ${m.body}`;
      assert.ok(m.doc <= m.view, `the document is ${m.doc - m.view}px wider than the window`);
      assert.ok(m.body <= m.view, `the body is ${m.body - m.view}px wider than the window`);
      await page.close();
      return box.value;
    });

    /* 3 — the five stops, each landing on its heading with the hash kept */
    await check(`3 spine · five stops, hash kept, focus on the heading (${label})`, async (box) => {
      const { page } = await open(browser, width, height, { reducedMotion: 'reduce' });
      const stops = await page.$$eval('nav.pb-spine a.pb-stop', (as) =>
        as.map((a) => ({ stop: a.dataset.stop ?? '', hash: a.hash || new URL(a.href).hash || '' })),
      );
      assert.equal(stops.length, 5, `${stops.length} stops in the spine`);
      assert.equal(new Set(stops.map((s) => s.stop)).size, 5, `the stops are not five distinct areas: ${stops.map((s) => s.stop).join(', ')}`);
      const landed = [];
      for (const [i, s] of stops.entries()) {
        await page.locator('nav.pb-spine a.pb-stop').nth(i).click();
        await page.waitForTimeout(350);
        landed.push(
          await page.evaluate(
            (hash) => {
              const id = decodeURIComponent(hash.slice(1));
              const section = document.getElementById(id);
              const heading = section ? document.getElementById(section.getAttribute('aria-labelledby') || '') : null;
              const active = document.activeElement;
              return {
                hash: location.hash,
                section: !!section,
                heading: heading?.id ?? null,
                onHeading: !!heading && active === heading,
                inside: !!section && !!active && section.contains(active),
                active: active ? `${active.tagName.toLowerCase()}${active.id ? '#' + active.id : ''}` : 'nothing',
                top: section ? Math.round(section.getBoundingClientRect().top) : null,
              };
            },
            s.hash,
          ),
        );
      }
      box.value = landed.map((l, i) => `${stops[i].stop}:${l.hash}${l.onHeading ? ' on ' + l.heading : l.inside ? ' inside' : ' at ' + l.active}`).join(' ');
      for (const [i, l] of landed.entries()) {
        assert.equal(l.hash, stops[i].hash, `clicking the stop for ${stops[i].stop} left the hash at ${l.hash}`);
        assert.ok(l.section, `no section for ${stops[i].hash}`);
        assert.ok(l.onHeading || l.inside, `${stops[i].stop} did not land on its heading: focus is on ${l.active}`);
        assert.ok(l.top <= height, `${stops[i].stop} is off screen below (top ${l.top})`);
      }
      await page.close();
      return box.value;
    });

    /* 4 — the report itself answers */
    await check(`4 download · the PDF answers (${label})`, async (box) => {
      const { page } = await open(browser, width, height);
      const link = await page.evaluate(() => {
        const a = document.querySelector('a.pb-dl, a.pb-download-link, a[href*="D4.4-Playbook"]');
        return a ? { href: a.getAttribute('href'), url: a.href } : null;
      });
      assert.ok(link, 'no download link in the opening');
      box.value = `${link.href} → …`;
      assert.match(link.url, /downloads\/D4\.4-Playbook-CCSI-for-Sustainability\.pdf$/, `the download points at ${link.url}`);
      const status = await page.evaluate((url) => fetch(url).then((r) => { r.body?.cancel(); return r.status; }), link.url);
      box.value = `${link.href} → ${status}`;
      assert.ok(status === 200 || status === 206, `the PDF answered ${status}, not 200 or 206`);
      await page.close();
      return box.value;
    });

    /* 7 — the keyboard reaches them, in order, visibly */
    await check(`7 keyboard · tab order and focus visible (${label})`, async (box) => {
      const { page } = await open(browser, width, height);
      const groups = await page.evaluate(() => {
        const focusables = [...document.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'));
        focusables.forEach((el, i) => el.setAttribute('data-tc', String(i)));
        const of = (sel) => focusables.filter((el) => el.matches(sel)).map((el) => Number(el.getAttribute('data-tc')));
        return {
          total: focusables.length,
          download: of('a.pb-dl, a.pb-download-link, a[href*="D4.4-Playbook"]'),
          spine: of('nav.pb-spine a.pb-stop'),
          jump: of('a.pb-jump-link'),
        };
      });
      assert.ok(groups.download.length >= 1, 'no download link to reach');
      assert.equal(groups.spine.length, 5, `${groups.spine.length} spine links in the tab order`);
      assert.ok(groups.jump.length >= 1, 'no panel jump links to reach');
      const members = [...groups.download, ...groups.spine, ...groups.jump];
      const want = [...members].sort((a, b) => a - b);
      const reached = [];
      const seen = new Set();
      const taken = new Set();
      let blanks = 0;
      for (let i = 0; i < 160 && taken.size < members.length; i++) {
        await page.keyboard.press('Tab');
        const cur = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body || !a.getAttribute) return null;
          const cs = getComputedStyle(a);
          return {
            tc: a.getAttribute('data-tc'),
            tag: `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}`,
            style: cs.outlineStyle,
            width: parseFloat(cs.outlineWidth) || 0,
            visible: a.matches(':focus-visible'),
          };
        });
        if (!cur || cur.tc === null) {
          if (++blanks >= 2) break;
          continue;
        }
        blanks = 0;
        if (!seen.has(cur.tc)) {
          seen.add(cur.tc);
          reached.push(cur);
          if (members.includes(Number(cur.tc))) taken.add(cur.tc);
        }
      }
      const hit = reached.filter((r) => members.includes(Number(r.tc))).map((r) => Number(r.tc));
      const missing = want.filter((w) => !taken.has(String(w)));
      const dull = hit.filter((tc) => {
        const r = reached.find((x) => Number(x.tc) === tc);
        return r.style === 'none' || r.width === 0;
      });
      box.value = `${groups.total} tabbable, reached ${hit.length} of ${members.length} (download ${groups.download.length}, spine ${groups.spine.length}, jump ${groups.jump.length}), outline ${reached[0]?.style} ${reached[0]?.width}px`;
      assert.deepEqual(missing, [], `tab never reached ${missing.length} of them: ${missing.join(', ')}`);
      assert.deepEqual(hit, want, `tab order ${hit.join(',')} is not document order ${want.join(',')}`);
      assert.deepEqual(dull, [], `focus is not visible on ${dull.join(', ')}`);
      assert.ok(reached.every((r) => r.visible), 'a link took focus without :focus-visible');
      await page.close();
      return box.value;
    });

    /* 8 — the ending of chapter 9 */
    await check(`8 chapter 9 ending · the links it carries (${label})`, async (box) => {
      const { page } = await open(browser, width, height);
      const links = await page.evaluate(() => {
        const path = document.getElementById('pathway');
        if (!path) return null;
        const footer = document.querySelector('footer');
        return [...document.querySelectorAll('a[href]')]
          .filter((a) => path.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)
          .filter((a) => !footer || footer.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING)
          .map((a) => ({ href: a.getAttribute('href'), pathname: new URL(a.getAttribute('href'), location.href).pathname.replace(/\/$/, '').toLowerCase() }));
      });
      assert.ok(links, 'no #pathway section on the page');
      const tool = links.filter((l) => l.pathname === '/replication/self-assessment-tool' || l.pathname === '/self-assessment-tool');
      const map = links.filter((l) => /map/.test(l.pathname));
      const other = links.filter((l) => /assess|(^|\/)test$|self-assessment/.test(l.pathname) && !tool.includes(l));
      box.value = `${links.length} links after chapter 9: ${tool.length} to the tool (${tool.map((l) => l.href).join(', ') || 'none'}), ${map.length} to the map, ${other.length} to another assessment page`;
      assert.equal(tool.length, 1, `the ending carries ${tool.length} links to the self-assessment tool, not one`);
      assert.deepEqual(map, [], `the ending links to the map: ${map.map((l) => l.href).join(', ')}`);
      assert.deepEqual(other, [], `the ending links to another assessment page: ${other.map((l) => l.href).join(', ')}`);
      await page.close();
      return box.value;
    });
  }

  /* 5 — an embedding frame is told the height */
  await check('5 embed · ?embed=1 posts craftit:height', async (box) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.goto(base + '/__embed-host');
    await page.waitForFunction(`window.__pbHeight && window.__pbHeight.length > 0`, null, { timeout: 25000 });
    const heights = await page.evaluate(() => window.__pbHeight.slice());
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const marked = frame ? await frame.evaluate(() => document.documentElement.classList.contains('embed')).catch(() => null) : null;
    box.value = `${heights.length} craftit:height messages, first ${heights[0]}, last ${heights.at(-1)}, embed class ${marked}`;
    assert.ok(heights.length >= 1, 'the frame never posted a height');
    assert.ok(heights.every((h) => Number.isFinite(h) && h > 0), `a height was not a number above zero: ${heights.join(', ')}`);
    assert.equal(marked, true, 'the page did not take the embed class');
    await page.close();
    return box.value;
  });

  /* 6 — with reduced motion the page is simply finished */
  await check('6 reduced motion · the opening and the figures are finished', async (box) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(base + '/playbook');
    await page.waitForSelector(RENDERED, { timeout: 20000 });
    await page.evaluate(async () => {
      const step = Math.round(innerHeight * 0.7);
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      window.scrollTo(0, document.body.scrollHeight);
    });
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/)[0] || ''}`;
      const faded = (root) => [...root.querySelectorAll('*')].filter((el) => Number(getComputedStyle(el).opacity) === 0).map(name);
      const opening = document.querySelector('.pb-opening, .pb-open');
      const threads = [...document.querySelectorAll('.pb-thread')].map((el) => {
        const cs = getComputedStyle(el);
        const off = cs.strokeDashoffset === 'none' ? 0 : parseFloat(cs.strokeDashoffset);
        return { drawn: !(off > 0 && off < 1), off: cs.strokeDashoffset };
      });
      const figs = [...document.querySelectorAll('.pb-fig')].map((f) => {
        const img = f.querySelector('img');
        const strokes = [...f.querySelectorAll('svg path[stroke], svg line, svg polyline, svg polygon, svg circle, svg ellipse, svg rect[stroke]')];
        return {
          faded: Number(getComputedStyle(f).opacity) === 0,
          img: img ? { complete: img.complete, w: img.naturalWidth, opacity: getComputedStyle(img).opacity } : null,
          mid: strokes.filter((s) => {
            const cs = getComputedStyle(s);
            const off = cs.strokeDasharray === 'none' || cs.strokeDasharray === '' ? 0 : parseFloat(cs.strokeDashoffset);
            return off > 0 && off < 1;
          }).length,
        };
      });
      const inScope = (t) => t && ((opening && opening.contains(t)) || (t.closest && t.closest('.pb-fig')));
      const running = document.getAnimations().filter((a) => a.playState === 'running' && inScope(a.effect?.target)).length;
      return {
        opening: opening ? { faded: faded(opening), words: opening.textContent.trim().replace(/\s+/g, ' ').length } : null,
        threads,
        figs,
        running,
      };
    });
    const unloaded = m.figs.filter((f) => f.img && (!f.img.complete || f.img.w === 0)).length;
    const transparent = m.figs.filter((f) => f.img && Number(f.img.opacity) === 0).length;
    const midDash = m.figs.reduce((n, f) => n + f.mid, 0);
    const fadedFigs = m.figs.filter((f) => f.faded).length;
    const undrawn = m.threads.filter((t) => !t.drawn).map((t) => t.off);
    box.value = `opening ${m.opening ? m.opening.words + ' characters, ' + m.opening.faded.length + ' faded' : 'missing'}, ${m.threads.length} threads (${undrawn.length} undrawn), ${m.figs.length} figures (${unloaded} unloaded, ${transparent} transparent, ${midDash} half drawn, ${fadedFigs} faded), ${m.running} animations running`;
    assert.ok(m.opening, 'no opening on the page');
    assert.ok(m.opening.words > 0, 'the opening carries no words');
    assert.deepEqual(m.opening.faded, [], `the opening holds elements at opacity 0: ${m.opening.faded.join(', ')}`);
    assert.ok(m.threads.length >= 1, 'the opening has no threads to be finished');
    assert.deepEqual(undrawn, [], `threads left half drawn, stroke-dashoffset ${undrawn.join(', ')}`);
    assert.ok(m.figs.length >= 1, 'the page has no figures');
    assert.equal(unloaded, 0, `${unloaded} figures never loaded`);
    assert.equal(transparent, 0, `${transparent} figures are still transparent`);
    assert.equal(midDash, 0, `${midDash} figure strokes are left mid-draw`);
    assert.equal(fadedFigs, 0, `${fadedFigs} figures are at opacity 0`);
    assert.equal(m.running, 0, `${m.running} animations were still running with reduced motion`);
    await page.close();
    return box.value;
  });

  /* 9 — each station carries its chapter title, its steps and one tag per case of the data */
  await check('9 stations · title, steps and one case tag per case (playbook.json)', async (box) => {
    const { page } = await openStations(browser, 1440, 900);
    try {
      const stations = await readStations(page);
      const shape = stations.map((s) => `${s.notes.length} steps, ${s.cases.length} tags`).join('; ');
      box.value = `${stations.length} stations (${shape})`;
      assert.equal(stations.length, DATA.strands.length, `${stations.length} stations for ${DATA.strands.length} strands in the data`);
      DATA.strands.forEach((strand, i) => {
        const s = stations[i];
        const want = words(strand.chapter?.title);
        assert.ok(s, `no station ${i + 1} on the page`);
        assert.ok(want, `the data names no chapter title for station ${i + 1}`);
        assert.equal(s.tag, 'h2', `station ${i + 1} titles with a ${s.tag}, not an h2`);
        assert.ok(
          s.title.includes(want) || want.includes(s.title),
          `station ${i + 1} reads "${s.title}", the data names chapter ${strand.chapter?.number} "${want}"`,
        );
        assert.ok(s.notes.length >= 1, `station ${i + 1} has no step notes`);
        assert.ok(
          s.notes.every((n) => n.length > 0),
          `station ${i + 1} holds a step note with no words in it`,
        );
        assert.equal(
          s.cases.length,
          strand.cases.length,
          `station ${i + 1} carries ${s.cases.length} case tags for ${strand.cases.length} cases in the data`,
        );
        assert.ok(
          s.cases.every((c) => c.expanded === 'true' || c.expanded === 'false'),
          `station ${i + 1} holds a case tag with no aria-expanded on it`,
        );
        assert.ok(s.cases.every((c) => c.body), `station ${i + 1} holds a case tag with no body to open`);
        assert.ok(s.cases.every((c) => c.text.length > 0), `station ${i + 1} holds a case tag with no words on it`);
      });
    } finally {
      await page.close();
    }
    return box.value;
  });

  /* 10 — a case tag opens with Enter and closes with Escape, and the focus comes back to it */
  await check('10 case tag · Enter opens, Escape closes and returns the focus', async (box) => {
    const { page } = await openStations(browser, 1440, 900);
    try {
      const tag = page.locator(CASE_TAG).first();
      await tag.waitFor({ state: 'visible', timeout: 10000 });
      const state = () =>
        page.evaluate(() => {
          const b = document.querySelector('button.tag-case, button.wb-case-tag');
          const id = b.getAttribute('aria-controls');
          const body = (id && document.getElementById(id)) || b.nextElementSibling;
          const a = document.activeElement;
          const r = body ? body.getBoundingClientRect() : null;
          return {
            expanded: b.getAttribute('aria-expanded'),
            onTag: a === b,
            active: a ? `${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).trim().split(/\s+/)[0] : ''}` : 'nothing',
            hidden: body ? body.hasAttribute('hidden') : null,
            display: body ? getComputedStyle(body).display : 'none',
            height: r ? Math.round(r.height) : 0,
          };
        });
      const shown = (s) => s.display !== 'none' && !s.hidden && s.height > 0;

      await tag.focus();
      await page.keyboard.press('Enter');
      const opened = await state();
      assert.equal(opened.expanded, 'true', `Enter left aria-expanded at ${opened.expanded}`);
      assert.ok(shown(opened), `the case body stayed shut after Enter (${opened.display}, ${opened.height}px)`);

      await page.keyboard.press('Escape');
      const closed = await state();
      assert.equal(closed.expanded, 'false', `Escape left aria-expanded at ${closed.expanded}`);
      assert.ok(!shown(closed), `the case body stayed open after Escape (${closed.display}, ${closed.height}px)`);
      assert.ok(closed.onTag, `Escape left the focus on ${closed.active}, not on the tag`);

      box.value = `Enter → aria-expanded ${opened.expanded}, body ${opened.display} ${opened.height}px; Escape → aria-expanded ${closed.expanded}, body ${closed.display}, focus ${closed.onTag ? 'back on the tag' : 'on ' + closed.active}`;
    } finally {
      await page.close();
    }
    return box.value;
  });

  /* 11 — with reduced motion the whole bench is simply finished: nothing fades, nothing is left shut
     except the cases that are shut by default, and no hidden attribute lies on a thing that shows. */
  await check('11 reduced motion · every station, note, piece and case is in its final state', async (box) => {
    const { page } = await openStations(browser, 1440, 900, { reducedMotion: 'reduce' });
    try {
      await page.evaluate(async () => {
        const step = Math.round(innerHeight * 0.7);
        for (let y = 0; y <= document.body.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        }
        window.scrollTo(0, document.body.scrollHeight);
      });
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => {
        const look = (el) => ({
          opacity: getComputedStyle(el).opacity,
          hidden: el.hasAttribute('hidden'),
          display: getComputedStyle(el).display,
        });
        const tags = [...document.querySelectorAll('button.tag-case, button.wb-case-tag')];
        return {
          stations: [...document.querySelectorAll('.wb-station, .station')].map(look),
          notes: [...document.querySelectorAll('.steps .note, .wb-steps .wb-step')].map(look),
          pieces: [...document.querySelectorAll('.wb-piece, .piece')].map(look),
          cases: tags.map((b) => {
            const id = b.getAttribute('aria-controls');
            const body = (id && document.getElementById(id)) || b.nextElementSibling;
            return {
              open: b.getAttribute('aria-expanded') === 'true',
              body: body ? { ...look(body), height: Math.round(body.getBoundingClientRect().height) } : null,
            };
          }),
        };
      });
      const faded = (list) => list.filter((x) => x.opacity !== '1').length;
      const shut = (x) => x.display === 'none' || x.hidden;
      const openButShut = m.cases.filter((c) => c.open && c.body && shut(c.body)).length;
      const shutButOpen = m.cases.filter((c) => !c.open && c.body && !shut(c.body)).length;
      const staleHidden = [...m.stations, ...m.notes, ...m.pieces, ...m.cases.map((c) => c.body).filter(Boolean)].filter(
        (x) => x.hidden && x.display !== 'none',
      ).length;
      box.value = `${m.stations.length} stations (${faded(m.stations)} faded), ${m.notes.length} notes (${faded(m.notes)} faded), ${m.pieces.length} pieces (${faded(m.pieces)} faded), ${m.cases.length} cases (${openButShut} open but shut, ${shutButOpen} shut but open, ${staleHidden} stale hidden)`;
      assert.ok(m.stations.length >= DATA.strands.length, `${m.stations.length} stations on the page, the data has ${DATA.strands.length}`);
      assert.equal(faded(m.stations), 0, `${faded(m.stations)} stations are at an opacity below 1`);
      assert.ok(m.notes.length >= 1, 'the page has no step notes to be finished');
      assert.equal(faded(m.notes), 0, `${faded(m.notes)} step notes are at an opacity below 1`);
      assert.ok(m.pieces.length >= 1, 'the page has no pieces');
      assert.equal(faded(m.pieces), 0, `${faded(m.pieces)} pieces are at an opacity below 1`);
      assert.equal(openButShut, 0, `${openButShut} opened cases are still shut`);
      assert.equal(shutButOpen, 0, `${shutButOpen} cases that are shut by default were opened`);
      assert.equal(staleHidden, 0, `${staleHidden} things carry a hidden attribute and still show`);
    } finally {
      await page.close();
    }
    return box.value;
  });

  /* 12 — the bench fits the window at three widths: nothing scrolls sideways */
  for (const [w, h] of [
    [360, 740],
    [768, 1024],
    [1440, 900],
  ]) {
    await check(`12 overflow · /playbook ${w}x${h}`, async (box) => {
      const { page } = await openStations(browser, w, h);
      try {
        const m = await page.evaluate(() => {
          const s = document.scrollingElement || document.documentElement;
          return { scroll: s.scrollWidth, view: s.clientWidth };
        });
        box.value = `scrollingElement ${m.scroll} of ${m.view}`;
        assert.ok(
          m.scroll <= m.view,
          `the page is ${m.scroll - m.view}px wider than the window at ${w}px`,
        );
      } finally {
        await page.close();
      }
      return box.value;
    });
  }

  /* 13 — nothing leaves the pilot */
  await check('13 hosts · every request stays on 127.0.0.1', async (box) => {
    const { page, hosts } = await openStations(browser, 1440, 900);
    try {
      await page.waitForTimeout(600);
      const away = [...hosts].filter((x) => x !== new URL(base).host);
      box.value = `hosts ${[...hosts].join(', ') || 'none'}`;
      assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')} (of ${[...hosts].join(', ')})`);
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
  await writeFile(resolve(OUT, 'report.txt'), `${lines.join('\n')}\n${failed ? `PLAYBOOK CHECK FAIL (${failed})` : 'PLAYBOOK CHECK PASS'}\n`);
}
console.log(failed ? `PLAYBOOK CHECK FAIL (${failed})` : 'PLAYBOOK CHECK PASS');
process.exitCode = failed ? 1 : 0;