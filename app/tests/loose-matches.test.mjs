/**
 * Regression tests for the picks a pilot tester called loose (docs/design/FB-6-loose-matches.md).
 *
 * The three cases below replay through the real router exactly as reported, and each asserts that the resource the
 * tester objected to is no longer the card shown for the answer it was shown for. The rest of the file pins the
 * stage boost at its border: STAGE_BOOST is a bounded preference inside the similarity order, not a group drained
 * first. See docs/design/FB-6-ranking-variants.md for the decided rule.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createJourney, getSituation, answer, isComplete, scores, profile } from '../js/pathfinder.js';
import { recommend, stageFor, gapsFor, decodeVector, STAGE_BOOST } from '../js/recommend.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const bank = load('journey');
const resources = load('resources');
const vectors = load('resource-vectors');
const sizes = load('resource-sizes').sizes;
const strandsDoc = load('strands');
const strands = Array.isArray(strandsDoc) ? strandsDoc : strandsDoc.strands;

/** Replay a route by option ids, as the tester's clicks would. */
function replay(ids) {
  let state = createJourney(bank);
  for (const id of ids) {
    if (isComplete(state)) break;
    state = answer(bank, state, id);
  }
  assert.ok(isComplete(state), 'the route reaches the report');
  return state;
}

/** The stops of a finished journey, each with the picks report.js would show for it (support desk: no size). */
function stopsOf(state) {
  const scoreById = scores(bank, state);
  const impact = profile(bank, state).impact;
  const used = new Set();
  return strands.map((strand) => {
    const stage = stageFor(scoreById[strand.id]);
    const gaps = stage ? gapsFor(state.history, strand.id, vectors, bank.maxStrength, bank) : [];
    const picks = stage ? recommend(resources, strand.id, stage, impact, 2, used, gaps, vectors, null, sizes) : [];
    picks.forEach((r) => used.add(r.id));
    return { strand: strand.id, stage, impact, picks };
  });
}

// The three reported cases: seat/scope `cluster-manager cross-border`, the support desk, so no size step.
// `was` is the cosine of the reported pick, from docs/design/FB-6-loose-matches.md.
const CASES = [
  {
    name: 'A',
    stop: 'business',
    scenario: 'business.circular',
    bad: 'r082',
    was: 0.6895,
    ids: 'cluster-manager cross-border embedded embedded embedded ad-hoc embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded',
  },
  {
    name: 'B',
    stop: 'digital',
    scenario: 'digital.datashare',
    bad: 'r060',
    was: 0.5992,
    ids: 'cluster-manager cross-border ad-hoc unsure unsure regular unsure embedded unsure embedded embedded ad-hoc embedded none ad-hoc unsure',
  },
  {
    name: 'B2',
    stop: 'digital',
    scenario: 'digital.share.support',
    bad: 'r060',
    was: 0.6109,
    ids: 'cluster-manager cross-border embedded embedded embedded none embedded none embedded embedded embedded embedded embedded embedded embedded embedded embedded',
  },
];

for (const c of CASES) {
  test(`case ${c.name}: ${c.bad} is no longer shown for ${c.scenario}`, () => {
    const stop = stopsOf(replay(c.ids.split(' '))).find((s) => s.strand === c.stop);
    // The reported situation, unchanged by FB-6: an advanced stop whose heaviest gap is the reported answer.
    assert.equal(stop.stage, 'advanced', `case ${c.name}: the stop is ${stop.stage}, not advanced`);
    const served = stop.picks.filter((p) => p.because?.scenarioId === c.scenario);
    assert.ok(served.length > 0, `case ${c.name}: ${c.scenario} serves no pick at all`);
    assert.ok(!served.some((p) => p.id === c.bad), `case ${c.name}: ${c.bad} is still picked for ${c.scenario}`);
    // The cards that took its place fit the answer the way the tester asked: the desk's impact, and nearer
    // to what the respondent said than the resource they objected to.
    for (const p of served) {
      const r = resources.find((x) => x.id === p.id);
      assert.ok((r.impact || []).includes(stop.impact), `case ${c.name}: ${p.id} is an impact mismatch`);
      assert.ok(p.similarity > c.was, `case ${c.name}: ${p.id} scores ${p.similarity}, the reported pick scored ${c.was}`);
    }
  });
}

// --- the boost at its border -------------------------------------------------------------------------------------

// The gap lies along x; a candidate's cosine with it is then its x component, k/127 exactly (Float32 rounds the
// quotient, never past the 1/127 grid step these margins are chosen on). Vectors are int8 base64, byte k = k/127.
const along = (k) => btoa(String.fromCharCode(k, 0, 0, 0));
const GAP = [{ scenarioId: 'q', label: 'You said that', soft: false, weight: 4, vector: decodeVector(along(127)) }];
const at = (k) => k / 127; // cosine of a candidate whose only non-zero component is byte k

const resource = (id, stage) => ({
  id,
  name: id,
  type: 'Article/ Post',
  category: 'Created in CRAFT-IT4SD (T1)',
  strands: ['business'],
  stage,
  impact: ['participant'],
  status: 'Published',
  link: `https://example.org/${id}`,
  description: '',
  targetGroups: '',
});

/** One pick, from a user of stage `early` on a participant desk. */
const first = (entries) => {
  const set = entries.map(([id, stage, k, extra = {}]) => ({ ...resource(id, stage), ...extra }));
  const vectorsTable = { resources: Object.fromEntries(entries.map(([id, , k]) => [id, along(k)])), queries: {} };
  return recommend(set, 'business', 'early', 'participant', 1, [], GAP, vectorsTable)[0];
};

test('the stage boost is a value on the similarity, not a group: own stage beats 12/127 more cosine, loses to 14/127', () => {
  assert.equal(STAGE_BOOST, 0.1);
  const margins = [12, 14];
  const winner = margins.map((d) => first([['own', 'early', 100], ['far', 'advanced', 100 + d]]).id);
  assert.deepEqual(winner, ['own', 'far']);
  assert.ok(at(12) < STAGE_BOOST && at(14) > STAGE_BOOST, `margins straddle the boost: ${at(12)} / ${at(14)}`);
});

test('the half boost of the neighbouring stage beats 5/127 more cosine, loses to 8/127', () => {
  const margins = [5, 8];
  const winner = margins.map((d) => first([['near', 'developing', 100], ['far', 'advanced', 100 + d]]).id);
  assert.deepEqual(winner, ['near', 'far']);
  assert.ok(at(5) < STAGE_BOOST / 2 && at(8) > STAGE_BOOST / 2, `margins straddle half the boost: ${at(5)} / ${at(8)}`);
  // Own stage over a neighbour: the boost of one step, 0.05, is what the two differ by.
  assert.equal(first([['own', 'early', 100], ['near', 'developing', 100]]).id, 'own');
  assert.equal(first([['own', 'early', 100], ['near', 'developing', 107]]).id, 'near');
});

test('impact and theme outrank any similarity, however large the stage boost', () => {
  // 'fit' has no stage and cosine 0; 'close' is the user's own stage at cosine 1 and still loses.
  const wrongImpact = first([
    ['close', 'early', 127, { impact: ['system'] }],
    ['fit', 'advanced', 0],
  ]);
  assert.equal(wrongImpact.id, 'fit');
  const slot = [{ ...GAP[0], slot: 'business.a' }];
  const offTheme = [
    { ...resource('close', 'early'), topics: ['business.b', 'digital.a'] },
    { ...resource('fit', 'advanced'), topics: ['business.a'] },
  ];
  const vectorsTable = { resources: { close: along(127), fit: along(0) }, queries: {} };
  assert.equal(recommend(offTheme, 'business', 'early', 'participant', 1, [], slot, vectorsTable)[0].id, 'fit');
});
