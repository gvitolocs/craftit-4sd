/**
 * Naming the tie under "Build on" (FB-3): which strands are reported as tied,
 * and the one sentence the results screen shows about them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { focusStrands } from '../js/recommend.js';
import { tieNote } from '../js/journey/report.js';

const STRANDS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'].map((id) => ({ id }));

/* ------------------------------------------------------------------ */
/* focusStrands().tied                                                  */
/* ------------------------------------------------------------------ */

test('tied is empty when nothing shares the build-on score', () => {
  const scores = { learning: 40, business: 80, legislation: 10, digital: 55, heritage: 25, ethics: 60 };
  assert.deepEqual(focusStrands(scores, STRANDS).tied, []);
});

test('tied names the one other strand on the top score', () => {
  const scores = { learning: 40, business: 83, legislation: 20, digital: 55, heritage: 25, ethics: 83 };
  const out = focusStrands(scores, STRANDS);
  assert.equal(out.buildOn, 'business');
  assert.deepEqual(out.tied, ['ethics']);
  assert.deepEqual(out.exploreNext, ['legislation', 'heritage']);
  assert.equal(out.evenly, false);
});

test('tied names the other two of a three-way tie at the top, in stop order (the pilot example)', () => {
  // Business, Regulation and Ethics all scored 83; only Business is shown to build on.
  const scores = { learning: 40, business: 83, legislation: 83, digital: 25, heritage: 17, ethics: 83 };
  const out = focusStrands(scores, STRANDS);
  assert.equal(out.buildOn, 'business');
  assert.deepEqual(out.tied, ['legislation', 'ethics']);
  assert.deepEqual(out.exploreNext, ['heritage', 'digital']);
  assert.equal(out.evenly, false);
});

test('tied holds every other assessed strand when all are equal', () => {
  const flat = Object.fromEntries(STRANDS.map((s) => [s.id, 67]));
  const out = focusStrands(flat, STRANDS);
  assert.equal(out.buildOn, 'learning');
  assert.deepEqual(out.tied, ['business', 'legislation', 'digital', 'heritage', 'ethics']);
  assert.deepEqual(
    out.tied,
    STRANDS.map((s) => s.id).filter((id) => id !== out.buildOn),
    'tied is in display order',
  );
});

test('a tie only among the lower strands leaves tied empty', () => {
  const scores = { learning: 90, business: 30, legislation: 30, digital: 10, heritage: null, ethics: null };
  const out = focusStrands(scores, STRANDS);
  assert.equal(out.buildOn, 'learning');
  assert.deepEqual(out.exploreNext, ['digital', 'business']);
  assert.deepEqual(out.tied, []);
});

test('an unassessed strand is never listed as tied, not even at the top score', () => {
  const scores = { learning: null, business: 80, legislation: null, digital: null, heritage: null, ethics: null };
  assert.deepEqual(focusStrands(scores, STRANDS).tied, []);
  const mixed = { learning: null, business: 80, legislation: null, digital: 80, heritage: null, ethics: null };
  assert.deepEqual(focusStrands(mixed, STRANDS).tied, ['digital']);
});

test('tied is empty when nothing was assessed', () => {
  const none = Object.fromEntries(STRANDS.map((s) => [s.id, null]));
  const out = focusStrands(none, STRANDS);
  assert.equal(out.buildOn, null);
  assert.deepEqual(out.tied, []);
});

/* ------------------------------------------------------------------ */
/* The sentence                                                         */
/* ------------------------------------------------------------------ */

test('one other area is named', () => {
  assert.equal(tieNote(83, ['Regulation']), 'Tied with Regulation at 83. The first in stop order is shown.');
});

test('two other areas are named', () => {
  assert.equal(
    tieNote(83, ['Regulation', 'Ethics']),
    'Tied with Regulation and Ethics at 83. The first in stop order is shown.',
  );
});

test('three or more other areas are counted', () => {
  assert.equal(tieNote(33, ['a', 'b', 'c']), 'Tied with 3 other areas at 33. The first in stop order is shown.');
  assert.equal(
    tieNote(67, ['a', 'b', 'c', 'd', 'e']),
    'Tied with 5 other areas at 67. The first in stop order is shown.',
  );
});

test('nothing tied says nothing', () => {
  assert.equal(tieNote(67, []), null);
  assert.equal(tieNote(67, null), null);
  assert.equal(tieNote(67, undefined), null);
});

/* ------------------------------------------------------------------ */
/* The picks did not move                                               */
/* ------------------------------------------------------------------ */

/** focusStrands exactly as it was before `tied` was added, kept here as the oracle. */
function focusStrandsBefore(scores, strands) {
  const assessed = strands
    .map((s, i) => ({ id: s.id, score: scores[s.id], i }))
    .filter((s) => typeof s.score === 'number');
  if (assessed.length === 0) return { buildOn: null, exploreNext: [], evenly: false };

  const high = [...assessed].sort((a, b) => b.score - a.score || a.i - b.i)[0];
  const exploreNext = assessed
    .filter((s) => s.id !== high.id && s.score !== high.score)
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .slice(0, 2)
    .map((s) => s.id);
  return { buildOn: high.id, exploreNext, evenly: assessed.length > 1 && exploreNext.length === 0 };
}

/** Deterministic pseudo-random scores, few enough values that ties happen often. */
function scoreMaps(count) {
  let seed = 20261129;
  const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const maps = [];
  for (let k = 0; k < count; k++) {
    const map = {};
    for (const s of STRANDS) {
      const r = next();
      map[s.id] = r < 0.15 ? null : Math.round(next() * 4) * 25;
    }
    maps.push(map);
  }
  return maps;
}

test('buildOn, exploreNext and evenly are what they were before, on random score maps', () => {
  for (const scores of scoreMaps(400)) {
    const now = focusStrands(scores, STRANDS);
    const before = focusStrandsBefore(scores, STRANDS);
    assert.deepEqual(
      { buildOn: now.buildOn, exploreNext: now.exploreNext, evenly: now.evenly },
      before,
      JSON.stringify(scores),
    );
  }
});

test('tied is exactly the other assessed strands on the build-on score, in display order', () => {
  for (const scores of scoreMaps(400)) {
    const out = focusStrands(scores, STRANDS);
    const top = out.buildOn === null ? null : scores[out.buildOn];
    const want = out.buildOn === null ? [] : STRANDS.map((s) => s.id).filter((id) => id !== out.buildOn && scores[id] === top);
    assert.deepEqual(out.tied, want, JSON.stringify(scores));
  }
});
