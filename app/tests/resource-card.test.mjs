/**
 * Resource picture cards, the generated data/resource-images.json manifest and the local pictures it names
 * (built by tools/resource-images).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { pictureFor, themeFor, typeLabel, resourceCardMarkup, useThemedCard, SHAPES, setStockPhotos, stockFor, safeHref } from '../js/resource-card.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(here, '..');
const read = (file) => JSON.parse(readFileSync(path.join(app, 'data', file), 'utf8'));
const resources = read('resources.json');
const images = read('resource-images.json');
const strands = read('strands.json');
const links = new Set(resources.map((r) => r.link).filter(Boolean));

/** Pixel size of a WebP file, from its header (lossy VP8, lossless VP8L or extended VP8X). */
function webpSize(file) {
  const b = readFileSync(file);
  assert.equal(b.toString('latin1', 0, 4), 'RIFF', `${file} is not a RIFF file`);
  assert.equal(b.toString('latin1', 8, 12), 'WEBP', `${file} is not WebP`);
  const chunk = b.toString('latin1', 12, 16);
  if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  assert.fail(`${file}: unknown WebP chunk ${chunk}`);
}

describe('resource-images.json (built by tools/resource-images)', () => {
  const entries = Object.entries(images);

  it('has pictures, keyed by resource link, and every key is a link in resources.json', () => {
    assert.ok(entries.length > 0);
    for (const [link] of entries) assert.ok(links.has(link), link);
  });

  it('every entry names a local picture that exists (a missing file fails here)', () => {
    for (const [link, entry] of entries) {
      assert.match(entry.file, /^media\/resources\/[\w.-]+\.webp$/, link);
      assert.ok(existsSync(path.join(app, entry.file)), `${entry.file} is missing for ${link}`);
    }
  });

  it('pictures are WebP, at most 800 px wide and 120 KB, and match what the manifest says', () => {
    for (const [link, entry] of entries) {
      const file = path.join(app, entry.file);
      const bytes = statSync(file).size;
      assert.ok(bytes <= 120_000, `${entry.file} is ${bytes} bytes`);
      const { width, height } = webpSize(file);
      assert.ok(width <= 800, `${entry.file} is ${width}px wide`);
      assert.equal(entry.width, width, link);
      assert.equal(entry.height, height, link);
      assert.equal(entry.bytes, bytes, link);
    }
  });

  it('each entry says where its picture came from: file, sourceUrl, kind and rights', () => {
    for (const [link, entry] of entries) {
      assert.match(entry.sourceUrl, /^https?:\/\//, link);
      assert.ok(['page', 'pdf-figure', 'external-page', 'video-thumbnail'].includes(entry.kind), `${link}: ${entry.kind}`);
      assert.ok(['project', 'stock', 'third-party'].includes(entry.rights), `${link}: ${entry.rights}`);
    }
  });

  it('a PDF figure comes from the link itself, a page picture from the project site or the page it names', () => {
    for (const [link, entry] of entries) {
      if (entry.kind === 'pdf-figure') assert.ok(entry.sourceUrl.startsWith(link), link);
      if (entry.kind === 'video-thumbnail') assert.match(entry.sourceUrl, /^https:\/\/(i\.ytimg\.com|i\.vimeocdn\.com)\//, link);
    }
  });

  it('pictures from other sites are flagged as third-party, never "project"', () => {
    for (const [link, entry] of entries) {
      const host = new URL(entry.sourceUrl).hostname;
      if (host !== 'craft-it4sd.eu') assert.equal(entry.rights, 'third-party', link);
      if (entry.rights === 'stock') assert.ok(entry.credit, `${link} has no credit note`);
    }
  });

  it('no picture file is left over without a manifest entry', () => {
    const used = new Set(entries.map(([, e]) => path.basename(e.file)));
    for (const name of readdirSync(path.join(app, 'media/resources'))) assert.ok(used.has(name), `${name} is not in the manifest`);
  });

  it('every picture is listed, with its source, in docs/media-credits.md; third-party ones are flagged apart', () => {
    const credits = readFileSync(path.join(app, '../docs/media-credits.md'), 'utf8');
    const split = credits.indexOf('### Third-party and publisher pictures');
    assert.ok(split > 0, 'the third-party section is missing');
    const own = credits.slice(0, split);
    const others = credits.slice(split);
    for (const entry of Object.values(images)) {
      const id = path.basename(entry.file, '.webp');
      const row = `| ${id} |`;
      assert.ok(credits.includes(row), `${id} is not listed`);
      assert.ok(credits.includes(entry.sourceUrl.replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')), `${id}: source URL not listed`);
      if (entry.rights === 'project') assert.ok(own.includes(row) && !others.includes(row), `${id} should be in the project section`);
      else assert.ok(others.includes(row) && !own.includes(row), `${id} should be flagged as third-party`);
    }
    assert.match(credits, /rights have not been cleared/i);
  });

  it('the privacy note no longer says card pictures come from craft-it4sd.eu', () => {
    const privacy = readFileSync(path.join(app, 'privacy.html'), 'utf8');
    assert.ok(!/pictures on the resource cards, which your browser fetches/i.test(privacy));
    assert.ok(!/fetch(es)? from the CRAFT-IT4SD\s+website/i.test(privacy));
    assert.match(privacy, /copies kept with the tool/);
  });
});

describe('which picture a card shows', () => {
  it('a resource with a manifest entry shows that local file', () => {
    const withImage = resources.find((r) => images[r.link]);
    assert.deepEqual(pictureFor(withImage, images), { src: images[withImage.link].file, kind: images[withImage.link].kind });
  });

  it('a resource without one has no picture: never a strand still or any other stand-in', () => {
    const without = resources.find((r) => r.link && !images[r.link]);
    assert.equal(pictureFor(without, images), null);
    assert.equal(pictureFor({ name: 'x', link: null, strands: [] }, images), null);
    assert.equal(pictureFor({ name: 'x', link: 'https://example.org/a', strands: [] }, {}), null);
  });

  it('only local picture paths are accepted (never a hotlink or a path outside media/resources)', () => {
    const link = 'https://example.org/a';
    for (const file of ['https://craft-it4sd.eu/x.webp', 'media/strand-learning.webp', '../x.webp', 'media/resources/../x.webp', 'media/resources/a.jpg', 42, undefined]) {
      assert.equal(pictureFor({ link }, { [link]: { file } }), null, String(file));
    }
    assert.deepEqual(pictureFor({ link }, { [link]: { file: 'media/resources/r001.webp', kind: 'page' } }), { src: 'media/resources/r001.webp', kind: 'page' });
  });

  it('the card code has no fallback to strand stills left', () => {
    const source = readFileSync(path.join(app, 'js/resource-card.js'), 'utf8');
    assert.ok(!/fallbackStill|media\/strand-|results\.webp|data-fallback/.test(source));
  });
});

describe('the themed card (a resource with no picture of its own)', () => {
  const unpictured = resources.find((r) => r.link && !images[r.link]);

  it('shows no photo: a themed layer with the strand shape and the type label', () => {
    const html = resourceCardMarkup(unpictured, { images, strands });
    assert.ok(!html.includes('<img'));
    assert.match(html, /class="res-card is-themed"/);
    assert.match(html, /<span class="res-theme">/);
    assert.match(html, /<span class="res-theme-shape"><\/span>/);
    assert.match(html, new RegExp(`<span class="res-theme-type">${typeLabel(unpictured.type)}</span>`));
    const { shape } = themeFor(unpictured, strands);
    assert.match(html, new RegExp(`data-shape="${shape}"`));
    assert.ok(!/media\/strand-|results\.webp/.test(html));
  });

  it('keeps the glass caption and the "Open resource" pill', () => {
    const html = resourceCardMarkup(unpictured, { images, strands });
    assert.match(html, /<span class="res-glass">/);
    assert.match(html, /Open resource/);
    assert.match(html, /<a class="res-card is-themed" href=/);
  });

  it('takes its shape and colour from the first strand', () => {
    const strand = strands[0];
    assert.deepEqual(themeFor({ strands: [strand.id] }, strands), { shape: strand.shape, color: strand.color });
    assert.deepEqual(themeFor({ strands: [] }, strands), { shape: 'asterisk', color: '' });
    assert.deepEqual(themeFor({ strands: ['nope'] }, strands), { shape: 'asterisk', color: '' });
    const html = resourceCardMarkup({ name: 'x', link: 'https://e.org/', strands: [strand.id] }, { strands });
    assert.match(html, new RegExp(`style="--strand:${strand.color}"`));
  });

  it('every strand shape is one of the brand shapes the stylesheet draws', () => {
    const css = readFileSync(path.join(app, 'css/style.css'), 'utf8');
    for (const strand of strands) assert.ok(SHAPES.includes(strand.shape), strand.id);
    for (const shape of SHAPES) {
      assert.ok(css.includes(`.res-media[data-shape="${shape}"]`), shape);
      assert.ok(existsSync(path.join(app, `assets/brand/shape-${shape}.svg`)), shape);
    }
  });

  it('a colour that is not a hex colour is never written into the style attribute', () => {
    const html = resourceCardMarkup({ name: 'x', link: null, strands: ['evil'] }, { strands: [{ id: 'evil', shape: 'coral', color: 'red;background:url(x)' }] });
    assert.ok(!html.includes('style='));
  });

  it('labels every resource type with a short name', () => {
    for (const type of new Set(resources.map((r) => r.type).filter(Boolean))) {
      const label = typeLabel(type);
      assert.ok(label && !label.includes('/'), `${type} -> ${label}`);
    }
    assert.equal(typeLabel('Deliverable / Report'), 'Deliverable');
    assert.equal(typeLabel('Article/ Post'), 'Article');
    assert.equal(typeLabel('Scientific Publication'), 'Scientific Publication');
    assert.equal(typeLabel(undefined), 'Resource');
  });

  it('a picture that fails to load turns the card into the themed card', () => {
    const media = { dataset: { type: 'Article' }, innerHTML: '<img>' };
    const classes = new Set(['is-stock']);
    const card = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) } };
    const img = { closest: (sel) => (sel === '.res-media' ? media : card) };
    useThemedCard(img);
    assert.match(media.innerHTML, /res-theme-type">Article</);
    assert.ok(!media.innerHTML.includes('<img'));
    assert.ok(classes.has('is-themed'));
    assert.ok(!classes.has('is-stock'));
  });

  it('is calm: motion only without reduced-motion, none in print', () => {
    const css = readFileSync(path.join(app, 'css/style.css'), 'utf8');
    assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{[^@]*?\.res-theme-shape \{\s*transition: transform 2\.4s/);
    assert.match(css, /@media print \{\s*\.res-grid[\s\S]*?\.res-media,[\s\S]*?display: none !important/);
  });
});

describe('card markup', () => {
  const linked = resources.find((r) => r.link && images[r.link]);

  it('the whole card is one link with a visible label, opening in a new tab safely', () => {
    const html = resourceCardMarkup(linked, { images, strands });
    assert.match(html, /^<a class="res-card" href="/);
    assert.match(html, /target="_blank" rel="noopener noreferrer"/);
    assert.match(html, /Open resource/);
    assert.equal((html.match(/<a /g) || []).length, 1, 'no nested links');
    assert.ok(html.endsWith('</a>'));
  });

  it('the picture is local, lazy, and has no strand fallback', () => {
    const html = resourceCardMarkup(linked, { images, strands });
    assert.match(html, new RegExp(`<img class="res-img" src="${images[linked.link].file}" alt="" loading="lazy"`));
    assert.ok(!html.includes('is-themed'));
    assert.ok(!html.includes('res-theme'));
    assert.ok(!/https?:\/\/[^"]*\.(webp|jpe?g|png)/.test(html.replace(linked.link, '')), 'no hotlinked picture');
  });

  it('escapes text', () => {
    const html = resourceCardMarkup({ name: '<b>x</b> & "y"', description: '<i>', link: 'https://example.org/?a=1&b="2"', strands: [], type: '<u>' }, {});
    assert.ok(!html.includes('<b>x'));
    assert.ok(!html.includes('<i>'));
    assert.ok(!html.includes('<u>'));
    assert.match(html, /&lt;b&gt;x&lt;\/b&gt; &amp; &quot;y&quot;/);
  });

  it('a resource without a link is a static themed card with its status, never a link', () => {
    const html = resourceCardMarkup({ name: 'Soon', description: 'd', link: null, strands: ['learning'], type: 'Deliverable / Report' }, { images, strands, status: 'Coming soon' });
    assert.match(html, /^<div class="res-card is-static is-themed"/);
    assert.ok(!html.includes('href='));
    assert.ok(!html.includes('<img'));
    assert.match(html, /res-theme-type">Deliverable</);
    assert.match(html, /Coming soon/);
    assert.ok(!html.includes('Open resource'));
  });

  it('every resource gets a card that is either a local picture or the themed card', () => {
    for (const r of resources) {
      const html = resourceCardMarkup(r, { images, strands });
      assert.ok(html.includes('<img class="res-img" src="media/resources/') !== html.includes('res-theme'), r.id);
    }
  });
});

describe('safeHref: only an http(s) address is a link', () => {
  it('keeps http and https, trimmed', () => {
    assert.equal(safeHref('https://example.org/a'), 'https://example.org/a');
    assert.equal(safeHref('http://example.org/a?b=1&c="2"'), 'http://example.org/a?b=1&c="2"');
    assert.equal(safeHref('HTTPS://example.org/'), 'HTTPS://example.org/', 'the scheme is case-insensitive');
    assert.equal(safeHref('  https://example.org/a \n'), 'https://example.org/a');
  });

  it('refuses every other scheme, a bare path and anything that is not a string', () => {
    for (const link of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      'mailto:you@example.org',
      '//example.org/a',
      'example.org/a',
      '',
      '   ',
      null,
      undefined,
      42,
      {},
    ]) {
      assert.equal(safeHref(link), '', String(link));
    }
  });
});

describe('a card is only clickable over a real web address', () => {
  const card = (link) => resourceCardMarkup({ id: 'x', name: 'N', description: 'd', link, strands: [] }, { images, strands });

  for (const link of ['https://example.org/a', 'http://example.org/a']) {
    it(`${link} renders as a link`, () => {
      const html = card(link);
      assert.match(html, new RegExp(`^<a class="res-card[^"]*" href="${link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" target="_blank" rel="noopener noreferrer">`));
      assert.match(html, /Open resource/);
      assert.ok(!html.includes('is-static'));
    });
  }

  for (const link of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '',
    '   ',
    null,
    undefined,
  ]) {
    it(`${JSON.stringify(link)} renders as a static card, never a link`, () => {
      const html = card(link);
      assert.match(html, /^<div class="res-card is-static/);
      assert.ok(!html.includes('href='), html.slice(0, 120));
      assert.ok(!html.includes('Open resource'), html.slice(0, 120));
      assert.ok(!html.includes('<a '), html.slice(0, 120));
      assert.ok(html.endsWith('</div>'));
    });
  }

  it('the shipped library has no resource whose link is not a web address', () => {
    for (const r of resources) {
      if (r.link == null) continue;
      assert.ok(safeHref(r.link), `${r.id}: ${r.link}`);
    }
  });
});

describe('stock photos (data/stock-images.json, media/stock/)', () => {
  const stock = read('stock-images.json');

  it('every pooled photo is a local 800x533 WebP with alt text and a source page, for a known strand', () => {
    const ids = new Set(strands.map((s) => s.id));
    for (const [strand, entries] of Object.entries(stock)) {
      assert.ok(ids.has(strand), strand);
      assert.ok(entries.length >= 3, strand);
      for (const e of entries) {
        assert.match(e.file, /^media\/stock\/[\w.-]+\.webp$/);
        assert.deepEqual(webpSize(path.join(app, e.file)), { width: 800, height: 533 }, e.file);
        assert.ok(e.alt && /^https:\/\//.test(e.page) && e.author && e.licence, e.file);
      }
    }
  });

  it('rotates per strand, keeps a resource on its photo, and falls back to every photo without a strand', () => {
    setStockPhotos({ a: [{ file: 'media/stock/a-1.webp' }, { file: 'media/stock/a-2.webp' }], b: [{ file: 'bad.png' }] });
    assert.equal(stockFor({ id: 'x1', strands: ['a'] }).src, 'media/stock/a-1.webp');
    assert.equal(stockFor({ id: 'x2', strands: ['a'] }).src, 'media/stock/a-2.webp');
    assert.equal(stockFor({ id: 'x1', strands: ['a'] }).src, 'media/stock/a-1.webp');
    assert.equal(stockFor({ id: 'x3', strands: ['b', 'a'] }).src, 'media/stock/a-1.webp');
    assert.equal(stockFor({ id: 'x4', strands: [] }).src, 'media/stock/a-1.webp');
    setStockPhotos(null);
    assert.equal(stockFor({ id: 'x5', strands: ['a'] }), null);
  });

  it('a card without a picture of its own shows a stock photo with its type; without a pool, the themed card', () => {
    const bare = resources.find((r) => !pictureFor(r, images) && (r.strands || []).length);
    setStockPhotos(stock);
    const html = resourceCardMarkup(bare, { images, strands });
    assert.match(html, /class="res-card[^"]* is-stock"/);
    assert.match(html, /<img class="res-img" src="media\/stock\//);
    assert.match(html, /res-stock-type">/);
    assert.ok(!html.includes('res-theme'));
    setStockPhotos({});
    assert.match(resourceCardMarkup(bare, { images, strands }), /is-themed/);
  });
});
