import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  scoreStrand,
  stageFor,
  recommend,
  adjacentStages,
  eligible,
  focusStrands,
  tierOf,
  statusLabel,
  decodeVector,
  gapsFor,
  strandsOf,
  byNewest,
  moreFor,
  DUPLICATE,
} from '../js/recommend.js';

/** Build a resource record with defaults so tests stay terse. */
function res(over = {}) {
  return {
    id: over.id || 'x',
    name: over.name || 'Name',
    type: over.type || 'Article/ Post',
    category: over.category ?? 'Created in CRAFT-IT4SD (T1)',
    strands: over.strands ?? ['business'],
    stage: over.stage ?? 'early',
    impact: over.impact ?? ['participant'],
    description: over.description ?? '',
    targetGroups: over.targetGroups ?? '',
    status: over.status ?? 'Published',
    link: over.link === undefined ? `https://example.org/${over.id || 'x'}` : over.link,
    ...over,
  };
}

const ids = (list) => list.map((r) => r.id);

/* ------------------------------------------------------------------ */
/* stageFor: stage bands                                               */
/* ------------------------------------------------------------------ */
test('stageFor bands', () => {
  assert.equal(stageFor(0), 'early');
  assert.equal(stageFor(29), 'early');
  assert.equal(stageFor(30), 'developing');
  assert.equal(stageFor(59), 'developing');
  assert.equal(stageFor(60), 'advanced');
  assert.equal(stageFor(100), 'advanced');
});

test('stageFor(null) is null (not assessed)', () => {
  assert.equal(stageFor(null), null);
});

/* ------------------------------------------------------------------ */
/* scoreStrand: 1-5 scale, "Don't know" = null                         */
/* ------------------------------------------------------------------ */
const Q = [1, 2, 3, 4, 5].map((i) => ({ id: `business-${i}`, strand: 'business' })).concat([
  { id: 'digital-1', strand: 'digital' },
]);
const all = (v) => Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`business-${i}`, v]));

test('scoreStrand maps the 1-5 mean to 0-100', () => {
  assert.equal(scoreStrand(all(1), Q, 'business'), 0);
  assert.equal(scoreStrand(all(3), Q, 'business'), 50);
  assert.equal(scoreStrand(all(5), Q, 'business'), 100);
  // 1+2+3+4+5 = 15 / 5 = 3 -> 50
  const mixed = { 'business-1': 1, 'business-2': 2, 'business-3': 3, 'business-4': 4, 'business-5': 5 };
  assert.equal(scoreStrand(mixed, Q, 'business'), 50);
});

test('scoreStrand rounds round((mean - 1) * 25)', () => {
  // 2+2+2+2+3 = 11 / 5 = 2.2 -> 30
  assert.equal(scoreStrand({ ...all(2), 'business-5': 3 }, Q, 'business'), 30);
  // 4+4+5 = 13 / 3 = 4.333 -> 83.33 -> 83
  const a = { 'business-1': 4, 'business-2': 4, 'business-3': 5, 'business-4': null, 'business-5': null };
  assert.equal(scoreStrand(a, Q, 'business'), 83);
});

test('scoreStrand leaves "Don\'t know" (null) out of the mean', () => {
  const a = { ...all(null), 'business-1': 5 };
  assert.equal(scoreStrand(a, Q, 'business'), 100);
  const b = { ...all(null), 'business-1': 1, 'business-2': 3 };
  assert.equal(scoreStrand(b, Q, 'business'), 25);
});

test('scoreStrand returns null when no statement has a 1-5 answer', () => {
  assert.equal(scoreStrand(all(null), Q, 'business'), null);
  assert.equal(scoreStrand({}, Q, 'business'), null);
  assert.equal(scoreStrand({}, Q, 'nonexistent'), null);
});

test('scoreStrand ignores values outside 1-5 and other strands', () => {
  const a = { ...all(null), 'business-1': 0, 'business-2': 6, 'business-3': '4', 'business-4': 4, 'digital-1': 1 };
  assert.equal(scoreStrand(a, Q, 'business'), 75);
});

/* ------------------------------------------------------------------ */
/* focusStrands                                                        */
/* ------------------------------------------------------------------ */
const STRANDS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'].map((id) => ({ id }));

test('focusStrands: highest to build on, two lowest to explore (lowest first)', () => {
  const scores = { learning: 40, business: 80, legislation: 10, digital: 55, heritage: 25, ethics: 60 };
  assert.deepEqual(focusStrands(scores, STRANDS), {
    buildOn: 'business',
    exploreNext: ['legislation', 'heritage'],
    evenly: false,
    tied: [],
  });
});

test('focusStrands: ties go to the earlier strand', () => {
  const scores = { learning: 50, business: 70, legislation: 20, digital: 30, heritage: 20, ethics: 20 };
  assert.deepEqual(focusStrands(scores, STRANDS), {
    buildOn: 'business',
    exploreNext: ['legislation', 'heritage'],
    evenly: false,
    tied: [],
  });
});

test('focusStrands: a strand tied with "build on" is never "explore next"', () => {
  // digital ties business at the top: it must not appear as a weak spot.
  const scores = { learning: 50, business: 70, legislation: 70, digital: 70, heritage: 40, ethics: 70 };
  assert.deepEqual(focusStrands(scores, STRANDS), {
    buildOn: 'business',
    exploreNext: ['heritage', 'learning'],
    evenly: false,
    tied: ['legislation', 'digital', 'ethics'],
  });
  // Only one strand below the top: one explore-next.
  assert.deepEqual(focusStrands({ ...scores, learning: 70 }, STRANDS).exploreNext, ['heritage']);
});

test('focusStrands: all assessed strands equal -> evenly developed, nothing to explore', () => {
  const flat = Object.fromEntries(STRANDS.map((s) => [s.id, 50]));
  assert.deepEqual(focusStrands(flat, STRANDS), {
    buildOn: 'learning',
    exploreNext: [],
    evenly: true,
    tied: ['business', 'legislation', 'digital', 'heritage', 'ethics'],
  });
  const two = { learning: null, business: 60, legislation: null, digital: 60, heritage: null, ethics: null };
  assert.deepEqual(focusStrands(two, STRANDS), { buildOn: 'business', exploreNext: [], evenly: true, tied: ['digital'] });
});

test('focusStrands: null scores are excluded', () => {
  const scores = { learning: null, business: 30, legislation: null, digital: 90, heritage: 10, ethics: null };
  assert.deepEqual(focusStrands(scores, STRANDS), {
    buildOn: 'digital',
    exploreNext: ['heritage', 'business'],
    evenly: false,
    tied: [],
  });
});

test('focusStrands: fewer than three assessed strands shows what fits', () => {
  const nulls = Object.fromEntries(STRANDS.map((s) => [s.id, null]));
  assert.deepEqual(focusStrands(nulls, STRANDS), { buildOn: null, exploreNext: [], evenly: false, tied: [] });
  assert.deepEqual(focusStrands({ ...nulls, ethics: 0 }, STRANDS), {
    buildOn: 'ethics',
    exploreNext: [],
    evenly: false,
    tied: [],
  });
  assert.deepEqual(focusStrands({ ...nulls, digital: 20, heritage: 40 }, STRANDS), {
    buildOn: 'heritage',
    exploreNext: ['digital'],
    evenly: false,
    tied: [],
  });
});

/* ------------------------------------------------------------------ */
/* eligible, tierOf, statusLabel                                       */
/* ------------------------------------------------------------------ */
test('eligible: only Published resources with a non-empty link', () => {
  assert.equal(eligible(res()), true);
  assert.equal(eligible(res({ link: null })), false);
  assert.equal(eligible(res({ link: '' })), false);
  assert.equal(eligible(res({ link: '   ' })), false);
  assert.equal(eligible(res({ status: 'Soon-to-be-published' })), false);
  assert.equal(eligible(res({ status: 'Unpublished Resource' })), false);
  assert.equal(eligible(res({ status: '' })), false);
});

test('tierOf and statusLabel', () => {
  assert.equal(tierOf('Created in CRAFT-IT4SD (T1)').tier, 'T1');
  assert.equal(tierOf('Adapted in CRAFT-IT4SD (T2)').tier, 'T2');
  assert.equal(tierOf('External Reference (T3)').tier, 'T3');
  assert.ok(tierOf('External Reference (T3)').title.startsWith('External reference'));
  assert.equal(tierOf(''), null);
  assert.equal(tierOf(undefined), null);
  assert.equal(statusLabel('Soon-to-be-published'), 'Coming soon');
  assert.equal(statusLabel('Unpublished Resource'), 'Not yet available');
  assert.equal(statusLabel('Published'), null);
  assert.equal(statusLabel(''), null);
});

/* ------------------------------------------------------------------ */
/* adjacentStages                                                      */
/* ------------------------------------------------------------------ */
test('adjacentStages ordering', () => {
  assert.deepEqual(adjacentStages('early'), ['developing', 'advanced']);
  assert.deepEqual(adjacentStages('advanced'), ['developing', 'early']);
  assert.deepEqual(adjacentStages('developing'), ['early', 'advanced']);
});

/* ------------------------------------------------------------------ */
/* recommend: eligibility                                              */
/* ------------------------------------------------------------------ */
test('recommend never returns ineligible resources', () => {
  const resources = [
    res({ id: 'nolink', name: 'A', link: null }),
    res({ id: 'soon', name: 'B', status: 'Soon-to-be-published' }),
    res({ id: 'unpub', name: 'C', status: 'Unpublished Resource' }),
    res({ id: 'ok', name: 'D', stage: 'advanced' }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 5)), ['ok']);
  assert.deepEqual(recommend(resources.slice(0, 3), 'business', 'early', 'participant', 5), []);
});

/* ------------------------------------------------------------------ */
/* recommend: stageMatch                                               */
/* ------------------------------------------------------------------ */
test('recommend annotates stageMatch and does not mutate the input', () => {
  const resources = [
    res({ id: 'e', name: 'A', stage: 'early' }),
    res({ id: 'd', name: 'B', stage: 'developing' }),
  ];
  const out = recommend(resources, 'business', 'developing', 'participant', 3);
  assert.deepEqual(out.map((r) => [r.id, r.stageMatch]), [['d', true], ['e', false]]);
  assert.equal('stageMatch' in resources[0], false);
});

test('recommend: first item is not a stage match when the stage has no resources', () => {
  const resources = [res({ id: 'e', stage: 'early' }), res({ id: 'd', name: 'Z', stage: 'developing' })];
  const out = recommend(resources, 'business', 'advanced', 'participant', 2);
  assert.equal(out[0].stageMatch, false);
  assert.deepEqual(ids(out), ['d', 'e']);
});

/* ------------------------------------------------------------------ */
/* recommend: ordering                                                 */
/* ------------------------------------------------------------------ */
test('recommend orders by stage, impact, primary, category, name', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'developing', impact: ['participant'], category: 'Created in CRAFT-IT4SD (T1)' }),
    res({ id: 'b', name: 'B', stage: 'early', impact: ['participant'] }),
    res({ id: 'c', name: 'C', stage: 'developing', impact: ['system'] }),
  ];
  // a: developing + participant + primary + T1 -> top
  // c: developing but system impact -> lower
  // b: early stage -> lowest
  assert.deepEqual(ids(recommend(resources, 'business', 'developing', 'participant', 3)), ['a', 'c', 'b']);
});

test('recommend: primary strand breaks ties', () => {
  const resources = [
    res({ id: 's', name: 'A', strands: ['digital', 'business'] }),
    res({ id: 'p', name: 'Z', strands: ['business'] }),
  ];
  // p has business as primary (index 0) -> beats s (secondary) despite the name
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 3)), ['p', 's']);
});

test('recommend: category T1 before T2 before T3', () => {
  const resources = [
    res({ id: 't3', name: 'A', category: 'External Reference (T3)' }),
    res({ id: 't2', name: 'B', category: 'Adapted in CRAFT-IT4SD (T2)' }),
    res({ id: 't1', name: 'C', category: 'Created in CRAFT-IT4SD (T1)' }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 3)), ['t1', 't2', 't3']);
});

test('recommend: name A-Z as the last tie-break', () => {
  const resources = [res({ id: 'b', name: 'Beta' }), res({ id: 'a', name: 'Alpha' })];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 3)), ['a', 'b']);
});

/* ------------------------------------------------------------------ */
/* recommend: fallback to adjacent stage                               */
/* ------------------------------------------------------------------ */
test('recommend falls back to adjacent stage', () => {
  // No developing resources; a developing user gets early before advanced.
  const resources = [
    res({ id: 'adv', name: 'A', stage: 'advanced' }),
    res({ id: 'ear', name: 'B', stage: 'early' }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'developing', 'participant', 3)), ['ear', 'adv']);
});

test('recommend: user stage matches first, then any other stage', () => {
  const resources = [
    res({ id: 'other', name: 'A', stage: 'early' }),
    res({ id: 'match', name: 'Z', stage: 'advanced' }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'advanced', 'participant', 3)), ['match', 'other']);
});

/* ------------------------------------------------------------------ */
/* recommend: impact                                                   */
/* ------------------------------------------------------------------ */
test('recommend: both impact matches any non-empty impact', () => {
  const resources = [
    res({ id: 'p', name: 'A', impact: ['participant'] }),
    res({ id: 's', name: 'B', impact: ['system'] }),
    res({ id: 'none', name: 'C', impact: [] }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'both', 3)), ['p', 's', 'none']);
});

test('recommend: participant impact only matches participant resources', () => {
  const resources = [
    res({ id: 'p', name: 'A', impact: ['participant'] }),
    res({ id: 's', name: 'B', impact: ['system'] }),
    res({ id: 'ps', name: 'C', impact: ['participant', 'system'] }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 3)), ['p', 'ps', 's']);
});

/* ------------------------------------------------------------------ */
/* recommend: max, duplicates, exclusions                              */
/* ------------------------------------------------------------------ */
test('recommend returns at most max items, no duplicates', () => {
  const resources = [1, 2, 3, 4, 5].map((i) => res({ id: `r${i}`, name: `R${i}` }));
  const out = recommend(resources, 'business', 'early', 'participant', 3);
  assert.equal(out.length, 3);
  assert.equal(new Set(ids(out)).size, out.length, 'no duplicates');
});

test('recommend leaves out excluded ids (no duplicates across the focus block)', () => {
  const resources = [
    res({ id: 'shared', name: 'A', strands: ['business', 'digital'] }),
    res({ id: 'd1', name: 'B', strands: ['digital'] }),
    res({ id: 'd2', name: 'C', strands: ['digital'] }),
  ];
  const first = recommend(resources, 'business', 'early', 'participant', 1);
  assert.deepEqual(ids(first), ['shared']);
  const second = recommend(resources, 'digital', 'early', 'participant', 2, ids(first));
  assert.deepEqual(ids(second), ['d1', 'd2']);
});

/* ------------------------------------------------------------------ */
/* recommend: empty strand                                             */
/* ------------------------------------------------------------------ */
test('recommend returns [] when strand has no resources', () => {
  const resources = [res({ id: 'a', strands: ['digital'] })];
  assert.deepEqual(recommend(resources, 'heritage', 'early', 'participant', 3), []);
});

test('recommend returns [] when resources array is empty', () => {
  assert.deepEqual(recommend([], 'business', 'early', 'participant', 3), []);
});

/* ------------------------------------------------------------------ */
/* decodeVector, gapsFor, recommend with gaps (nearest neighbours)     */
/* ------------------------------------------------------------------ */

/** Encode a 4-dim vector the same way the data file does: int8 base64 (two's-complement bytes). */
const vec = (values) => btoa(String.fromCharCode(...values.map((v) => Math.round(v * 127) & 0xff)));
const E = { x: vec([1, 0, 0, 0]), y: vec([0, 1, 0, 0]), z: vec([0, 0, 1, 0]) };

const gap = (scenarioId, label, weight, vector) => ({
  scenarioId,
  label,
  soft: false,
  weight,
  vector: decodeVector(vector),
});

test('decodeVector round-trips int8 base64 (byte / 127)', () => {
  const values = [-1, -0.5, 0, 0.25, 1];
  const decoded = decodeVector(vec(values));
  assert.equal(decoded.length, values.length);
  values.forEach((v, i) => assert.ok(Math.abs(decoded[i] - v) <= 1 / 127, `value ${i}`));
  assert.equal(decoded[0], -1);
  assert.ok(Math.abs(decoded[1] + 0.5) < 0.01, '-0.5 encodes to the nearest byte');
  assert.equal(decoded[2], 0);
  assert.equal(decoded[4], 1);
});

test('decodeVector reads the real data file: unit norms and self-cosine ~1', () => {
  const data = JSON.parse(readFileSync(new URL('../data/resource-vectors.json', import.meta.url), 'utf8'));
  const resourceIds = Object.keys(data.resources || {});
  const queryIds = Object.keys(data.queries || {});
  assert.ok(resourceIds.length >= 2, 'the data file has resource vectors');
  assert.ok(queryIds.length >= 1, 'the data file has query vectors');
  const decoded = [
    ...resourceIds.slice(0, 2).map((id) => decodeVector(data.resources[id])),
    decodeVector(data.queries[queryIds[0]]),
  ];
  for (const v of decoded) {
    const norm = Math.sqrt(v.reduce((acc, x) => acc + x * x, 0));
    assert.ok(Math.abs(norm - 1) <= 0.02, `L2 norm within 0.02 of 1, got ${norm}`);
  }
  for (const v of decoded.slice(0, 2)) {
    const self = v.reduce((acc, x, i) => acc + x * v[i], 0);
    assert.ok(Math.abs(self - 1) <= 0.02, `self-cosine within 0.02 of 1, got ${self}`);
  }
});

test('gapsFor: weak answers weigh more than soft ones, other strands ignored', () => {
  const vectors = { queries: { a: E.x, b: E.y, c: E.z }, resources: {} };
  const history = [
    { scenarioId: 'a', label: 'None of it', strand: 'business', soft: false, strength: 0 },
    { scenarioId: 'b', label: 'Not sure', strand: 'business', soft: true, strength: null },
    { scenarioId: 'c', label: 'Partly', strand: 'business', soft: false, strength: 2 },
    { scenarioId: 'd', label: 'Other strand', strand: 'digital', soft: false, strength: 0 },
    { scenarioId: 'unqueried', label: 'No query', strand: 'business', soft: false, strength: 0 },
  ];
  const gaps = gapsFor(history, 'business', vectors, 3);
  assert.deepEqual(gaps.map((g) => g.scenarioId), ['a', 'c', 'b']);
  assert.deepEqual(gaps.map((g) => g.weight), [4, 2, 1]);
  assert.equal(gaps[0].soft, false);
  assert.equal(gaps[2].soft, true);
  assert.equal(gaps[0].label, 'None of it');
  assert.ok(gaps[0].vector instanceof Float32Array);
});

test('gapsFor: equal weights keep history order', () => {
  const vectors = { queries: { a: E.x, b: E.y, c: E.z }, resources: {} };
  const history = [
    { scenarioId: 'a', strand: 'business', soft: false, strength: 1 },
    { scenarioId: 'b', strand: 'business', soft: false, strength: 2 },
    { scenarioId: 'c', strand: 'business', soft: false, strength: 1 },
  ];
  assert.deepEqual(gapsFor(history, 'business', vectors, 3).map((g) => [g.scenarioId, g.weight]), [
    ['a', 3],
    ['c', 3],
    ['b', 2],
  ]);
});

test('gapsFor: null vectors -> []', () => {
  const history = [{ scenarioId: 'a', strand: 'business', soft: false, strength: 0 }];
  assert.deepEqual(gapsFor(history, 'business', null, 3), []);
});

test('recommend with gaps: pick 1 nearest to the heaviest gap, pick 2 to the second gap (within one step)', () => {
  const resources = [
    res({ id: 'near-a', name: 'Near A', stage: 'early' }),
    res({ id: 'near-b', name: 'Near B', stage: 'early' }),
    res({ id: 'other', name: 'Other', stage: 'early' }),
  ];
  // Weights 4 and 3 are within one step of each other, so both gaps get a pick.
  const gaps = [gap('qa', 'You said A', 4, E.x), gap('qb', 'You said B', 3, E.y)];
  const vectors = { resources: { 'near-a': E.x, 'near-b': E.y, other: E.z }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(ids(out), ['near-a', 'near-b']);
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['qa', 'qb']);
});

test('recommend with gaps: a much closer resource from a later stage group jumps ahead', () => {
  // FB-6: the stage is a boost of STAGE_BOOST on the similarity, not a queue. A neighbouring-stage
  // resource far above the margin wins; app/tests/loose-matches.test.mjs pins the margin itself.
  const resources = [
    res({ id: 'later', name: 'Later stage but closer', stage: 'developing' }),
    res({ id: 'mine', name: 'User stage', stage: 'early' }),
  ];
  const gaps = [gap('qa', 'A', 4, E.x)];
  const vectors = { resources: { later: E.x, mine: E.y }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 1, [], gaps, vectors)), ['later']);
});

test('recommend with gaps: a resource without a stage competes on similarity with no boost', () => {
  // FB-6: no stage is not a group that waits, it is the absence of a boost, so the closer
  // stageless resource is picked first and the user's own stage still gets its own pick.
  const resources = [
    res({ id: 'noStage', name: 'A', stage: null }),
    res({ id: 'early', name: 'B', stage: 'early' }),
  ];
  const gaps = [gap('qa', 'A', 4, E.x)];
  const vectors = { resources: { noStage: E.x, early: E.y }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'developing', 'participant', 2, [], gaps, vectors)), [
    'noStage',
    'early',
  ]);
});

test('recommend with gaps: impact match still beats similarity inside a stage group', () => {
  const resources = [
    res({ id: 'close-wrong', name: 'A', stage: 'early', impact: ['system'] }),
    res({ id: 'far-right', name: 'B', stage: 'early', impact: ['participant'] }),
  ];
  const gaps = [gap('qa', 'A', 4, E.x)];
  const vectors = { resources: { 'close-wrong': E.x, 'far-right': E.z }, queries: {} };
  assert.deepEqual(
    ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)),
    ['far-right', 'close-wrong'],
  );
});

test('recommend with gaps: a near-duplicate of pick 1 is skipped when another candidate exists', () => {
  assert.equal(DUPLICATE, 0.92);
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'dup', name: 'B', stage: 'early' }),
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  // dup sits ~0.953 along the same axis as a: cosine to a is >= DUPLICATE.
  const gaps = [gap('qa', 'A', 4, E.x)];
  const vectors = { resources: { a: E.x, dup: vec([0.95, 0, 0, 0]), c: E.z }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'a',
    'c',
  ]);
});

test('recommend with gaps: one gap, two picks -> 2nd-nearest non-duplicate', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  const gaps = [gap('qa', 'A', 4, E.x)];
  // b is the 2nd-nearest to the gap but a near-duplicate of a (cosine ~0.953).
  const vectors = { resources: { a: E.x, b: vec([0.95, 0.1, 0, 0]), c: E.y }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'a',
    'c',
  ]);
});

test('recommend with gaps: because and similarity are set on picks', () => {
  const resources = [res({ id: 'a', name: 'A', stage: 'early' }), res({ id: 'n', name: 'N', stage: 'early' })];
  const gaps = [gap('qa', 'I do not do any of this', 4, E.x)];
  const vectors = { resources: { a: E.x }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(out[0].because, { label: 'I do not do any of this', soft: false, scenarioId: 'qa' });
  assert.ok(Math.abs(out[0].similarity - 1) < 0.01);
  assert.equal(out[0].stageMatch, true);
  assert.equal(out[1].similarity, null, 'a resource without a vector has null similarity');
  assert.deepEqual(out[1].because, { label: 'I do not do any of this', soft: false, scenarioId: 'qa' });
});

test('recommend without gaps keeps the classic order and null annotations', () => {
  const resources = [
    res({ id: 'adv', name: 'A', stage: 'advanced' }),
    res({ id: 'ear', name: 'B', stage: 'early' }),
    res({ id: 'dev', name: 'C', stage: 'developing' }),
  ];
  const classic = recommend(resources, 'business', 'early', 'participant', 3);
  assert.deepEqual(ids(classic), ['ear', 'dev', 'adv']);
  classic.forEach((r) => {
    assert.equal(r.similarity, null);
    assert.equal(r.because, null);
  });
});

test('recommend with gaps: exclude is respected and there are no duplicates', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  const gaps = [gap('qa', 'A', 4, E.x)];
  const vectors = { resources: { a: E.x, b: E.y, c: E.z }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, ['a'], gaps, vectors);
  assert.deepEqual(ids(out), ['b', 'c']);
  assert.equal(new Set(ids(out)).size, out.length);
});

/* ------------------------------------------------------------------ */
/* strandsOf: strands of topics, else the strands list                  */
/* ------------------------------------------------------------------ */
test('strandsOf: strands of topics in order, without repeats', () => {
  assert.deepEqual(strandsOf(res({ topics: ['business.a', 'digital.b'] })), ['business', 'digital']);
  assert.deepEqual(strandsOf(res({ topics: ['business.a', 'business.b', 'digital.a'] })), ['business', 'digital']);
  assert.deepEqual(strandsOf(res({ topics: ['digital.b', 'business.a', 'digital.a'] })), ['digital', 'business']);
});

test('strandsOf: falls back to strands when topics is missing or empty', () => {
  assert.deepEqual(strandsOf(res({ topics: undefined, strands: ['heritage', 'ethics'] })), ['heritage', 'ethics']);
  assert.deepEqual(strandsOf(res({ topics: null, strands: ['heritage'] })), ['heritage']);
  assert.deepEqual(strandsOf(res({ topics: [] })), ['business']); // res() default strands
  assert.deepEqual(strandsOf({}), []);
  assert.deepEqual(strandsOf({ strands: null }), []);
});

/* ------------------------------------------------------------------ */
/* byNewest: newest date first, "YYYY-MM" as "YYYY-MM-01", null last   */
/* ------------------------------------------------------------------ */
test('byNewest: day vs month, null last, name A-Z tie', () => {
  const r = (id, date, name = id) => ({ id, date, name });
  // "2025-09" reads as "2025-09-01", so 2025-09-02 is newer than the month.
  assert.ok(byNewest(r('a', '2025-09-02'), r('b', '2025-09')) < 0, 'a day after the month start is newer');
  assert.ok(byNewest(r('a', '2025-09'), r('b', '2025-09-01')) < 0, 'the month equals its first day (name tie)');
  assert.ok(byNewest(r('a', '2025-10'), r('b', '2026-01-01')) > 0, 'an older month sorts last');
  assert.ok(byNewest(r('a', null), r('b', '2020-01-01')) > 0, 'null sorts last');
  assert.ok(byNewest(r('a', '2025-01-01'), r('b', null)) < 0, 'a dated resource beats null');
  assert.deepEqual(
    [r('b', '2025-05', 'Beta'), r('a', '2025-05', 'Alpha'), r('c', null, 'Zulu')].sort(byNewest).map((x) => x.id),
    ['a', 'b', 'c'],
    'same date -> name A-Z, then null last',
  );
});

/* ------------------------------------------------------------------ */
/* gapsFor: slot from the bank's scenarios                             */
/* ------------------------------------------------------------------ */
test('gapsFor: slot comes from the bank scenario (null for follow-ups, unknown ids and no bank)', () => {
  const vectors = { queries: { a: E.x, b: E.y, c: E.z }, resources: {} };
  const history = [
    { scenarioId: 'a', label: 'A', strand: 'business', soft: false, strength: 0 },
    { scenarioId: 'b', label: 'B', strand: 'business', soft: true, strength: null },
    { scenarioId: 'c', label: 'C', strand: 'business', soft: false, strength: 2 },
  ];
  const bank = {
    scenarios: [
      { id: 'a', slot: 'business.a' },
      { id: 'b', slot: null }, // follow-up: no slot
      { id: 'c', slot: 'business.b' },
    ],
  };
  const gaps = gapsFor(history, 'business', vectors, 3, bank);
  assert.deepEqual(
    gaps.map((g) => [g.scenarioId, g.slot]),
    [['a', 'business.a'], ['c', 'business.b'], ['b', null]],
  );
  // Without a bank every slot is null.
  assert.deepEqual(gapsFor(history, 'business', vectors, 3).map((g) => g.slot), [null, null, null]);
  // A scenario the bank does not know also gets null.
  const unknown = gapsFor(
    [{ scenarioId: 'zzz', label: 'Z', strand: 'business', soft: false, strength: 0 }],
    'business',
    { queries: { zzz: E.x } },
    3,
    bank,
  );
  assert.equal(unknown[0].slot, null);
});

/* ------------------------------------------------------------------ */
/* recommend with gaps: theme match before cosine                      */
/* ------------------------------------------------------------------ */
test('recommend with gaps: theme match beats cosine inside the same stage group and impact match', () => {
  const resources = [
    // Closest to the gap (cosine 1) but on another theme of the strand.
    res({ id: 'close', name: 'A', stage: 'early', impact: ['participant'], topics: ['business.b', 'digital.a'] }),
    // On the gap's theme but far from its vector.
    res({ id: 'ontheme', name: 'B', stage: 'early', impact: ['participant'], topics: ['business.a', 'business.b'] }),
  ];
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  const vectors = { resources: { close: E.x, ontheme: E.z }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'ontheme',
    'close',
  ]);
});

test('recommend with gaps: theme match beats any similarity but never the impact match', () => {
  // FB-6: theme is still a key before the adjusted similarity, so the other-stage resource that
  // matches the gap's theme wins even though its stage boost is the smaller one.
  const resources = [
    res({ id: 'other-stage', name: 'A', stage: 'developing', topics: ['business.a'] }),
    res({ id: 'mine', name: 'B', stage: 'early' }),
  ];
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  const vectors = { resources: { 'other-stage': E.x, mine: E.y }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 1, [], gaps, vectors)), ['other-stage']);

  const wrongImpact = [
    res({ id: 'ontheme-wrong-impact', name: 'A', stage: 'early', impact: ['system'], topics: ['business.a'] }),
    res({ id: 'right-impact', name: 'B', stage: 'early', impact: ['participant'] }),
  ];
  assert.deepEqual(
    ids(recommend(wrongImpact, 'business', 'early', 'participant', 1, [], gaps, vectors)),
    ['right-impact'],
  );
});

test('recommend with gaps: theme match is a no-op without topics or without a slot', () => {
  const resources = [
    res({ id: 'close', name: 'A', stage: 'early', impact: ['participant'] }), // no topics
    res({ id: 'far', name: 'B', stage: 'early', impact: ['participant'] }),
  ];
  const vectors = { resources: { close: E.x, far: E.z }, queries: {} };
  // Gap without a slot: cosine decides.
  assert.deepEqual(
    ids(recommend(resources, 'business', 'early', 'participant', 2, [], [gap('qa', 'A', 4, E.x)], vectors)),
    ['close', 'far'],
  );
  // Slot set but the resources have no topics: cosine decides.
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'close',
    'far',
  ]);
});

/* ------------------------------------------------------------------ */
/* recommend with gaps: the graded theme (CF, owner 2026-12-02)         */
/* ------------------------------------------------------------------ */
test('recommend with gaps: the slot as a primary theme beats it as a secondary one', () => {
  // Everything before the theme ties: same stage, same impact, no size. "secondary" is the closer card by
  // 0.2, so the pick here can only come from the label's own order, not from cosine.
  const resources = [
    res({ id: 'secondary', name: 'A', stage: 'early', impact: ['participant'], topics: ['business.b', 'business.a'] }),
    res({ id: 'primary', name: 'B', stage: 'early', impact: ['participant'], topics: ['business.a', 'business.b'] }),
  ];
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  const vectors = { resources: { secondary: E.x, primary: vec([0.8, 0.6, 0, 0]) }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'primary',
    'secondary',
  ]);
});

test('recommend with gaps: the slot as a secondary theme still beats a resource without it', () => {
  const resources = [
    res({ id: 'neither', name: 'A', stage: 'early', impact: ['participant'], topics: ['business.b', 'digital.a'] }),
    res({ id: 'secondary', name: 'B', stage: 'early', impact: ['participant'], topics: ['business.b', 'business.a'] }),
  ];
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  const vectors = { resources: { neither: E.x, secondary: vec([0.8, 0.6, 0, 0]) }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'secondary',
    'neither',
  ]);
});

test('recommend with gaps: impact still outranks the graded theme', () => {
  const resources = [
    res({ id: 'primary-wrong-impact', name: 'A', stage: 'early', impact: ['system'], topics: ['business.a', 'business.b'] }),
    res({ id: 'neither-right-impact', name: 'B', stage: 'early', impact: ['participant'], topics: ['business.b', 'digital.a'] }),
  ];
  const gaps = [{ ...gap('qa', 'A', 4, E.x), slot: 'business.a' }];
  const vectors = { resources: { 'primary-wrong-impact': E.x, 'neither-right-impact': vec([0.8, 0.6, 0, 0]) }, queries: {} };
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors)), [
    'neither-right-impact',
    'primary-wrong-impact',
  ]);
});

test('recommend without gaps grades primary before secondary the same way', () => {
  // The classic order has no gap, so it has no slot to grade against: its primary-before-secondary key is the
  // strand of topics[0] in the tail, and it outranks the name tie-break the way the graded theme outranks cosine.
  const resources = [
    res({ id: 'second', name: 'A', stage: 'early', impact: ['participant'], topics: ['digital.a', 'business.a'] }),
    res({ id: 'first', name: 'B', stage: 'early', impact: ['participant'], topics: ['business.a', 'digital.a'] }),
  ];
  assert.deepEqual(ids(recommend(resources, 'business', 'early', 'participant', 2)), ['first', 'second']);
});

/* ------------------------------------------------------------------ */
/* moreFor: the rest of the strand, newest first                       */
/* ------------------------------------------------------------------ */
test('moreFor: eligible resources of the strand via topics, minus excludes, newest first', () => {
  const resources = [
    res({ id: 'old', name: 'Old', date: '2024-01-10', strands: ['business'], topics: ['business.a', 'business.b'] }),
    res({ id: 'new', name: 'New', date: '2026-06', strands: ['business'], topics: ['business.b', 'business.a'] }),
    // Strand comes from the topics here, not from `strands`.
    res({ id: 'via-topics', name: 'Via topics', date: '2025-12-01', strands: ['digital'], topics: ['digital.a', 'business.a'] }),
    res({ id: 'excluded', name: 'X', date: '2026-07-01', strands: ['business'] }),
    res({ id: 'unpub', name: 'Y', date: '2026-08-01', strands: ['business'], status: 'Unpublished Resource' }),
    res({ id: 'nolink', name: 'Z', date: '2026-09-01', strands: ['business'], link: null }),
    res({ id: 'other-strand', name: 'W', date: '2026-10-01', strands: ['digital'], topics: ['digital.a', 'digital.b'] }),
  ];
  assert.deepEqual(ids(moreFor(resources, 'business', ['excluded'])), ['new', 'via-topics', 'old']);
});

test('moreFor: no excludes, empty strand, undated last', () => {
  const resources = [
    res({ id: 'undated', name: 'Undated', date: null }),
    res({ id: 'dated', name: 'Dated', date: '2025-01' }),
  ];
  assert.deepEqual(ids(moreFor(resources, 'business')), ['dated', 'undated']);
  assert.deepEqual(moreFor([res({ id: 'a', strands: ['digital'] })], 'business', []), []);
  assert.deepEqual(moreFor([], 'business', []), []);
});

/* ------------------------------------------------------------------ */
/* recommend with gaps: which gap each pick serves                     */
/* ------------------------------------------------------------------ */
test('recommend with gaps: a strong answer (weight 1) next to a real gap (weight 3) gets no pick', () => {
  const resources = [
    res({ id: 'for-gap', name: 'A', stage: 'early' }),
    res({ id: 'second-for-gap', name: 'B', stage: 'early' }),
    res({ id: 'for-strong', name: 'C', stage: 'early' }),
  ];
  // gapsFor order: heaviest first. The weight-1 answer is the strongest option.
  const gaps = [gap('qreal', 'Fair terms', 3, E.x), gap('qstrong', 'Participation', 1, E.y)];
  const vectors = {
    resources: { 'for-gap': E.x, 'second-for-gap': vec([0.8, 0.6, 0, 0]), 'for-strong': E.y },
    queries: {},
  };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  // Both picks serve the real gap; the strong answer's best resource is not picked.
  assert.deepEqual(ids(out), ['for-gap', 'second-for-gap']);
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['qreal', 'qreal']);
});

test('recommend with gaps: two real gaps within one step (weights 4 and 3) each get a pick', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  const gaps = [gap('q1', 'First gap', 4, E.x), gap('q2', 'Second gap', 3, E.y)];
  const vectors = { resources: { a: E.x, b: E.y, c: E.z }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(ids(out), ['a', 'b']);
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['q1', 'q2']);
});

test('recommend with gaps: two gaps two steps apart (weights 4 and 2) -> both picks serve the heavier', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }), // closest to the weight-2 gap
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  const gaps = [gap('qheavy', 'Heavy gap', 4, E.x), gap('qlight', 'Light gap', 2, E.y)];
  const vectors = { resources: { a: E.x, b: E.y, c: E.z }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(ids(out), ['a', 'b']);
  // b fits the light gap best, but the light gap is two steps down: no pick serves it.
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['qheavy', 'qheavy']);
});

test('recommend with gaps: only strong answers -> picks cycle over all gaps', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
    res({ id: 'c', name: 'C', stage: 'early' }),
  ];
  const gaps = [gap('q1', 'Strong one', 1, E.x), gap('q2', 'Strong two', 1, E.y)];
  const vectors = { resources: { a: E.x, b: E.y, c: E.z }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 3, [], gaps, vectors);
  assert.deepEqual(ids(out), ['a', 'b', 'c']);
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['q1', 'q2', 'q1']);
});

test('recommend with gaps: a soft gap ("Not sure") counts as real', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
  ];
  const gaps = [
    { ...gap('qsoft', 'Not sure', 1, E.x), soft: true },
    gap('qstrong', 'Strong answer', 1, E.y),
  ];
  const vectors = { resources: { a: E.x, b: E.y }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(ids(out), ['a', 'b']);
  assert.deepEqual(out.map((r) => r.because.scenarioId), ['qsoft', 'qsoft']);
  assert.equal(out[0].because.soft, true);
});

test('recommend with gaps: because names the gap each pick served', () => {
  const resources = [
    res({ id: 'a', name: 'A', stage: 'early' }),
    res({ id: 'b', name: 'B', stage: 'early' }),
  ];
  const gaps = [gap('qfair', 'Fair terms', 4, E.x), gap('qpart', 'Participation', 3, E.y)];
  const vectors = { resources: { a: E.x, b: E.y }, queries: {} };
  const out = recommend(resources, 'business', 'early', 'participant', 2, [], gaps, vectors);
  assert.deepEqual(out.map((r) => r.because), [
    { label: 'Fair terms', soft: false, scenarioId: 'qfair' },
    { label: 'Participation', soft: false, scenarioId: 'qpart' },
  ]);
});
