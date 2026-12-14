/**
 * Data contract between strands.json, journey.json, questions.json and resources.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = async (name) => JSON.parse(await readFile(path.join(here, '../data', name), 'utf8'));

const strands = await load('strands.json');
// questions.json is the unshipped original questionnaire, kept as a reference for the partners:
// app/.vercelignore leaves it out of the deployment. The shipped bank is journey.json.
const questions = await load('questions.json');
const journey = await load('journey.json');
const resources = await load('resources.json');
const strandIds = new Set(strands.map((s) => s.id));

test('strands.json: unique ids and the fields the pages use', () => {
  assert.equal(strandIds.size, strands.length, 'unique strand ids');
  for (const s of strands) {
    for (const key of ['id', 'name', 'short', 'color', 'shape']) {
      assert.ok(typeof s[key] === 'string' && s[key].length > 0, `${s.id}.${key} non-empty`);
    }
    assert.match(s.color, /^#[0-9a-f]{6}$/i, `${s.id}.color is a hex colour`);
    assert.equal(typeof s.inQuestionnaire, 'boolean', `${s.id}.inQuestionnaire is boolean`);
    if (s.inQuestionnaire) assert.ok(s.prompt && s.prompt.endsWith('?'), `${s.id}.prompt is a question`);
  }
});

test('every strand in the questionnaire has exactly 5 questions', () => {
  for (const s of strands.filter((x) => x.inQuestionnaire)) {
    const n = questions.questions.filter((q) => q.strand === s.id).length;
    assert.equal(n, 5, `${s.id} has ${n} questions`);
  }
});

test("every question's strand exists, ids are unique and text is non-empty", () => {
  const seen = new Set();
  for (const q of questions.questions) {
    assert.ok(strandIds.has(q.strand), `question ${q.id}: strand ${q.strand} exists`);
    assert.ok(!seen.has(q.id), `question id ${q.id} is unique`);
    seen.add(q.id);
    assert.ok(typeof q.text === 'string' && q.text.trim().length > 0, `question ${q.id} has text`);
  }
});

test('scale: 5 numeric options 1..5 plus one null option', () => {
  const values = questions.scale.map((o) => o.value);
  assert.equal(values.length, 6);
  assert.deepEqual(values.filter((v) => v !== null), [1, 2, 3, 4, 5]);
  assert.equal(values.filter((v) => v === null).length, 1);
  for (const o of questions.scale) assert.ok(o.label && o.label.length > 0, 'scale label non-empty');
});

test('every resource strand id exists in strands.json', () => {
  for (const r of resources) {
    assert.ok(Array.isArray(r.strands), `${r.id}: strands is an array`);
    for (const s of r.strands) assert.ok(strandIds.has(s), `${r.id}: strand ${s} exists`);
  }
});

test('resource stage values are early | developing | advanced | null', () => {
  const valid = new Set(['early', 'developing', 'advanced', null]);
  for (const r of resources) assert.ok(valid.has(r.stage), `${r.id}: stage ${r.stage}`);
});

test('resources: ids, names, impact and links are well formed', () => {
  const validImpacts = new Set(['participant', 'system']);
  const seen = new Set();
  for (const r of resources) {
    assert.ok(r.id && !seen.has(r.id), `unique id ${r.id}`);
    seen.add(r.id);
    assert.ok(typeof r.name === 'string' && r.name.length > 0, `${r.id}: name non-empty`);
    assert.ok(Array.isArray(r.impact), `${r.id}: impact is an array`);
    for (const imp of r.impact) assert.ok(validImpacts.has(imp), `${r.id}: impact ${imp}`);
    assert.ok(r.link === null || typeof r.link === 'string', `${r.id}: link is string or null`);
    if (r.link) assert.ok(r.link.startsWith('http'), `${r.id}: link starts with http`);
  }
});

test('media/manifest.json (optional): every path points at a file', async () => {
  const { access } = await import('node:fs/promises');
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(here, '../media/manifest.json'), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return; // no media: the app falls back to SVG motion only
    throw err;
  }
  const paths = [];
  const collect = (v) => {
    if (typeof v === 'string' && !/^https?:/i.test(v) && /\.(avif|webp|jpe?g|png|webm|mp4)$/i.test(v)) paths.push(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect(manifest);
  assert.ok(paths.length > 0, 'manifest lists files');
  for (const p of paths) await access(path.join(here, '../media', p));
  for (const id of Object.keys(manifest.strands || {})) assert.ok(strandIds.has(id), `media strand ${id} exists`);
});

test('strands.json: emph words occur in the prompt, at most 2', () => {
  for (const s of strands.filter((x) => x.emph)) {
    assert.ok(Array.isArray(s.emph) && s.emph.length <= 2, `${s.id}.emph has at most 2 entries`);
    for (const w of s.emph) assert.ok(s.prompt.toLowerCase().includes(w.toLowerCase()), `${s.id}: "${w}" is in the prompt`);
  }
});

/* The shipped bank: app/data/journey.json, the file every page and the CSV are built on. */

test('journey.json: the bank says which version it is', () => {
  assert.ok(typeof journey.version === 'string' && journey.version.trim().length > 0, 'version is non-empty');
});

test('journey.json: the stops are the six strands, in strands.json order', () => {
  // The rail, the radar and the report label a stop by its position (LABELS[index] beside the
  // strands array), so the two orders have to be the same list.
  assert.equal(journey.stops.length, 6, 'six stops');
  assert.deepEqual(journey.stops, strands.map((s) => s.id), 'the stops are the strands, in order');
});

test('journey.json: the 30 AU statements are unique and each sits on a real strand', () => {
  assert.equal(journey.auItems.length, 30, 'the AU survey has 30 statements (the CSV keeps one column each)');
  const ids = new Set(journey.auItems.map((item) => item.id));
  assert.equal(ids.size, 30, 'statement ids are unique');
  for (const item of journey.auItems) {
    assert.ok(typeof item.id === 'string' && item.id.length > 0, 'statement id non-empty');
    assert.ok(typeof item.text === 'string' && item.text.trim().length > 0, `${item.id}: statement text non-empty`);
    assert.ok(strandIds.has(item.strand), `${item.id}: strand ${item.strand} exists in strands.json`);
  }
});

test('journey.json: every scenario strand exists in strands.json', () => {
  assert.ok(journey.scenarios.length > 0, 'the bank has scenarios');
  const seen = new Set();
  for (const s of journey.scenarios) {
    assert.ok(s.id && !seen.has(s.id), `scenario id ${s.id} is unique`);
    seen.add(s.id);
    // A context question (the seat, the scope) belongs to no area: its strand is null.
    if (s.strand == null) continue;
    assert.ok(strandIds.has(s.strand), `scenario ${s.id}: strand ${s.strand} exists in strands.json`);
  }
});
