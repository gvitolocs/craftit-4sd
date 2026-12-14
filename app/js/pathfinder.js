/**
 * The adaptive ecosystem assessment: router, answers, scores, facts.
 *
 * Pure: no DOM, no network, no storage. Every function takes the question
 * bank (data/journey.json, parsed) and a journey state, and returns new
 * values; nothing is mutated. The pattern follows the Prduct DPP pathfinder
 * (docs/design/ADAPTIVE-ASSESSMENT.md):
 *
 * - Q1, the seat, names the respondent's desk and impact level.
 * - Then the journey walks SLOTS in order. Each slot asks exactly one
 *   question: the respondent's desk version if one applies, else the common
 *   question, else nothing.
 * - A question is closed when its `when` rule is false, when a topic in its
 *   `covers` was already covered, or when it is written for a desk the
 *   respondent deferred to ("I would have to ask the cluster").
 * - A follow-up may slot in right after the answer that calls for it, at most
 *   `maxFollowups` per journey. The router never goes back to an earlier slot.
 * - Back is undo + replay: the state is rebuilt from the remaining option ids,
 *   so the route is always recomputed, never patched.
 *
 * State (serialisable): { version, history: [entry...], current }
 *   entry: { scenarioId, optionId, strand, kind, strength, soft, scored, fact, label, flags }
 *
 * Estimates (auVectorWithEstimates, exportRow with a table) fill the AU statements a route did not ask. They are a
 * separate, later step: nothing above them (router, scores, facts, stages, recommendations) ever reads them.
 */

export const RESULTS = 'results';

/* ------------------------------------------------------------------ */
/* Bank access                                                          */
/* ------------------------------------------------------------------ */

const cache = new WeakMap();

/** Index the bank once: scenarios by id, option lookup. */
function index(bank) {
  let ix = cache.get(bank);
  if (!ix) {
    const byId = new Map(bank.scenarios.map((s) => [s.id, s]));
    ix = { byId };
    cache.set(bank, ix);
  }
  return ix;
}

export function scenario(bank, id) {
  const sc = index(bank).byId.get(id);
  if (!sc) throw new Error(`Unknown scenario ${id}`);
  return sc;
}

/** Is this option scored? Soft options, context questions and options without a strength are not. */
export function isScoredOption(sc, opt) {
  return sc.kind !== 'context' && !opt.soft && Number.isInteger(opt.strength);
}

/* ------------------------------------------------------------------ */
/* Profile: desk, impact, scope, deferrals (recomputed from answers)    */
/* ------------------------------------------------------------------ */

function optionOf(bank, entry) {
  return scenario(bank, entry.scenarioId).options.find((o) => o.id === entry.optionId);
}

/** The respondent's desk, impact level and scope, and the desks they deferred to. */
export function profile(bank, state) {
  const defers = new Set();
  let desk = null;
  let impact = null;
  let role = null;
  let scope = null;
  for (const h of state.history) {
    const opt = optionOf(bank, h);
    if (h.scenarioId === bank.seat) {
      desk = opt.desk;
      impact = opt.impact;
      role = opt.id;
    }
    if (h.scenarioId === bank.scope) scope = opt.id;
    if (opt.defersTo) defers.add(opt.defersTo);
  }
  return { desk, impact, role, scope, defers };
}

function answerOf(state, id) {
  return state.history.find((h) => h.scenarioId === id)?.optionId ?? null;
}

/**
 * The declarative `when` rule of a scenario. Every given clause must hold:
 *   { "answer": { "<scenarioId>": ["optionId", ...] }, "desk": [...], "notDesk": [...] }
 */
export function ruleHolds(rule, state, prof) {
  if (!rule) return true;
  if (rule.answer) {
    for (const [id, allowed] of Object.entries(rule.answer)) {
      if (!allowed.includes(answerOf(state, id))) return false;
    }
  }
  if (rule.desk && !rule.desk.includes(prof.desk)) return false;
  if (rule.notDesk && rule.notDesk.includes(prof.desk)) return false;
  return true;
}

function coveredTopics(bank, state) {
  return new Set(state.history.flatMap((h) => scenario(bank, h.scenarioId).covers || []));
}

/**
 * May this scenario still be asked on this journey? Its `when` holds, none of
 * its `covers` topics is covered, and it is not written for a desk the
 * respondent deferred to.
 */
export function askable(bank, sc, state, prof = profile(bank, state), covered = coveredTopics(bank, state)) {
  return (
    ruleHolds(sc.when, state, prof) &&
    !(sc.covers || []).some((t) => covered.has(t)) &&
    !(sc.desks || []).some((d) => prof.defers.has(d))
  );
}

/** The one question a slot asks now: the desk's version, else the common one, else null. */
function slotChoice(bank, slot, state, prof, covered) {
  const fits = slot.ask.map((id) => scenario(bank, id)).filter((sc) => askable(bank, sc, state, prof, covered));
  return fits.find((sc) => sc.desks && sc.desks.includes(prof.desk)) || fits.find((sc) => !sc.desks) || null;
}

/**
 * The follow-up the last answer calls for, or null. Rules are declared in
 * the bank (`followupRules`), each with the reason next to it:
 *   { ask, after: <slot id>, minStrength?, maxStrength?, desks?, when?, why }
 * A soft answer never triggers a strength rule.
 */
export function followupFor(bank, state) {
  const last = state.history[state.history.length - 1];
  if (!last) return null;
  const used = state.history.filter((h) => h.kind === 'followup').length;
  if (used >= bank.maxFollowups) return null;
  const lastSc = scenario(bank, last.scenarioId);
  const prof = profile(bank, state);
  const covered = coveredTopics(bank, state);
  const done = new Set(state.history.map((h) => h.scenarioId));
  for (const rule of bank.followupRules) {
    if (lastSc.slot !== rule.after) continue;
    const strengthRule = rule.minStrength !== undefined || rule.maxStrength !== undefined;
    if (strengthRule && !last.scored) continue;
    if (rule.minStrength !== undefined && last.strength < rule.minStrength) continue;
    if (rule.maxStrength !== undefined && last.strength > rule.maxStrength) continue;
    if (rule.desks && !rule.desks.includes(prof.desk)) continue;
    if (!ruleHolds(rule.when, state, prof)) continue;
    const sc = scenario(bank, rule.ask);
    if (done.has(sc.id) || !askable(bank, sc, state, prof, covered)) continue;
    return sc.id;
  }
  return null;
}

/** Index of the slot a scenario sits in, or -1 (follow-ups sit in none). */
function slotIndex(bank, id) {
  return bank.slots.findIndex((slot) => slot.ask.includes(id));
}

/** Adaptive router: the follow-up the last answer calls for, else the next slot's question, forward only. */
export function nextScenarioId(bank, state) {
  const followup = followupFor(bank, state);
  if (followup) return followup;
  // Never back to a slot before the last one answered: the journey only goes forward.
  let from = 0;
  for (const h of state.history) {
    const i = slotIndex(bank, h.scenarioId);
    if (i >= 0) from = Math.max(from, i + 1);
  }
  const prof = profile(bank, state);
  const covered = coveredTopics(bank, state);
  for (const slot of bank.slots.slice(from)) {
    const sc = slotChoice(bank, slot, state, prof, covered);
    if (sc) return sc.id;
  }
  return RESULTS;
}

/* ------------------------------------------------------------------ */
/* Journey                                                              */
/* ------------------------------------------------------------------ */

export function createJourney(bank) {
  const state = { version: bank.version, history: [], current: null };
  return { ...state, current: nextScenarioId(bank, state) };
}

export function isComplete(state) {
  return state.current === RESULTS;
}

/** Fill the scope-dependent wording ("{area}") from the scope answer. */
function word(bank, text, prof) {
  if (!text) return text;
  const area = (prof.scope && bank.areaWords[prof.scope]) || bank.areaWords.default;
  return text.replace(/\{area\}/g, area);
}

/** What the UI shows for the current question. */
export function getSituation(bank, state) {
  if (isComplete(state)) return { id: RESULTS, kind: 'results', options: [] };
  const sc = scenario(bank, state.current);
  const prof = profile(bank, state);
  return {
    id: sc.id,
    strand: sc.strand || null,
    stop: sc.strand || null,
    slot: sc.slot || null,
    kind: sc.kind,
    desk: sc.desks ? prof.desk : null,
    prompt: word(bank, sc.prompt, prof),
    detail: word(bank, sc.detail, prof) || null,
    why: sc.why || null,
    options: sc.options.map((o) => ({
      id: o.id,
      label: word(bank, o.label, prof),
      soft: !!o.soft,
      group: o.group || null,
    })),
  };
}

/** Answer the current question with an option id; returns the next state. */
export function answer(bank, state, optionId) {
  if (isComplete(state)) return state;
  const sc = scenario(bank, state.current);
  const opt = sc.options.find((o) => o.id === optionId);
  if (!opt) throw new Error(`Unknown option ${optionId} on ${sc.id}`);
  const prof = profile(bank, state);
  const scored = isScoredOption(sc, opt);
  const entry = {
    scenarioId: sc.id,
    optionId: opt.id,
    strand: sc.strand || null,
    kind: sc.kind,
    strength: scored ? opt.strength : null,
    soft: !!opt.soft,
    scored,
    label: word(bank, opt.label, prof),
    fact: opt.fact ? word(bank, opt.fact, prof) : null,
    flags: opt.flags || [],
  };
  const next = { ...state, history: [...state.history, entry] };
  next.current = nextScenarioId(bank, next);
  return next;
}

/**
 * Rebuild a journey from saved option ids (back navigation and resume).
 * Stops cleanly at the first id the bank no longer knows.
 */
export function replay(bank, optionIds) {
  let state = createJourney(bank);
  for (const id of optionIds || []) {
    if (isComplete(state)) break;
    try {
      state = answer(bank, state, id);
    } catch {
      break;
    }
  }
  return state;
}

/** Step back one answer: replay all but the last. */
export function undo(bank, state) {
  if (!state.history.length) return state;
  return replay(bank, state.history.slice(0, -1).map((h) => h.optionId));
}

export function optionIds(state) {
  return state.history.map((h) => h.optionId);
}

/* ------------------------------------------------------------------ */
/* Results                                                              */
/* ------------------------------------------------------------------ */

function weightOf(bank, id) {
  const w = bank.weights || {};
  return (w.scenarios && w.scenarios[id]) ?? w.default ?? 1;
}

/**
 * Score per strand: round(weighted mean(strength / 3) x 100) over the scored
 * answers in that strand. Soft, context and unanswered questions are left
 * out; a strand without scored answers is null ("Not assessed").
 *
 * @returns {Record<string, number|null>}
 */
export function scores(bank, state, strandIds = bank.stops) {
  const out = {};
  for (const id of strandIds) {
    const rows = state.history.filter((h) => h.strand === id && h.scored);
    if (rows.length === 0) {
      out[id] = null;
      continue;
    }
    let sum = 0;
    let wsum = 0;
    for (const h of rows) {
      const w = weightOf(bank, h.scenarioId);
      sum += (w * h.strength) / bank.maxStrength;
      wsum += w;
    }
    out[id] = wsum > 0 ? Math.round((sum / wsum) * 100) : null;
  }
  return out;
}

/**
 * A soft answer is printed after the topic word, so the capital that only starts its sentence goes down. A word
 * capitalised for a reason of its own keeps its shape: the pronoun "I", a name, an acronym.
 */
function sentenceStart(text) {
  const word = /^\S+/.exec(text)?.[0] ?? '';
  if (word === 'I' || (word.length > 1 && !/^[A-Z][a-z]/.test(word))) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * What the respondent told us, per strand, in their own terms: the fact of
 * every scored answer, and a short note for each soft one.
 *
 * @returns {Record<string, Array<{scenarioId: string, text: string, strength: number|null, soft: boolean}>>}
 */
export function facts(bank, state, strandIds = bank.stops) {
  const out = Object.fromEntries(strandIds.map((id) => [id, []]));
  for (const h of state.history) {
    if (!h.strand || !out[h.strand]) continue;
    if (h.scored && h.fact) out[h.strand].push({ scenarioId: h.scenarioId, text: h.fact, strength: h.strength, soft: false });
    else if (h.soft) {
      const sc = scenario(bank, h.scenarioId);
      out[h.strand].push({ scenarioId: h.scenarioId, text: `${sc.topic || 'One question'}: ${sentenceStart(h.label)}`, strength: null, soft: true });
    }
  }
  return out;
}

/**
 * The answers in the AU survey's format: per Martin statement, the mean of
 * the 1..5 values the scored answers map to (`au` on each option), or null
 * when no answer speaks to it.
 *
 * @returns {Record<string, number|null>} keyed by statement id, in bank order
 */
export function auVector(bank, state) {
  const acc = new Map(bank.auItems.map((it) => [it.id, []]));
  for (const h of state.history) {
    if (!h.scored) continue;
    const opt = optionOf(bank, h);
    for (const [stmt, v] of Object.entries(opt.au || {})) acc.get(stmt)?.push(v);
  }
  const out = {};
  for (const [id, vals] of acc) {
    out[id] = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Estimates for the statements a route did not ask                     */
/* ------------------------------------------------------------------ */

/** Hundredths as an exact integer: the AU values have two decimals at most. */
const hundredths = (value) => Math.round(value * 100);

/**
 * One estimate in tenths of a point (10..50 = 1.0..5.0) from a fitted line and the evidence behind it.
 * `fit` is [a, b] in thousandths: estimate = a/1000 + (b/1000) x evidence. The evidence is the mean of c answered
 * values whose sum is `sum` hundredths. Integer arithmetic only (so the Rust checker and this code agree exactly):
 * tenths = floor((100 c (a + 50) + b sum) / (10000 c)), clamped to 10..50.
 */
export function estimateTenths([a, b], sum, c) {
  const numerator = 100 * c * (a + 50) + b * sum;
  if (numerator < 0) return 10;
  return Math.min(50, Math.max(10, Math.floor(numerator / (10000 * c))));
}

/** The constant used when the respondent answered nothing at all, in tenths. */
export function constantTenths(none) {
  const numerator = none + 50;
  if (numerator < 0) return 10;
  return Math.min(50, Math.max(10, Math.floor(numerator / 100)));
}

/**
 * The estimates table (data/au-estimates.json) if it belongs to this question bank, else null. A table made for
 * another version of the bank is ignored rather than guessed from.
 */
export function usableEstimates(bank, doc) {
  if (!doc || doc.bankVersion !== bank.version || typeof doc.table !== 'object' || doc.table === null) return null;
  return doc;
}

/**
 * All 30 AU statements for this respondent: the value the answers give ('answered'), or, where no answer on this
 * route speaks to the statement, an estimate from the table ('estimated').
 *
 * - An answered value is never changed.
 * - With two or more answered statements in the statement's own dimension, the estimate is the respondent's own
 *   mean of those (so all equal to v gives exactly v). Otherwise it is the fitted line of the respondent's desk: from
 *   the one value they answered in the dimension, or, if none, from their mean overall, or, if they answered nothing,
 *   a constant. See data/au-estimates.json and docs/design/ADAPTIVE-ASSESSMENT.md.
 * - Without a usable table, or before the seat is answered, unasked statements stay { value: null, source: null }.
 * - Nothing here feeds scores(), facts(), the stages or the recommendations: it is for the AU view and its CSV only.
 *
 * @returns {Record<string, {value: number|null, source: 'answered'|'estimated'|null}>} keyed by statement id, in bank order
 */
export function auVectorWithEstimates(bank, state, table) {
  const answered = auVector(bank, state);
  const estimates = usableEstimates(bank, table);
  const desk = profile(bank, state).desk;
  const given = bank.auItems.filter((item) => answered[item.id] !== null);
  const sumAll = given.reduce((n, item) => n + hundredths(answered[item.id]), 0);
  const out = {};
  for (const item of bank.auItems) {
    if (answered[item.id] !== null) {
      out[item.id] = { value: answered[item.id], source: 'answered' };
      continue;
    }
    const fits = estimates && desk ? estimates.table[item.id]?.[desk] : null;
    if (!fits) {
      out[item.id] = { value: null, source: null };
      continue;
    }
    const inDimension = given.filter((other) => other.strand === item.strand);
    const dimensionSum = inDimension.reduce((n, other) => n + hundredths(answered[other.id]), 0);
    if (inDimension.length >= 2) {
      // Two or more answered in this dimension: the respondent's own mean there, in hundredths, rounded half up
      // (three answers of 1 give exactly 1). No table is used.
      const count = inDimension.length;
      out[item.id] = { value: Math.floor((2 * dimensionSum + count) / (2 * count)) / 100, source: 'estimated' };
      continue;
    }
    let tenths;
    if (inDimension.length === 1) {
      tenths = estimateTenths(fits.dim, dimensionSum, 1);
    } else if (given.length > 0) {
      tenths = estimateTenths(fits.all, sumAll, given.length);
    } else {
      tenths = constantTenths(fits.none);
    }
    out[item.id] = { value: tenths / 10, source: 'estimated' };
  }
  return out;
}

/**
 * One export row (AU survey format): role, impact, scope, the statements in
 * Martin's order, the strand scores, `estimated_statements`, then one
 * `<statement id>_estimate` column per statement. Blank cells for nothing
 * answered.
 *
 * A statement cell holds its value only when the source is `answered`, and the
 * matching `_estimate` cell only when the source is `estimated`, so a machine
 * estimate can never be read as an answer in a table of many responses; one row
 * never fills both. `estimated_statements` lists the ids that were estimated
 * (separated by semicolons). Without an estimates table (the parsed
 * data/au-estimates.json) the headers are the same and every estimate cell and
 * that column are blank. Strand scores never use the estimates.
 */
export function exportRow(bank, state, strandIds = bank.stops, estimates = null) {
  const prof = profile(bank, state);
  const vector = auVectorWithEstimates(bank, state, estimates);
  const sc = scores(bank, state, strandIds);
  const statementIds = bank.auItems.map((it) => it.id);
  const headers = [
    'role',
    'impact',
    'scope',
    ...statementIds,
    ...strandIds.map((id) => `score_${id}`),
    'estimated_statements',
    ...statementIds.map((id) => `${id}_estimate`),
  ];
  const values = [
    prof.role ?? '',
    prof.impact ?? '',
    prof.scope ?? '',
    ...statementIds.map((id) => (vector[id].source === 'answered' ? vector[id].value : '')),
    ...strandIds.map((id) => (sc[id] === null ? '' : sc[id])),
    bank.auItems.filter((it) => vector[it.id].source === 'estimated').map((it) => it.id).join(';'),
    ...statementIds.map((id) => (vector[id].source === 'estimated' ? vector[id].value : '')),
  ];
  return { headers, values };
}

/** Put this before a CSV download so Excel reads it as UTF-8. */
export const CSV_BOM = '\uFEFF';

const csvCell = (v) => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV text for exportRow (RFC 4180 quoting). */
export function toCSV({ headers, values }) {
  return toCSVTable(headers, [values]);
}

/** CSV text for one header row and any number of value rows (the same quoting). */
export function toCSVTable(headers, rows) {
  const line = (cells) => cells.map(csvCell).join(',');
  return `${line(headers)}\r\n${rows.map(line).join('\r\n')}${rows.length ? '\r\n' : ''}`;
}
