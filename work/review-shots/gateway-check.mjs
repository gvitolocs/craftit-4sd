/** Run from the repo root: node work/review-shots/gateway-check.mjs
 *
 * "/" is the gateway. A query string must forward to /self-assessment-tool with the same search and the same hash,
 * with no gateway card ever in the document; a bare "/" must show the six entries, every one of them a link.
 * Served with the host's cleanUrls, so an extensionless path is that .html file.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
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

/** Marks window.name the moment a gateway card enters the document. name outlives the forward, the document does not. */
const PROBE = `(function(){
  var hit=function(){window.name='gw-card-painted';};
  var has=function(){return !!document.querySelector('.gw-card');};
  if(document.documentElement)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;for(var j=0;j<a.length;j++){var e=a[j];if(e.nodeType===1&&e.classList&&e.classList.contains('gw-card'))hit();}}}).observe(document.documentElement,{childList:true,subtree:true});
  if(has())hit();
  requestAnimationFrame(function(){if(has())hit();});
})();`;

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
try {
  for (const [label, url] of [
    ['?embed=1', '/?embed=1'],
    ['?review=1', '/?review=1'],
    ['?x=1#abc', '/?x=1#abc'],
  ]) {
    await check(`"${label}" forwards to the assessment and never paints a card`, async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript(PROBE);
      await page.goto(base + url).catch((e) => {
        /* the forward replaces the document while it is still parsing, which Chrome can report as an aborted load */
        if (!/ERR_ABORTED|navigation/i.test(String(e.message))) throw e;
      });
      await page.waitForSelector('#begin');
      const want = new URL('/self-assessment-tool' + url.slice(1), base).href;
      assert.equal(page.url(), want, `landed on ${page.url()}`);
      assert.notEqual(await page.evaluate(() => window.name), 'gw-card-painted', 'a gateway card was in the document');
      await page.close();
    });
  }

  await check('a bare "/" is the gateway, with the six entries', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(PROBE);
    await page.goto(base + '/');
    await page.waitForSelector('.gw-card');
    assert.equal(page.url(), base + '/', 'the gateway stayed');
    const names = await page.$$eval('.gw-card h2', (n) => n.map((h) => h.textContent.trim()));
    assert.deepEqual(names, ['Self-assessment', 'Test', 'Resources', 'Playbook', 'Map of replication ecosystems', 'Videos']);
    const hrefs = await page.evaluate(() =>
      Object.fromEntries(['self-assessment', 'test', 'resources', 'playbook', 'map', 'videos'].map((k) => [k, document.querySelector(`#gw-${k}`)?.getAttribute('href') ?? null])),
    );
    assert.deepEqual(hrefs, {
      'self-assessment': '/self-assessment-tool',
      test: '/test',
      resources: '/resources',
      playbook: existsSync(resolve(root, 'playbook.html')) ? '/playbook' : null,
      map: existsSync(resolve(root, 'map-b.html')) ? '/map-b' : null,
      videos: existsSync(resolve(root, 'videos.html')) ? '/videos' : null,
    });
    assert.equal(
      await page.evaluate(() => !!document.querySelector('meta[name="robots"][content*="noindex"]')),
      true,
      'the gateway says noindex',
    );
    await page.close();
  });

  await check('at phone width all six cards are reachable', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base + '/');
    await page.waitForSelector('.gw-card');
    const m = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth > innerWidth,
      cards: [...document.querySelectorAll('.gw-card')].map((c) => c.getBoundingClientRect()),
      doc: document.documentElement.scrollHeight,
    }));
    assert.equal(m.wide, false, 'the page scrolls sideways');
    assert.equal(m.cards.length, 6, 'six cards are laid out');
    assert.ok(m.cards.every((r) => r.width > 0 && r.height >= 44), 'every card is a reachable target');
    assert.ok(m.cards.every((r) => r.left >= -1 && r.right <= 391), 'every card sits inside the viewport width');
    await page.close();
  });

  /* A long word sets a card's own minimum width and the item refuses to shrink under it, so the tile grows past its
     column. It shows at the widest screen: the measure stops at 1180px while the viewport-sized title keeps growing. */
  await check('at 1920 px every card is exactly as wide as its list item', async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(base + '/');
    await page.waitForSelector('.gw-card');
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('.gw-card')].map((c) => ({
        name: c.id || c.querySelector('h2')?.textContent.trim(),
        card: c.getBoundingClientRect().width,
        column: c.parentElement.getBoundingClientRect().width,
      })),
    );
    assert.equal(rows.length, 6, 'six cards are laid out');
    for (const r of rows) assert.ok(Math.abs(r.card - r.column) < 0.5, `${r.name} is ${r.card} wide in a ${r.column} column`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'the page scrolls sideways');
    await page.close();
  });
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `GATEWAY CHECK FAIL (${failed})` : 'GATEWAY CHECK PASS');
process.exitCode = failed ? 1 : 0;
