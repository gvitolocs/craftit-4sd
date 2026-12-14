/**
 * Pure logic for the CRAFT-IT4SD self-assessment tool.
 *
 * This module has no DOM or network access so it can be unit-tested with
 * `node --test`. The browser code in app.js / resources.js imports these
 * functions and renders the UI on top of them.
 */

export const STAGES = ['early', 'developing', 'advanced'];

/**
 * Map a 0-100 score to a stage label.
 *   score < 30        -> "early"
 *   30 <= score < 60  -> "developing"
 *   score >= 60       -> "advanced"
 *   null              -> null (strand not assessed)
 */
export function stageFor(score) {
  if (score === null || score === undefined) return null;
  if (score < 30) return 'early';
  if (score < 60) return 'developing';
  return 'advanced';
}

/** The four bands a score is described with to the visitor. */
export const BANDS = ['early', 'developing', 'established', 'advanced'];

/**
 * Map a 0-100 score to the band the report shows for it. Display only: the
 * three resource stages above decide which resources are chosen.
 *   score < 30         -> "early"
 *   30 <= score < 60   -> "developing"
 *   60 <= score < 80   -> "established"
 *   score >= 80        -> "advanced"
 *   null               -> null (strand not assessed)
 */
export function bandFor(score) {
  if (score === null || score === undefined) return null;
  if (score < 30) return 'early';
  if (score < 60) return 'developing';
  if (score < 80) return 'established';
  return 'advanced';
}

/** An answer counts towards the score only if it is a number 1..5. */
function isScored(value) {
  return typeof value === 'number' && value >= 1 && value <= 5;
}

/**
 * Compute a 0-100 maturity score for one strand.
 *
 * Answers are 1..5, or null for "Don't know". The score is the mean of the
 * scored answers mapped to 0-100: round((mean - 1) * 25). "Don't know" and
 * unanswered statements are left out of the mean.
 *
 * @param {Record<string, number|null>} answers  answer values keyed by question id
 * @param {Array<{id: string, strand: string}>} questions  all questions
 * @param {string} strandId  the strand to score
 * @returns {number|null}  rounded integer 0-100; null if no statement in the
 *                         strand has a 1..5 answer ("not assessed")
 */
export function scoreStrand(answers, questions, strandId) {
  const values = questions
    .filter((q) => q.strand === strandId)
    .map((q) => answers[q.id])
    .filter(isScored);
  if (values.length === 0) return null;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  return Math.round((mean - 1) * 25);
}

/**
 * Pick the strands to focus on: the highest-scoring strand to build on, and
 * the two lowest-scoring of the rest to explore next (lowest first). Ties go
 * to the strand that comes earlier in `strands`. Strands with a null score
 * are left out; with fewer than three assessed strands, as many as fit.
 *
 * A strand that scores the same as the build-on strand is never offered as
 * "explore next" (it would read as both the strongest and a weak spot). If
 * that leaves nothing to explore while several strands were assessed,
 * `evenly` is true: the areas are evenly developed.
 *
 * `tied` names the strands that were kept out that way: the other assessed
 * strands on the same score as the build-on strand, in display order, so the
 * screen can say that the pick was a tie. Empty when nothing tied, and when
 * nothing was assessed.
 *
 * @param {Record<string, number|null>} scores  score per strand id
 * @param {Array<{id: string}>} strands  strands in display order
 * @returns {{buildOn: string|null, exploreNext: string[], evenly: boolean, tied: string[]}}  strand ids
 */
export function focusStrands(scores, strands) {
  const assessed = strands
    .map((s, i) => ({ id: s.id, score: scores[s.id], i }))
    .filter((s) => typeof s.score === 'number');
  if (assessed.length === 0) return { buildOn: null, exploreNext: [], evenly: false, tied: [] };

  const high = [...assessed].sort((a, b) => b.score - a.score || a.i - b.i)[0];
  const exploreNext = assessed
    .filter((s) => s.id !== high.id && s.score !== high.score)
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .slice(0, 2)
    .map((s) => s.id);
  const tied = assessed.filter((s) => s.id !== high.id && s.score === high.score).map((s) => s.id);
  return { buildOn: high.id, exploreNext, evenly: assessed.length > 1 && exploreNext.length === 0, tied };
}

const TIERS = {
  T1: 'Created in CRAFT-IT4SD: deliverables, guides, toolkits, templates and other resources made in the project',
  T2: 'Adapted in CRAFT-IT4SD: external resources applied and adapted in the project',
  T3: 'External reference: useful outside resources, ideally from the EU',
};

/**
 * Category tier of a resource, from its spreadsheet category.
 *
 * @param {string} category  e.g. "Created in CRAFT-IT4SD (T1)"
 * @returns {{tier: string, title: string}|null}
 */
export function tierOf(category) {
  const m = typeof category === 'string' ? category.match(/\((T[123])\)/) : null;
  return m ? { tier: m[1], title: TIERS[m[1]] } : null;
}

const STATUS_LABELS = {
  'Soon-to-be-published': 'Coming soon',
  'Unpublished Resource': 'Not yet available',
};

/** Short label for a non-published status, or null when none is needed. */
export function statusLabel(status) {
  return STATUS_LABELS[status] || null;
}

/** Only published resources with a link can be recommended. */
export function eligible(resource) {
  return resource.status === 'Published' && typeof resource.link === 'string' && resource.link.trim() !== '';
}

/**
 * The strands a resource belongs to: the strands of its `topics` (theme ids
 * like "business.a", the strand is the part before the dot), in order and
 * without repeats, when `topics` is a non-empty array. Otherwise the
 * resource's own `strands` list (unpublished resources have no topics).
 *
 * @param {object} resource
 * @returns {string[]}
 */
export function strandsOf(resource) {
  const topics = resource && resource.topics;
  if (Array.isArray(topics) && topics.length > 0) {
    const strands = [];
    for (const topic of topics) {
      const strand = typeof topic === 'string' ? topic.split('.')[0] : '';
      if (strand && !strands.includes(strand)) strands.push(strand);
    }
    return strands;
  }
  return (resource && resource.strands) || [];
}

/** A "YYYY-MM" date compares as "YYYY-MM-01", a bare year as the start of that year; anything else is null (last). */
function dateKey(date) {
  if (typeof date !== 'string' || date === '') return null;
  if (/^\d{4}$/.test(date)) return `${date}-01-01`;
  return /^\d{4}-\d{2}$/.test(date) ? `${date}-01` : date;
}

/**
 * Newest first: dates compared as strings ("YYYY-MM" read as "YYYY-MM-01", a bare year as
 * "YYYY-01-01": before every dated month of that year, after every date of the year before),
 * null last, then name A-Z.
 */
export function byNewest(a, b) {
  const da = dateKey(a.date);
  const db = dateKey(b.date);
  if (da !== db) {
    if (da === null) return 1;
    if (db === null) return -1;
    return da < db ? 1 : -1;
  }
  return String(a.name ?? '').localeCompare(String(b.name ?? ''));
}

/**
 * The rest of a strand's published resources, newest first: every eligible()
 * resource whose strandsOf includes `strandId`, except the ids in
 * `excludeIds` (e.g. the picks already shown at this stop).
 *
 * @param {Array<object>} resources
 * @param {string} strandId
 * @param {Iterable<string>} [excludeIds=[]]
 * @returns {Array<object>}  sorted byNewest
 */
export function moreFor(resources, strandId, excludeIds = []) {
  const skip = new Set(excludeIds);
  return resources
    .filter((r) => eligible(r) && !skip.has(r.id) && strandsOf(r).includes(strandId))
    .sort(byNewest);
}

/**
 * Cosine above which two published resources count as the same resource
 * (duplicates or versions of one report). Measured on the current library.
 */
export const DUPLICATE = 0.92;

/**
 * What the respondent's own stage is worth against cosine when picking with vectors:
 * `STAGE_BOOST` for a resource of their stage, half of it for the neighbouring stage
 * `adjacentStages` lists first, nothing for the far stage or a resource without one.
 */
export const STAGE_BOOST = 0.1;

/**
 * Decode an int8 base64 vector into a Float32Array.
 * Each character is a two's-complement signed byte (Rust i8); the value is
 * byte / 127.
 *
 * @param {string} b64  base64 of signed bytes
 * @returns {Float32Array}
 */
export function decodeVector(b64) {
  const raw = atob(b64);
  const out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    out[i] = (code > 127 ? code - 256 : code) / 127;
  }
  return out;
}

/** Dot product of two decoded vectors (both unit length, so a cosine). */
function cosine(a, b) {
  if (!a || !b) return -1;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

/**
 * The respondent's gaps in one strand: every history entry of that strand
 * whose scenario has a query vector. Weak answers weigh more than soft ones.
 *
 * With `bank` (the journey bank), each gap also carries `slot`: the theme id
 * of its scenario in `bank.scenarios` (null for follow-ups, which have no
 * slot). Without `bank`, `slot` is null.
 *
 * @param {Array<object>} history  state.history entries
 * @param {string} strandId
 * @param {object|null} vectors  data/resource-vectors.json ({ resources, queries })
 * @param {number} maxStrength  the bank's max option strength
 * @param {object|null} [bank=null]  the journey bank ({ scenarios })
 * @returns {Array<{scenarioId: string, label: string, soft: boolean, weight: number, vector: Float32Array, slot: string|null}>}
 *          sorted by weight, highest first; ties keep history order. [] if
 *          `vectors` is null/empty or the strand has no queried answer.
 */
export function gapsFor(history, strandId, vectors, maxStrength, bank = null) {
  if (!vectors) return [];
  const queries = vectors.queries || {};
  const scenarios = (bank && bank.scenarios) || null;
  const gaps = [];
  for (const h of history) {
    if (h.strand !== strandId) continue;
    const b64 = queries[h.scenarioId];
    if (typeof b64 !== 'string' || b64 === '') continue;
    const weight = h.soft || h.strength == null ? 1 : 1 + (maxStrength - h.strength);
    const scenario = scenarios ? scenarios.find((s) => s.id === h.scenarioId) : null;
    gaps.push({
      scenarioId: h.scenarioId,
      label: h.label,
      soft: h.soft,
      weight,
      vector: decodeVector(b64),
      slot: scenario ? scenario.slot ?? null : null,
    });
  }
  gaps.sort((a, b) => b.weight - a.weight);
  return gaps;
}

/** Order of stages for the "adjacent" fallback: early -> developing -> advanced. */
const STAGE_INDEX = { early: 0, developing: 1, advanced: 2 };

/**
 * Adjacent-stage preference order for a given stage. For "developing" the spec
 * says "prefer early then advanced"; for the endpoints the single adjacent is
 * used.
 *
 * @param {string} stage  one of "early" | "developing" | "advanced"
 * @returns {string[]}  ordered list of other stages to try (excluding the stage itself)
 */
export function adjacentStages(stage) {
  if (stage === 'early') return ['developing', 'advanced'];
  if (stage === 'advanced') return ['developing', 'early'];
  return ['early', 'advanced']; // developing: prefer early then advanced
}

/**
 * Does a resource's impact match the user's chosen impact?
 *
 * @param {string[]} resourceImpact  the resource's impact list (may be empty)
 * @param {string} userImpact  "participant" | "system" | "both"
 */
function impactMatches(resourceImpact, userImpact) {
  if (userImpact === 'both') return resourceImpact.length > 0;
  return resourceImpact.includes(userImpact);
}

/** T1 < T2 < T3; unknown categories sort last (treated as 9). */
function categoryRank(category) {
  if (typeof category !== 'string') return 9;
  if (category.includes('(T1)')) return 1;
  if (category.includes('(T2)')) return 2;
  if (category.includes('(T3)')) return 3;
  return 9;
}

/**
 * How the gap's slot (its theme) ranks on the resource's own label: 0 when it is the primary theme
 * (`topics[0]`), 1 when the secondary one (`topics[1]`), 2 when neither. A null slot or a resource
 * without `topics` is 2 for everyone, so it orders nothing.
 */
function themeRank(resource, slot) {
  const topics = resource.topics;
  if (!slot || !Array.isArray(topics)) return 2;
  if (topics[0] === slot) return 0;
  return topics[1] === slot ? 1 : 2;
}

/**
 * The tie-breakers after stage and impact; negative if `a` comes first:
 *   (c) strand is the resource's primary strand (index 0 of strandsOf)
 *   (d) resource has a link
 *   (e) category T1 before T2 before T3
 *   (f) name A-Z
 */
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

/**
 * Recommend up to `max` resources for a strand, given the user's stage and
 * impact.
 *
 * Without gaps (the default, and the fallback when there are no vectors): every candidate is ranked
 * once, using the user's stage as the top sort key. The ranked list is then grouped by each
 * resource's own stage, and the groups are drained in "user's stage, then adjacent, then any" order.
 * Within a group the full tie-break order (impact, primary, link, category, name) is kept, so a
 * "developing" user with no developing resources gets "early" ones before "advanced" ones. This path
 * has no similarity to weigh a stage against, so the stage stays a group drained in that order. It has
 * no gap either, so there is no slot to grade a theme against: primary before secondary lives here in
 * the tail, which ranks a resource whose primary theme is in this strand above one carrying it second.
 *
 * With gaps (from gapsFor, nearest-neighbour mode): picks are made one at a
 * time, each served by one gap. A gap is real when it is soft ("Not sure") or
 * its weight is above 1 (the answer is not the strongest option). The pool is
 * the real gaps, or all gaps when there are no real ones, and only gaps within
 * one step of the heaviest in the pool get picks:
 * `near = pool.filter((g) => g.weight >= pool[0].weight - 1)`. Pick k serves
 * `near[k % near.length]`, so with one clear gap every pick serves it (the
 * second is its next-nearest, non-duplicate resource). All candidates of the stop are ranked by one
 * order: impact match, then the graded theme (the gap's `slot` ranks a resource that carries it as its
 * primary theme above one that carries it as its secondary theme above one that does not carry it; a no-op
 * when the slot is null or the resources have no `topics`), then size rank, then
 * adjusted similarity (cosine to that gap's query vector - a resource with no vector counts as -1 -
 * plus `STAGE_BOOST` for the user's stage and half of it for the neighbouring stage, highest first),
 * then the remaining tie-breakers. The first candidate whose cosine to
 * every already-picked resource is below DUPLICATE is taken, so near-identical
 * resources are not shown twice; if none passes, the first remaining
 * candidate is taken.
 *
 * Since FB-6 the stage is that bounded boost rather than the first key of the order. With the group
 * drained first, a respondent's stage decided every pick whatever they had answered, and for
 * `advanced` - six resources in the whole library, three of them r060/r080/r082 - that meant nearly the
 * same two cards for everyone who reached it; see docs/design/FB-6-ranking-variants.md.
 *
 * Company size only steers the order. With a `size` and a `sizes` table, a resource ranks 0 when its entry lists
 * the size, 2 when it has an entry that does not, and 1 when it has no entry (it fits every size); lower comes
 * first. In the gap path the size rank sits after the graded theme and before the adjusted similarity; in the
 * classic path after the impact match and before the tie-breakers. The duplicate rule, `near` gaps and the
 * classic path do not change, and with no size (omitted, null or undefined) or no table the result is exactly
 * what it was without this step.
 *
 * Only eligible() resources are considered. Each returned item is a copy
 * annotated with `stageMatch` (true when its stage is the user's stage),
 * `similarity` (cosine to its gap, null without gaps or a vector),
 * `because` (the gap that chose it, null without gaps) and `sizeMatch` (true only when the resource's entry lists
 * the size).
 *
 * @param {Array<object>} resources  normalised resource records
 * @param {string} strandId  the strand to recommend for
 * @param {string} stage  "early" | "developing" | "advanced"
 * @param {string} impact  "participant" | "system" | "both"
 * @param {number} [max=3]  maximum number of results
 * @param {Iterable<string>} [exclude=[]]  resource ids to leave out (already shown)
 * @param {Array<object>} [gaps=[]]  gapsFor() output; [] keeps the classic order
 * @param {object|null} [vectors=null]  data/resource-vectors.json ({ resources, queries })
 * @param {string|null} [size=null]  the organisation's size band ("micro" | "small" | "medium" | "large")
 * @param {object|null} [sizes=null]  the `sizes` object of data/resource-sizes.json (id -> { sizes, evidence })
 * @returns {Array<object>}  at most `max` resources, no duplicates; [] if the
 *                           strand has no eligible resources
 */
export function recommend(resources, strandId, stage, impact, max = 3, exclude = [], gaps = [], vectors = null, size = null, sizes = null) {
  const skip = new Set(exclude);
  const candidates = resources.filter(
    (r) => strandsOf(r).includes(strandId) && eligible(r) && !skip.has(r.id),
  );
  if (candidates.length === 0) return [];

  // Priority order of stages: the user's stage first, then the adjacent stages
  // (developing prefers early, then advanced), then any remaining stage.
  const stageOrder = [stage, ...adjacentStages(stage)];
  for (const s of STAGES) {
    if (!stageOrder.includes(s)) stageOrder.push(s);
  }
  /** FB-6: the stage order as a weight instead of a queue: own stage, then the neighbour
   *  `adjacentStages` lists first, then anything else - a resource without a stage included. */
  const stageWeight = new Map(stageOrder.map((s, i) => [s, i === 0 ? 1 : i === 1 ? 0.5 : 0]));
  const sizeRank = (resource) => {
    const entry = size && sizes ? sizes[resource.id] : null;
    if (!entry) return 1;
    return entry.sizes.includes(size) ? 0 : 2;
  };

  if (gaps.length === 0) {
    const sorted = [...candidates].sort((a, b) => {
      const aStage = a.stage === stage ? 0 : 1;
      const bStage = b.stage === stage ? 0 : 1;
      if (aStage !== bStage) return aStage - bStage;
      const aImpact = impactMatches(a.impact, impact) ? 0 : 1;
      const bImpact = impactMatches(b.impact, impact) ? 0 : 1;
      if (aImpact !== bImpact) return aImpact - bImpact;
      const aSize = sizeRank(a);
      const bSize = sizeRank(b);
      if (aSize !== bSize) return aSize - bSize;
      return compareTail(a, b, strandId);
    });
    const byStage = new Map(stageOrder.map((s) => [s, []]));
    for (const r of sorted) {
      const arr = byStage.get(r.stage);
      if (arr) arr.push(r);
    }

    const out = [];
    const seen = new Set();
    for (const s of stageOrder) {
      for (const r of byStage.get(s)) {
        if (out.length >= max) break;
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        out.push({ ...r, stageMatch: r.stage === stage, similarity: null, because: null, sizeMatch: sizeRank(r) === 0 });
      }
      if (out.length >= max) break;
    }
    return out;
  }

  const decoded = new Map();
  const vectorFor = (id) => {
    const b64 = (vectors.resources || {})[id];
    if (typeof b64 !== 'string' || b64 === '') return null;
    if (!decoded.has(id)) decoded.set(id, decodeVector(b64));
    return decoded.get(id);
  };

  // Which gaps get picks: a gap is real when it is soft ("Not sure") or its
  // weight is above 1 (the answer is not the strongest option). The pool is
  // the real gaps, or all gaps when there are no real ones; only gaps within
  // one step of the heaviest in the pool serve picks.
  const real = gaps.filter((g) => g.soft || g.weight > 1);
  const pool = real.length > 0 ? real : gaps;
  const near = pool.filter((g) => g.weight >= pool[0].weight - 1);

  const out = [];
  const picked = [];
  for (let k = 0; k < max; k++) {
    const gap = near[k % near.length];
    const ranked = [...candidates].sort((a, b) => {
      const ia = impactMatches(a.impact, impact) ? 0 : 1;
      const ib = impactMatches(b.impact, impact) ? 0 : 1;
      if (ia !== ib) return ia - ib;
      const ta = themeRank(a, gap.slot);
      const tb = themeRank(b, gap.slot);
      if (ta !== tb) return ta - tb;
      const sa = sizeRank(a);
      const sb = sizeRank(b);
      if (sa !== sb) return sa - sb;
      const ca = cosine(vectorFor(a.id), gap.vector) + STAGE_BOOST * (stageWeight.get(a.stage) ?? 0);
      const cb = cosine(vectorFor(b.id), gap.vector) + STAGE_BOOST * (stageWeight.get(b.stage) ?? 0);
      if (ca !== cb) return cb - ca;
      return compareTail(a, b, strandId);
    });

    let chosen = ranked.find((r) => !picked.some((p) => p.id === r.id));
    for (const r of ranked) {
      if (picked.some((p) => p.id === r.id)) continue;
      const rv = vectorFor(r.id);
      if (!picked.some((p) => cosine(rv, vectorFor(p.id)) >= DUPLICATE)) {
        chosen = r;
        break;
      }
    }
    if (!chosen) break;

    picked.push(chosen);
    const rv = vectorFor(chosen.id);
    out.push({
      ...chosen,
      stageMatch: chosen.stage === stage,
      similarity: rv ? cosine(rv, gap.vector) : null,
      because: { label: gap.label, soft: gap.soft, scenarioId: gap.scenarioId },
      sizeMatch: sizeRank(chosen) === 0,
    });
  }
  return out;
}
