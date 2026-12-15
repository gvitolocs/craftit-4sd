/**
 * The playbook data file: five strands and no sixth, every item on a page of the
 * PDF, every resource id resolved, and nothing pointing at the self-assessment
 * tool or at the map of replication. The last tests read the bench and the page
 * around it: a station per strand with a chapter title, a step and its cases, a
 * credit and an intrinsic size on every photograph, the EU emblem in a footer the
 * slide-in cannot hide, and a print after stations 1, 2, 4 and 5.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = async (name) => JSON.parse(await readFile(path.join(here, name), 'utf8'));

const data = await load('../data/playbook.json');
const strands = await load('../data/strands.json');
const resources = await load('../data/resources.json');
const libraryIds = new Set(resources.map((r) => r.id));

const CHAPTERS = [
  [3, 'New Business Models for Circularity and Sufficiency'],
  [4, 'Green legislation as innovation catalyst'],
  [5, 'Open Platforms for Collaborative Innovation and Data-Driven Services'],
  [6, 'Learning communities as inclusive structures for capacity building and skills integration'],
  [7, 'Heritage and Innovation as Continuity'],
];

const TREATMENTS = {
  1: 'svg', 2: 'svg', 3: 'svg', 4: 'svg', 5: 'decide', 6: 'svg', 7: 'svg',
  8: 'quote', 9: 'svg', 10: 'none', 11: 'svg', 12: 'svg', 13: 'svg', 14: 'none',
};

/**
 * The report's own words, kept verbatim. Chapter 9 names the self-assessment tool
 * as one part of the pathway (p. 80) and the Meta-Ecosystem's benefits name it
 * again (p. 81); those two sentences are the report, not a link to it. Anything
 * else in the data that names it is a call to action and fails here.
 */
const REPORT_OWN_WORDS = new Set([
  'self-assessment tool',
  "access to the craft-it4sd replication pathway and resources: participating ecosystems are invited to engage with the self-assessment tool, the interactive playbook, and the digital resource platform, supporting each ecosystem in identifying its own starting point, exploring relevant strands of the methodology, and adapting the project's learnings to its local reality.",
]);

const stringsOf = (value, at = '') => {
  if (typeof value === 'string') return [[at, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => stringsOf(v, `${at}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => stringsOf(v, at ? `${at}.${k}` : k));
  }
  return [];
};

test("five strands, in the report's chapter order, and no sixth", () => {
  assert.equal(data.strands.length, 5, 'the report has five strands and the page has five stops');
  data.strands.forEach((strand, i) => {
    const [number, title] = CHAPTERS[i];
    assert.equal(strand.chapter.number, number, `stop ${i + 1} is chapter ${number}`);
    assert.equal(strand.chapter.title, title, `stop ${i + 1} carries the report's own chapter name`);
    const [from, to] = strand.chapter.pages;
    assert.ok(Number.isInteger(from) && Number.isInteger(to) && from < to, `stop ${i + 1} page range`);
  });
});

test("each strand names the resource library's area for it, and none is the sixth area", () => {
  const ids = data.strands.map((s) => s.toolArea.id);
  assert.deepEqual(ids, ['business', 'legislation', 'digital', 'learning', 'heritage']);
  assert.ok(!ids.includes('ethics'), 'the sixth area is not a chapter of this report');
  for (const strand of data.strands) {
    const area = strands.find((s) => s.id === strand.toolArea.id);
    assert.ok(area, `${strand.toolArea.id} is an area of the tool`);
    assert.equal(strand.toolArea.name, area.short, `${strand.toolArea.id} is named as the library names it`);
  }
});

test('every item and every figure carries an integer page', () => {
  const missing = [];
  const check = (label, item) => {
    if (!Number.isInteger(item.page)) missing.push(`${label} (page ${JSON.stringify(item.page)})`);
  };
  const panels = ['why', 'cases', 'transfers', 'replicate', 'resources', 'figures'];
  data.strands.forEach((strand, i) => {
    for (const panel of panels) {
      assert.ok(Array.isArray(strand[panel]), `stop ${i + 1} has ${panel}`);
      strand[panel].forEach((item, n) => check(`stop ${i + 1}.${panel}[${n}]`, item));
    }
  });
  check('pathway.intro', data.pathway.intro);
  data.pathway.steps.forEach((step, n) => check(`pathway.steps[${n}]`, step));
  data.pathway.metaEcosystem.benefits.forEach((benefit, n) => check(`benefits[${n}]`, benefit));
  data.factors.dimensions.forEach((dimension, n) => {
    check(`factors.dimensions[${n}]`, dimension);
    dimension.cards.forEach((card, k) => check(`factors.dimensions[${n}].cards[${k}]`, card));
  });
  assert.deepEqual(missing, [], `every item is traceable to a page: ${missing.join('; ')}`);
});

test('every resourceId exists in the resource library, and no row is dropped', () => {
  let linked = 0;
  let unlinked = 0;
  data.strands.forEach((strand, i) => {
    for (const row of strand.resources) {
      assert.ok(typeof row.title === 'string' && row.title.length > 0, `stop ${i + 1} row has a title`);
      assert.ok(row.type === null || (typeof row.type === 'string' && row.type.length > 0));
      if (row.resourceId === null) {
        unlinked += 1;
      } else {
        linked += 1;
        assert.ok(libraryIds.has(row.resourceId), `${row.resourceId} is in app/data/resources.json`);
      }
    }
  });
  assert.ok(linked > 0, 'the rows the report links are linked');
  assert.ok(unlinked > 0, 'the rows with no match in the library are kept, not dropped');
});

test('four factor dimensions and 24 trade-off cards, six rows to each table', () => {
  const dimensions = data.factors.dimensions;
  assert.equal(dimensions.length, 4);
  assert.deepEqual(dimensions.map((d) => d.id), ['technological', 'commercial', 'ecological', 'societal']);
  assert.equal(dimensions.reduce((n, d) => n + d.cards.length, 0), 24, 'Tables 9-12, six rows each');
  for (const dimension of dimensions) {
    assert.equal(dimension.cards.length, 6, `${dimension.id} has six cards`);
    assert.ok(dimension.framing.length > 0, `${dimension.id} opens with the chapter's own framing`);
    const tables = new Set(dimension.cards.map((c) => c.table));
    assert.equal(tables.size, 1, `${dimension.id} comes from one table`);
    for (const card of dimension.cards) {
      assert.match(card.table, /^Table (9|10|11|12)$/);
      assert.ok(card.factor.length > 0, `${dimension.id}: the factor is named`);
      assert.ok(card.opportunity.length > 0, `${card.factor}: the opportunity half`);
      assert.ok(card.risk.length > 0, `${card.factor}: the risk half`);
    }
  }
});

test('figures 1 to 14, each with the treatment the design fixes', () => {
  const figures = data.strands.flatMap((s) => s.figures);
  assert.deepEqual(
    figures.map((f) => f.id).sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    'every figure of the report is listed once',
  );
  for (const figure of figures) {
    assert.equal(figure.treatment, TREATMENTS[figure.id], `figure ${figure.id} treatment`);
    assert.ok(figure.caption.length > 0, `figure ${figure.id} keeps its printed caption`);
  }
});

test('chapter 9 ends the page: the pathway and the Meta-Ecosystem, nothing added', () => {
  assert.ok(data.pathway.intro.text.length > 0);
  assert.equal(data.pathway.steps.length, 4);
  assert.equal(data.pathway.metaEcosystem.benefits.length, 5);
  assert.ok(data.pathway.metaEcosystem.seal.length > 0);
  assert.ok(data.pathway.metaEcosystem.exhibition.length > 0);
});

test('nothing in the data links to the self-assessment tool', () => {
  assert.equal(data.meta.map.url, null, 'the map is not published');
  assert.equal(data.pathway.metaEcosystem.map, null, 'the map is not linked from the playbook');
  for (const step of data.pathway.steps) {
    assert.equal(step.href, null, `${step.name} leads nowhere`);
  }
});

test('no string in the data points at the assessment or at the map', () => {
  const hits = [];
  for (const [at, value] of stringsOf(data)) {
    const low = value.toLowerCase();
    if (low.includes('/index.html')) hits.push(`${at}: a link into the app`);
    if (low.includes('map-of-replication') && !at.includes('metaEcosystem.map')) {
      hits.push(`${at}: a link to the map`);
    }
    if (low.includes('self-assessment') && !REPORT_OWN_WORDS.has(low)) {
      hits.push(`${at}: ${value.slice(0, 60)}`);
    }
  }
  assert.deepEqual(hits, [], `no panel, link or call to action to the assessment or the map: ${hits.join('; ')}`);
});

/** The words one step keeps: a string as it is, an object by the field it keeps its words in. */
const stepText = (step) =>
  (typeof step === 'object' && step !== null ? String(step.text ?? step.title ?? '') : String(step ?? '')).trim();

test('the bench: five stations, each with a chapter title, a step and its cases', () => {
  assert.equal(data.strands.length, 5, 'the bench has one station per strand and no sixth');
  data.strands.forEach((strand, i) => {
    const label = `station ${i + 1}`;
    const title = String(strand.chapter?.title ?? '').trim();
    assert.ok(title, `${label} has a chapter title`);
    /* The data holds no `steps` field on a strand: the steps of a station are what it says of
       how to replicate. A `steps` field, once the data carries one, is read instead. */
    const steps = strand.steps ?? strand.replicate ?? [];
    const texts = (Array.isArray(steps) ? steps : [steps]).map(stepText).filter(Boolean);
    assert.ok(texts.length >= 1, `${label} carries at least one step text`);
    assert.ok(Array.isArray(strand.cases), `${label} has a cases array`);
    assert.ok(strand.cases.length >= 1, `${label} has cases to tag`);
  });
});

test('every photograph in playbook-photos.json names a credit', async () => {
  const photos = await load('../data/playbook-photos.json');
  const entries = Object.entries(photos).flatMap(([key, value]) =>
    Array.isArray(value) ? value.map((v, n) => [`${key}[${n}]`, v]) : [[key, value]],
  );
  assert.ok(entries.length > 0, 'the photo file holds nothing');
  const bare = entries
    .filter(([, photo]) => !String(photo?.credit ?? '').trim())
    .map(([key]) => key);
  assert.deepEqual(
    bare,
    [],
    `these photographs name no credit, or CRAFT-IT4SD where none is known: ${bare.join(', ')}`,
  );
});

test('every photograph in playbook-photos.json is on disk, and no two stops share one', async () => {
  const photos = await load('../data/playbook-photos.json');
  const appRoot = path.resolve(here, '..');
  const entries = Object.entries(photos);
  assert.equal(entries.length, 5, 'the opener and stops 1-4');
  const missing = [];
  const heads = entries.map(([key, photo]) => {
    assert.ok(typeof photo.file === 'string' && photo.file.length > 0, `${key} names a file`);
    return photo.file;
  });
  for (const [key, photo] of entries) {
    const srcset = String(photo.srcset ?? '')
      .split(',')
      .map((part) => part.trim().split(/\s+/)[0])
      .filter(Boolean);
    for (const ref of [photo.file, ...srcset].filter(Boolean)) {
      const full = path.resolve(appRoot, String(ref));
      assert.ok(full.startsWith(appRoot + path.sep), `${key} stays inside app/: ${ref}`);
      try {
        await access(full);
      } catch {
        missing.push(`${key}: ${ref}`);
      }
    }
  }
  assert.deepEqual(missing, [], `every photograph the page may show is on disk: ${missing.join('; ')}`);
  assert.equal(new Set(heads).size, 5, 'each of the five entries shows its own photograph');
});

/** A polaroid that loads without its intrinsic size moves the page under the reader as it arrives. */
test('every photograph in playbook-photos.json carries a positive integer width and height', async () => {
  const photos = await load('../data/playbook-photos.json');
  const sized = (photo) =>
    Number.isInteger(photo?.width) && photo.width > 0 && Number.isInteger(photo?.height) && photo.height > 0;
  const bare = Object.entries(photos)
    .filter(([, photo]) => !sized(photo))
    .map(([key]) => key);
  assert.deepEqual(bare, [], `these photographs hold no intrinsic size, so they shift the page: ${bare.join(', ')}`);
});

test('the footer shows the EU emblem, and the slide-in cannot leave it invisible', async () => {
  const html = await readFile(path.join(here, '../playbook.html'), 'utf8');
  assert.match(html, /eu-funded\.webp/, 'the page carries the EU funding emblem');
  const foot = html
    .match(/<[a-z][^>]*>/gi)
    .find((tag) => /\bclass="[^"]*\bb-foot\b/.test(tag));
  assert.ok(foot, 'playbook.html has a footer of class .b-foot');
  /* The slide-in starts an item hidden and waits for data-slide; a footer left out of that group, or one
     that carries data-slide with nothing to release it, stays hidden for the whole page. */
  assert.doesNotMatch(foot, /data-slide(?![-\w])/, 'the .b-foot itself is not an animated item');
});

test('render.js lays a print after stations 1, 2, 4 and 5', async () => {
  const source = await readFile(path.join(here, '../js/playbook-b/render.js'), 'utf8');
  const declared = source.match(/const PRINTS = \{([^}]+)\};/);
  assert.ok(declared, 'render.js declares the PRINTS map');
  const prints = Object.fromEntries(
    declared[1]
      .split(',')
      .map((pair) => pair.split(':').map((part) => part.trim().replace(/['"]/g, ''))),
  );
  assert.deepEqual(prints, { 1: 'stop-1', 2: 'stop-2', 4: 'stop-3', 5: 'stop-4' });
  const photos = await load('../data/playbook-photos.json');
  for (const key of Object.values(prints)) {
    assert.ok(photos[key], `PRINTS names ${key}, and playbook-photos.json holds it`);
  }
});