/**
 * Contract between app/data/resource-vectors.json and the data files it is generated from.
 *
 *   node --test app/tests/resource-vectors.test.mjs
 *
 * A stale resource-vectors.json (its recorded hashes no longer match resources.json,
 * strands.json or journey.json) fails with a message saying to rerun the generator.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataPath = (name) => path.join(here, '../data', name);
const readData = (name) => readFile(dataPath(name));
const load = async (name) => JSON.parse(await readData(name));

const RERUN =
  'rerun the generator: cargo run --release --manifest-path tools/resource-embeddings/Cargo.toml';

const vectors = await load('resource-vectors.json');
const resources = await load('resources.json');
const strands = await load('strands.json');
const journey = await load('journey.json');

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

test('header records the generator, the query wording and the dimensions', () => {
  assert.equal(vectors.dims, 256, 'dims');
  assert.match(vectors.generator, /^tools\/resource-embeddings \d+\.\d+\.\d+$/, 'generator version');
  assert.equal(
    vectors.queryText,
    '{strand name}: {topic}. {prompt} Goal: {top option label}',
    'queryText records the query wording',
  );
});

test('hashes match the data files (a stale file fails)', async () => {
  const files = [
    ['resourcesSha256', 'resources.json'],
    ['strandsSha256', 'strands.json'],
    ['bankSha256', 'journey.json'],
  ];
  for (const [field, file] of files) {
    const actual = sha256(await readData(file));
    assert.equal(
      vectors[field],
      actual,
      `${field} is ${vectors[field]}, but ${file} hashes to ${actual}; ${RERUN}`,
    );
  }
});

test('every resource id has a vector', () => {
  for (const r of resources) {
    assert.ok(vectors.resources[r.id], `missing vector for resource ${r.id}`);
  }
  assert.equal(
    Object.keys(vectors.resources).length,
    resources.length,
    'resources map has extra or missing keys',
  );
});

test('every scenario with a strand has a query keyed by the scenario id', () => {
  const strandScenarios = journey.scenarios.filter((s) => s.strand);
  assert.ok(strandScenarios.length > 0, 'journey has strand scenarios');
  for (const s of strandScenarios) {
    assert.ok(vectors.queries[s.id], `missing query for scenario ${s.id}`);
  }
  const keys = Object.keys(vectors.queries);
  assert.ok(keys.every((k) => !k.includes('/')), `queries are keyed by scenario id, not option: ${keys}`);
  assert.equal(keys.length, strandScenarios.length, 'queries map has extra or missing keys');
  // the strand name of each scenario is in strands.json
  const strandIds = new Set(strands.map((s) => s.id));
  for (const s of strandScenarios) assert.ok(strandIds.has(s.strand), `scenario ${s.id}: unknown strand ${s.strand}`);
});

test('each vector decodes to 256 values with L2 norm within 0.02 of 1', () => {
  const check = (b64, key) => {
    const bytes = Buffer.from(b64, 'base64');
    assert.equal(bytes.length, 256, `${key}: expected 256 bytes, got ${bytes.length}`);
    assert.equal(bytes.toString('base64'), b64, `${key}: not canonical base64`);
    let sum = 0;
    for (const b of bytes) {
      const signed = b >= 128 ? b - 256 : b; // int8 stored as an unsigned byte
      const v = signed / 127;
      sum += v * v;
    }
    const norm = Math.sqrt(sum);
    assert.ok(Math.abs(norm - 1) <= 0.02, `${key}: L2 norm ${norm} is not within 0.02 of 1`);
  };
  for (const [id, b64] of Object.entries(vectors.resources)) check(b64, `resources.${id}`);
  for (const [id, b64] of Object.entries(vectors.queries)) check(b64, `queries.${id}`);
});
