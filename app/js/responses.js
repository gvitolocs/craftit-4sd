/**
 * Optional, anonymous response collection: the portable core.
 *
 * Pure and host-neutral: no DOM, no storage, no server framework. The browser
 * app, the private results page, the tests and any future JavaScript host
 * (a Node endpoint, a WordPress plugin's tooling) can import it. A PHP
 * endpoint cannot, so data/allowed-options.json (see allowedOptions) carries
 * the facts it needs to check a submission without running this code.
 *
 * The contract (docs/design/RESPONSES.md):
 *
 * - The visitor's browser sends { id, optionIds, size? } and nothing else. `size`
 *   is the company-size band the visitor CHOSE on the report's size step; it is
 *   absent when none was chosen, and the model's estimate is never sent.
 * - The endpoint validates it (validateSubmission) and stores exactly
 *   { id, date, version, optionIds } plus `size` when the submission carried one
 *   (storedRecord). It never stores or logs an IP address, user agent, referrer,
 *   cookie or any free text.
 * - Everything else (desk, impact, scope, strand scores, the AU vector) is
 *   worked out later, from optionIds, by the same pathfinder code
 *   (recordFromSubmission). No number sent by a client is ever trusted; `size`
 *   is the one field that is kept as sent, because it is a choice the visitor
 *   made, not a claim about a score.
 *
 * Collection is OFF unless data/collection.json says otherwise
 * (normaliseConfig).
 */

import {
  createJourney,
  answer,
  isComplete,
  profile,
  scores,
  auVector,
  exportRow,
  toCSVTable,
  scenario,
} from './pathfinder.js';
import { SIZE_BANDS } from './size.js';

export const MAX_BODY_BYTES = 4096;
export const MIN_CELL = 5;

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_OPTION_ID_LENGTH = 64;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The bySize cell for a record that carries no size band. */
const NO_SIZE = 'none';
const SIZE_CELLS = [...SIZE_BANDS, NO_SIZE];

/** The band a record carries, or null: anything that is not a band counts as not chosen. */
function sizeOf(record) {
  return SIZE_BANDS.includes(record.size) ? record.size : null;
}

/* ------------------------------------------------------------------ */
/* Configuration (data/collection.json)                                 */
/* ------------------------------------------------------------------ */

const DISABLED = Object.freeze({ enabled: false, endpoint: '', privacyContact: '' });

/** An endpoint is a https URL, a local development URL, or a path on the same site. */
function endpointOk(endpoint) {
  if (endpoint.startsWith('/') && !endpoint.startsWith('//')) return true;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
}

/**
 * Read data/collection.json. Collection is enabled only when `enabled` is
 * exactly true AND a usable endpoint AND a privacy contact are set. A missing
 * or broken file is the same as disabled. The privacy contact is kept even
 * when disabled, because the privacy note shows it.
 *
 * @returns {{enabled: boolean, endpoint: string, privacyContact: string}}
 */
export function normaliseConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DISABLED;
  const endpoint = typeof raw.endpoint === 'string' ? raw.endpoint.trim() : '';
  const privacyContact = typeof raw.privacyContact === 'string' ? raw.privacyContact.trim() : '';
  const enabled = raw.enabled === true && endpointOk(endpoint) && privacyContact !== '';
  return { enabled, endpoint: enabled ? endpoint : '', privacyContact };
}

/* ------------------------------------------------------------------ */
/* Building and validating a submission                                 */
/* ------------------------------------------------------------------ */

/** A random version 4 UUID for one completed journey (makes a retry idempotent). */
export function newResponseId(cryptoApi = globalThis.crypto) {
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The request body: an id, the option ids and, when the visitor chose one, the
 * company-size band. Throws on a value that is not a band: a caller must not be
 * able to send a guess it made up.
 */
export function buildSubmission(id, optionIds, size = null) {
  const body = { id, optionIds: [...optionIds] };
  if (size === null || size === undefined) return body;
  if (!SIZE_BANDS.includes(size)) throw new Error(`Not a company size band: ${String(size)}`);
  body.size = size;
  return body;
}

/** Parse a raw request body, refusing anything over MAX_BODY_BYTES. */
export function parseSubmission(text) {
  if (typeof text !== 'string') return { ok: false, error: 'not-text' };
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return { ok: false, error: 'too-large' };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, error: 'not-json' };
  }
}

/**
 * Replay option ids through the engine, strictly: every id must be a valid
 * answer to the question the router asks next, nothing may follow the last
 * question, and the journey must end at the results. (pathfinder.replay is
 * lenient on purpose, for resuming; a server must not be.)
 */
function replayStrict(bank, optionIds) {
  let state = createJourney(bank);
  for (const optionId of optionIds) {
    if (isComplete(state)) return { ok: false, error: 'extra-answers' };
    try {
      state = answer(bank, state, optionId);
    } catch {
      return { ok: false, error: 'unknown-option' };
    }
  }
  if (!isComplete(state)) return { ok: false, error: 'incomplete' };
  return { ok: true, state };
}

/**
 * Validate a parsed request body against the question bank.
 *
 * @returns {{ok: true, id: string, optionIds: string[], size: string|null, state: object} | {ok: false, error: string}}
 */
export function validateSubmission(bank, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'not-an-object' };
  const keys = Object.keys(body);
  if (keys.some((key) => key !== 'id' && key !== 'optionIds' && key !== 'size')) return { ok: false, error: 'unknown-field' };
  if (!keys.includes('id') || !keys.includes('optionIds')) return { ok: false, error: 'missing-field' };
  if (typeof body.id !== 'string' || !ID_PATTERN.test(body.id)) return { ok: false, error: 'bad-id' };

  const { optionIds } = body;
  const maxAnswers = bank.slots.length + bank.maxFollowups;
  if (!Array.isArray(optionIds) || optionIds.length === 0) return { ok: false, error: 'bad-option-ids' };
  if (optionIds.length > maxAnswers) return { ok: false, error: 'extra-answers' };
  if (optionIds.some((id) => typeof id !== 'string' || id === '' || id.length > MAX_OPTION_ID_LENGTH)) {
    return { ok: false, error: 'bad-option-ids' };
  }

  // The size is optional, but when it is there it must be one of the four bands: an absent key and a
  // null or invented value are not the same thing, and only the absent key means "not chosen".
  let size = null;
  if (keys.includes('size')) {
    if (typeof body.size !== 'string' || !SIZE_BANDS.includes(body.size)) return { ok: false, error: 'bad-size' };
    size = body.size;
  }

  const replayed = replayStrict(bank, optionIds);
  if (!replayed.ok) return replayed;
  return { ok: true, id: body.id, optionIds: [...optionIds], size, state: replayed.state };
}

/** Today's date as YYYY-MM-DD in UTC. Only the date is ever stored, never the time. */
export function dateOnly(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * What the endpoint stores for a valid submission: these four keys, plus `size`
 * only when the submission carried one. Throws if the submission does not
 * validate, so a caller cannot store something it has not checked.
 */
export function storedRecord(bank, body, date = dateOnly()) {
  const checked = validateSubmission(bank, body);
  if (!checked.ok) throw new Error(`Invalid submission: ${checked.error}`);
  if (!DATE_PATTERN.test(date)) throw new Error('The date must be YYYY-MM-DD');
  const record = { id: checked.id, date, version: bank.version, optionIds: checked.optionIds };
  if (checked.size !== null) record.size = checked.size;
  return record;
}

/**
 * Work out everything else from the option ids, with the pathfinder code:
 * desk, impact, scope, the six strand scores and the AU-format vector. A chosen
 * size is carried through as it was; without one it is null.
 * Throws on an invalid submission.
 */
export function recordFromSubmission(bank, body, date = dateOnly()) {
  const stored = storedRecord(bank, body, date);
  const { state, size } = validateSubmission(bank, body);
  const prof = profile(bank, state);
  return {
    id: stored.id,
    date: stored.date,
    version: stored.version,
    desk: prof.desk,
    impact: prof.impact,
    scope: prof.scope,
    scores: scores(bank, state),
    au: auVector(bank, state),
    optionIds: stored.optionIds,
    size,
  };
}

/* ------------------------------------------------------------------ */
/* Reading a records file (the private results page)                    */
/* ------------------------------------------------------------------ */

/**
 * Turn the text of a records file into full records. The file is a JSON list
 * (or { "records": [...] }) of stored records, with or without a `size`. Records
 * from another question bank version, or that do not replay cleanly, are skipped
 * and counted rather than guessed at. So is a `size` that is not one of the bands.
 *
 * @returns {{records: object[], skipped: number, error?: string}}
 */
export function readRecords(bank, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { records: [], skipped: 0, error: 'not-json' };
  }
  const items = Array.isArray(data) ? data : data?.records;
  if (!Array.isArray(items)) return { records: [], skipped: 0, error: 'not-a-list' };

  const records = [];
  let skipped = 0;
  for (const item of items) {
    try {
      if (item?.version !== bank.version) throw new Error('other version');
      const body = { id: item.id, optionIds: item.optionIds };
      if (Object.hasOwn(item, 'size')) body.size = item.size;
      records.push(recordFromSubmission(bank, body, item.date));
    } catch {
      skipped += 1;
    }
  }
  return { records, skipped };
}

/* ------------------------------------------------------------------ */
/* Aggregates with small-cell suppression                               */
/* ------------------------------------------------------------------ */

/**
 * Hide cells under minCell so nobody can be singled out. Zero is not hidden.
 * If exactly one cell is hidden, the smallest other non-zero cell is hidden
 * too (secondary suppression), or the hidden one could be got by subtracting
 * from the total. When the total itself is under minCell, every cell is hidden.
 */
function suppress(cells, total, minCell) {
  const out = cells.map((cell) => ({ ...cell, suppressed: total < minCell || (cell.count > 0 && cell.count < minCell) }));
  const hidden = out.filter((cell) => cell.suppressed);
  if (hidden.length === 1) {
    const visible = out.filter((cell) => !cell.suppressed && cell.count > 0);
    const smallest = visible.sort((a, b) => a.count - b.count)[0];
    if (smallest) smallest.suppressed = true;
  }
  return out.map((cell) => (cell.suppressed ? { ...cell, count: null } : cell));
}

function tally(keys, values) {
  return keys.map((key) => ({ key, count: values.filter((value) => value === key).length }));
}

/**
 * Counts by desk, by scope and by chosen company size, and the mean score per
 * strand, from full records. Any breakdown cell with fewer than minCell
 * responses is suppressed (count null).
 */
export function aggregate(bank, records, minCell = MIN_CELL) {
  const total = records.length;
  const deskKeys = Object.keys(bank.desks);
  const scopeKeys = scenario(bank, bank.scope).options.map((option) => option.id);

  const meanScores = {};
  for (const strandId of bank.stops) {
    const values = records.map((record) => record.scores[strandId]).filter((value) => value !== null && value !== undefined);
    const n = values.length;
    const suppressed = n < minCell;
    const mean = n === 0 ? null : Math.round((values.reduce((a, b) => a + b, 0) / n) * 10) / 10;
    meanScores[strandId] = { n: suppressed ? null : n, mean: suppressed ? null : mean, suppressed };
  }

  return {
    total,
    minCell,
    byDesk: suppress(tally(deskKeys, records.map((r) => r.desk)), total, minCell),
    byScope: suppress(tally(scopeKeys, records.map((r) => r.scope)), total, minCell),
    bySize: suppress(tally(SIZE_CELLS, records.map((r) => sizeOf(r) ?? NO_SIZE)), total, minCell),
    meanScores,
  };
}

/* ------------------------------------------------------------------ */
/* AU CSV for many records                                              */
/* ------------------------------------------------------------------ */

/**
 * The AU survey format (the same columns as a single visitor's download), one
 * row per response, plus `company_size` as the last column: the band the
 * respondent chose, or blank when they chose none. The pathfinder's own export
 * is not touched. Records that do not replay cleanly are left out.
 *
 * With `estimates` (the parsed data/au-estimates.json) the statement columns
 * hold answered values only and each estimate goes in its own
 * `<id>_estimate` column, so a row here can be read without mistaking an
 * estimate for an answer; the estimated_statements column lists which ids were
 * estimated, and it differs from row to row because the routes do. Estimates
 * are worked out here from the stored option ids; they are never part of a
 * record.
 */
export function recordsToCSV(bank, records, estimates = null) {
  const headers = [...exportRow(bank, createJourney(bank), bank.stops, estimates).headers, 'company_size'];
  const rows = [];
  for (const record of records) {
    const replayed = replayStrict(bank, record.optionIds || []);
    if (replayed.ok) rows.push([...exportRow(bank, replayed.state, bank.stops, estimates).values, sizeOf(record) ?? '']);
  }
  return toCSVTable(headers, rows);
}

/* ------------------------------------------------------------------ */
/* Facts for an endpoint that cannot run this code                      */
/* ------------------------------------------------------------------ */

/**
 * What a non-JavaScript endpoint (PHP) needs to check a submission:
 * the bank version, the answer-count bounds, the body size limit, every valid
 * option id (and which scenario owns it) and the company-size bands the optional
 * `size` may hold. It cannot replay the route, so it checks the shape; the full
 * replay happens later, in the results page.
 * Written to data/allowed-options.json by:
 *
 *   node -e "import('./app/js/responses.js').then(async m => { const fs = await import('node:fs'); const bank = JSON.parse(fs.readFileSync('app/data/journey.json')); fs.writeFileSync('app/data/allowed-options.json', JSON.stringify(m.allowedOptions(bank), null, 2) + '\n'); })"
 */
export function allowedOptions(bank) {
  const byScenario = {};
  for (const sc of bank.scenarios) byScenario[sc.id] = sc.options.map((option) => option.id);
  const optionIds = [...new Set(Object.values(byScenario).flat())].sort();
  return {
    version: bank.version,
    minAnswers: bank.slots.length,
    maxAnswers: bank.slots.length + bank.maxFollowups,
    maxBodyBytes: MAX_BODY_BYTES,
    idPattern: ID_PATTERN.source,
    sizes: [...SIZE_BANDS],
    optionIds,
    scenarios: byScenario,
  };
}

/* ------------------------------------------------------------------ */
/* Sending (browser side)                                               */
/* ------------------------------------------------------------------ */

/**
 * POST one submission to the configured endpoint. Does nothing at all, and
 * never calls fetch, unless collection is enabled. 200 (already stored) and
 * 201 (stored) both count as shared.
 *
 * @returns {Promise<{ok: boolean, reason?: string}>}
 */
export async function submitResponse(config, submission, fetchFn = globalThis.fetch) {
  if (!config?.enabled) return { ok: false, reason: 'disabled' };
  try {
    const response = await fetchFn(config.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildSubmission(submission.id, submission.optionIds, submission.size)),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    if (response.status === 200 || response.status === 201) return { ok: true };
    return { ok: false, reason: `status-${response.status}` };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
