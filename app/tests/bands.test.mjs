/**
 * The display bands a score is described with (FB-2). Pure: bandFor is the only
 * thing here that decides a word, and it never decides a resource.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bandFor, BANDS, stageFor, STAGES } from '../js/recommend.js';

test('bandFor borders', () => {
  assert.equal(bandFor(0), 'early');
  assert.equal(bandFor(29), 'early');
  assert.equal(bandFor(30), 'developing');
  assert.equal(bandFor(59), 'developing');
  assert.equal(bandFor(60), 'established');
  assert.equal(bandFor(79), 'established');
  assert.equal(bandFor(80), 'advanced');
  assert.equal(bandFor(100), 'advanced');
});

test('BANDS lists the four bands, low to high', () => {
  assert.deepEqual(BANDS, ['early', 'developing', 'established', 'advanced']);
});

test('every band is a word, and only established is new', () => {
  for (const band of BANDS) assert.equal(typeof band, 'string');
  assert.equal(STAGES.includes('established'), false, 'established never chooses resources');
  assert.deepEqual(STAGES, ['early', 'developing', 'advanced']);
});

test('bandFor equals stageFor for every integer score, except that established sits in the advanced stage', () => {
  for (let score = 0; score <= 100; score++) {
    const band = bandFor(score);
    const stage = stageFor(score);
    assert.equal(band === 'established' ? 'advanced' : band, stage, `${score}: band ${band}, stage ${stage}`);
  }
});

test('established is exactly the scores 60 to 79, and nowhere else', () => {
  const split = [];
  for (let score = 0; score <= 100; score++) {
    if (bandFor(score) !== stageFor(score)) split.push(score);
  }
  assert.deepEqual(split, Array.from({ length: 20 }, (_, i) => 60 + i));
});

test('bandFor returns null exactly where stageFor does', () => {
  assert.equal(stageFor(null), null);
  assert.equal(stageFor(undefined), null);
  assert.equal(bandFor(null), null);
  assert.equal(bandFor(undefined), null);
  assert.notEqual(bandFor(0), null);
});

test('a non-number is handled the way stageFor handles it: null only for null and undefined', () => {
  for (const value of [NaN, '40', '60', 'abc', '', [], ['40'], {}, true, false, Infinity, -Infinity]) {
    const band = bandFor(value);
    const stage = stageFor(value);
    assert.equal(band === null, stage === null, `${String(value)}: band ${band}, stage ${stage}`);
    assert.equal(band === 'established' ? 'advanced' : band, stage, `${String(value)}: band ${band}, stage ${stage}`);
  }
});
