/** Run from the repo root: node work/review-shots/label-weights.mjs [--reader <file>] [--hash <variant>]
 *
 * The owner's question: "Labels should have weights, for a more accurate assessment and resource matching", and "can the
 * embedding server put weights when it gives labels to files?" Nothing here changes the app. Three weight rules are read
 * off `app/data/resource-vectors.json` alone (zero-shot against each slot's core question, a leave-one-out vote of the
 * nearest labelled resources, and a blend of the two), their agreement with the 81 human labels is measured, and the
 * report's picks are replayed with those weights in place of today's 0/1 theme match. The replay is FB-6's: every rule of
 * `recommend()` kept, only the comparator made pluggable, over the contracts sample (2,064 routes) and 19,968 seeded
 * routes. Every number in the report it writes is computed here from `app/js` and `app/data`; nothing is typed in.
 *
 * Validation gate: the shipped order is the variant W1 (a) since CF graded themes (owner 2026-12-02), so its replay must
 * equal `recommend()` stop by stop on both samples (and on the contracts sample for every size band) and reproduce the
 * contracts golden hash. The script exits 1 if any of that fails, because every number after it would describe another
 * ranking. W0, the ungraded 0/1 match, stays in the tables as the order before graded themes.
 *
 * `--reader <file>` adds the blind-reading comparison: the reader's weights, the human labels and the vector rules
 * compared pairwise. Shape: `{ "rNNN": { "weights": { "<slot>": number }, "why": "...", "confidence": "..." } }`.
 *
 * `--hash <variant>` stops after the gate and prints that variant's picks hash over the contracts sample with
 * size = null, computed exactly as the gate computes the W0 hash. It writes no file.
 *
 * Writes docs/design/LABEL-WEIGHTS-STUDY.md and docs/design/label-weights-proposal.json and prints the same tables.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createJourney, getSituation, answer, isComplete, replay, scores, profile } from '../../app/js/pathfinder.js';
import { STAGES, stageFor, recommend, gapsFor, decodeVector, DUPLICATE, adjacentStages, eligible, strandsOf, STAGE_BOOST } from '../../app/js/recommend.js';

// GOLDEN = the contracts sample's recommend() picks hash, the constant recommend.contracts.test.mjs calls GOLDEN_NO_SIZE.
// It is the W1 (a) replay since CF graded themes (owner 2026-12-02); before the grading it was the W0 hash
// e8dde1b5037eca97a5836a658359c99503645d48f3bc56572206e2897d9534be, which the W0 replay still reproduces.
const GOLDEN = '48ae8799be2a03adfb306cb6498d7c607f1889fc168024d7d8d6b841bb144d8a';
const SEED = 20261108;
const S2_ROUTES = 19968;
const BANDS = ['micro', 'small', 'medium', 'large'];

/* the parameters of the study, fixed before any variant was measured and used unchanged throughout */
const KNN = [5, 9];            // the neighbour rule, at two neighbourhood sizes
const BLEND_HALF = 0.5;        // blend = half zero-shot, half neighbours (the mean of the two k)
const FLOOR = 0.25;            // a slot is kept while it carries at least FLOOR of the top slot's score
const TOP_KEEP = 3;            // ... and at most TOP_KEEP slots are kept
const CAND_MIN = 0.15;         // a weight of at least this puts a resource in the slot's strand and counts as a match
const HYBRID_MARGIN = 0.05;    // the blend may add a third theme when it is within this of the human secondary's score
const HYBRID_CAP = 0.2;        // the added theme's weight is capped at this
const PRIM_W = 0.7;            // W1: the human primary's weight (the alternate grading is 0.6/0.4)
const LAMBDAS = [0.05, 0.1, 0.2];
const ETHICS_W = 0.2;          // the ethics table: a pick "serves the ethics gap" at this weight on the gap's slot
const LIST_CHANGED = 25;
const DISAGREE = 15;
const LOOSE_MARGIN = 0.05;
const CASES = [
  { name: 'A', stop: 'business', bad: 'r082', scenario: 'business.circular', ids: 'cluster-manager cross-border embedded embedded embedded ad-hoc embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded' },
  { name: 'B', stop: 'digital', bad: 'r060', scenario: 'digital.datashare', ids: 'cluster-manager cross-border ad-hoc unsure unsure regular unsure embedded unsure embedded embedded ad-hoc embedded none ad-hoc unsure' },
  { name: 'B2', stop: 'digital', bad: 'r060', scenario: 'digital.share.support', ids: 'cluster-manager cross-border embedded embedded embedded none embedded none embedded embedded embedded embedded embedded embedded embedded embedded embedded' },
];
const OUT_MD = new URL('../../docs/design/LABEL-WEIGHTS-STUDY.md', import.meta.url);
const OUT_JSON = new URL('../../docs/design/label-weights-proposal.json', import.meta.url);
const STARTED = Date.now();
const READER_ARG = (() => {
  const i = process.argv.indexOf('--reader');
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
})();
const HASH_ARG = (() => {
  const i = process.argv.indexOf('--hash');
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
})();

const load = (name) => JSON.parse(readFileSync(new URL(`../../app/data/${name}.json`, import.meta.url), 'utf8'));
const bank = load('journey');
const RES = load('resources');
const vectors = load('resource-vectors');
const sizes = load('resource-sizes').sizes;
const strandsDoc = load('strands');
const strands = Array.isArray(strandsDoc) ? strandsDoc : strandsDoc.strands;
const STOP = strands.map((s) => s.id);
const NS = STOP.length;
const N = RES.length;
const RIDX = new Map(RES.map((r, i) => [r.id, i]));
const NAME = RES.map((r) => r.name);
const scenarioOf = new Map(bank.scenarios.map((s) => [s.id, s]));
const labelsDoc = JSON.parse(readFileSync(new URL('../../source/resource-labels.json', import.meta.url), 'utf8'));
const SLOTS = Object.keys(labelsDoc.themes);
const SLOTI = new Map(SLOTS.map((s, i) => [s, i]));
const SIDE = Object.fromEntries(STOP.map((st) => [st, SLOTS.filter((s) => s.startsWith(`${st}.`))]));
const LAB = labelsDoc.labels;
const PUB = RES.filter((r) => LAB[r.id]);
const PUBI = PUB.map((r) => RIDX.get(r.id));
if (PUB.length !== Object.keys(LAB).length) throw new Error(`${PUB.length} labelled resources are published, ${Object.keys(LAB).length} in the labels file`);

/* ------------------------------------------------------------------ */
/* the shipped terms, transcribed once (as in rank-variants.mjs)          */

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
const cosOf = (a, b) => (a && b ? dot(a, b) : -1);
const vecOf = RES.map((r) => (vectors.resources[r.id] ? decodeVector(vectors.resources[r.id]) : null));
const QUERY = Object.keys(vectors.queries);
const QIDX = new Map(QUERY.map((id, i) => [id, i]));
const QVEC = new Map(QUERY.map((id) => [id, decodeVector(vectors.queries[id])]));
const COS = new Float64Array(QUERY.length * N);
for (let q = 0; q < QUERY.length; q++) for (let i = 0; i < N; i++) COS[q * N + i] = cosOf(vecOf[i], QVEC.get(QUERY[q]));
const DUP = new Float64Array(N * N);
for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) DUP[a * N + b] = cosOf(vecOf[a], vecOf[b]);

const stageGroups = (stage) => {
  const order = [stage, ...adjacentStages(stage)];
  for (const s of STAGES) if (!order.includes(s)) order.push(s);
  const at = new Map(order.map((s, i) => [s, i]));
  return Int8Array.from(RES, (r) => at.get(r.stage) ?? order.length);
};
const GROUP = Object.fromEntries(STAGES.map((s) => [s, stageGroups(s)]));
const BOOST = Object.fromEntries(STAGES.map((s) => [s, Float64Array.from(GROUP[s], (g) => (g === 0 ? 1 : g === 1 ? 0.5 : 0))]));
const impactRank = (list, user) => (user === 'both' ? (list.length > 0 ? 0 : 1) : list.includes(user) ? 0 : 1);
const IMPACTS = ['participant', 'system', 'both'];
const IMPACT = Object.fromEntries(IMPACTS.map((u) => [u, Int8Array.from(RES, (r) => impactRank(r.impact || [], u))]));
const THEME = Object.fromEntries(SLOTS.map((slot) => [slot, Int8Array.from(RES, (r) => (Array.isArray(r.topics) && r.topics.includes(slot) ? 0 : 1))]));
const NO_SLOT = Int8Array.from(RES, () => 1);
/** a follow-up gap has no slot: every weight is 0 there, which is today's no-op read as a number. */
const NO_W = new Float64Array(N);
const SIZERANK = Object.fromEntries([null, ...BANDS].map((band) => [String(band), Int8Array.from(RES, (r) => {
  const entry = band ? sizes[r.id] : null;
  return entry ? (entry.sizes.includes(band) ? 0 : 2) : 1;
})]));
const CANDS = Object.fromEntries(STOP.map((id) => [id, RES.map((r, i) => i).filter((i) => strandsOf(RES[i]).includes(id) && eligible(RES[i]))]));
/** membership in today's candidate list per strand, so a pick outside it can be counted */
const IN_CAND = Object.fromEntries(STOP.map((id) => { const a = new Uint8Array(N); for (const i of CANDS[id]) a[i] = 1; return [id, a]; }));

function categoryRank(category) {
  if (typeof category !== 'string') return 9;
  if (category.includes('(T1)')) return 1;
  if (category.includes('(T2)')) return 2;
  if (category.includes('(T3)')) return 3;
  return 9;
}
/** recommend()'s tail, with the primary strand read from a table so a weighted variant can differ there too. */
const tailOf = (primary) => (a, b, strandIdx) => {
  const pa = primary[a] === strandIdx ? 0 : 1;
  const pb = primary[b] === strandIdx ? 0 : 1;
  if (pa !== pb) return pa - pb;
  const A = RES[a];
  const B = RES[b];
  const la = A.link ? 0 : 1;
  const lb = B.link ? 0 : 1;
  if (la !== lb) return la - lb;
  const ca = categoryRank(A.category);
  const cb = categoryRank(B.category);
  if (ca !== cb) return ca - cb;
  return String(A.name).localeCompare(String(B.name));
};
const STRAND_IDX = (s) => STOP.indexOf(s);
const TAIL = tailOf(Int8Array.from(RES, (r) => STRAND_IDX(strandsOf(r)[0] ?? '')));
const cosDesc = (a, b, c) => (COS[c.co + a] !== COS[c.co + b] ? COS[c.co + b] - COS[c.co + a] : 0);
const adjDesc = (a, b, c) => {
  const va = COS[c.co + a] + c.b * c.boost[a];
  const vb = COS[c.co + b] + c.b * c.boost[b];
  return va !== vb ? vb - va : 0;
};
/** (b): the shipped similarity term with the weight added to it. */
const adjLambda = (a, b, c) => {
  const va = COS[c.co + a] + c.b * c.boost[a] + c.lam * c.w[a];
  const vb = COS[c.co + b] + c.b * c.boost[b] + c.lam * c.w[b];
  return va !== vb ? vb - va : 0;
};

/* ------------------------------------------------------------------ */
/* 1. the three weight rules                                            */

const slotScenarios = (slot) => bank.slots.find((x) => x.id === slot).ask.map((id) => scenarioOf.get(id));
const SLOTQ = SLOTS.map((s) => {
  const core = slotScenarios(s).filter((x) => x.kind === 'core');
  if (core.length !== 1) throw new Error(`slot ${s} has ${core.length} core scenarios, expected one`);
  if (!vectors.queries[core[0].id]) throw new Error(`slot ${s}: no query vector for ${core[0].id}`);
  return core[0].id;
});
const SLOTDESK = SLOTS.map((s) => slotScenarios(s).filter((x) => x.kind !== 'core').map((x) => x.id));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const standardise = (a) => {
  const m = mean(a);
  const sd = Math.sqrt(mean(a.map((x) => (x - m) ** 2))) || 1;
  return a.map((x) => (x - m) / sd);
};
const softmax = (a) => {
  const mx = Math.max(...a);
  const e = a.map((x) => Math.exp(x - mx));
  return normalise(e);
};
const normalise = (a) => {
  const s = a.reduce((x, y) => x + y, 0) || 1;
  return a.map((x) => x / s);
};
/** how far a desk variant of a slot is from its core question, over all 28 of them */
const DESK_SIM = (() => {
  const v = [];
  SLOTS.forEach((_, j) => {
    const a = QVEC.get(SLOTQ[j]);
    for (const id of SLOTDESK[j]) v.push(dot(a, QVEC.get(id)));
  });
  return { n: v.length, min: Math.min(...v), mean: mean(v), max: Math.max(...v) };
})();
/** query vectors that are neither a slot's core question nor one of its desk rewordings: follow-up questions */
const FOLLOWUP_Q = bank.scenarios.filter((s) => s.kind === 'followup' && vectors.queries[s.id]).length;
/** zero-shot: the resource's 12 core-question cosines, standardised over its own slots, softmaxed to sum 1. */
const zeroShot = (i) => softmax(standardise(SLOTS.map((_, j) => COS[QIDX.get(SLOTQ[j]) * N + i])));
/** the desk variants averaged in with the core question: a sensitivity, not a rule any variant uses. */
const zeroShotAll = (i) => softmax(standardise(SLOTS.map((_, j) => mean([SLOTQ[j], ...SLOTDESK[j]].map((id) => COS[QIDX.get(id) * N + i])))));
/** leave-one-out neighbour vote: among the k nearest other labelled resources, the share of label weight per slot. */
function neighbourVote(i, k) {
  const me = vecOf[i];
  const near = [];
  for (const j of PUBI) {
    if (j === i) continue;
    near.push([dot(me, vecOf[j]), j]);
  }
  near.sort((a, b) => b[0] - a[0]);
  const w = SLOTS.map(() => 0);
  for (const [, j] of near.slice(0, k)) {
    const [p, s] = LAB[RES[j].id];
    w[SLOTI.get(p)] += 2;
    w[SLOTI.get(s)] += 1;
  }
  return normalise(w);
}
/** keep the top slots while they carry at least FLOOR of the best one, at most TOP_KEEP, then renormalise to sum 1. */
function quantise(sc) {
  const order = sc.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]);
  const top = order[0][0];
  const keep = [];
  for (const [x, i] of order) {
    if (keep.length >= TOP_KEEP || x < FLOOR * top) break;
    keep.push(i);
  }
  const sum = keep.reduce((a, i) => a + sc[i], 0) || 1;
  const out = SLOTS.map(() => 0);
  for (const i of keep) out[i] = sc[i] / sum;
  return { w: out, n: keep.length };
}
const SCORE = { zs: new Array(N).fill(null), nb5: new Array(N).fill(null), nb9: new Array(N).fill(null), bl: new Array(N).fill(null), zsa: new Array(N).fill(null) };
const WT = { zs: new Array(N).fill(null), nb5: new Array(N).fill(null), nb9: new Array(N).fill(null), bl: new Array(N).fill(null) };
for (const i of PUBI) {
  const z = zeroShot(i);
  const n5 = neighbourVote(i, KNN[0]);
  const n9 = neighbourVote(i, KNN[1]);
  const bl = normalise(SLOTS.map((_, j) => BLEND_HALF * z[j] + (1 - BLEND_HALF) * (n5[j] + n9[j]) / 2));
  SCORE.zs[i] = z;
  SCORE.nb5[i] = n5;
  SCORE.nb9[i] = n9;
  SCORE.bl[i] = bl;
  SCORE.zsa[i] = zeroShotAll(i);
  WT.zs[i] = quantise(z).w;
  WT.nb5[i] = quantise(n5).w;
  WT.nb9[i] = quantise(n9).w;
  WT.bl[i] = quantise(bl).w;
}
const KEPT = PUBI.map((i) => quantise(SCORE.bl[i]).n);
/** W1: the human pair graded. */
const humanWeights = (i, prim = PRIM_W) => {
  const [p, s] = LAB[RES[i].id];
  const w = SLOTS.map(() => 0);
  w[SLOTI.get(p)] = prim;
  w[SLOTI.get(s)] = 1 - prim;
  return w;
};
/** W3: the human pair scaled by (1 - t) plus the blend's best other slot at t = min(HYBRID_CAP, its share), when that
 *  slot's blend score is within HYBRID_MARGIN of the human secondary's. */
function hybridWeights(i) {
  const [p, s] = LAB[RES[i].id];
  const sc = SCORE.bl[i];
  const w = SLOTS.map(() => 0);
  const ip = SLOTI.get(p);
  const is = SLOTI.get(s);
  let other = -1;
  let otherSc = -1;
  for (let j = 0; j < SLOTS.length; j++) {
    if (j === ip || j === is) continue;
    if (sc[j] > otherSc) { otherSc = sc[j]; other = j; }
  }
  const join = other >= 0 && otherSc >= sc[is] - HYBRID_MARGIN;
  const t = join ? Math.min(HYBRID_CAP, otherSc / (sc[ip] + sc[is] + otherSc)) : 0;
  w[ip] = PRIM_W * (1 - t);
  w[is] = (1 - PRIM_W) * (1 - t);
  if (join) w[other] = t;
  return { w, added: join ? SLOTS[other] : null, t };
}
const HYB = PUBI.map((i) => hybridWeights(i));
const HY_ADDED = new Array(N).fill(null);
const HY_T = new Array(N).fill(0);
const HYBW = new Array(N).fill(null);
HYB.forEach((h, k) => {
  HY_ADDED[PUBI[k]] = h.added;
  HY_T[PUBI[k]] = h.t;
  HYBW[PUBI[k]] = h.w;
});
const ADDED3 = HYB.filter((h) => h.added && h.t >= CAND_MIN).length;

/* the weight tables: per set and slot, the weight of every resource, the 0/1 match it implies, its strand sets, and
   the primary strand a weighted label gives (the highest-weight strand, slot order breaking ties) */
const SETS = {
  hum: (i) => humanWeights(i),
  hum60: (i) => humanWeights(i, 0.6),
  bl: (i) => Array.from(WT.bl[i]),
  hy: (i) => Array.from(HYBW[i]),
};
const WSET = {};
const MSET = {};
for (const key of Object.keys(SETS)) {
  const vec = PUBI.map((i) => SETS[key](i));
  const byIdx = new Map(PUBI.map((i, k) => [i, vec[k]]));
  WSET[key] = SLOTS.map((s) => Float64Array.from(RES, (r, i) => (byIdx.has(i) ? byIdx.get(i)[SLOTI.get(s)] : 0)));
  MSET[key] = SLOTS.map((s) => {
    const w = WSET[key][SLOTI.get(s)];
    return Int8Array.from(RES, (_, i) => (w[i] >= CAND_MIN ? 0 : 1));
  });
}
const WSTRAND = {};
for (const key of Object.keys(SETS)) {
  const primary = Int8Array.from(RES, () => -1);
  const cand = Object.fromEntries(STOP.map((st) => [st, []]));
  for (const i of PUBI) {
    if (!eligible(RES[i])) continue;
    let best = -1;
    let bestW = -1;
    STOP.forEach((st, k) => {
      const w = Math.max(...SIDE[st].map((s) => WSET[key][SLOTI.get(s)][i]));
      if (w >= CAND_MIN) cand[st].push(i);
      if (w > bestW) { bestW = w; best = k; }
    });
    primary[i] = bestW >= CAND_MIN ? best : -1;
  }
  WSTRAND[key] = { primary, cand, tail: tailOf(primary) };
}
/** W0/W1 candidates and primary strand are the shipped ones: the graded human pair never crosses CAND_MIN downward. */

/* ------------------------------------------------------------------ */
/* 3. the variants: the comparator and the weight table it reads         */

const VARIANTS = [
  {
    key: 'W0',
    name: 'W0 before graded themes (theme match 0 or 1)',
    order: `impact, theme 0/1, size, cosine + ${STAGE_BOOST.toFixed(2)} own / ${(STAGE_BOOST / 2).toFixed(2)} adjacent, tail`,
    set: 'hum',
    b: STAGE_BOOST,
    cmp: (a, x, c) => c.im[a] - c.im[x] || c.tr[a] - c.tr[x] || c.sr[a] - c.sr[x] || adjDesc(a, x, c) || c.tail(a, x, c.si),
  },
];
function addVariant(pfx, label, set, mode, lam) {
  if (mode === 'a') {
    VARIANTS.push({
      key: pfx, name: `${label} — (a) the weight in place of the 0/1 match`, set, b: STAGE_BOOST,
      order: `impact, weight desc, size, cosine + ${STAGE_BOOST.toFixed(2)} stage, tail`,
      cmp: (a, x, c) => c.im[a] - c.im[x] || c.w[x] - c.w[a] || c.sr[a] - c.sr[x] || adjDesc(a, x, c) || c.tail(a, x, c.si),
    });
  } else {
    VARIANTS.push({
      key: `${pfx}-l${lam.toFixed(2)}`, name: `${label} — (b) 0/1 kept, + λ ${lam.toFixed(2)}·weight`, set, b: STAGE_BOOST, lam,
      order: `impact, theme 0/1, size, cosine + ${STAGE_BOOST.toFixed(2)} stage + ${lam.toFixed(2)}·weight, tail`,
      cmp: (a, x, c) => c.im[a] - c.im[x] || c.tr[a] - c.tr[x] || c.sr[a] - c.sr[x] || adjLambda(a, x, c) || c.tail(a, x, c.si),
    });
  }
}
const WEIGHT_SETS = [['W1a', 'hum', `W1 human pair graded ${PRIM_W.toFixed(1)}/${(1 - PRIM_W).toFixed(1)}`], ['W1a60', 'hum60', 'W1 human pair graded 0.6/0.4'], ['W2a', 'bl', 'W2 vector weights (blend)'], ['W3a', 'hy', 'W3 hybrid']];
for (const [pfx, set, label] of WEIGHT_SETS) {
  addVariant(pfx, label, set, 'a');
  for (const lam of LAMBDAS) addVariant(pfx, label, set, 'b', lam);
}
const variantOf = Object.fromEntries(VARIANTS.map((v) => [v.key, v]));
const W0 = variantOf.W0;
/** The gate replays the shipped order, which is W1 (a) since CF graded themes (owner 2026-12-02). */
const GATE = variantOf.W1a;
const A_KEYS = WEIGHT_SETS.map(([k]) => k);
const B_KEYS = VARIANTS.filter((v) => v.lam).map((v) => v.key);
const LIST_KEYS = () => [A_KEYS[0], A_KEYS[0] + '60', ...A_KEYS.slice(1)];

/* ------------------------------------------------------------------ */
/* routes: the contracts test's shape                                   */

function makeRand(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}
function walk(rand, first) {
  let state = createJourney(bank);
  for (let i = 0; i < 60 && !isComplete(state); i++) {
    const options = getSituation(bank, state).options;
    const id = i < first.length ? first[i] : options[Math.floor(rand() * options.length)].id;
    state = answer(bank, state, id);
  }
  return state;
}
const SEATS = scenarioOf.get(bank.seat).options.map((o) => o.id);
const SCOPES = scenarioOf.get(bank.scope).options.map((o) => o.id);
const S1_PER_START = 2048 / (SEATS.length * SCOPES.length);
function buildPlans(perStart, seed) {
  const rand = makeRand(seed);
  const plans = [];
  for (const seat of SEATS) for (const scope of SCOPES) for (let k = 0; k < perStart; k++) plans.push(planRoute(walk(rand, [seat, scope])));
  return plans;
}
function planRoute(state) {
  const scoreById = scores(bank, state);
  const prof = profile(bank, state);
  const seat = state.history.find((h) => h.scenarioId === bank.seat)?.optionId ?? null;
  const scope = state.history.find((h) => h.scenarioId === bank.scope)?.optionId ?? null;
  return {
    seat,
    scope,
    desk: prof.desk,
    impact: prof.impact,
    stops: strands.map((strand) => {
      const score = scoreById[strand.id] ?? null;
      const stage = stageFor(score);
      const gaps = stage ? gapsFor(state.history, strand.id, vectors, bank.maxStrength, bank) : [];
      const real = gaps.filter((g) => g.soft || g.weight > 1);
      const pool = real.length > 0 ? real : gaps;
      const near = pool.length ? pool.filter((g) => g.weight >= pool[0].weight - 1) : [];
      return {
        strand: strand.id,
        score,
        stage,
        gaps,
        near: stage ? near.map((g) => ({ scenarioId: g.scenarioId, label: g.label, soft: g.soft, weight: g.weight, slot: g.slot })) : [],
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* one stop: recommend()'s gap path with the comparator and labels pluggable */

const REM = new Int32Array(N);
const CLEAN = new Int32Array(N);

function pickStop(plan, sp, used, v, size, st, rows) {
  if (!sp.stage) return [];
  if (sp.near.length === 0) {
    // the classic order reads no theme term at all, so it is the same under every variant
    if (st) st.classic++;
    return recommend(RES, sp.strand, sp.stage, plan.impact, 2, used, sp.gaps, vectors, size, sizes).map((r) => RIDX.get(r.id));
  }
  const weighted = v.key !== 'W0';
  const ws = WSTRAND[v.set];
  const cand = weighted ? ws.cand[sp.strand] : CANDS[sp.strand];
  const ctx = {
    g: GROUP[sp.stage],
    im: IMPACT[plan.impact],
    sr: SIZERANK[String(size)],
    boost: BOOST[sp.stage],
    tr: null,
    w: null,
    co: 0,
    b: v.b || 0,
    lam: v.lam || 0,
    si: STRAND_IDX(sp.strand),
    tail: weighted ? ws.tail : TAIL,
  };
  const picks = [];
  for (let k = 0; k < 2; k++) {
    const gap = sp.near[k % sp.near.length];
    const slot = gap.slot;
    ctx.co = QIDX.get(gap.scenarioId) * N;
    /** the 0/1 theme match a variant implies: today's, or weight ≥ CAND_MIN, which for a human pair is topics.includes */
    ctx.tr = !slot ? NO_SLOT : MSET[v.set][SLOTI.get(slot)];
    ctx.w = slot ? WSET[v.set][SLOTI.get(slot)] : NO_W;
    const taken = picks.map((p) => p.idx);
    let nRem = 0;
    let nClean = 0;
    for (let t = 0; t < cand.length; t++) {
      const i = cand[t];
      if (used.has(RES[i].id) || taken.includes(i)) continue;
      REM[nRem++] = i;
      if (!taken.some((p) => DUP[p * N + i] >= DUPLICATE)) CLEAN[nClean++] = i;
    }
    const nPool = nClean > 0 ? nClean : nRem;
    if (nPool === 0) break;
    const pool = nClean > 0 ? CLEAN : REM;
    let best = pool[0];
    for (let t = 1; t < nPool; t++) if (v.cmp(pool[t], best, ctx) < 0) best = pool[t];

    const cBest = COS[ctx.co + best];
    let bestMatched = -Infinity;
    let loose = false;
    for (let t = 0; t < nPool; t++) {
      const i = pool[t];
      const c = COS[ctx.co + i];
      if (ctx.im[i] <= ctx.im[best] && ctx.tr[i] <= ctx.tr[best] && c > bestMatched) bestMatched = c;
      if (!loose && (ctx.im[best] === 1 || (slot && ctx.tr[best] === 1)) && ctx.im[i] === 0 && (!slot || ctx.tr[i] === 0) && c >= cBest + LOOSE_MARGIN) loose = true;
    }
    picks.push({
      idx: best,
      gap,
      slot,
      cos: cBest,
      group: ctx.g[best],
      impactOk: ctx.im[best] === 0,
      matchOk: !slot || ctx.tr[best] === 0,
      humanOk: !slot || THEME[slot][best] === 0,
      weight: slot ? WSET[v.set][SLOTI.get(slot)][best] : 0,
      sizeRank: ctx.sr[best],
      regret: bestMatched - cBest,
      loose,
    });
  }
  if (rows) rows.push(...picks);
  return picks.map((p) => p.idx);
}

function runReport(plan, v, size) {
  const used = new Set();
  return plan.stops.map((sp) => {
    const rows = [];
    const ids = pickStop(plan, sp, used, v, size, null, rows);
    ids.forEach((i) => used.add(RES[i].id));
    return rows;
  });
}

/* ------------------------------------------------------------------ */
/* 2. the accuracy of each rule against the human labels                 */

const RULES = [['zs', 'zero-shot'], ['nb5', `neighbours k=${KNN[0]}`], ['nb9', `neighbours k=${KNN[1]}`], ['bl', 'blend']];
/** how many of the rules read the human labels as input (the neighbour vote and, through it, the blend) */
const VOTING = RULES.filter(([k]) => k !== 'zs').length;
const accuracy = (get) => {
  let t1 = 0; let p2 = 0; let b2 = 0; let b3 = 0; let w = 0;
  const kept = [0, 0, 0, 0];
  for (const i of PUBI) {
    const [p, s] = LAB[RES[i].id];
    const sc = get(i);
    const order = sc.map((x, j) => [x, j]).sort((a, b) => b[0] - a[0]).map((x) => SLOTS[x[1]]);
    if (order[0] === p) t1++;
    if (order[1] === p) p2++;
    if (order.slice(0, 2).includes(p) && order.slice(0, 2).includes(s)) b2++;
    if (order.slice(0, 3).includes(p) && order.slice(0, 3).includes(s)) b3++;
    const sum = sc.reduce((a, b) => a + b, 0) || 1;
    w += (sc[SLOTI.get(p)] + sc[SLOTI.get(s)]) / sum;
    const desc = [...sc].sort((a, b) => b - a);
    let n = 0;
    while (n < TOP_KEEP && desc[n] >= FLOOR * desc[0]) n++;
    kept[Math.min(n, 3)]++;
  }
  const n = PUB.length;
  return { t1: (100 * t1) / n, p2: (100 * (t1 + p2)) / n, b2: (100 * b2) / n, b3: (100 * b3) / n, w: w / n, kept };
};
const COSMIN = { min: Infinity, max: -Infinity };
for (const i of PUBI) for (const c of SLOTS.map((_, j) => COS[QIDX.get(SLOTQ[j]) * N + i])) {
  COSMIN.min = Math.min(COSMIN.min, c);
  COSMIN.max = Math.max(COSMIN.max, c);
}
const RAWACC = accuracy((i) => SLOTS.map((_, j) => COS[QIDX.get(SLOTQ[j]) * N + i]));
/** the mean spread of one resource's 12 core-question cosines: what a weight times λ has to be seen against. */
const COSSPREAD = mean(PUBI.map((i) => {
  const c = SLOTS.map((_, j) => COS[QIDX.get(SLOTQ[j]) * N + i]);
  return Math.max(...c) - Math.min(...c);
}));
const ZSALL = accuracy((i) => SCORE.zsa[i]);
const ACC = Object.fromEntries(RULES.map(([k]) => [k, { raw: accuracy((i) => SCORE[k][i]), q: accuracy((i) => WT[k][i]) }]));
/** per column, which rule leads: stated from the table, never assumed */
const ACC_COLS = [['t1', 'top-1'], ['p2', 'primary in top-2'], ['b2', 'both in top-2'], ['b3', 'both in top-3'], ['w', 'weight on the human pair']];
const ACC_LEAD = Object.fromEntries(ACC_COLS.map(([c]) => {
  let b = null;
  for (const [k, name] of RULES) if (!b || ACC[k].q[c] > b.v) b = { k, name, v: ACC[k].q[c] };
  return [c, b];
}));
const ACC_LEAD_LINE = ACC_COLS.map(([c, label]) => `${label}: ${ACC_LEAD[c].name} ${c === 'w' ? `${(100 * ACC_LEAD[c].v).toFixed(1)}%` : `${ACC_LEAD[c].v.toFixed(1)}%`}`).join(', ');
const ACC_WINNERS = new Set(Object.values(ACC_LEAD).map((b) => b.name));
const T1_RANK = RULES.map(([k, name]) => [name, ACC[k].q.t1]).sort((a, b) => b[1] - a[1]);
/** the resources a weight vector puts the most outside the human pair */
function disagreements(get, n = DISAGREE) {
  const rows = [];
  for (const i of PUBI) {
    const [p, s] = LAB[RES[i].id];
    const w = get(i);
    rows.push({ i, id: RES[i].id, off: 1 - (w[SLOTI.get(p)] + w[SLOTI.get(s)]), p, s, w });
  }
  rows.sort((a, b) => b.off - a.off);
  return rows.slice(0, n);
}

/* ------------------------------------------------------------------ */
/* the validation gate: it runs before anything is measured              */

function gateRun(plans, size, label) {
  let stops = 0;
  let picks = 0;
  let mismatch = 0;
  const first = [];
  const lists = [];
  for (const plan of plans) {
    const used = new Set();
    const row = [];
    for (const sp of plan.stops) {
      stops++;
      const mine = pickStop(plan, sp, used, GATE, size, null, null);
      const app = sp.stage ? recommend(RES, sp.strand, sp.stage, plan.impact, 2, used, sp.gaps, vectors, size, sizes).map((r) => RIDX.get(r.id)) : [];
      if (mine.length !== app.length || mine.some((i, k) => i !== app[k])) {
        mismatch++;
        if (first.length < 3) first.push(`${plan.seat}/${plan.scope} ${sp.strand}: [${mine.map((i) => RES[i].id)}] vs [${app.map((i) => RES[i].id)}]`);
      }
      mine.forEach((i) => used.add(RES[i].id));
      picks += mine.length;
      row.push(mine.map((i) => RES[i].id));
    }
    lists.push(row);
  }
  const hash = createHash('sha256').update(JSON.stringify(lists)).digest('hex');
  return { label, size, stops, picks, mismatch, first, hash, golden: hash === GOLDEN };
}

const S1 = buildPlans(S1_PER_START, SEED);
const S2 = buildPlans(Math.round(S2_ROUTES / (SEATS.length * SCOPES.length)), SEED);

/** One variant's picks over the contracts sample, in the shape `recommend.contracts.test.mjs` hashes. */
function hashRun(plans, size, v) {
  const lists = [];
  for (const plan of plans) {
    const used = new Set();
    const row = [];
    for (const sp of plan.stops) {
      const mine = pickStop(plan, sp, used, v, size, null, null);
      mine.forEach((i) => used.add(RES[i].id));
      row.push(mine.map((i) => RES[i].id));
    }
    lists.push(row);
  }
  return { hash: createHash('sha256').update(JSON.stringify(lists)).digest('hex'), routes: plans.length };
}
const gates = [gateRun(S1, null, 'S1, size = null'), gateRun(S2, null, 'S2, size = null'), ...BANDS.map((b) => gateRun(S1, b, `S1, size = ${b}`))];
const gateOk = gates.every((g) => g.mismatch === 0);
const goldenOk = gates[0].golden;
const boostOk = GATE.b === STAGE_BOOST;
if (!gateOk || !goldenOk || !boostOk) {
  for (const g of gates) if (g.mismatch) console.error(`${g.label}: ${g.mismatch} stops differ, first: ${g.first.join('; ')}`);
  if (!goldenOk) console.error(`${GATE.key} replays to ${gates[0].hash}, not the contracts golden ${GOLDEN}`);
  if (!boostOk) console.error(`${GATE.key}'s boost ${GATE.b} is not the shipped STAGE_BOOST ${STAGE_BOOST}`);
  console.error('The replay of today is not the shipped ranking, so no number below would describe it. Stopping.');
  process.exit(1);
}
console.error(`[gate ok: ${gates.length} runs, ${gates.reduce((s, g) => s + g.stops, 0)} stops, 0 differ, ${GATE.key} hash = ${gates[0].hash} = golden]`);

if (HASH_ARG) {
  const v = variantOf[HASH_ARG];
  if (!v) {
    console.error(`--hash ${HASH_ARG}: no such variant (${VARIANTS.map((x) => x.key).join(', ')})`);
    process.exit(1);
  }
  const { hash, routes } = hashRun(S1, null, v);
  console.log(`${v.key} (${v.name}) on the contracts sample, size = null, ${routes} routes: ${hash}`);
  process.exit(0);
}

/* ------------------------------------------------------------------ */
/* the samples                                                          */

const SL = 6;
function newStats() {
  return {
    stops: 0, picks: 0, classic: 0, routes: 0,
    routesChanged: 0, stopsChanged: 0, slotsChanged: 0, picksLost: 0,
    byStrand: Object.fromEntries(STOP.map((s) => [s, { stops: 0, changed: 0 }])),
    labelLost: 0, labelGained: 0,
    humanOk: 0, slotPicks: 0, impactOk: 0, misfit: 0, loose: 0, cos: 0, regretBig: 0,
    eth: { picks: 0, strong: 0, human: 0, meanW: 0, reach: new Set() },
    reachStrand: Object.fromEntries(STOP.map((s) => [s, new Set()])),
    newCandBy: Object.fromEntries(STOP.map((s) => [s, 0])),
    reachAll: new Set(),
    pickCount: new Int32Array(N),
    fewer2: 0, zero: 0, dupPairs: 0, pairs: 0,
    changed: [], worseCos: 0, worseBoth: 0,
  };
}
/** what every pick contributes to its variant's stats, today included. */
function count(st, sp, row) {
  const id = RES[row.idx].id;
  if (row.impactOk) st.impactOk++;
  if (row.slot) {
    st.slotPicks++;
    if (row.humanOk) st.humanOk++;
    if (row.slot.startsWith('ethics.')) {
      st.eth.picks++;
      if (row.weight >= ETHICS_W) st.eth.strong++;
      if (row.humanOk) st.eth.human++;
      st.eth.meanW += row.weight;
      st.eth.reach.add(id);
    }
  }
  if (!row.impactOk || !row.humanOk) st.misfit++;
  st.cos += row.cos;
  if (row.regret >= LOOSE_MARGIN) st.regretBig++;
  if (row.loose) st.loose++;
  st.reachStrand[sp.strand].add(id);
  if (!IN_CAND[sp.strand][row.idx]) st.newCandBy[sp.strand]++;
  st.reachAll.add(id);
  st.pickCount[row.idx]++;
}
function runSample(plans, size, keepKeys) {
  const stats = Object.fromEntries(VARIANTS.map((v) => [v.key, newStats()]));
  const total = plans.length * NS * 2;
  const B = {
    idx: new Int32Array(total).fill(-1),
    cos: new Float64Array(total),
    group: new Int8Array(total),
    impactOk: new Uint8Array(total),
    matchOk: new Uint8Array(total),
    humanOk: new Uint8Array(total),
  };
  const keep = new Set(keepKeys);
  /** first pass: today, in full, and the base every other variant is compared against. */
  const v0 = W0;
  const st = stats.W0;
  for (let ri = 0; ri < plans.length; ri++) {
    const plan = plans[ri];
    const used = new Set();
    for (let si = 0; si < NS; si++) {
      const sp = plan.stops[si];
      const rows = [];
      const ids = pickStop(plan, sp, used, v0, size, st, rows);
      ids.forEach((i) => used.add(RES[i].id));
      const at = (ri * NS + si) * 2;
      st.stops++;
      st.byStrand[sp.strand].stops++;
      st.picks += ids.length;
      if (sp.stage) {
        if (ids.length < 2) st.fewer2++;
        if (ids.length === 0) st.zero++;
        if (ids.length === 2) {
          st.pairs++;
          if (DUP[ids[0] * N + ids[1]] >= DUPLICATE) st.dupPairs++;
        }
      }
      for (let k = 0; k < 2; k++) {
        const r = rows[k];
        if (!r) continue;
        B.idx[at + k] = r.idx;
        B.cos[at + k] = r.cos;
        B.group[at + k] = Math.min(r.group, 3);
        B.impactOk[at + k] = r.impactOk ? 1 : 0;
        B.matchOk[at + k] = r.matchOk ? 1 : 0;
        B.humanOk[at + k] = r.humanOk ? 1 : 0;
        count(st, sp, r);
      }
    }
  }
  st.routes = plans.length;
  // second pass: every variant against the base recorded above
  for (let ri = 0; ri < plans.length; ri++) {
    const plan = plans[ri];
    for (const v of VARIANTS) {
      if (v.key === 'W0') continue;
      const st = stats[v.key];
      const used = new Set();
      let routeDiff = false;
      for (let si = 0; si < NS; si++) {
        const sp = plan.stops[si];
        const rows = [];
        const ids = pickStop(plan, sp, used, v, size, st, rows);
        ids.forEach((i) => used.add(RES[i].id));
        const at = (ri * NS + si) * 2;
        st.stops++;
        st.byStrand[sp.strand].stops++;
        let d = 0;
        for (let k = 0; k < 2; k++) {
          const bIdx = B.idx[at + k];
          const got = k < ids.length ? ids[k] : -1;
          if (got !== bIdx) {
            d++;
            routeDiff = true;
            const r = rows[k];
            if (r && bIdx >= 0) {
              if (B.humanOk[at + k] && !r.humanOk) st.labelLost++;
              if (!B.humanOk[at + k] && r.humanOk) st.labelGained++;
              if (r.cos < B.cos[at + k] - 1e-9) {
                st.worseCos++;
                if (r.group >= B.group[at + k] && Number(r.impactOk) <= B.impactOk[at + k] && Number(r.matchOk) <= B.matchOk[at + k]) st.worseBoth++;
              }
            }
          }
        }
        const nBase = (B.idx[at] >= 0 ? 1 : 0) + (B.idx[at + 1] >= 0 ? 1 : 0);
        if (d || ids.length !== nBase) {
          st.stopsChanged++;
          st.slotsChanged += d;
          st.byStrand[sp.strand].changed++;
          if (keep.has(v.key)) st.changed.push(ri * NS + si);
        }
        if (ids.length < nBase) st.picksLost += nBase - ids.length;
        st.picks += ids.length;
        if (sp.stage) {
          if (ids.length < 2) st.fewer2++;
          if (ids.length === 0) st.zero++;
          if (ids.length === 2) {
            st.pairs++;
            if (DUP[ids[0] * N + ids[1]] >= DUPLICATE) st.dupPairs++;
          }
        }
        for (const row of rows) count(st, sp, row);
      }
      if (routeDiff) st.routesChanged++;
    }
  }
  return { stats, plans: plans.length };
}


const run1 = runSample(S1, null, []);
const run2 = runSample(S2, null, LIST_CHANGED_KEYS());
const b1 = run1.stats.W0;
const b2 = run2.stats.W0;
function LIST_CHANGED_KEYS() {
  return [...LIST_KEYS(), ...B_KEYS];
}

/** the best (b), as fixed before the run: no pick lost and no near-duplicate pair on either sample, then the largest
 *  λ, then the variant that moves the most pick slots (the one whose effect is best worth listing). */
const bestB = (() => {
  const ok = (k) => [run1, run2].every((run) => run.stats[k].picksLost === 0 && run.stats[k].dupPairs === 0);
  const cands = B_KEYS.filter(ok);
  const list = cands.length ? cands : B_KEYS;
  const top = Math.max(...list.map((k) => k.lam || variantOf[k].lam));
  const atLam = list.filter((k) => variantOf[k].lam === top);
  return atLam.sort((a, b) => run2.stats[b].slotsChanged - run2.stats[a].slotsChanged)[0];
})();

/* the strand membership each weighted set implies, against today's */
const STRAND_DIFF = STOP.map((st) => {
  const today = new Set(CANDS[st]);
  const diff = (key) => {
    const now = new Set(WSTRAND[key].cand[st]);
    let add = 0;
    let gone = 0;
    for (const i of now) if (!today.has(i)) add++;
    for (const i of today) if (!now.has(i)) gone++;
    return { add, gone, size: now.size };
  };
  return { st, today: today.size, bl: diff('bl'), hy: diff('hy'), hum: diff('hum') };
});

/* ------------------------------------------------------------------ */
/* formatting                                                           */

const th = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : 'not measured');
const f = (x, n = 4) => (Number.isFinite(x) ? x.toFixed(n) : '-');
const short = (s, n = 40) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));
const md = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`), ''];
/** prose: consecutive items are joined into one paragraph and wrapped; a blank line, heading, table row or fence starts a new block */
const wrap = (lines, width = 120) => {
  const out = [];
  let para = [];
  const flush = () => {
    if (!para.length) return;
    const text = para.join(' ');
    para = [];
    let cur = '';
    for (const word of text.split(' ')) {
      if (cur && `${cur} ${word}`.length > width) {
        out.push(cur);
        cur = word;
      } else cur = cur ? `${cur} ${word}` : word;
    }
    if (cur) out.push(cur);
  };
  for (const line of lines) {
    if (line === '' || line.startsWith('#') || line.startsWith('|') || line.startsWith('```')) {
      flush();
      out.push(line);
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
};
/** the non-zero weights of a resource, as "slot 0.42 · slot 0.31" */
const wCell = (w) => SLOTS.map((s, j) => (w[j] >= 0.005 ? `\`${s}\` ${w[j].toFixed(2)}` : null)).filter(Boolean).join(' · ') || '—';

const L = [];
const say = (...l) => L.push(...l);

say('# Study: weighted resource labels');
say('');
say(...wrap([
  'The owner\'s question: *"Labels should have weights, for a more accurate assessment and resource matching"*, then *"can',
  'the embedding server put weights when it gives labels to files?"* and *"can you check if those weights are accurate?"* This',
  'page answers all three from the vectors that already ship, in `app/data/resource-vectors.json`: it writes the weights an',
  `embedding service could give, measures them against the ${PUB.length} human labels, and replays the report's picks with those`,
  'weights in place of today\'s 0/1 theme match. **Nothing under `app/` or `source/` changed, and no test changed.**',
  'Reproduce with `node work/review-shots/label-weights.mjs` from the repo root; the script writes this file and',
  '`docs/design/label-weights-proposal.json` and prints the same tables. Every figure on this page is computed by that',
  'command from `app/js` and `app/data`; what it cannot compute it says so.',
]));
say('');
say('## Validation gate');
say('');
say(...wrap([
  '`W1 (a)` is the shipped order since CF graded themes (owner 2026-12-02), so its replay must equal `recommend()` itself',
  'at every stop and reproduce the contracts test\'s golden hash. This runs first, before any variant is measured; the',
  'script exits 1 if a stop differs or the hash does not reproduce, so nothing can be reported against a ranking that is',
  'not the shipped one. `W0` is the same replay with the theme match left ungraded: the order the app had before.',
]));
say('');
say(...md(['sample', 'stops compared', 'picks', 'W1 (a) vs `recommend()`', 'W1 (a) hash'], gates.map((g) => [g.label, th(g.stops), th(g.picks), g.mismatch === 0 ? 'identical at every stop' : `**${g.mismatch} stops differ: ${g.first.join('; ')}**`, g.size === null && g.label.startsWith('S1') ? (g.golden ? `\`${g.hash.slice(0, 16)}…\` = golden` : `**\`${g.hash.slice(0, 16)}…** ≠ golden`) : '—'])));
say('');
say(...wrap([
  `**Passed**: ${gates.length} runs, ${th(gates.reduce((s, g) => s + g.stops, 0))} stop comparisons, no difference, and the S1 hash equals the contracts test's \`GOLDEN_NO_SIZE\` (\`${GOLDEN}\`). Everything except the comparator and the theme weight is the shipped code or an exact transcription of \`recommend()\`: routes and answers through \`pathfinder.js\`, \`scores\`, \`profile\`, \`stageFor\`, \`gapsFor\` with the journey bank, the candidate set, the \`real\`/\`pool\`/\`near\` gap-to-pick assignment, the stage boost (\`STAGE_BOOST = ${STAGE_BOOST}\`, checked against the export before the gate runs), the duplicate rule (\`DUPLICATE = ${DUPLICATE}\`, with the same fall back to the next candidate when nothing is clean), the size rule and the tail. Comparison is by linear selection in candidate order, which is what a stable sort gives.`,
  '',
  `Two samples, built the way \`recommend.contracts.test.mjs\` builds its routes (all ${SEATS.length} seats × ${SCOPES.length} scopes as starts, one seeded generator, seed ${SEED}): S1 = ${th(S1.length)} routes (${S1_PER_START.toFixed(1)} walks per start), S2 = ${th(S2.length)}. Size = null, ${th(b1.stops)} stops and ${th(b1.picks)} picks on S1, ${th(b2.stops)} and ${th(b2.picks)} on S2. The classic order — a strand whose answers leave no gap — is reached ${th(b1.classic + b2.classic)} times in the ${th(b1.stops + b2.stops)} stops of the two samples, because a simulated respondent answers every question; it never looks at a theme, so it is identical under every variant and this study says nothing about it.`,
]));
say('');
say('## 1. The weights an embedding service could give');
say('');
say(...wrap([
  `Per published resource and per slot — ${PUB.length} resources × ${SLOTS.length} slots — from the vectors alone. The embedding`,
  'server is asked for nothing new: these are the same document and question vectors the app already ships, read',
  'differently, and nothing here writes back to a data file. The parameters below were fixed before any variant was',
  'measured and are used unchanged in every table on this page.',
]));
say('');
say(...md(['rule', 'the score'], [
  ['zero-shot', `\`softmax(z(c₁…c₁₂))\` where cⱼ is the cosine of the resource vector to slot j's **core** question vector (EmbeddingGemma 2, ${vectors.dims} dims, int8). Those cosines run ${COSMIN.min.toFixed(3)}–${COSMIN.max.toFixed(3)} across the ${PUB.length * SLOTS.length} pairs, so the row is standardised over its own 12 slots first: the ranking inside a resource is what matters, and the softmax puts the result on a sum-1 scale that can be averaged with the vote rule.`],
  [`neighbours k=${KNN[0]} / k=${KNN[1]}`, `leave-one-out. Take the k nearest *other* labelled resources by resource-to-resource cosine and vote their labels: a primary counts 2, a secondary 1, so k=${KNN[0]} shares ${3 * KNN[0]} points over ${SLOTS.length} slots. The resource itself never votes.`],
  ['blend', `half the zero-shot vector plus half the mean of the two neighbour vectors, renormalised to sum 1. One rule, ${BLEND_HALF}/${1 - BLEND_HALF}, no weight picked against the accuracy table.`],
  ['scores → weights', `sort the 12 scores, keep the top ones while a slot carries at least **${FLOOR}** of the best one, at most **${TOP_KEEP}** slots, renormalise to sum 1. On the blend rule that is ${KEPT.filter((n) => n === 3).length} resources kept at 3 slots, ${KEPT.filter((n) => n === 2).length} at 2, ${KEPT.filter((n) => n === 1).length} at 1.`],
]));
say('');
say(...wrap([
  `**How the desk variants are treated: not at all.** Each slot is asked by one \`kind: "core"\` scenario and one to three`,
  `\`kind: "desk"\` rewordings of the same topic (${SLOTS.map((s, j) => 1 + SLOTDESK[j].length).join('+')} scenarios for ${SLOTS.length} slots,`,
  `${DESK_SIM.n} desk variants). The score uses the core question, because a weight describes the resource against the theme, not`,
  `against one desk's phrasing of it: a desk variant sits ${DESK_SIM.min.toFixed(3)}–${DESK_SIM.max.toFixed(3)} (mean`,
  `${DESK_SIM.mean.toFixed(3)}) cosine from its own core question, so the choice moves the ranking of a slot inside a resource`,
  'only when the two are already close. Averaging every variant of a slot in is reported as a sensitivity in the next table',
  `and is used by nothing below. The other ${FOLLOWUP_Q} query vectors in the file are \`kind: "followup"\``,
  'questions, which ask something different again and are not slot variants; no rule uses them either.',
]));
say('');
say('## 2. Are those weights accurate?');
say('');
const LAB_QUOTE = (labelsDoc.about || '').split(/(?<=\.)\s+(?=[A-Z])/).find((s) => s.includes('as a first proposal')) || null;
const RR_TEXT = readFileSync(new URL('../../docs/design/RESOURCE-RANKING.md', import.meta.url), 'utf8');
const RR_QUOTE = ((RR_TEXT.match(/[^.\n]*probably flattering[^.\n]*\./) || [null])[0] || '').replace(/^[-*]\s*/, '');
say(...wrap([
  '**The agreement below is flattering, and here is why.** `source/resource-labels.json` says of its own labels:',
  LAB_QUOTE ? `"${LAB_QUOTE.trim()}"` : '**the file does not say so — check it**',
  `and \`docs/design/RESOURCE-RANKING.md\` ("New resources") says of the same exercise: "${RR_QUOTE || 'quote not found'}"`,
  `${VOTING} of the ${RULES.length} rules below vote from those very labels — the two neighbour votes directly, the blend through`,
  'them. What this table can show is that the rules are *consistent with* the humans and where each one breaks; it cannot',
  'show that they would be right on a label nobody has seen. The blind reading in section 4 is the clean test, and it has',
  READER_ARG ? 'arrived for a few resources, reported there.' : 'not arrived yet — until then, no number on this page is an accuracy in the ordinary sense.',
]));
say('');
const accRow = (name, a) => [name, `${a.t1.toFixed(1)}%`, `${a.p2.toFixed(1)}%`, `${a.b2.toFixed(1)}%`, `${a.b3.toFixed(1)}%`, `${(100 * a.w).toFixed(1)}%`];
say(...md(
  ['rule', 'human primary is top-1', 'primary in top-2', 'both human themes in top-2', 'both human themes in top-3', 'mean weight on the human pair'],
  [
    ...RULES.map(([k, name]) => accRow(`${name} — scores`, ACC[k].raw)),
    ...RULES.map(([k, name]) => accRow(`${name} — weights`, ACC[k].q)),
    accRow('reference: raw cosine, no transform', RAWACC),
    accRow('reference: desk variants averaged in', ZSALL),
  ],
));
say('');
say(...wrap([
  'A per-resource monotone transform cannot change a ranking, so the "scores" and "weights" rows of a rule share their',
  'top-1, top-2 and top-3 columns by construction: what quantisation changes is the *weight* left standing, which is the',
  `last column and everything in section 3. ${ACC_WINNERS.size > 1 ? `The columns split between ${ACC_WINNERS.size} rules: ${ACC_LEAD_LINE}.` : `**${[...ACC_WINNERS][0]}** leads all ${ACC_COLS.length} columns.`}`,
  `On primary-first, the column that decides an order: ${T1_RANK.map(([n, v], j) => `${j + 1}. ${n} ${v.toFixed(1)}%`).join('; ')}.`,
  ACC_LEAD.t1.k === 'bl'
    ? `The blend is also the rule W2 and W3 use, so what section 3 measures is the best-scoring of the four, not an average one.`
    : `The rule W2 and W3 use, the blend, ranks ${T1_RANK.findIndex(([n]) => n === 'blend') + 1} of ${RULES.length} on that column.`,
]));
say('');
for (const [k, name] of RULES) {
  const rows = disagreements((i) => WT[k][i]);
  say(`### The ${rows.length} resources where ${name} disagrees with the humans most`);
  say('');
  say('Ordered by the share of its weight the rule puts *outside* the two themes a human chose.');
  say('');
  say(...md(['#', 'resource', 'human primary', 'human second', 'outside the human pair', 'the rule\'s weights'], rows.map((r, j) => [j + 1, `\`${r.id}\` ${short(NAME[r.i], 40)}`, `\`${r.p}\``, `\`${r.s}\``, `${(100 * r.off).toFixed(1)}%`, wCell(r.w)])));
  say('');
}
say('## 3. What weights would do to the picks');
say('');
say(...md(['variant', 'the weights', 'how they are read'], [
  ['W0', 'none', `**before graded themes.** Impact match, then theme match as 0 or 1 (\`topics.includes(slot)\`), then size, then cosine with the stage boost, then the tail. The order the app shipped until CF graded themes on 2026-12-02.`],
  [`W1 (${A_KEYS[0]}, ${A_KEYS[1]})`, `the human pair graded ${PRIM_W.toFixed(1)}/${(1 - PRIM_W).toFixed(1)}, and 0.6/0.4`, 'the labels themselves unchanged. Both human weights clear the candidate floor, so the candidate set, the 0/1 match and the primary strand are exactly today\'s: W1 changes the order inside a stop and nothing else.'],
  ['W2', 'the blend rule\'s weights', `the human labels replaced wherever they are read: the match, the strand a candidate belongs to, and the tail's primary strand. The old labels stay in the report's tables as the thing a pick can lose.`],
  ['W3', 'the hybrid', `the human pair scaled by (1 − t), plus the blend's best other slot at t = min(${HYBRID_CAP}, its share) when that slot is within ${HYBRID_MARGIN} of the human secondary's blend score. ${ADDED3} resources gain a third theme at t ≥ ${CAND_MIN}.`],
]));
say('');
say(...wrap([
  `**(a)** the weight replaces the 0/1 match and is compared as a number, so a resource carrying the gap's slot as its`,
  `*second* theme now sorts below one carrying it first. **(b)** the 0/1 match stays the ordering key — read as`,
  `\`weight ≥ ${CAND_MIN}\`, which for a human pair is exactly \`topics.includes(slot)\` — and the weight joins the similarity`,
  `term: \`cosine + ${STAGE_BOOST.toFixed(2)}·stage + λ·weight\`, λ = ${LAMBDAS.map((x) => x.toFixed(2)).join(', ')}.`,
  `**Candidates** in every weighted variant: a resource is in a strand when either of that strand's two weights reaches`,
  `\`${CAND_MIN}\`. Under W1 that is today's set to the resource; under W2 and W3 it moves:`,
]));
say('');
say(...md(['strand', 'today', 'W1', 'W2 joined / dropped (set)', 'W3 joined / dropped (set)', 'W2 picks outside today\'s list', 'W3 picks outside today\'s list'], STRAND_DIFF.map((d) => [`\`${d.st}\``, d.today, d.hum.size, `${d.bl.add} in / ${d.bl.gone} out (${d.bl.size})`, `${d.hy.add} in / ${d.hy.gone} out (${d.hy.size})`, th(run2.stats.W2a.newCandBy[d.st]), th(run2.stats.W3a.newCandBy[d.st])])));
say('');
say(...wrap([
  `The last two columns count S2 pick slots whose card is not in today's candidate list for that strand — a pick that`,
  `could not have been made at all under the shipped labels: ${th(STOP.reduce((n, s) => n + run2.stats.W3a.newCandBy[s], 0))} of ${th(run2.stats.W3a.picks)} slots under W3 and`,
  `${th(STOP.reduce((n, s) => n + run2.stats.W2a.newCandBy[s], 0))} under W2. Under W1 the count is ${th(STOP.reduce((n, s) => n + run2.stats[A_KEYS[0]].newCandBy[s], 0))} by construction: the graded pair keeps every human theme above the`,
  `floor, so the candidate set is today's.`,
]));
say('');
const vrow = (run, v) => {
  const st = run.stats[v.key];
  const b = run.stats.W0;
  const base = v.key === 'W0';
  return [v.name, base ? '—' : th(st.routesChanged), base ? '—' : pct(st.routesChanged, b.routes), base ? '—' : th(st.stopsChanged), base ? '—' : pct(st.stopsChanged, b.stops), base ? '—' : th(st.slotsChanged), th(st.picks), th(st.picksLost), base ? '—' : th(st.labelLost), base ? '—' : th(st.labelGained), pct(st.impactOk, st.picks), pct(st.humanOk, st.slotPicks), f(st.cos / st.picks), pct(st.regretBig, st.picks), th(st.loose), st.reachAll.size, th(st.fewer2), th(st.zero), th(st.dupPairs)];
};
const HEAD = ['variant', 'routes changed', '% routes', 'stops changed', '% stops', 'slots changed', 'picks', 'picks lost', 'label lost', 'label gained', 'impact match', 'human theme match', 'cos mean', 'regret ≥ 0.05', 'loose', 'reach', 'stops < 2', 'stops 0', 'dup pairs'];
const vnote = (label, routes, run) => [
  `### ${label}`,
  '',
  ...wrap([
    `\`label lost\` counts changed pick slots where today's card carried the human label for the gap's slot and the new card`,
    `does not; \`label gained\` the other way. \`human theme match\` is measured against \`source/resource-labels.json\` for every`,
    `variant, which is the honest reading of W2 — a vector-labelled pick cannot win that column, and that is what the number says.`,
    `\`loose\` is FB-6's criterion (the pick's impact or human theme off while a passed-over candidate matches both and scores`,
    `at least ${LOOSE_MARGIN} higher on cosine). ${routes} routes, ${th(run.stats.W0.stops)} stops, ${th(run.stats.W0.picks)} picks.`,
  ]),
  '',
];
say(...vnote('S1 — the contracts sample', th(S1.length), run1));
say(...md(HEAD, VARIANTS.map((v) => vrow(run1, v))));
say(...vnote('S2 — the larger sample', th(S2.length), run2));
say(...md(HEAD, VARIANTS.map((v) => vrow(run2, v))));
const sameRun = (a, b) => [run1, run2].every((r) => {
  const x = r.stats[a]; const y = r.stats[b];
  return x.stopsChanged === y.stopsChanged && x.slotsChanged === y.slotsChanged && x.picks === y.picks && x.labelLost === y.labelLost && x.labelGained === y.labelGained
    && PUBI.every((i) => x.pickCount[i] === y.pickCount[i]);
});
const W1_TWINS = A_KEYS.slice(0, 2);
say('');
say(...wrap([
  `The two W1 gradings are the same measurement: \`${W1_TWINS[0]}\` and \`${W1_TWINS[1]}\` agree stop for stop and pick for pick on both`,
  `samples${sameRun(W1_TWINS[0], W1_TWINS[1]) ? '' : ' — **they differ, see the tables**'}. The (a) key compares only the values a row can hold`,
  `(${PRIM_W.toFixed(1)}, ${(1 - PRIM_W).toFixed(1)}, 0 against 0.6, 0.4, 0), and a monotone change of three values cannot change which is larger; only the`,
  '(b) rows, where λ multiplies the weight into a cosine, move with the grading.',
]));
say('');
say('### Which stops change, per strand');
say('');
const STRAND_GAP = (() => {
  let worst = { d: 0 };
  for (const v of VARIANTS) {
    for (const s of STOP) {
      const a = run1.stats[v.key]; const b = run2.stats[v.key];
      if (!a.byStrand[s].stops || !b.byStrand[s].stops) continue;
      const d = Math.abs((100 * a.byStrand[s].changed) / a.byStrand[s].stops - (100 * b.byStrand[s].changed) / b.byStrand[s].stops);
      if (d > worst.d) worst = { d, v: v.name, s };
    }
  }
  return worst;
})();
say(...wrap([
  `Share of that strand's stops showing at least one different card, against today, over the ${th(S1.length)} routes of S1`,
  `(${th(STOP.reduce((n, s) => n + run1.stats.W0.byStrand[s].stops, 0))} strand stops). The same shares on S2 differ from these by at most`,
  `${STRAND_GAP.d.toFixed(1)} points (largest: ${STRAND_GAP.v} on \`${STRAND_GAP.s}\`), so only S1 is listed.`,
]));
say('');
say(...md(['variant', ...STOP, 'all stops'], VARIANTS.map((v) => [v.name, ...STOP.map((s) => pct(run1.stats[v.key].byStrand[s].changed, run1.stats[v.key].byStrand[s].stops)), pct(run1.stats[v.key].stopsChanged, run1.stats[v.key].stops)])));
say('');
say('### The ethics gaps');
say('');
say(...wrap([
  `Picks serving an \`ethics.a\` or \`ethics.b\` gap — the strand with ${PUB.filter((r) => LAB[r.id].some((s) => s.startsWith('ethics.'))).length} labelled resources`,
  `for two slots, the thinnest corner of the library. \`weight ≥ ${ETHICS_W}\` is the accuracy the owner's question asks about:`,
  'today a pick either carries the ethics label or does not, so the last two columns are the same measure under W0 and a',
  'graded one under W1–W3.',
]));
say('');
say(...md(['variant', 'ethics picks', `carrying the human ethics label`, `ethics weight ≥ ${ETHICS_W}`, 'mean ethics weight', 'distinct resources'], VARIANTS.map((v) => {
  const e = run1.stats[v.key].eth;
  const e2 = run2.stats[v.key].eth;
  return [v.name, th(e.picks), pct(e.human ?? 0, e.picks), pct(e.strong, e.picks), f(e.meanW / (e.picks || 1)), `${e.reach.size} (S2: ${e2.reach.size})`];
})));
const NO_ETH = VARIANTS.filter((v) => run1.stats[v.key].eth.picks === 0 && run1.stats.W0.eth.picks > 0);
if (NO_ETH.length) {
  say('');
  say(...wrap([
    `${NO_ETH.map((v) => v.name.split(' — ')[0]).join(' and ')} show ${th(run1.stats[NO_ETH[0].key].eth.picks)} ethics picks because the strand has no candidate at all: the`,
    `blend gives no resource \`${CAND_MIN}\` or more on either ethics slot (${WSTRAND.bl.cand.ethics.length} of ${PUB.length} resources are in the ethics`,
    `strand under it, against ${WSTRAND.hum.cand.ethics.length} under the human labels), so the stop returns nothing rather than one card. That is a`,
    'property of the floor and of how flat an embedding row is over ethics, not of the router.',
  ]));
}
say('');
say('### Who gets picked more, and who stops being picked');
say('');
say(...wrap([
  `Pick counts over S2 against today. \`on no card anywhere\` counts the ${PUB.length} published resources that appear on no pick of`,
  'no route: every published resource stays reachable through the "More on …" list whatever the variant, so this is about',
  'what a respondent is shown first.',
]));
say('');
for (const key of [...A_KEYS, bestB]) {
  const st = run2.stats[key];
  const b = run2.stats.W0;
  const d = PUBI.map((i) => ({ i, id: RES[i].id, d: st.pickCount[i] - b.pickCount[i], now: st.pickCount[i], was: b.pickCount[i] })).filter((x) => x.d !== 0).sort((x, y) => y.d - x.d);
  const fmt = (x) => `\`${x.id}\` ${short(NAME[x.i], 28)}: ${th(x.was)} → ${th(x.now)}`;
  const never = PUBI.filter((i) => !st.pickCount[i]).length;
  const neverB = PUBI.filter((i) => !b.pickCount[i]).length;
  say(`### ${variantOf[key].name}`);
  say('');
  say(...wrap([
    `${d.length} of ${PUB.length} resources change their pick count. Most picked more: ${d.slice(0, 5).map(fmt).join('; ')}. Most picked less: ${d.slice(-5).reverse().map(fmt).join('; ')}.`,
    `Reach ${st.reachAll.size} of ${PUB.length} (today ${b.reachAll.size}); on no card anywhere: ${never} (today ${neverB}).`,
  ]));
  say('');
}
say('### The FB-6 cases');
say('');
say(...wrap([
  `The ${CASES.length} reported routes from \`docs/design/FB-6-loose-matches.md\`, replayed through the real router with their own`,
  'option ids. FB-6 shipped an order that stopped showing a card the tester flagged; a weighted label must not put it',
  'back. `bad` is the flagged resource, and the column is computed from the replayed pick at that stop — not typed in.',
]));
say('');
for (const c of CASES) {
  c.plan = planRoute(replay(bank, c.ids.split(' ')));
  c.si = c.plan.stops.findIndex((s) => s.strand === c.stop);
  c.rows = Object.fromEntries(VARIANTS.map((v) => [v.key, runReport(c.plan, v, null)[c.si]]));
  c.inBase = c.rows.W0.some((r) => RES[r.idx].id === c.bad);

}
say('');
say(...md(['case', 'stop', 'score · stage', 'flagged card', 'shown under W0?', 'back under any variant?'], CASES.map((c) => {
  const back = VARIANTS.filter((v) => v.key !== 'W0' && c.rows[v.key].some((r) => RES[r.idx].id === c.bad)).map((v) => v.key);
  return [`**${c.name}**`, `\`${c.stop}\``, `${c.plan.stops[c.si].score} · ${c.plan.stops[c.si].stage}`, `\`${c.bad}\` ${short(NAME[RIDX.get(c.bad)], 34)}`, c.inBase ? '**yes**' : 'no', back.length ? `**yes, under ${back.join(', ')}**` : `no, under none of the ${VARIANTS.length - 1} variants`];
})));
say('');
say('The two cards at each flagged stop, for today, the two listed (a) variants and the best (b):');
say('');
for (const c of CASES) {
  say(`### Case ${c.name} — \`${c.stop}\`, flagged \`${c.bad}\` for the answer \`${c.scenario}\``);
  say('');
  say('```');
  say(c.ids);
  say('```');
  say('');
  say(...md(['variant', 'the two cards', `serves \`${c.scenario}\`?`], ['W0', ...A_KEYS, bestB].map((k) => {
    const rows = c.rows[k];
    const who = rows.find((r) => RES[r.idx].id === c.bad);
    return [variantOf[k].name, rows.map((r) => `${RES[r.idx].id} ${short(NAME[r.idx], 34)} (${RES[r.idx].stage}, slot ${r.slot || '—'}, w ${r.weight.toFixed(2)}, cos ${f(r.cos)})`).join('<br>') || 'none', who ? `**yes, as pick ${rows.indexOf(who) + 1} for "${short(who.gap.label, 40)}"**` : 'no'];
  })));
  say('');
}
say(`### Changed stops: up to ${LIST_CHANGED} each for W1(a), W3(a) and the best (b)`);
say('');
say(...wrap([
  `From S2, spread over the ${NS} strands and the ${SEATS.length} seats so the list is not one shape of route repeated. The best`,
  `**(b)** is chosen by the rule the study fixed before the run: no pick lost and no near-duplicate pair on either sample,`,
  `then the largest λ, then the variant that changes the most pick slots — **\`${bestB}\`**, ${variantOf[bestB].name}.`,
]));
say('');
function spreadKeys(keys, plans, want) {
  const buckets = new Map();
  for (const nk of keys) {
    const plan = plans[Math.floor(nk / NS)];
    const k = `${plan.stops[nk % NS].strand}|${plan.seat}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(nk);
  }
  const next = new Map();
  const out = [];
  let grew = true;
  outer: while (out.length < want && grew) {
    grew = false;
    for (const strand of STOP) for (const seat of SEATS) {
      const kk = `${strand}|${seat}`;
      const arr = buckets.get(kk);
      if (!arr) continue;
      const i = next.get(kk) || 0;
      if (i >= arr.length) continue;
      next.set(kk, i + 1);
      out.push(arr[i]);
      grew = true;
      if (out.length >= want) break outer;
    }
  }
  return out;
}
const cardCell = (rows) => rows.map((r) => `${RES[r.idx].id} ${short(NAME[r.idx], 34)} (${r.slot || 'no slot'}, w ${r.weight.toFixed(2)}, cos ${f(r.cos)})`).join('<br>') || 'none';
for (const key of [A_KEYS[0], A_KEYS[3], bestB]) {
  const v = variantOf[key];
  const st = run2.stats[key];
  const chosen = spreadKeys(st.changed, S2, LIST_CHANGED);
  say(`### ${v.name}`);
  say('');
  say(`\`${v.order}\` — ${th(st.stopsChanged)} of ${th(S2.length * NS)} stops change, ${th(st.slotsChanged)} of ${th(run2.stats.W0.picks)} pick slots; ${chosen.length} stops listed. Of the changed slots ${th(st.worseCos)} take a card with a lower cosine than the one it replaces, and ${th(st.worseBoth)} of those gain nothing on stage, impact or the variant's own theme match either.`);
  say('');
  say(...md(['#', 'seat / scope', 'stop', 'score · stage', 'the answer it serves', 'today\'s two cards', `${key}'s two cards`, 'label moved'], chosen.map((nk, x) => {
    const plan = S2[Math.floor(nk / NS)];
    const si = nk % NS;
    const cur = runReport(plan, W0, null)[si];
    const alt = runReport(plan, v, null)[si];
    const moved = alt.map((r, k2) => (cur[k2] && cur[k2].humanOk !== r.humanOk ? `${cur[k2].humanOk ? 'drops' : 'adds'} \`${r.slot || '—'}\`` : null)).filter(Boolean);
    return [x + 1, `${plan.seat}<br>${plan.scope}`, `\`${plan.stops[si].strand}\``, `${plan.stops[si].score} · ${plan.stops[si].stage}`, alt.map((r) => `"${short(r.gap.label, 38)}"`).join('<br>'), cardCell(cur), cardCell(alt), moved.join('<br>') || '—'];
  })));
  say('');
}
say('## 4. A blind reading of the same resources');
say('');
const rankOf = (a) => {
  const idx = a.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  const out = new Array(a.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[idx[k][1]] = r;
    i = j + 1;
  }
  return out;
};
const spearman = (a, b) => {
  const ra = rankOf(a);
  const rb = rankOf(b);
  const ma = mean(ra);
  const mb = mean(rb);
  let n = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    n += (ra[i] - ma) * (rb[i] - mb);
    da += (ra[i] - ma) ** 2;
    db += (rb[i] - mb) ** 2;
  }
  return n / (Math.sqrt(da * db) || 1);
};
const compare3 = (reader) => {
  const src = {
    humans: (i) => humanWeights(i),
    vector: (i) => Array.from(WT.bl[i]),
    reader: (i) => normalise(SLOTS.map((s) => Number((reader[RES[i].id] || {}).weights?.[s] || 0))),
  };
  const ids = PUBI.filter((i) => reader[RES[i].id] && reader[RES[i].id].weights);
  const rows = [['humans', 'vector'], ['humans', 'reader'], ['vector', 'reader']].map(([a, b]) => {
    let t1 = 0;
    let ts2 = 0;
    let mad = 0;
    let rho = 0;
    const per = [];
    for (const i of ids) {
      const A = src[a](i);
      const B = src[b](i);
      const top = (X) => X.map((x, j) => [x, j]).sort((p, q) => q[0] - p[0]).map((p) => SLOTS[p[1]]);
      const oa = top(A);
      const ob = top(B);
      if (oa[0] === ob[0]) t1++;
      if (oa.slice(0, 2).every((s) => ob.slice(0, 2).includes(s))) ts2++;
      let d = 0;
      for (let j = 0; j < SLOTS.length; j++) d += Math.abs(A[j] - B[j]);
      mad += d / SLOTS.length;
      rho += spearman(A, B);
      per.push({ i, tv: d / 2, A, B });
    }
    const n = ids.length || 1;
    per.sort((x, y) => y.tv - x.tv);
    return { a, b, n, t1: (100 * t1) / n, ts2: (100 * ts2) / n, mad: (100 * mad) / n, rho: rho / n, worst: per.slice(0, DISAGREE) };
  });
  return rows;
};
if (!READER_ARG) {
  say(...wrap([
    '**Not measured yet: no reader file exists.** A second, independent worker is reading every published resource now —',
    'no labels, no vectors — and writing a weight per slot per resource. This section is written for that file and runs',
    'when it is named on the command line:',
    '',
    '```',
    '$ node work/review-shots/label-weights.mjs --reader <file>',
    '```',
    '',
    '`{ "rNNN": { "weights": { "<slot>": number, … }, "why": "…", "confidence": "high|medium|low" } }`. Each pair of sources',
    `is then compared over the resources the reader file covers: same top-1 slot, same top-2 as a set, the mean absolute`,
    'difference of the 12 weights (percentage points) and the Spearman rank correlation over the 12 slots, plus the ' + `${DISAGREE}`,
    'largest disagreements of each pair with the reader\'s own reason and confidence. Reader weights are renormalised to sum',
    'the same 1 as the other two. The file is read only in this section — `READER_ARG` appears nowhere in the rules, the',
    'gate or the replay — so every number above is the same with or without it and the two runs are comparable line by',
    'line. The section was exercised on a three-resource file written for the purpose; that file is not part of the',
    'repository, and its output is in the handover note.',
  ]));
} else {
  if (!existsSync(READER_ARG)) {
    console.error(`--reader ${READER_ARG}: no such file`);
    process.exit(1);
  }
  const reader = JSON.parse(readFileSync(READER_ARG, 'utf8'));
  const rows = compare3(reader);
  const n = rows[0].n;
  say(...wrap([
    `Reader file \`${READER_ARG}\`: ${n} of the ${PUB.length} published resources carry weights. Reader weights are renormalised`,
    `to sum 1 over the ${SLOTS.length} slots, as the other two sources already do. The vector column is the blend rule.`,
  ]));
  say('');
  say(...md(['pair', 'resources', 'same top-1', 'same top-2 as a set', 'mean absolute difference of the 12 weights', 'Spearman over the 12 slots'], rows.map((r) => [`${r.a} vs ${r.b}`, th(r.n), `${r.t1.toFixed(1)}%`, `${r.ts2.toFixed(1)}%`, `${r.mad.toFixed(2)} pp`, f(r.rho, 3)])));
  say('');
  for (const r of rows) {
    say(`### The ${r.worst.length} largest disagreements: ${r.a} vs ${r.b}`);
    say('');
    say(...md(['#', 'resource', r.a, r.b, 'Σ|difference|', 'reader note'], r.worst.map((x, j) => {
      const rec = reader[RES[x.i].id] || {};
      return [j + 1, `\`${RES[x.i].id}\` ${short(NAME[x.i], 34)}`, wCell(x.A), wCell(x.B), `${(100 * x.tv * 2).toFixed(1)} pp`, `${rec.confidence || '—'}: ${short(rec.why || '—', 60)}`];
    })));
    say('');
  }
}
say('');
say('## 5. The proposal file');
say('');
say(...wrap([
  '`docs/design/label-weights-proposal.json`: per resource the human pair, the four rule score vectors over all',
  `${SLOTS.length} slots, and the W1/W2/W3 weights. ${PUB.length} resources, written by this script on every run. Nothing reads it —`,
  'it is for the owner to look at, resource by resource.',
]));
say('');
say('## What the numbers say');
say('');
const dBl = disagreements((i) => WT.bl[i]);
const lines = [];
lines.push(`**The embedding server can already give weights, and they are a ranking, not a judgment.** ${PUB.length} × ${SLOTS.length} numbers, from the ${vectors.dims}-dim vectors that ship, with no new model call: the blend rule's mean weight on the pair a human chose is ${(100 * ACC.bl.q.w).toFixed(1)}%, its primary-top-1 rate ${ACC.bl.q.t1.toFixed(1)}%, and it puts ${dBl[0].id} — where the rule and the humans differ most — ${(100 * dBl[0].off).toFixed(0)}% of its weight outside the human pair (${short(NAME[dBl[0].i], 46)}).`);
lines.push(`**Accuracy cannot be claimed from these numbers.** Every rule here is scored against labels that were set starting from a vector proposal, and ${VOTING} of the ${RULES.length} rules vote from those very labels; the honest read is consistency, not correctness. Section 4 is \`not measured\` because the blind reader's file has not arrived, and until it does that is the only gap that matters.`);
lines.push(`**Weights inside the human labels (W1) are the cheapest change and the most legible: they use information the labels already hold.** ${pct(run1.stats[A_KEYS[0]].stopsChanged, run1.stats.W0.stops)} of S1 stops and ${pct(run1.stats[A_KEYS[0]].routesChanged, run1.stats.W0.routes)} of routes change at ${PRIM_W.toFixed(1)}/${(1 - PRIM_W).toFixed(1)}, with ${th(run1.stats[A_KEYS[0]].picksLost)} picks lost, ${run1.stats[A_KEYS[0]].dupPairs} near-duplicate pairs, impact match at ${pct(run1.stats[A_KEYS[0]].impactOk, run1.stats[A_KEYS[0]].picks)} as today, reach ${run1.stats.W0.reachAll.size} → ${run1.stats[A_KEYS[0]].reachAll.size} of ${PUB.length}, and the flagged FB-6 cards still gone. What it fixes is visible in the key: today a card carrying the gap's slot as its *second* theme ties with one carrying it first, and the tie is settled by size and cosine; W1 settles it by the label's own order, without touching a label a human wrote.`);
const W2_ETH = run1.stats.W2a.eth;
const W0_ETH = run1.stats.W0.eth;
const ethDir = W2_ETH.picks && W2_ETH.strong / W2_ETH.picks > W0_ETH.strong / W0_ETH.picks
  ? 'so the graded view finds ethics weight where the 0/1 label saw none'
  : 'so the ethics desk loses both the label and the weight it was meant to replace';
lines.push(`**Replacing the labels with vector weights (W2) moves ${pct(run1.stats.W2a.stopsChanged, run1.stats.W0.stops)} of stops and loses the human theme on ${th(run1.stats.W2a.labelLost)} changed slots while gaining it on ${th(run1.stats.W2a.labelGained)} — a swap of one authority for another, with the human-theme column falling from ${pct(run1.stats.W0.humanOk, run1.stats.W0.slotPicks)} to ${pct(run1.stats.W2a.humanOk, run1.stats.W2a.slotPicks)} because the new labels are not the old ones.** The candidate sets move with the labels, and the first ordering key moves with them: the impact match falls to ${pct(run1.stats.W2a.impactOk, run1.stats.W2a.picks)} of picks from ${pct(run1.stats.W0.impactOk, run1.stats.W0.picks)}, and the picks land on ${run1.stats.W2a.reachAll.size} resources where today lands on ${run1.stats.W0.reachAll.size} of ${PUB.length}. Ethics is where it shows: picks serving an ethics gap that carry ≥ ${ETHICS_W} on the gap's slot go from ${pct(W0_ETH.strong, W0_ETH.picks)} to ${pct(W2_ETH.strong, W2_ETH.picks)} of ${th(W0_ETH.picks)}, and the distinct resources serving them from ${W0_ETH.reach.size} to ${W2_ETH.reach.size}, ${ethDir}. Both readings are measured against the same labels W2 is arguing with.`);
const ethShare = (key) => (100 * run1.stats[key].byStrand.ethics.changed) / run1.stats[key].byStrand.ethics.stops;
const allShare = (key) => (100 * run1.stats[key].stopsChanged) / run1.stats.W0.stops;
const ethD = STRAND_DIFF.find((d) => d.st === 'ethics');
lines.push(`**The hybrid is where a third theme can add a resource rather than reorder two: ${ADDED3} resources gain a third theme at weight ≥ ${CAND_MIN}, which adds ${STRAND_DIFF.reduce((s, d) => s + d.hy.add, 0)} strand memberships and removes ${STRAND_DIFF.reduce((s, d) => s + d.hy.gone, 0)}, and ${pct(run1.stats.W3a.stopsChanged, run1.stats.W0.stops)} of stops change.** Ethics moves ${ethShare('W3a') >= allShare('W3a') ? 'at least as much as the rest of the report' : 'less than the rest of the report'} — ${ethShare('W3a').toFixed(1)}% of its stops against ${allShare('W3a').toFixed(1)}% of all stops — and its candidate set is why: the third theme adds ${ethD.hy.add} ethics resources and removes ${ethD.hy.gone}, so the desk still picks among ${ethD.hy.size} of them, where the blend alone would leave ${ethD.bl.size}. W3 loses the human label on ${th(run1.stats.W3a.labelLost)} slots against W2's ${th(run1.stats.W2a.labelLost)} — keeping most of the human weight is what buys that.`);
lines.push(`**λ decides what a weight is worth: inside the similarity term it is a tie-break, in place of the match it is a reordering.** On S1, (b) moves ${pct(run1.stats[`W3a-l${LAMBDAS[0].toFixed(2)}`].stopsChanged, run1.stats.W0.stops)} of stops at λ = ${LAMBDAS[0].toFixed(2)}, ${pct(run1.stats[`W3a-l${LAMBDAS[2].toFixed(2)}`].stopsChanged, run1.stats.W0.stops)} at ${LAMBDAS[2].toFixed(2)}, against ${pct(run1.stats.W3a.stopsChanged, run1.stats.W0.stops)} for W3(a) — because a weight times λ ≤ ${LAMBDAS[2].toFixed(2)} is small next to a cosine spread of ${COSSPREAD.toFixed(3)} inside one resource's row, and the 0/1 key in front of it settles most comparisons before λ is ever read.`);
lines.push(`**Nothing here asks for a change to the app, and none was made.** This script writes exactly two files — \`docs/design/LABEL-WEIGHTS-STUDY.md\` and \`docs/design/label-weights-proposal.json\` — and reads \`app/\` and \`source/\` without touching them: \`recommend.js\` still reads two themes as 0 or 1, and the app's own checks, the second command under Checks, are not run or edited by it. The proposal JSON is read by nothing.`);
for (const t of lines) {
  say(...wrap([t]));
  say('');
}
say('');
say('## Checks');
say('');
say('```');
say('$ node work/review-shots/label-weights.mjs');
say(`  gate: ${gates.length} runs, ${th(gates.reduce((s, g) => s + g.stops, 0))} stop comparisons, ${gates.reduce((s, g) => s + g.mismatch, 0)} differ, S1 hash ${gates[0].golden ? '= contracts golden' : 'MISMATCH'}`);
say('$ node --test app/tests/recommend.test.mjs app/tests/recommend.contracts.test.mjs');
say('```');
say('');

writeFileSync(OUT_MD, `${L.join('\n')}\n`, 'utf8');

/* ------------------------------------------------------------------ */
/* the proposal file                                                    */

const obj = (w) => Object.fromEntries(SLOTS.map((s, j) => [s, Number(w[j].toFixed(4))]).filter(([, x]) => x > 0.001));
const proposal = {
  about: `Weighted labels proposed for the published CraftIT resources, written by work/review-shots/label-weights.mjs. Nothing reads this file; it is for the owner. scores sum to 1 over the 12 slots before quantisation; weights keep at most 3 slots, each carrying at least 0.25 of the top slot's score, renormalised to 1. human is the pair in source/resource-labels.json, primary first. The agreement with human is measured in docs/design/LABEL-WEIGHTS-STUDY.md and is flattering: those labels were set starting from a vector proposal. No app file or test reads this.`,
  generated: new Date().toISOString().slice(0, 10),
  vectors: { model: vectors.model, dims: vectors.dims, resourcesSha256: vectors.resourcesSha256, queries: Object.keys(vectors.queries).length },
  parameters: { knn: KNN, blendHalf: BLEND_HALF, floor: FLOOR, topKeep: TOP_KEEP, candidateMin: CAND_MIN, hybridMargin: HYBRID_MARGIN, hybridCap: HYBRID_CAP, primaryWeight: PRIM_W, lambdas: LAMBDAS, ethicsWeight: ETHICS_W },
  coreQuestions: Object.fromEntries(SLOTS.map((s, j) => [s, SLOTQ[j]])),
  accuracy: Object.fromEntries(RULES.map(([k, name]) => [name, { primaryTop1: +ACC[k].q.t1.toFixed(1), primaryInTop2: +ACC[k].q.p2.toFixed(1), bothInTop3: +ACC[k].q.b3.toFixed(1), meanWeightOnHumanPair: +ACC[k].q.w.toFixed(3) }])),
  slots: labelsDoc.themes,
  resources: {},
};
for (const i of PUBI) {
  proposal.resources[RES[i].id] = {
    name: RES[i].name,
    human: LAB[RES[i].id],
    scores: {
      zeroShot: Object.fromEntries(SLOTS.map((s, j) => [s, Number(SCORE.zs[i][j].toFixed(4))])),
      [`neighbours${KNN[0]}`]: Object.fromEntries(SLOTS.map((s, j) => [s, Number(SCORE.nb5[i][j].toFixed(4))])),
      [`neighbours${KNN[1]}`]: Object.fromEntries(SLOTS.map((s, j) => [s, Number(SCORE.nb9[i][j].toFixed(4))])),
      blend: Object.fromEntries(SLOTS.map((s, j) => [s, Number(SCORE.bl[i][j].toFixed(4))])),
    },
    weights: { W1: obj(humanWeights(i)), W2: obj(WT.bl[i]), W3: obj(HYBW[i]) },
    hybridThird: HY_ADDED[i] || null,
  };
}
writeFileSync(OUT_JSON, `${JSON.stringify(proposal, null, 2)}\n`, 'utf8');
console.log(L.join('\n'));
console.log(`\n[written: ${OUT_MD.pathname} and ${OUT_JSON.pathname}: ${th(SLOTS.length * PUB.length)} scores × 4 rules, ${PUB.length} resources, in ${((Date.now() - STARTED) / 1000).toFixed(1)}s]`);
process.exit(0);
