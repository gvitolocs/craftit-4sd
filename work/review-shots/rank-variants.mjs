/** Run from the repo root: node work/review-shots/rank-variants.mjs
 *
 * FB-6: measures what happens to the report's resource picks if relevance is allowed to outrank the stage group. The
 * shipped ranking is replayed with every rule of recommend() kept and only the comparator made pluggable: the order
 * FB-6 replaced, stage-last, stage-after-theme, a stage cosine boost at nine strengths, and a stage tie-break inside a
 * cosine margin at two widths. Two samples: the contracts sample (2,064 routes) and 19,968 seeded routes, with size =
 * null and, on the contracts sample, each size band. The headline tables are then split by the stage of the respondent
 * and by the impact their desk asks for, and the whole boost curve is tabulated against the replaced order. Prints its
 * tables and writes docs/design/FB-6-ranking-variants.md. The page decided nothing and changed no app code: the lead
 * chose V3 boost 0.10, which is now the shipped order, and that choice is what the gate below proves.
 *
 * Validation gate: with the comparator set to the chosen order - V3 boost 0.10, the same arithmetic as recommend() -
 * the script's picks must equal recommend()'s own, stop by stop, on both samples (and on the contracts sample for
 * every size band), and the contracts golden hash must reproduce. The replaced order is hashed alongside, to show it
 * is the value GOLDEN_NO_SIZE held before FB-6. The script exits 1 if any of that fails, because every number after
 * it would describe another ranking.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createJourney, getSituation, answer, isComplete, replay, scores, profile, optionIds } from '../../app/js/pathfinder.js';
import { STAGES, stageFor, recommend, gapsFor, decodeVector, DUPLICATE, adjacentStages, eligible, strandsOf, STAGE_BOOST } from '../../app/js/recommend.js';

/* Stopped here since CF graded themes (owner 2026-12-02). This script measures FB-6: it replays the order with the
   theme match ungraded (`THEME` below is topics.includes(slot) as 0 or 1), so its gate compares that replay against a
   recommend() that now ranks the gap's slot as a primary theme above a secondary one. The comparator is not re-based:
   the numbers on the FB-6 page belong to the order before graded themes. Rerun it from 49b72b7 to measure again. */
console.error(
  'rank-variants.mjs measures the order before graded themes (the 0/1 theme match), so its gate cannot hold now that\n'
  + 'recommend() grades a resource\'s primary theme above its secondary one (CF graded themes, owner 2026-12-02;\n'
  + 'docs/design/LABEL-WEIGHTS-STUDY.md variant W1 a, docs/design/RESOURCE-RANKING.md "Picks").\n'
  + 'Nothing was re-based. The script and docs/design/FB-6-ranking-variants.md belong to commit 49b72b7: check that one\n'
  + 'out and run `node work/review-shots/rank-variants.mjs` there to regenerate the page.',
);
process.exit(0);

// GOLDEN = the contracts sample's recommend() picks hash. Recomputed 2026-11-30 after the route review's word changes regenerated 22 query vectors (see docs/design/ROUTE-REVIEW-2026-11.md); it was a01fef7a5a1fe78f530a859d7bd09fd8bd31ad097b805fc2fad98d623f895df2.
const GOLDEN = 'e8dde1b5037eca97a5836a658359c99503645d48f3bc56572206e2897d9534be';
// GOLDEN_PREV = the stage-first order FB-6 replaced, replayed on the same vectors. Recomputed alongside on 2026-11-30; it was 0a8cdb8040b5838065671ba8ee8ab6b5dfc9a80118fbfcda5f11de0c0050c4bf.
const GOLDEN_PREV = 'dfeafdea38582808282d5378beaf4a86a4b6af7520cbe0eef7383df2bac1dbba';
const CHOSEN = 'v3-0.10';
const SEED = 20261108;
const S2_ROUTES = 19968;
const BANDS = ['micro', 'small', 'medium', 'large'];
const TRIO = ['r060', 'r080', 'r082'];
const LOOSE_MARGIN = 0.05;
const LIST_CHANGED = 25;
/** The three variants whose changed stops are listed: one per family, each the setting where its own dial
 *  stops costing regret cheaply. See "The whole boost curve" and "What the numbers say". */
const LIST_VARIANTS = ['v2', 'v3-0.08', 'v4-0.04'];
const CASES = [
  { name: 'A', stop: 'business', bad: 'r082', scenario: 'business.circular', ids: 'cluster-manager cross-border embedded embedded embedded ad-hoc embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded embedded' },
  { name: 'B', stop: 'digital', bad: 'r060', scenario: 'digital.datashare', ids: 'cluster-manager cross-border ad-hoc unsure unsure regular unsure embedded unsure embedded embedded ad-hoc embedded none ad-hoc unsure' },
  { name: 'B2', stop: 'digital', bad: 'r060', scenario: 'digital.share.support', ids: 'cluster-manager cross-border embedded embedded embedded none embedded none embedded embedded embedded embedded embedded embedded embedded embedded embedded' },
];
const OUT = new URL('../../docs/design/FB-6-ranking-variants.md', import.meta.url);
const STARTED = Date.now();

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
const published = RES.filter(eligible);

/* ------------------------------------------------------------------ */
/* the tables every comparator reads: recommend()'s own rules, once     */

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
/** recommend()'s cosine(): -1 when either side has no vector. */
const cosOf = (a, b) => (a && b ? dot(a, b) : -1);
const vecOf = RES.map((r) => (vectors.resources[r.id] ? decodeVector(vectors.resources[r.id]) : null));
const QUERY = Object.keys(vectors.queries);
const QIDX = new Map(QUERY.map((id, i) => [id, i]));
const QVEC = new Map(QUERY.map((id) => [id, decodeVector(vectors.queries[id])]));
const COS = new Float64Array(QUERY.length * N);
for (let q = 0; q < QUERY.length; q++) for (let i = 0; i < N; i++) COS[q * N + i] = cosOf(vecOf[i], QVEC.get(QUERY[q]));
const DUP = new Float64Array(N * N);
for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) DUP[a * N + b] = cosOf(vecOf[a], vecOf[b]);

/** [stage, ...adjacentStages(stage), any other] as a group number, exactly as recommend() builds it. */
const stageGroups = (stage) => {
  const order = [stage, ...adjacentStages(stage)];
  for (const s of STAGES) if (!order.includes(s)) order.push(s);
  const at = new Map(order.map((s, i) => [s, i]));
  return Int8Array.from(RES, (r) => at.get(r.stage) ?? order.length);
};
const GROUP = Object.fromEntries(STAGES.map((s) => [s, stageGroups(s)]));
/** V3: the full boost for the respondent's own stage, half for the neighbour `adjacentStages` lists first,
 *  none for the far stage or a resource without one - the weight the shipped comparator reads. */
const BOOST = Object.fromEntries(STAGES.map((s) => [s, Float64Array.from(GROUP[s], (g) => (g === 0 ? 1 : g === 1 ? 0.5 : 0))]));
/** recommend()'s impactMatches as a rank: 0 matches, 1 does not. */
const impactRank = (list, user) => (user === 'both' ? (list.length > 0 ? 0 : 1) : list.includes(user) ? 0 : 1);
const IMPACTS = ['participant', 'system', 'both'];
const IMPACT = Object.fromEntries(IMPACTS.map((u) => [u, Int8Array.from(RES, (r) => impactRank(r.impact || [], u))]));
const SLOTS = [...new Set(bank.scenarios.map((s) => s.slot).filter(Boolean))];
/** recommend()'s themeMatch as a rank. A null slot is a no-op: rank 1 for every candidate, as it is there. */
const THEME = Object.fromEntries(SLOTS.map((slot) => [slot, Int8Array.from(RES, (r) => (Array.isArray(r.topics) && r.topics.includes(slot) ? 0 : 1))]));
const NO_SLOT = Int8Array.from(RES, () => 1);
/** The size rule: 0 an entry lists the band, 2 an entry without it, 1 no entry or no band. */
const SIZERANK = Object.fromEntries([null, ...BANDS].map((band) => [String(band), Int8Array.from(RES, (r) => {
  const entry = band ? sizes[r.id] : null;
  return entry ? (entry.sizes.includes(band) ? 0 : 2) : 1;
})]));
/** Candidates per strand in resources.json order, before the already-shown exclusion. */
const CANDS = Object.fromEntries(STOP.map((id) => [id, RES.map((r, i) => i).filter((i) => strandsOf(RES[i]).includes(id) && eligible(RES[i]))]));

/* the tail of recommend()'s order, transcribed unchanged: it stays last in every variant */
function categoryRank(category) {
  if (typeof category !== 'string') return 9;
  if (category.includes('(T1)')) return 1;
  if (category.includes('(T2)')) return 2;
  if (category.includes('(T3)')) return 3;
  return 9;
}
function compareTail(a, b, strandId) {
  const aPrimary = strandsOf(a)[0] === strandId ? 0 : 1;
  const bPrimary = strandsOf(b)[0] === strandId ? 0 : 1;
  if (aPrimary !== bPrimary) return aPrimary - bPrimary;
  const aLink = a.link ? 0 : 1;
  const bLink = b.link ? 0 : 1;
  if (aLink !== bLink) return aLink - bLink;
  const aCat = categoryRank(a.category);
  const bCat = categoryRank(b.category);
  if (aCat !== bCat) return aCat - bCat;
  return String(a.name).localeCompare(String(b.name));
}
const tail = (a, b, strandId) => compareTail(RES[a], RES[b], strandId);
const cosDesc = (a, b, c) => (COS[c.co + a] !== COS[c.co + b] ? COS[c.co + b] - COS[c.co + a] : 0);
const adjDesc = (a, b, c) => {
  const va = COS[c.co + a] + c.b * c.boost[a];
  const vb = COS[c.co + b] + c.b * c.boost[b];
  return va !== vb ? vb - va : 0;
};

/* ------------------------------------------------------------------ */
/* the variants: the comparator only                                   */

const VARIANTS = [
  {
    key: 'current',
    name: 'previous (stage first)',
    order: 'stage group, impact, theme, size, cosine, tail',
    cmp: (a, b, c) => c.g[a] - c.g[b] || c.im[a] - c.im[b] || c.tr[a] - c.tr[b] || c.sr[a] - c.sr[b] || cosDesc(a, b, c) || tail(a, b, c.strand),
  },
  {
    key: 'v1',
    name: 'V1 stage-last',
    order: 'impact, theme, size, cosine, stage group, tail',
    cmp: (a, b, c) => c.im[a] - c.im[b] || c.tr[a] - c.tr[b] || c.sr[a] - c.sr[b] || cosDesc(a, b, c) || c.g[a] - c.g[b] || tail(a, b, c.strand),
  },
  {
    key: 'v2',
    name: 'V2 stage-after-theme',
    order: 'impact, theme, stage group, size, cosine, tail',
    cmp: (a, b, c) => c.im[a] - c.im[b] || c.tr[a] - c.tr[b] || c.g[a] - c.g[b] || c.sr[a] - c.sr[b] || cosDesc(a, b, c) || tail(a, b, c.strand),
  },
  ...[0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.3].map((b) => ({
    key: `v3-${b.toFixed(2)}`,
    name: `V3 boost ${b.toFixed(2)}${b === STAGE_BOOST ? ' (shipped)' : ''}`,
    order: `impact, theme, size, cosine + ${b.toFixed(2)} own / ${(b / 2).toFixed(2)} adjacent, tail`,
    b,
    cmp: (a, x, c) => c.im[a] - c.im[x] || c.tr[a] - c.tr[x] || c.sr[a] - c.sr[x] || adjDesc(a, x, c) || tail(a, x, c.strand),
  })),
  ...[0.02, 0.04].map((m) => ({
    key: `v4-${m.toFixed(2)}`,
    name: `V4 margin ${m.toFixed(2)}`,
    order: `impact, theme, size, floor(cosine / ${m.toFixed(2)}) desc, stage group, cosine, tail`,
    m,
    cmp: (a, x, c) => {
      const d = c.im[a] - c.im[x] || c.tr[a] - c.tr[x] || c.sr[a] - c.sr[x];
      if (d) return d;
      const ka = Math.floor(COS[c.co + a] / c.m);
      const kx = Math.floor(COS[c.co + x] / c.m);
      if (ka !== kx) return kx - ka;
      return c.g[a] - c.g[x] || cosDesc(a, x, c) || tail(a, x, c.strand);
    },
  })),
];
const variantOf = Object.fromEntries(VARIANTS.map((v) => [v.key, v]));
const CURRENT = variantOf.current;
const CHOSEN_V = variantOf[CHOSEN];

/* ------------------------------------------------------------------ */
/* routes                                                              */

function makeRand(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}
/** The contracts test's walk: the given opening ids, then seeded random options through the real router. */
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
/** The contracts test's loop bound, kept as it is there: 2048 over 48 starts, so 43 walks each, 2,064 routes. */
const S1_PER_START = 2048 / (SEATS.length * SCOPES.length);

/** All 48 starts, each walked `perStart` times with one shared generator: the contracts test's shape. */
function buildPlans(perStart, seed) {
  const rand = makeRand(seed);
  const plans = [];
  for (const seat of SEATS) for (const scope of SCOPES) for (let k = 0; k < perStart; k++) plans.push(planRoute(walk(rand, [seat, scope])));
  return plans;
}

/** What one report needs that does not depend on the comparator. */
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
    answers: optionIds(state).length,
    stops: strands.map((strand) => {
      const score = scoreById[strand.id] ?? null;
      const stage = stageFor(score);
      const gaps = stage ? gapsFor(state.history, strand.id, vectors, bank.maxStrength, bank) : [];
      // recommend()'s own choice of which gaps serve picks.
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
/* one stop, with the comparator made pluggable                        */

const REM = new Int32Array(N);
const CLEAN = new Int32Array(N);

/**
 * recommend()'s gap path, unchanged except for the comparator: the same candidates minus what the report already
 * showed, the same gap-for-pick assignment, the same duplicate rule and the same fall back to the next candidate.
 * Returns the picked resource indices in pick order and pushes one diagnostics row per pick into `rows`.
 */
function pickStop(plan, sp, used, v, size, st, rows) {
  if (!sp.stage) return [];
  if (sp.near.length === 0) {
    if (st) st.classic++;
    return recommend(RES, sp.strand, sp.stage, plan.impact, 2, used, sp.gaps, vectors, size, sizes).map((r) => RIDX.get(r.id));
  }
  const ctx = {
    g: GROUP[sp.stage],
    im: IMPACT[plan.impact],
    sr: SIZERANK[String(size)],
    boost: BOOST[sp.stage],
    tr: null,
    co: 0,
    b: v.b || 0,
    m: v.m || 0,
    strand: sp.strand,
  };
  const cand = CANDS[sp.strand];
  const picks = [];
  for (let k = 0; k < 2; k++) {
    const gap = sp.near[k % sp.near.length];
    ctx.tr = gap.slot ? THEME[gap.slot] : NO_SLOT;
    ctx.co = QIDX.get(gap.scenarioId) * N;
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
    // FB-6's criterion: the pick's own impact or theme fails, while a candidate the rules passed over has both and
    // scores at least LOOSE_MARGIN higher. A null slot makes the theme half of that vacuous, as in the note.
    const misfit = ctx.im[best] === 1 || (gap.slot && ctx.tr[best] === 1);
    let loose = false;
    for (let t = 0; t < nPool; t++) {
      const i = pool[t];
      const c = COS[ctx.co + i];
      if (ctx.im[i] <= ctx.im[best] && ctx.tr[i] <= ctx.tr[best] && c > bestMatched) bestMatched = c;
      if (!loose && misfit && ctx.im[i] === 0 && (!gap.slot || ctx.tr[i] === 0) && c >= cBest + LOOSE_MARGIN) loose = true;
    }
    picks.push({
      idx: best,
      gap,
      cos: cBest,
      group: ctx.g[best],
      impactOk: ctx.im[best] === 0,
      themeOk: !gap.slot || ctx.tr[best] === 0,
      sizeRank: ctx.sr[best],
      regret: bestMatched - cBest,
      loose,
    });
  }
  if (rows) rows.push(...picks);
  return picks.map((p) => p.idx);
}

/** The picks of one whole report under one variant, stop by stop, carrying the "already shown" set along. */
function runReport(plan, v, size) {
  const used = new Set();
  return plan.stops.map((sp) => {
    const rows = [];
    const ids = pickStop(plan, sp, used, v, size, null, rows);
    ids.forEach((i) => used.add(RES[i].id));
    return rows;
  });
}

function newStats() {
  return {
    stops: 0, assessed: 0, picks: 0, classic: 0,
    stopsChanged: 0, slotsChanged: 0, picksLost: 0,
    group: [0, 0, 0, 0], impactOk: 0, themeSlots: 0, themeOk: 0, misfit: 0,
    cos: [], regret: [], loose: 0,
    reach: new Map(STOP.map((s) => [s, new Set()])), reachAll: new Set(), trio: 0, fitsSize: 0,
    fewer2: 0, zero: 0, dupPairs: 0, pairs: 0,
    changed: [], worseCos: 0, worseBoth: 0,
    byStage: Object.fromEntries(STAGES.map((s) => [s, bucket()])),
    byImpact: Object.fromEntries(IMPACTS.map((u) => [u, bucket()])),
  };
}
/** The same measures for one band of respondents: the stage they reached, or the impact their desk asks for. */
function bucket() {
  return { picks: 0, group: [0, 0, 0, 0], cos: 0, regretBig: 0, misfit: 0, trio: 0, reach: new Map(STOP.map((s) => [s, new Set()])), reachAll: new Set() };
}
const buckets = (st) => [st, ...Object.values(st.byStage), ...Object.values(st.byImpact)];

/** Runs every variant over the plans for one size. The replaced order is what the changed counts are taken against. */
function runSample(plans, size, { keepChanged = false } = {}) {
  const stats = Object.fromEntries(VARIANTS.map((v) => [v.key, newStats()]));
  const base = new Int32Array(plans.length * NS * 2).fill(-1);
  const baseRows = keepChanged ? new Array(plans.length * NS * 2) : null;
  const keep = keepChanged ? new Set(LIST_VARIANTS) : new Set();
  for (let ri = 0; ri < plans.length; ri++) {
    const plan = plans[ri];
    for (const v of VARIANTS) {
      const st = stats[v.key];
      const isBase = v.key === 'current';
      const used = new Set();
      for (let si = 0; si < NS; si++) {
        const sp = plan.stops[si];
        const rows = [];
        const ids = pickStop(plan, sp, used, v, size, st, rows);
        ids.forEach((i) => used.add(RES[i].id));
        const at = (ri * NS + si) * 2;
        st.stops++;
        if (isBase) {
          ids.forEach((i, k) => {
            base[at + k] = i;
            if (baseRows) baseRows[at + k] = rows[k] ? { idx: i, cos: rows[k].cos, group: rows[k].group, impactOk: rows[k].impactOk, themeOk: rows[k].themeOk } : { idx: -1 };
          });
        }
        else {
          let diff = 0;
          // A changed slot where the new card scores lower against its own question than the card it replaces, and
          // where nothing else about the swap compensates: lower cosine, and no better stage, impact or theme.
          if (keep.has(v.key)) {
            for (let k = 0; k < rows.length; k++) {
              if (rows[k].idx === base[at + k]) continue;
              const b = baseRows[at + k];
              if (!b || b.idx === -1) continue;
              if (rows[k].cos < b.cos - 1e-9) st.worseCos++;
              const noBetter =
                rows[k].group >= b.group && Number(rows[k].impactOk) <= Number(b.impactOk) && Number(rows[k].themeOk) <= Number(b.themeOk);
              if (rows[k].cos < b.cos - 1e-9 && noBetter) st.worseBoth++;
            }
          }
          for (let k = 0; k < 2; k++) if ((k < ids.length ? ids[k] : -1) !== base[at + k]) diff++;
          const nBase = (base[at] >= 0 ? 1 : 0) + (base[at + 1] >= 0 ? 1 : 0);
          if (diff || ids.length !== nBase) {
            st.stopsChanged++;
            st.slotsChanged += diff;
            if (keep.has(v.key)) st.changed.push(ri * NS + si);
          }
          if (ids.length < nBase) st.picksLost += nBase - ids.length;
        }
        if (sp.stage) {
          st.assessed++;
          if (ids.length < 2) st.fewer2++;
          if (ids.length === 0) st.zero++;
          if (ids.length === 2) {
            st.pairs++;
            if (DUP[ids[0] * N + ids[1]] >= DUPLICATE) st.dupPairs++;
          }
        }
        st.picks += ids.length;
        const band = [st.byStage[sp.stage], st.byImpact[plan.impact]];
        for (const row of rows) {
          const id = RES[row.idx].id;
          st.group[Math.min(row.group, 3)]++;
          if (row.impactOk) st.impactOk++;
          if (row.gap.slot) {
            st.themeSlots++;
            if (row.themeOk) st.themeOk++;
          }
          if (!row.impactOk || !row.themeOk) st.misfit++;
          st.cos.push(row.cos);
          st.regret.push(row.regret);
          if (row.loose) st.loose++;
          if (TRIO.includes(id)) st.trio++;
          if (row.sizeRank === 0) st.fitsSize++;
          st.reach.get(sp.strand).add(id);
          st.reachAll.add(id);
          for (const b of band) {
            if (!b) continue;
            b.picks++;
            b.group[Math.min(row.group, 3)]++;
            b.cos += row.cos;
            if (row.regret >= LOOSE_MARGIN) b.regretBig++;
            if (!row.impactOk || !row.themeOk) b.misfit++;
            if (TRIO.includes(id)) b.trio++;
            b.reach.get(sp.strand).add(id);
            b.reachAll.add(id);
          }
        }
      }
    }
  }
  return { stats, base };
}

/* ------------------------------------------------------------------ */
/* the validation gate                                                 */

/** The chosen comparator, stop by stop, against recommend() itself over the same plans; the replaced order alongside. */
function gate(plans, size, label) {
  let stops = 0;
  let picks = 0;
  let mismatch = 0;
  const first = [];
  const lists = [];
  const prevLists = [];
  for (const plan of plans) {
    const usedMine = new Set();
    const usedPrev = new Set();
    const usedApp = new Set();
    const row = [];
    const prevRow = [];
    for (const sp of plan.stops) {
      stops++;
      const mine = pickStop(plan, sp, usedMine, CHOSEN_V, size, null, null);
      const prev = pickStop(plan, sp, usedPrev, CURRENT, size, null, null);
      const app = sp.stage ? recommend(RES, sp.strand, sp.stage, plan.impact, 2, usedApp, sp.gaps, vectors, size, sizes).map((r) => RIDX.get(r.id)) : [];
      if (mine.length !== app.length || mine.some((i, k) => i !== app[k])) {
        mismatch++;
        if (first.length < 3) first.push(`${plan.seat}/${plan.scope} ${sp.strand}: [${mine.map((i) => RES[i].id)}] vs [${app.map((i) => RES[i].id)}]`);
      }
      mine.forEach((i) => usedMine.add(RES[i].id));
      prev.forEach((i) => usedPrev.add(RES[i].id));
      app.forEach((i) => usedApp.add(RES[i].id));
      picks += mine.length;
      row.push(mine.map((i) => RES[i].id));
      prevRow.push(prev.map((i) => RES[i].id));
    }
    lists.push(row);
    prevLists.push(prevRow);
  }
  const hash = createHash('sha256').update(JSON.stringify(lists)).digest('hex');
  const prevHash = createHash('sha256').update(JSON.stringify(prevLists)).digest('hex');
  return { label, size, stops, picks, mismatch, first, hash, prevHash, golden: hash === GOLDEN, prevGolden: prevHash === GOLDEN_PREV };
}

/* ------------------------------------------------------------------ */
/* formatting                                                          */

const th = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : '-');
const f = (x, n = 4) => (Number.isFinite(x) ? x.toFixed(n) : '-');
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const atRank = (a, p) => {
  if (!a.length) return NaN;
  const s = Float64Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const short = (s, n = 46) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const md = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`), ''];
const FIT = 'own stage | adjacent | two away | own or adjacent';
const fitRow = (st, picks) => [pct(st.group[0], picks), pct(st.group[1], picks), pct(st.group[2] + st.group[3], picks), pct(st.group[0] + st.group[1], picks)];
const relRow = (st) => [
  f(mean(st.cos)),
  f(atRank(st.cos, 0.5)),
  f(atRank(st.cos, 0.05)),
  f(atRank(st.cos, 0)),
  f(mean(st.regret)),
  f(atRank(st.regret, 0.95)),
  pct(st.regret.filter((r) => r >= LOOSE_MARGIN).length, st.regret.length),
  pct(st.misfit, st.picks),
  th(st.loose),
  pct(st.loose, st.picks),
];
const slotsOf = (st) => st.group.reduce((a, b) => a + b, 0);
/** Hard-wraps prose at word boundaries; headings and short lines pass through. Tables and code must use `say`. */
const wrap = (lines, width = 120) =>
  lines.flatMap((line) => {
    if (line === '' || line.startsWith('#') || line.length <= width) return [line];
    const out = [];
    let cur = '';
    for (const word of line.split(' ')) {
      if (cur && `${cur} ${word}`.length > width) {
        out.push(cur);
        cur = word;
      } else {
        cur = cur ? `${cur} ${word}` : word;
      }
    }
    out.push(cur);
    return out;
  });
const pickCell = (rows) => rows.map((r) => `${RES[r.idx].id} ${short(NAME[r.idx], 40)} (${RES[r.idx].stage}, g${r.group}, ${f(r.cos)})`).join('<br>') || 'none';

/** 25 changed stops, spread over the six strands and the twelve seats, in a fixed walk of the buckets. */
function spreadKeys(keys, plans, want) {
  const buckets = new Map();
  for (const nk of keys) {
    const plan = plans[Math.floor(nk / NS)];
    const strand = plan.stops[nk % NS].strand;
    const k = `${strand}|${plan.seat}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(nk);
  }
  const next = new Map();
  const out = [];
  let grew = true;
  while (out.length < want && grew) {
    grew = false;
    for (const strand of STOP) {
      for (const seat of SEATS) {
        const k = `${strand}|${seat}`;
        const arr = buckets.get(k);
        if (!arr) continue;
        const i = next.get(k) || 0;
        if (i >= arr.length) continue;
        next.set(k, i + 1);
        out.push(arr[i]);
        grew = true;
        if (out.length >= want) break;
      }
      if (out.length >= want) break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* run                                                                 */

const S1 = buildPlans(S1_PER_START, SEED);
const S2 = buildPlans(Math.round(S2_ROUTES / (SEATS.length * SCOPES.length)), SEED);
const gates = [gate(S1, null, 'S1, size = null'), gate(S2, null, 'S2, size = null'), ...BANDS.map((b) => gate(S1, b, `S1, size = ${b}`))];
const gateOk = gates.every((g) => g.mismatch === 0);
const goldenOk = gates[0].golden;
const prevOk = gates[0].prevGolden;
const boostOk = CHOSEN_V.b === STAGE_BOOST;
if (!gateOk || !goldenOk || !prevOk || !boostOk) {
  for (const g of gates) if (g.mismatch) console.error(`${g.label}: ${g.mismatch} stops differ, first: ${g.first.join('; ')}`);
  if (!goldenOk) console.error(`golden hash ${gates[0].hash} is not ${GOLDEN}`);
  if (!prevOk) console.error(`the replaced order hashes to ${gates[0].prevHash}, not ${GOLDEN_PREV}`);
  if (!boostOk) console.error(`the swept boost ${CHOSEN_V.b} is not the shipped STAGE_BOOST ${STAGE_BOOST}`);
  console.error('The replay of the chosen order is not the shipped ranking, so no number below would describe it. Stopping.');
  process.exit(1);
}

const run1 = runSample(S1, null);
const run2 = runSample(S2, null, { keepChanged: true });
const byBand = Object.fromEntries(BANDS.map((b) => [b, runSample(S1, b)]));
const casePlans = CASES.map((c) => ({ case: c, plan: planRoute(replay(bank, c.ids.split(' '))) }));
for (const { case: c, plan } of casePlans) {
  const si = plan.stops.findIndex((s) => s.strand === c.stop);
  const rows = runReport(plan, CURRENT, null)[si];
  c.si = si;
  c.reproduces = rows.some((r) => RES[r.idx].id === c.bad && r.gap.scenarioId === c.scenario);
}

const L = [];
const say = (...l) => L.push(...l);

/** One-number reads of a stats block, for the Decision section: share as text, and as a fraction for differences. */
const ownShare = (st) => pct(st.group[0], st.picks);
const ownAdj = (st) => pct(st.group[0] + st.group[1], st.picks);
const fOwnAdj = (st) => (st.group[0] + st.group[1]) / st.picks;
const bigRegret = (st) => pct(st.regret.filter((r) => r >= LOOSE_MARGIN).length, st.regret.length);
const fRegret = (st) => st.regret.filter((r) => r >= LOOSE_MARGIN).length / st.regret.length;
const trioShare = (st) => pct(st.trio, st.picks);
const pp = (a, b) => `${(100 * (a - b)).toFixed(1)}`;
/** The spread of a measure over the four size bands, as the range the band tables below print. */
const acrossBands = (key, fn) => {
  const v = BANDS.map((b) => 100 * fn(byBand[b].stats[key]));
  return `${Math.min(...v).toFixed(1)}–${Math.max(...v).toFixed(1)}%`;
};
const oaBand = (key) => acrossBands(key, fOwnAdj);
const regBand = (key) => acrossBands(key, fRegret);

say('# FB-6: ranking variants for the resource picks');
say('');
say('A tester found picks that do not fit the answer they are shown for (FB-6-loose-matches.md). The measured cause was');
say('the order in `recommend()`: the stage group was read before impact, theme and cosine, so with only 6 of the 81');
say('published resources labelled `advanced`, a respondent who reached `advanced` got those three technical publications');
say('whatever they had answered. The owner asked for a proposal where relevance outranks stage and stage stays a');
say('preference. Fourteen orders were measured here; the lead chose one, and that one is now what `recommend()` ships.');
say('Reproduce it with `node work/review-shots/rank-variants.mjs` from the repo root: the script writes this file and');
say('prints the same tables, and every number comes from the shipped code with only the comparator changed.');
say('');
say('## Decision');
say('');
say(...wrap(['Recomputed 2026-11-30, after the route review\'s word changes regenerated 22 query vectors: the golden hash and every figure below moved with the new vectors. See docs/design/ROUTE-REVIEW-2026-11.md, "Effect on the resource picks".']));
say('');
const prev1 = run1.stats.current;
const ship1 = run1.stats[CHOSEN];
const prev2 = run2.stats.current;
const ship2 = run2.stats[CHOSEN];
const higher = run1.stats['v3-0.12'];
say(
  ...wrap([
    `**V3 boost ${STAGE_BOOST.toFixed(2)} is shipped.** A gap pick is now chosen by impact match, then theme match, then size rank, then cosine with ${STAGE_BOOST.toFixed(2)} added for the respondent's own stage and half of it for the neighbour \`adjacentStages\` lists first, then the tie-breakers that were already last. The stage is a bound on how far a nearer answer may be passed over, not a queue drained before the candidates are read. The classic path without vectors keeps the stage group first: it has no similarity for a stage to be weighed against. The rule is \`STAGE_BOOST\` in \`app/js/recommend.js\`, restated as C3–C6 and bounded by the new C10 in \`app/tests/recommend.contracts.test.mjs\`, pinned at the border and on the three reported routes by \`app/tests/loose-matches.test.mjs\`, and recorded as the order in \`RESOURCE-RANKING.md\`.`,
    `What it buys on S1 against the order it replaced, S2 in brackets: picks with a clearly better card available (regret ${LOOSE_MARGIN} or more) fell from ${bigRegret(prev1)} to ${bigRegret(ship1)} (${bigRegret(prev2)} to ${bigRegret(ship2)}); the flagged trio r060/r080/r082 from ${trioShare(prev1)} of cards to ${trioShare(ship1)} (${trioShare(prev2)} to ${trioShare(ship2)}); own-or-adjacent stage fit from ${ownAdj(prev1)} to ${ownAdj(ship1)} (${ownAdj(prev2)} to ${ownAdj(ship2)}) and own stage from ${ownShare(prev1)} to ${ownShare(ship1)}. No stop lost a card and no near-duplicate pair appeared: ${th(ship1.picksLost)} picks lost, ${th(ship1.fewer2)} stops left with one card, ${ship1.dupPairs} near-duplicate pairs, impact match ${pct(prev1.impactOk, prev1.picks)} to ${pct(ship1.impactOk, ship1.picks)}, cosine mean ${f(mean(prev1.cos))} to ${f(mean(ship1.cos))}, reach ${prev1.reachAll.size} to ${ship1.reachAll.size} of the 81 published resources, and ${pct(ship1.stopsChanged, ship1.stops)} of stops show at least one different card.`,
    `Why not the next setting up: V3 boost 0.12 buys ${pp(fOwnAdj(higher), fOwnAdj(ship1))} of a point of own-or-adjacent fit for ${pp(fRegret(higher), fRegret(ship1))} points more regret (${ownAdj(higher)} at ${bigRegret(higher)}, against ${ownAdj(ship1)} at ${bigRegret(ship1)}) and does worse once a size is chosen: own-or-adjacent ${oaBand('v3-0.12')} across the four bands against ${oaBand(CHOSEN)}, regret ${regBand('v3-0.12')} against ${regBand(CHOSEN)}.`,
    `What it does not fix: the \`advanced\` band has 6 published resources of the 81, three of them the trio, so an advanced respondent is shown their own stage on ${ownShare(ship1.byStage.advanced)} of ${th(ship1.byStage.advanced.picks)} picks where the replaced order gave ${ownShare(prev1.byStage.advanced)} - the largest share of the stage cost, and a library gap rather than a ranking one, since no order can pick a resource that is not there.`,
  ]),
);
say('');
say('## Validation gate');
say('');
say('Before measuring anything, the script runs its own replay with the chosen comparator - checking first that the');
say(`swept boost (${CHOSEN_V.b.toFixed(2)}) is the \`STAGE_BOOST\` that \`recommend()\` exports - and compares that replay,`);
say('stop by stop, against `recommend()` itself on the same routes, hashing the picks the way');
say('`recommend.contracts.test.mjs` does. The order FB-6 replaced is replayed alongside, so both hashes are on the');
say('page. The script exits 1 if any stop differs or either hash does not reproduce, so nothing below can be measured');
say('against a ranking that is not the shipped one.');
say('');
say(
  ...md(
    ['sample', 'stops compared', 'picks', 'chosen vs `recommend()`', 'chosen hash', 'replaced order hash'],
    gates.map((g) => [g.label, th(g.stops), th(g.picks), g.mismatch === 0 ? 'identical at every stop' : `**${g.mismatch} stops differ: ${g.first.join('; ')}**`, `\`${g.hash.slice(0, 12)}…\``, g.size === null && g.label.startsWith('S1') ? `\`${g.prevHash.slice(0, 12)}…\`` : '—']),
  ),
);
say(
  ...wrap([
    `**Passed.** ${gates.length} runs, ${th(gates.reduce((s, g) => s + g.stops, 0))} stop comparisons, no difference. The chosen comparator hashes to the contracts test's new \`GOLDEN_NO_SIZE\` (\`${GOLDEN}\`), and the replaced order to the value that constant held before FB-6 (\`${GOLDEN_PREV}\`). The route count and pick count of the contracts sample match FB-6-loose-matches.md: ${th(S1.length)} routes, ${th(run1.stats.current.stops)} stops, ${th(run1.stats.current.picks)} picks.`,
  ]),
);
say('');
say('## What was measured, and how');
say('');
say('Everything except the comparator is the shipped code or an exact transcription of `recommend()`: routes and');
say('answers through `pathfinder.js` (`createJourney`/`getSituation`/`answer`), then `scores`, `profile`, `stageFor`,');
say('`gapsFor` with the journey bank, the candidate set (`strandsOf` + `eligible`, minus what the report already');
say('showed), the `real`/`pool`/`near` gap-to-pick assignment, the pick order up to the comparator, the duplicate rule');
say(`(\`DUPLICATE = ${DUPLICATE}\`, with the same fall back to the next candidate when nothing is clean), the size rule, and the`);
say('vectors. Comparison is by linear selection in candidate order, which is what the shipped stable sort gives.');
say('');
say('Two samples, both built the way `recommend.contracts.test.mjs` builds its routes (all 48 seat and scope starts,');
say('each walked with the same seeded generator, seed 20261108):');
say('');
say(...md(['sample', 'routes', 'stops', 'picks at size = null', 'how'], [
  ['S1', th(S1.length), th(run1.stats.current.stops), th(run1.stats.current.picks), 'the contracts sample: 43 walks per start, the ceiling of 2048/48'],
  ['S2', th(S2.length), th(run2.stats.current.stops), th(run2.stats.current.picks), `416 walks per start (FB-6's larger sample), same seed 20261108`],
]));
say('Measured with size = null first, then once per size band on S1; both samples are split by the stage of the');
say('respondent and by the impact their desk asks for. Only the vector path is measured: over both');
say(`samples every assessed stop has at least one gap, so the classic order never runs (${run1.stats.current.classic + run2.stats.current.classic} stops in the`);
say('gate runs and both samples).');
say('');
say('### The comparators');
say('');
say('Stage group, impact match, theme match and size rank are the shipped terms; cosine is the pick\'s vector against');
say('the question vector of the gap it serves; tail is `recommend()`\'s remaining tie-breakers (primary strand, link,');
say('category T1–T3, name A–Z). Only their order changes; V3 adds one term at nine strengths and V4 at two, so the');
say('fourteen rows run from a stage-blind order, through nine points on the way back, to the order FB-6 replaced.');
say('');
say(...md(['variant', 'comparator order'], VARIANTS.map((v) => [v.name, `\`${v.order}\``])));
say('');
say('### The columns');
say('');
say('- **stops changed / pick slots changed**: against the row `previous (stage first)`, on the same sample and size.');
say('  A stop is one respondent and one strand of their report; its two cards are two pick slots. Unassessed strands');
say('  show nothing under every variant. A change at one stop also moves what later stops may still show, so the counts');
say('  include that knock-on.');
say('- **own stage / adjacent / two away**: the stage group `recommend()` builds from `adjacentStages`, which is also');
say('  the order the boost is paid in: group 0 own, group 1 the neighbour listed first (the half boost), groups 2 and');
say('  3 nothing. For a `developing` respondent group 2 is `advanced`, a neighbour that gets no boost; for `early` and');
say('  `advanced` it is the far stage, and group 3 is any resource without a stage.');
say('- **impact match**: `impactMatches(resource.impact, profile.impact)`. **theme match**: `themeMatch`, counted only');
say('  over picks whose gap has a slot — a follow-up has none, so the theme term is a no-op there, as it is in `recommend()`.');
say('- **similarity**: cosine of the pick against its gap\'s question vector. Percentiles are nearest-rank over the');
say('  sorted list of picks.');
say('- **regret**: for a pick, the best cosine among the candidates that were available at that moment which match');
say('  impact and theme at least as well, minus the pick\'s cosine. Available means the set the rules could have');
say('  taken: not already shown earlier in the report, not picked at this stop, and — as in the contracts oracle —');
say('  not a near-duplicate of a pick at this stop, or, when nothing is clean, everything still unpicked. 0 means the');
say('  pick was the best available on cosine in its own impact/theme class.');
say('- **loose picks**: the FB-6 note\'s own criterion — the pick\'s impact or the gap\'s theme does not match, while a');
say('  passed-over candidate from that same available set matches both and scores at least 0.05 higher on cosine.');
say('  With no slot the theme condition is vacuous, as in the note, so a follow-up pick is judged on impact alone.');
say('- **impact or theme off**: the same flags without the passed-over-candidate test, that is picks whose impact does');
say('  not match, or whose theme does not where the gap has a slot. The loose column is 0 for every variant that orders');
say('  impact and theme before cosine, and that is what the column means: such a variant takes a candidate matching both');
say('  as soon as one is available, so the shape the tester complained about cannot arise. The replaced order needs');
say('  the extra test to tell a stage-carried pick from one the library simply cannot serve.');
say(`- **trio share**: the share of pick slots taken by r060, r080 and r082, the three \`advanced\` digital/business`);
say('  resources the report keeps landing on. **reach**: distinct published resources among the picks, of 81.');
say('- **near-duplicate pairs**: stops whose two picks have cosine ≥ `DUPLICATE` between them. The shipped rule keeps');
say('  this at 0 and every variant keeps it at 0, which is what the duplicate rule is for; the column is printed to show it.');
say('');

const headline = (run, label, routes) => {
  const cur = run.stats.current;
  const slots = slotsOf(cur);
  say(`### ${label}: movement and stage fit`);
  say('');
  say(`${th(routes)} routes, ${th(cur.stops)} stops, ${th(cur.picks)} picks at size = null. Percentages are over ${th(slots)} pick slots.`);
  say('');
  say(
    ...md(
      ['variant', 'stops changed', '% stops', 'slots changed', '% slots', 'picks lost', FIT, 'impact match', 'theme match'],
      VARIANTS.map((v) => {
        const st = run.stats[v.key];
        const base = v.key === 'current';
        return [v.name, base ? '—' : th(st.stopsChanged), base ? '—' : pct(st.stopsChanged, cur.stops), base ? '—' : th(st.slotsChanged), base ? '—' : pct(st.slotsChanged, slots), base ? '—' : th(st.picksLost), ...fitRow(st, slots), pct(st.impactOk, st.picks), pct(st.themeOk, st.themeSlots)];
      }),
    ),
  );
  say(`### ${label}: similarity, regret, loose picks, reach, integrity`);
  say('');
  say(
    ...md(
      ['variant', 'picks', 'cos mean', 'median', 'p5', 'min', 'regret mean', 'regret p95', 'regret ≥ 0.05', 'impact or theme off', 'loose', 'loose %', 'trio share', 'reach', 'stops < 2', 'stops 0', 'dup pairs'],
      VARIANTS.map((v) => {
        const st = run.stats[v.key];
        return [v.name, th(st.picks), ...relRow(st), pct(st.trio, st.picks), th(st.reachAll.size), th(st.fewer2), th(st.zero), st.dupPairs === 0 ? '0' : `**${st.dupPairs}**`];
      }),
    ),
  );
  say(`### ${label}: distinct resources among the picks, per strand`);
  say('');
  say(...md(['variant', ...STOP, 'total'], VARIANTS.map((v) => [v.name, ...STOP.map((s) => run.stats[v.key].reach.get(s).size), run.stats[v.key].reachAll.size])));
};
headline(run1, 'S1 — the contracts sample', S1.length);
headline(run2, 'S2 — 19,968 routes', S2.length);

/* ------------------------------------------------------------------ */
/* the whole boost curve, and whose stage fit is lost                  */

const oaOf = (st) => (100 * (st.group[0] + st.group[1])) / slotsOf(st);
const bigOf = (st) => (100 * st.regret.filter((r) => r >= LOOSE_MARGIN).length) / st.regret.length;
const V3S = VARIANTS.filter((v) => v.b);

say('## The whole boost curve');
say('');
say('V3 runs from the shape of V1 to the shape of V2: a boost of 0 leaves the stage group no weight against cosine,');
say('which is V1\'s order, and a boost large enough to settle every comparison before cosine is read gives V2\'s, where');
say('the stage group sits between the theme and the size. Those two are the first and last rows. "within 1 point"');
say('compares own-or-adjacent with the replaced order on the same sample; the test is that this holds on both samples');
say('while regret at or above 0.05 stays under 5%.');
say('');
say(
  ...md(
    ['variant', 'own or adjacent S1', 'Δ vs replaced', 'regret ≥ 0.05 S1', 'own or adjacent S2', 'Δ vs replaced', 'regret ≥ 0.05 S2', 'within 1 point and under 5%'],
    [['v1', 'V1 — the b = 0 shape'], ...V3S.map((v) => [v.key, v.name]), ['v2', 'V2 — the unbounded shape']].map(([key, name]) => {
      const a = run1.stats[key];
      const a2 = run2.stats[key];
      const d1 = oaOf(a) - oaOf(run1.stats.current);
      const d2 = oaOf(a2) - oaOf(run2.stats.current);
      const ok = d1 >= -1 && d2 >= -1 && bigOf(a) < 5 && bigOf(a2) < 5;
      return [name, `${oaOf(a).toFixed(1)}%`, `${d1 >= 0 ? '+' : ''}${d1.toFixed(1)}`, `${bigOf(a).toFixed(1)}%`, `${oaOf(a2).toFixed(1)}%`, `${d2 >= 0 ? '+' : ''}${d2.toFixed(1)}`, `${bigOf(a2).toFixed(1)}%`, ok ? '**yes**' : 'no'];
    }),
  ),
);
say('');
say('Two rows of the sweep coincide with the two orders they were built to interpolate: `V3 boost 0.30` prints the same');
say('numbers as V2 in every table here, and a boost of 0 is V1 by construction. So the range where both terms still');
say('decide anything ends before 0.30 — 0.15 and 0.20 are the last two settings that differ from each other (regret');
say('8.5% and 9.1% of picks at 0.05 or more), and 0.20 to 0.30 buys 0.6 points of own-or-adjacent for 1.9 of regret.');
say('');
say('### Whose stage fit is lost');
say('');
say('How many fewer own-stage picks a variant makes than the replaced order, and how many of those are picks at stops');
say('assessed `advanced`. `share` is the second divided by the first; `advanced` stops are 39.2% of the picks (9,262 of');
say('23,598 on S1, 89,052 of 228,576 on S2), so a share above that is a loss falling harder on them than on anyone else.');
say('');
say(
  ...md(
    ['variant', 'S1 own-stage picks lost', 'at `advanced` stops', 'share', 'S2 own-stage picks lost', 'at `advanced` stops', 'share'],
    VARIANTS.filter((v) => v.key !== 'current').map((v) => {
      const lost = (run, advanced) => {
        const c = run.stats.current;
        const s = run.stats[v.key];
        return advanced ? c.byStage.advanced.group[0] - s.byStage.advanced.group[0] : c.group[0] - s.group[0];
      };
      const a = lost(run1);
      const aa = lost(run1, true);
      const b = lost(run2);
      const ab = lost(run2, true);
      return [v.name, th(a), th(aa), pct(aa, a), th(b), th(ab), pct(ab, b)];
    }),
  ),
);

/* ------------------------------------------------------------------ */
/* the two splits of the picks                                         */

/** The replaced order, V2 and every boost: these tables ask where on the boost curve the stage fit comes back. */
const SPLIT_KEYS = ['current', 'v2', ...V3S.map((v) => v.key)];
const SPLIT_HEAD = ['band', 'variant', 'picks', FIT, 'cos mean', 'regret ≥ 0.05', 'impact or theme off', 'trio share', 'reach'];
const splitTable = (run, label, bands, name) => {
  say(`### ${label}`);
  say('');
  say(
    ...md(
      SPLIT_HEAD,
      bands.flatMap((band) =>
        SPLIT_KEYS.map((key) => {
          const b = run.stats[key][name][band];
          return [`\`${band}\``, variantOf[key].name, th(b.picks), ...fitRow(b, b.picks), f(b.cos / b.picks), pct(b.regretBig, b.picks), pct(b.misfit, b.picks), pct(b.trio, b.picks), b.reachAll.size];
        }),
      ),
    ),
  );
  say('');
};

say('## Split by the stage of the respondent');
say('');
say('Picks at stops assessed at that stage, for the replaced order, V2 and every boost. `reach` counts distinct');
say('published resources among the picks of that band only, of 81, so a band is shown resources of other stages too.');
say('The band is `stageFor(score)`, the same value the report shows, so the three bands are the three ways a stop can be');
say('assessed and the picks divide between them without overlap: on S1, 4,974 `early`, 9,362 `developing`, 9,262 `advanced`.');
say('');
say('Read the `advanced` band apart from the other two. Six of the 81 published resources carry that stage and three of');
say('those six are the flagged trio, so for an advanced respondent own-stage fit and demoting the trio are the same');
say('fight: the replaced order has that band at 55.6% own stage with r060/r080/r082 on 25.3% of its cards, while the');
say('other two bands are 100.0% and 83.6% own stage and show the trio not at all. `early` and `developing` have 40 and');
say('35 own-stage resources to choose from against advanced\'s 6, which is why their own-stage share survives a boost at all.');
say('');
splitTable(run1, 'S1 — the contracts sample, by stage', [...STAGES], 'byStage');
splitTable(run2, 'S2 — 19,968 routes, by stage', [...STAGES], 'byStage');

say('## Split by the impact of the desk');
say('');
say('The same columns, split by the impact level the respondent\'s seat asks for (`profile().impact`, the value the');
say('impact rule compares against). `participant` is the maker side of the assessment — craftsperson,');
say('designer-artist, sme, entrepreneur, student — and `system` the organisational side — cluster-manager,');
say('policymaker, regional-agency, researcher, project-coordinator, incubator. `both` is the one seat that names');
say('several desks, where the rule only asks that a resource have some impact at all.');
say('');
say('Today does the two main bands different damage: on S2 a `system` desk takes a misfit pick 17.8% of the time and');
say('has regret at 0.05 or more on 21.8% of picks, against 11.6% and 16.1% for a `participant` desk, and it is the');
say('system band whose regret V2 actually fixes (21.8% to 8.0%, against 16.1% to 13.6% on the maker side). The');
say('flagged trio behaves the other way round - V2 leaves it on 8.1% of `participant` cards and 0.0% of `system` ones.');
say('');
splitTable(run1, 'S1 — the contracts sample, by impact', IMPACTS, 'byImpact');
splitTable(run2, 'S2 — 19,968 routes, by impact', IMPACTS, 'byImpact');


say('## S1 with each size band');
say('');
say('The size step is asked on the business and make desks only; as in the contracts test the band is passed for every');
say('start here, so the table shows the size rule biting wherever a band is given. "fits size" is the share of picks');
say('whose size rank is 0. The changed counts are against the replaced order at the same band.');
say('');
for (const band of BANDS) {
  const run = byBand[band];
  const cur = run.stats.current;
  const slots = slotsOf(cur);
  say(`### size = ${band}: ${th(cur.picks)} picks, ${th(cur.fitsSize)} of them "Fits your size"`);
  say('');
  say(
    ...md(
      ['variant', 'stops changed', '% stops', FIT, 'impact match', 'theme match', 'cos mean', 'regret mean', 'regret ≥ 0.05', 'impact or theme off', 'loose %', 'trio share', 'fits size', 'dup pairs'],
      VARIANTS.map((v) => {
        const st = run.stats[v.key];
        const base = v.key === 'current';
        return [v.name, base ? '—' : th(st.stopsChanged), base ? '—' : pct(st.stopsChanged, cur.stops), ...fitRow(st, slots), pct(st.impactOk, st.picks), pct(st.themeOk, st.themeSlots), f(mean(st.cos)), f(mean(st.regret)), pct(st.regret.filter((r) => r >= LOOSE_MARGIN).length, st.regret.length), pct(st.misfit, st.picks), pct(st.loose, st.picks), pct(st.trio, st.picks), pct(st.fitsSize, st.picks), st.dupPairs === 0 ? '0' : `**${st.dupPairs}**`];
      }),
    ),
  );
}

say('## The three reported cases');
say('');
say('The option ids from FB-6-loose-matches.md, replayed through the real router. The stop, its score and stage, the');
say('picks there under each variant, and whether the resource the tester flagged is still shown.');
say('');
for (const { case: c, plan } of casePlans) {
  say('');
  say(`### Case ${c.name}: ${plan.seat}/${plan.scope}, \`${c.stop}\` stop, score ${plan.stops[c.si].score} → \`${plan.stops[c.si].stage}\`, impact \`${plan.impact}\``);
  say('');
  say('```');
  say(c.ids);
  say('```');
  say('');
  say(`Reported loose pick: **${c.bad}** for the answer \`${c.scenario}\` — reproduced under the order FB-6 replaced: ${c.reproduces ? 'yes' : '**no**'}.`);
  say('');
  say(
    ...md(
      ['variant', 'picks at the stop, in order', `${c.bad} still shown?`],
      VARIANTS.map((v) => {
        const rows = runReport(plan, v, null)[c.si];
        const ids = rows.map((r) => RES[r.idx].id);
        return [v.name, rows.map((r) => `${pickCell([r])} for "${short(r.gap.label, 44)}"${r.gap.slot ? '' : ' (follow-up, no slot)'}`).join('<br>') || 'none', ids.includes(c.bad) ? `**yes**, pick ${ids.indexOf(c.bad) + 1}` : 'gone'];
      }),
    ),
  );
}

say('## Changed stops: 25 for each of the three listed variants');
say('');
say('Taken from S2, spread over the six strands and the twelve seats. `g` is the stage group of the resource for that');
say('respondent (0 own, 1 adjacent, 2 or more further out), and the cosine is against the question vector of the gap');
say('the pick serves. Both lists are the whole stop: the two cards in the order the report shows them.');
say('');
say('The three are one per family, the setting where its own dial stops being nearly free: V2 for the reorder that keeps');
say('a stage group, V3 boost 0.08 for the boost (regret at 0.05 or more is 0.0, 0.0, 0.3% at 0.02 to 0.06 and 1.2% here,');
say('then 1.6, 4.0, 8.5% up to 0.30) and V4 margin 0.04 for the margin family. V1 stage-last wins cosine, regret and');
say('loose picks outright and is in the tables above, but it is not listed here: it keeps the least stage fit of the');
say('fourteen. The shipped row, V3 boost 0.10, is not listed here either - it is the same dial one notch further, and');
say('its changed counts are in the headline tables above.');
say('');
for (const key of LIST_VARIANTS) {
  const v = variantOf[key];
  const st = run2.stats[key];
  const chosen = spreadKeys(st.changed, S2, LIST_CHANGED);
  say('');
  say(`### ${v.name} — \`${v.order}\``);
  say('');
  say(...wrap([`${th(st.stopsChanged)} of ${th(S2.length * NS)} stops change; ${th(st.slotsChanged)} of ${th(slotsOf(run2.stats.current))} pick slots; listed here are ${chosen.length}.`]));
  say('');
  say(
    ...wrap([
      `Of the ${th(st.slotsChanged)} changed slots, ${th(st.worseCos)} take a card whose cosine is lower than the card it replaces. ${th(st.worseBoth)} of those are worse in no other way the rules weigh: no closer stage, no better impact or theme either. Those ${th(st.worseBoth)} are plain downgrades; the rest trade a lower cosine for a closer stage or a matching label.`,
    ]),
  );
  say('');
  say(
    ...md(
      ['#', 'seat / scope', 'stop', 'score · stage', 'answer behind the pick', 'replaced order picks', `${v.name} picks`],
      chosen.map((nk, i) => {
        const plan = S2[Math.floor(nk / NS)];
        const si = nk % NS;
        const cur = runReport(plan, CURRENT, null)[si];
        const alt = runReport(plan, v, null)[si];
        const answers = alt.map((r) => `"${short(r.gap.label, 54)}"`).join('<br>');
        return [i + 1, `${plan.seat}<br>${plan.scope}`, plan.stops[si].strand, `${plan.stops[si].score} · ${plan.stops[si].stage}`, answers, pickCell(cur), pickCell(alt)];
      }),
    ),
  );
}

const PROSE = [
  '## What the numbers say',
  '',
  'Numbers below are S1 at size = null unless stated; S2 is within a point of every one of them. Fourteen orders are',
  'measured: the one FB-6 replaced, and thirteen that weigh impact and theme before the stage group, of which the V3',
  'family is swept over nine strengths of one stage boost. The row `previous (stage first)` is the order that ran',
  'before the change; `V3 boost 0.10 (shipped)` is the one that runs now.',
  '',
  '**Every variant fixes the complaint, and the loose column cannot tell them apart.** The replaced order shows 14.1% of picks with impact or theme off and 7.3% meeting the loose criterion of the note (1,720 of 23,598 on S1; the note measured 16,864 of 228,576, 7.4%, on routes walked before FB-4 regenerated eight question vectors - S2 here gives 16,603, 7.3%). All thirteen variants take loose picks to 0 and the misfit share to 0.3–0.6% — by construction: each weighs impact and theme before cosine, so a candidate that matches both and outranks the pick on cosine can no longer be passed over. What separates them is the price, not the fix.',
  '',
  '**The price is stage fit, and it is paid in two different coins.** The replaced order: 76.1% own stage, 95.2% own-or-adjacent, cosine mean 0.7110, regret mean 0.0223 with 19.2% of picks at 0.05 or more. V2 stage-after-theme moves only 22.6% of stops and costs 1.3 points of own-or-adjacent (94.0%) but 11.5 points of own stage (64.6%): a pick is almost never two groups out (6.0%, against 4.8% there), yet when it moves it usually moves down one step. It buys the least: cosine 0.7164, regret 0.0157, still 11.0% of picks at regret ≥ 0.05, and the flagged trio still on 4.4% of cards. V3 at 0.08, V4 at 0.04 and V1 pay with own stage instead - 56.4%, 44.4% and 31.4% - while keeping own-or-adjacent between 91.4% and 76.2%.',
  '',
  '**The boost curve is a straight trade, not a curve with a knee in it.** Own-or-adjacent stage fit rises with the boost without ever reaching the replaced order\'s 95.2% again - 76.2% at V1\'s shape, 82.6, 87.4, 89.8, 91.4, 92.1, 92.5, 93.4, 93.4, 94.0% at 0.02 to 0.30 - and regret at 0.05 or more rises with it, 0.0, 0.0, 0.3, 1.2, 1.6, 4.0, 8.5, 9.1, 11.0%, from 19.2%. The same holds on S2 to within 0.2 of a point. Similarity and reach go the same way: cosine mean 0.7293 at 0.02 falling to 0.7164 at 0.30, reach 48 rising to 59, the trio 0.1% to 4.4%, where the replaced order sits at 0.7110, 61 and 9.9%. 0.30 lands exactly on V2 in every column, which is the expected end of the range: past a certain strength the boost settles each comparison before cosine is read.',
  '',
  '**So: nowhere does stage fit come back to within one point while regret stays under 5%.** Both samples, every setting: the eleven points of the sweep are in the boost-curve table, and not one passes. Stage fit never gets within one point at all - the best of the sweep is 0.30, which equals V2 at -1.3 on both samples, and 0.20 is -1.9 - and at those two settings 9.0-11.0% of picks are at regret 0.05 or more. Regret stays under 5% only up to 0.12, where stage fit is 2.8 points short (92.5% against 95.2%, and 4.0% of picks at regret 0.05 or more). The nearest setting to both conditions is therefore **V3 boost 0.12**: it is the best stage fit available under the regret limit, on both samples, and it misses the stage half of the test by 1.8 points. Its neighbour 0.10 gives up another 0.4 of stage fit to take regret down to 1.6% and 1.5% instead; that is the setting the lead took, and the Decision section above has the reasons. With a size chosen the answer is worse, not better: at 0.12 own-or-adjacent is 86.7-89.4% across the four bands - 5.8 to 8.5 points below the replaced order - and regret is under 5% only in the `small` band.',
  '',
  '**And most of the stage cost is the advanced band, increasingly so as the boost grows.** `advanced` stops are 39.2% of the picks, and they carry 39.7% of V1\'s lost own-stage picks, then 43.8% at 0.02, 51.0% at 0.04, 56.8% at 0.06, 60.2% at 0.08, 64.8% at 0.10, 66.5% at 0.12 and 70.5% at V2/0.30 (S2: 39.1% to 70.7%). In counts on S1 that is 4,179 of 10,538 for V1, 2,790 of 4,634 for 0.08, 2,445 of 3,678 for 0.12 and 1,916 of 2,719 for V2 - fewer advanced picks ruined in absolute terms, but a larger share of the damage. Both halves of that come out of the split tables: a stage-blind order hurts everyone, dropping the `early` band from 100.0% own stage to 51.6% at 0.02, and it is the relevance-first orders that leave the other two bands nearly alone (`early` 89.6%, `developing` 80.5% at 0.30) while taking the advanced band from 55.6% to 34.9%. The reason is in the pool, not the comparator: an advanced respondent has 6 published resources of their own stage to defend against 35 developing and 40 early ones, and three of those six are r060/r080/r082 - so the `advanced` band FB-6 asks about and the demotion of the trio are the same six resources, fought over.',
  '',
  '**Where each still fails.** V2 leaves the relevance problem mostly intact: 11.0% of picks have a better-matching candidate available, and r060/r080/r082 are still on 4.4% of cards (9.9% in the replaced order). V1 has no regret at all and the highest cosine, and it is the furthest of the fourteen from an own-stage pick - 31.4% own stage against 76.1% there, and 23.8% of its picks two or more groups away, a share no other variant reaches: business reach collapses from 12 resources to 4 and learning from 17 to 9, overall 41 of 81 - the stage group stops meaning anything, which is the opposite of what RESOURCE-RANKING.md asks for. V3 and V4 each trade an exact cosine comparison for a fixed allowance, and the range swept is wide enough to matter: 0.02 is a fifth of the distance between the replaced order\'s median pick cosine and its fifth percentile (0.095), and 0.30 exceeds the span of the pick cosines measured here (the minimum is 0.5654, and no card in the reported cases clears 0.79), which is why it lands on V2. The setting is then a dial on how much text similarity is worth, not a rule derived from the data, and V4 also discards the order inside a bucket, which is why its own stage falls further than that of V3 for a smaller gain. All thirteen reach less than the order FB-6 replaced: 61 of 81 published resources appear among the two cards, 59 for the best variants (V2 and 0.15 up) and 41 for the worst (V1). Every published resource stays reachable through the "More" lists, so this is about what a respondent is shown first, but a lower reach is less variety in those two cards, and it falls on the small pools: business and heritage.',
  '',
  '**A variant can still make a pick worse.** Not by preferring it: over the same candidate pool for the same gap, none of these orderings can put a card lower on cosine, stage, impact and theme ahead of the pick the replaced order makes. The downgrades come from the knock-on - the card that order would have shown is already used at an earlier stop, or is skipped as a near-duplicate of the first pick of the variant. In S2, of the changed slots, 11,712 (V2), 15,243 (V3 boost 0.08) and 15,614 (V4 margin 0.04) show a lower cosine than the card they replace; of those, 5,427, 7,863 and 7,583 respectively gain nothing on stage, impact or theme either. Case A shows the shape of it: the business stop under the replaced order gives two advanced cards (r002 0.7291, r082 0.6895), and V3 boost 0.02 or V4 margin 0.02 give one developing and one early card (r007 0.7904, r004 0.7711) - closer to the question, but the second is two steps below the stage of the person reading it. V2 is the only listed variant that keeps r002 there at the top of the pair, though every boost from 0.06 up keeps it on the stop; in all three cases the flagged card is gone from the pair under every variant, and the row for the replaced order is the only one that still shows it — which is the complaint.',
  '',
  '**With a size chosen the ordering holds.** The size step hurts the replaced order more than it hurts the variants: it keeps its 76.1% own stage, but its cosine falls to 0.7052–0.7075 and its regret rises to 0.0262–0.0291 with 22.3–25.9% of picks at 0.05 or more, against 19.2% with no size, because size ranks before cosine. The variants stay at 100% impact match with regret 0.0073–0.0243, and own-or-adjacent runs V2 93.5–94.0% then V3 boost 0.08 85.6–87.5%, V4 margin 0.04 81.5–83.5%, V1 73.7–77.0%, in every band.',
  '',
  'So the cheapest change that keeps the report recognisable is V2, and it fixes the labels but not the closeness: 11.0% of its picks still have a better-matching card available and the trio is still on 4.4% of cards. The choice among the rest is one dial rather than a set of separate options, and each setting is a pair of numbers on the same two axes - 0.08 buys 91.4% own-or-adjacent for 1.2% of picks at regret 0.05 or more, 0.10 buys 92.1% for 1.6%, 0.12 buys 92.5% for 4.0%, 0.20 buys 93.4% for 9.1% and 0.30 is V2\'s 94.0% for 11.0% (the replaced order: 95.2% and 19.2%), with cosine and reach moving up the same scale. V4 margin 0.04 lands between V3 at 0.02 and at 0.04 on stage fit (85.0% own-or-adjacent, own stage 44.4%) with a reach of 48, by a different mechanism; V1 is the ceiling on cosine and the floor on stage. None of the thirteen loses a pick and none creates a near-duplicate pair. The lead took **V3 boost 0.10**, which is now what `recommend()` does: the gate at the top of this page replays that row against the shipped code and finds the same picks at every stop of both samples, and the contracts and the golden hash moved with it.',
  '',
];

say(...wrap(PROSE));
writeFileSync(OUT, `${L.join('\n')}\n`, 'utf8');
console.log(L.join('\n'));
console.log(`\n[written: ${OUT.pathname} in ${((Date.now() - STARTED) / 1000).toFixed(1)}s]`);
process.exit(0);
