/**
 * Contracts of the report's resource choice and of our label data, checked on the real data over many routes.
 *
 * Every report stop of 2,048 routes is checked: all 48 seat and scope starts, each walked with seeded random
 * answers several times through the real router. The rules are restated here independently of recommend.js (an
 * oracle), so a change to the code that breaks a rule fails here even when the example tests still pass.
 * Since FB-6 a gap pick is chosen by impact match, theme match, size rank, then cosine plus a bounded stage boost
 * - the stage is no longer a group drained first; the classic no-vectors order, group first, is unchanged.
 * See docs/design/RESOURCE-RANKING.md and docs/design/FB-6-ranking-variants.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createJourney, getSituation, answer, isComplete, scores, profile } from '../js/pathfinder.js';
import { stageFor, recommend, gapsFor, moreFor, eligible, strandsOf, byNewest, decodeVector, DUPLICATE, adjacentStages, STAGE_BOOST } from '../js/recommend.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const bank = load('journey');
const resources = load('resources');
const vectors = load('resource-vectors');
const sizeData = load('resource-sizes');
const sizes = sizeData.sizes;
const themes = load('themes').themes;
const strandsDoc = load('strands');
const strands = Array.isArray(strandsDoc) ? strandsDoc : strandsDoc.strands;
const labels = JSON.parse(readFileSync(new URL('../../source/resource-labels.json', import.meta.url), 'utf8'));
const published = resources.filter(eligible);
const vec = new Map(Object.entries(vectors.resources).map(([id, b64]) => [id, decodeVector(b64)]));
const cos = (a, b) => (a && b ? a.reduce((s, x, i) => s + x * b[i], 0) : -1);
const scenarioOf = new Map(bank.scenarios.map((s) => [s.id, s]));

// --- routes -------------------------------------------------------------------------------------------------------
let seed = 20261108;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
function walk(first) {
  let state = createJourney(bank);
  for (let i = 0; i < 60 && !isComplete(state); i++) {
    const options = getSituation(bank, state).options;
    const id = i < first.length ? first[i] : options[Math.floor(rand() * options.length)].id;
    state = answer(bank, state, id);
  }
  return state;
}
const seats = scenarioOf.get('seat').options.map((o) => o.id);
const scopes = scenarioOf.get('scope').options.map((o) => o.id);
const routes = [];
for (const s of seats) for (const c of scopes) for (let k = 0; k < 2048 / (seats.length * scopes.length); k++) routes.push(walk([s, c]));

/** The report's choice, stop by stop, exactly as report.js calls it. */
function report(state, withVectors = true, size = null, sizeTable = sizes) {
  const scoreById = scores(bank, state);
  const prof = profile(bank, state);
  const used = new Set();
  return strands.map((strand) => {
    const stage = stageFor(scoreById[strand.id]);
    const before = new Set(used);
    const gaps = withVectors ? gapsFor(state.history, strand.id, vectors, bank.maxStrength, bank) : [];
    const picks = stage ? recommend(resources, strand.id, stage, prof.impact, 2, used, gaps, withVectors ? vectors : null, size, sizeTable) : [];
    picks.forEach((r) => used.add(r.id));
    const more = stage ? moreFor(resources, strand.id, picks.map((r) => r.id)) : [];
    return { strand: strand.id, stage, impact: prof.impact, before, gaps, picks, more };
  });
}
const reports = routes.map((state) => ({ state, stops: report(state) }));
const BANDS = ['micro', 'small', 'medium', 'large'];
const reportsBySize = Object.fromEntries(BANDS.map((b) => [b, routes.map((state) => ({ state, stops: report(state, true, b) }))]));

// --- oracle -------------------------------------------------------------------------------------------------------
function impactMatches(resourceImpact, userImpact) {
  if (userImpact === 'both') return resourceImpact.length > 0;
  return resourceImpact.includes(userImpact);
}
/** The size rule, restated: 0 the size is listed, 2 the resource has an entry without it, 1 no entry (or no size). */
const sizeRankOf = (size, r) => {
  const entry = size ? sizes[r.id] : null;
  return !entry ? 1 : entry.sizes.includes(size) ? 0 : 2;
};
/** FB-6, from the rule: the stage is a boost on the similarity, STAGE_BOOST for the respondent's own stage,
 *  half of it for the neighbour adjacentStages lists first, nothing for the far stage or no stage at all. */
const stageBoostOf = (stage, r) => {
  const order = [stage, ...adjacentStages(stage)];
  const i = order.indexOf(r.stage);
  return i === 0 ? STAGE_BOOST : i === 1 ? STAGE_BOOST / 2 : 0;
};

for (const size of [null, ...BANDS]) {
test(`contracts hold at every stop of 2048 routes (size ${size})`, () => {
  const set = size ? reportsBySize[size] : reports;
  let stops = 0;
  let picksSeen = 0;
  let level = 0;
  for (const { state, stops: list } of set) {
    const all = new Set();
    for (const stop of list) {
      stops++;
      const candidates = published.filter((r) => strandsOf(r).includes(stop.strand) && !stop.before.has(r.id));
      const where = `route ${JSON.stringify(state.history.slice(0, 2).map((h) => h.optionId))}, stop ${stop.strand}`;
      if (!stop.stage) {
        assert.equal(stop.picks.length, 0, `${where}: no stage means no picks`);
        assert.equal(stop.more.length, 0, `${where}: no stage means no list`);
        continue;
      }
      // C1: picks come from the candidates, as many as there can be.
      assert.equal(stop.picks.length, Math.min(2, candidates.length), `${where}: pick count`);
      for (const p of stop.picks) assert.ok(candidates.some((c) => c.id === p.id), `${where}: ${p.id} is not a candidate`);
      // C2: no resource twice in one report.
      for (const p of stop.picks) {
        assert.ok(!all.has(p.id), `${where}: ${p.id} picked twice in one report`);
        all.add(p.id);
      }
      // C7: which gaps get picks: real gaps (soft or not the strongest) within one step of the heaviest.
      const gaps = state.history
        .filter((h) => h.strand === stop.strand && vectors.queries[h.scenarioId])
        .map((h) => ({ id: h.scenarioId, w: h.soft || h.strength == null ? 1 : 1 + (bank.maxStrength - h.strength), soft: h.soft }));
      gaps.sort((a, b) => b.w - a.w);
      const real = gaps.filter((g) => g.soft || g.w > 1);
      const pool = real.length ? real : gaps;
      const near = pool.filter((g) => g.w >= pool[0].w - 1);
      assert.deepEqual(stop.gaps.map((g) => g.scenarioId), gaps.map((g) => g.id), `${where}: gapsFor order`);
      stop.picks.forEach((p, k) => {
        picksSeen++;
        assert.equal(p.because?.scenarioId, near[k % near.length].id, `${where}: pick ${k + 1} serves the wrong gap`);
      });
      // C3-C6: the order of each pick, replayed against the rules.
      const taken = [];
      stop.picks.forEach((p, k) => {
        const gap = stop.gaps.find((g) => g.scenarioId === p.because.scenarioId);
        const slot = scenarioOf.get(gap.scenarioId)?.slot ?? null;
        const remaining = candidates.filter((c) => !taken.some((t) => t.id === c.id));
        const clean = remaining.filter((c) => !taken.some((t) => cos(vec.get(c.id), vec.get(t.id)) >= DUPLICATE));
        const pool2 = clean.length ? clean : remaining;
        assert.ok(pool2.some((c) => c.id === p.id), `${where}: pick ${k + 1} (${p.id}) is a near-duplicate although a clean candidate existed`);
        const key = (c) => [
          impactMatches(c.impact || [], stop.impact) ? 0 : 1,
          // Graded theme (owner 2026-12-02): the gap's slot as the primary theme, then as the secondary one, then neither.
          !slot ? 2 : (c.topics || [])[0] === slot ? 0 : (c.topics || [])[1] === slot ? 1 : 2,
          sizeRankOf(size, c),
          -(cos(vec.get(c.id), gap.vector) + stageBoostOf(stop.stage, c)),
        ];
        const kp = key(p);
        assert.equal(p.sizeMatch, sizeRankOf(size, p) === 0, `${where}: sizeMatch of ${p.id}`);
        const psim = cos(vec.get(p.id), gap.vector);
        for (const c of pool2) {
          const kc = key(c);
          // C10: the stage is bounded - it can never decide against a candidate that is further ahead on
          // cosine than the whole boost is worth, when impact, graded theme and size rank leave them level.
          const csim = cos(vec.get(c.id), gap.vector);
          const by = csim - psim;
          if (kc[0] === kp[0] && kc[1] === kp[1] && kc[2] === kp[2]) {
            level++;
            assert.ok(by <= STAGE_BOOST + 1e-9, `${where}: ${p.id} (stage ${p.stage}) was picked over ${c.id} (stage ${c.stage}), which is ${by.toFixed(4)} closer to the answer than the ${STAGE_BOOST} stage boost allows`);
          }
          // Lexicographic: impact, graded theme, size rank, then adjusted similarity (stage boost included, highest
          // first, with a tolerance for the float sum).
          let better = false;
          for (let i = 0; i < 3; i++) {
            if (kc[i] !== kp[i]) {
              better = kc[i] < kp[i];
              break;
            }
            if (i === 2) better = kc[3] < kp[3] - 1e-9;
          }
          assert.ok(!better, `${where}: pick ${k + 1} is ${p.id} but ${c.id} ranks ahead (${kc} vs ${kp})`);
        }
        taken.push(p);
      });
      // C8: the "More" list is every other published resource of the strand, newest first.
      const expected = published.filter((r) => strandsOf(r).includes(stop.strand) && !stop.picks.some((p) => p.id === r.id));
      assert.deepEqual(new Set(stop.more.map((r) => r.id)), new Set(expected.map((r) => r.id)), `${where}: More list members`);
      for (let i = 1; i < stop.more.length; i++) assert.ok(byNewest(stop.more[i - 1], stop.more[i]) <= 0, `${where}: More list order`);
    }
    // C9: when every stop is assessed, every published resource is reachable in this report.
    if (list.every((s) => s.stage)) {
      const reach = new Set(list.flatMap((s) => [...s.picks, ...s.more].map((r) => r.id)));
      assert.equal(reach.size, published.length, 'every published resource appears in the report');
    }
  }
  assert.ok(stops >= 2048 * 6 && picksSeen > 10000, `checked ${stops} stops and ${picksSeen} picks`);
  assert.ok(level > 1000, `the boundedness check compared ${level} candidate pairs that impact, theme and size left level`);
});
}

test('the choice is deterministic and falls back to the classic order without vectors', () => {
  for (const { state, stops } of reports.slice(0, 300)) {
    const again = report(state);
    assert.deepEqual(again.map((s) => s.picks.map((r) => r.id)), stops.map((s) => s.picks.map((r) => r.id)));
    for (const s of report(state, false)) for (const p of s.picks) assert.equal(p.because, null);
  }
});

test('label data: two distinct known themes per published resource, strands derived from them', () => {
  const themeIds = new Set(themes.map((t) => t.id));
  assert.equal(themeIds.size, 12);
  for (const r of published) {
    assert.ok(Array.isArray(r.topics) && r.topics.length === 2, `${r.id}: two themes`);
    assert.notEqual(r.topics[0], r.topics[1], `${r.id}: distinct themes`);
    for (const t of r.topics) assert.ok(themeIds.has(t), `${r.id}: unknown theme ${t}`);
    assert.deepEqual(r.strands, [...new Set(r.topics.map((t) => t.split('.')[0]))], `${r.id}: strands from themes`);
    assert.deepEqual(r.topics, labels.labels[r.id], `${r.id}: matches source/resource-labels.json`);
    if (labels.stage[r.id]) assert.equal(r.stage, labels.stage[r.id], `${r.id}: stage override applied`);
  }
  assert.equal(Object.keys(labels.labels).length, published.length, 'every published resource is labelled, nothing else');
  for (const t of themes) assert.ok(published.some((r) => r.topics.includes(t.id)), `theme ${t.id} has a resource`);
  for (const s of bank.scenarios) if (s.strand && s.slot) assert.ok(themeIds.has(s.slot), `scenario slot ${s.slot} is a theme`);
});

test('label data: impact follows the target-group rule, dates are well formed, vectors cover everything', () => {
  const words = (list) => new RegExp(`\\b(${list.join('|')})\\b`, 'i');
  const participant = words(['craftspeople', 'craft-people', 'craftsmen', 'artisans', 'makers', 'designers', 'artists', 'students', 'business leaders', 'smes', 'entrepreneurs', 'companies', 'micro-companies']);
  const system = words(['policy makers', 'policymakers', 'cluster managers', 'researchers', 'project coordinators', 'regional development agencies', 'incubators', 'hubs']);
  for (const r of published) {
    if (r.impactSource === 'target-groups') {
      const p = participant.test(r.targetGroups || '');
      const s = system.test(r.targetGroups || '');
      const want = [p && 'participant', s && 'system'].filter(Boolean);
      assert.deepEqual([...r.impact].sort(), want.sort(), `${r.id}: impact from "${r.targetGroups}"`);
    }
    assert.ok(['target-groups', 'override', 'spreadsheet'].includes(r.impactSource), `${r.id}: impactSource`);
    if (r.date !== null) {
      // A year alone is a date too; a month, when given, is still 1 to 12 and a day 1 to 31.
      const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(r.date);
      assert.ok(m && (!m[2] || (+m[2] >= 1 && +m[2] <= 12)) && (!m[3] || (+m[3] >= 1 && +m[3] <= 31)), `${r.id}: date ${r.date}`);
    }
    assert.ok(vec.has(r.id), `${r.id}: has a vector`);
  }
  for (const s of bank.scenarios) if (s.strand) assert.ok(vectors.queries[s.id], `${s.id}: has a query vector`);
});

// Golden: the picks of every stop of the same 2048 routes, hashed, as recommend() gives them (size = null). Made by
// sha256 of JSON.stringify of [route][stop] -> pick ids. If a change to the ranking is intended, recompute this
// value; otherwise it must not move.
// Recomputed 2026-11-29 after the FB-4 wording change regenerated eight query vectors (see docs/design/FB-4-wording-changes.md).
// Recomputed 2026-11-30, FB-6: stage became a similarity boost of 0.10. Before it was
// 0a8cdb8040b5838065671ba8ee8ab6b5dfc9a80118fbfcda5f11de0c0050c4bf, the order that drained the stage group first;
// the measured difference between the two is in docs/design/FB-6-ranking-variants.md.
// Recomputed 2026-11-30 after the route review's word changes regenerated 22 query vectors (see docs/design/ROUTE-REVIEW-2026-11.md); it was a01fef7a5a1fe78f530a859d7bd09fd8bd31ad097b805fc2fad98d623f895df2.
// Recomputed 2026-12-02 after CF graded themes (owner 2026-12-02): the theme key now ranks the gap's slot as a
// resource's primary theme above its secondary one, so the order inside a stop moved. The value is the replay hash of
// the study's variant W1 (a) 0.7/0.3 (`node work/review-shots/label-weights.mjs --hash W1a`), measured in
// docs/design/LABEL-WEIGHTS-STUDY.md. Before it was
// e8dde1b5037eca97a5836a658359c99503645d48f3bc56572206e2897d9534be, the ungraded 0/1 theme match.
const GOLDEN_NO_SIZE = 'f4c0efc3f44fbd5d5e55404dcf578035b7062a48403bdf186f7e4cadcc831076';
const picksHash = (list) => createHash('sha256').update(JSON.stringify(list.map(({ stops }) => stops.map((s) => s.picks.map((r) => r.id))))).digest('hex');

test('golden: with no size the picks of 2048 routes are the FB-6 order', () => {
  assert.ok(reports.length >= 2048);
  assert.equal(picksHash(reports), GOLDEN_NO_SIZE);
});

const idsOf = (list) => list.map(({ stops }) => stops.map((s) => s.picks.map((r) => r.id)));

test('omitted, null and undefined size give identical picks; a size without a table changes nothing', () => {
  const sample = routes.slice(0, 400);
  const base = sample.map((state) => ({ state, stops: report(state) }));
  const withUndefined = sample.map((state) => ({ state, stops: report(state, true, undefined, undefined) }));
  assert.deepEqual(idsOf(withUndefined), idsOf(base));
  const noTable = sample.map((state) => ({ state, stops: report(state, true, 'large', null) }));
  assert.deepEqual(idsOf(noTable), idsOf(base));
  // Classic order (no gaps, no vectors) too.
  for (const state of sample.slice(0, 100)) {
    const classic = idsOf([{ state, stops: report(state, false) }]);
    assert.deepEqual(idsOf([{ state, stops: report(state, false, 'large', null) }]), classic);
    assert.deepEqual(idsOf([{ state, stops: report(state, false, null, sizes) }]), classic);
  }
  for (const { stops } of base) for (const s of stops) for (const p of s.picks) assert.equal(p.sizeMatch, false);
});

test('a size changes some picks and matches some', () => {
  let changed = 0;
  let matched = 0;
  for (const band of BANDS) {
    const withSize = idsOf(reportsBySize[band]);
    const without = idsOf(reports);
    withSize.forEach((stops, i) => stops.forEach((ids, j) => { if (ids.join() !== without[i][j].join()) changed++; }));
    for (const { stops } of reportsBySize[band]) for (const s of stops) for (const p of s.picks) if (p.sizeMatch) matched++;
  }
  assert.ok(changed > 0, 'a size should change at least some picks');
  assert.ok(matched > 0, 'a size should match at least some picks');
});

test('size data: valid bands, published resources, evidence quoted from the resource', () => {
  assert.deepEqual(sizeData.bands, BANDS);
  const ids = Object.keys(sizes);
  assert.ok(ids.length >= 5);
  assert.deepEqual(ids, [...ids].sort(), 'keys in id order');
  for (const [id, entry] of Object.entries(sizes)) {
    const r = resources.find((x) => x.id === id);
    assert.ok(r && r.status === 'Published', `${id}: a published resource`);
    assert.ok(entry.sizes.length >= 1 && entry.sizes.every((s) => BANDS.includes(s)), `${id}: valid bands`);
    assert.ok(entry.evidence.length <= 80, `${id}: evidence length`);
    assert.ok(`${r.name}\n${r.description}`.includes(entry.evidence), `${id}: evidence "${entry.evidence}" is in the resource`);
  }
});
