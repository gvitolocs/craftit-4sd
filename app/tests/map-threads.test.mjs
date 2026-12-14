/**
 * The threads between places (app/js/map/threads.js) against app/data/ecosystems.json.
 *
 * The Legislation chip is expected to sew visible threads on the map, and a path with no length draws nothing however
 * it is animated — so the check is the one the page needs: the strand has threads, and each thread's path is long.
 *
 * The points come from the same pair the page cuts its paths from: project() of the entry's own lat and lon.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { threadsFor, threadPath, threadLength } from '../js/map/threads.js';
import { project } from '../js/map/project.js';

const here = path.dirname(fileURLToPath(import.meta.url));

let ecosystems;
try {
  ecosystems = JSON.parse(await readFile(path.join(here, '../data/ecosystems.json'), 'utf8'));
} catch (err) {
  if (err.code === 'ENOENT') throw Error('app/data/ecosystems.json is not written yet');
  throw err;
}

/** An entry by its id. */
const entryFor = (id) => ecosystems.find((e) => e.id === id) || null;

/** Where a place sits on the map, in the 1000 x 800 box the threads are drawn in; null when it has no coordinate. */
const pointOf = (id) => {
  const entry = entryFor(id);
  return entry && typeof entry.lat === 'number' && typeof entry.lon === 'number'
    ? project(entry.lon, entry.lat)
    : null;
};

/**
 * The strand's threads as the page sews them: the record, the "d" it is given and its length. threadLength is the
 * chord times 1.1, and the curve is never shorter than its chord, so a length above zero is a path with something to
 * draw.
 */
function sewn(strand) {
  return threadsFor(ecosystems, strand).map((thread) => {
    const from = pointOf(thread.from);
    const to = pointOf(thread.to);
    return { thread, d: threadPath(from, to), length: threadLength(from, to) };
  });
}

const LEGISLATION = sewn('legislation');

test('legislation: threadsFor returns at least one thread', () => {
  assert.ok(Array.isArray(LEGISLATION), 'threadsFor returns an array');
  assert.ok(LEGISLATION.length >= 1, `legislation holds ${LEGISLATION.length} threads, at least one`);
});

test('legislation: every thread runs between two places that have a point on the map', () => {
  for (const { thread } of LEGISLATION) {
    const name = `${thread.from} -> ${thread.to}`;
    assert.notEqual(thread.from, thread.to, `${name}: a place threads to another place, not to itself`);
    assert.ok(pointOf(thread.from), `${name}: ${thread.from} has a coordinate`);
    assert.ok(pointOf(thread.to), `${name}: ${thread.to} has a coordinate`);
  }
});

test("legislation: every thread's path has a length greater than zero", () => {
  for (const { thread, d, length } of LEGISLATION) {
    const name = `${thread.from} -> ${thread.to}`;
    assert.equal(typeof d, 'string', `${name}: the path is a "d" string`);
    assert.match(d, /^M-?[\d.]+ -?[\d.]+Q-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+$/, `${name}: the path is a curve from one place to the other`);
    assert.ok(Number.isFinite(length), `${name}: the length is a number, not ${length}`);
    assert.ok(length > 0, `${name}: the path is ${length} long, so it is not a zero-length thread`);
  }
});
