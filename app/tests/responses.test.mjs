/**
 * Optional response collection: the portable core in js/responses.js.
 *
 * Collection is off by default. The browser sends { id, optionIds } and, when the
 * visitor chose a company size on the report, that band as `size`.
 * A host validates it, stores { id, date, version, optionIds } plus the size when
 * there was one, and everything else is derived later from the option ids with the
 * pathfinder code.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createJourney, answer, getSituation, isComplete, optionIds, scenario, exportRow, auVectorWithEstimates } from '../js/pathfinder.js';
import { SIZE_BANDS } from '../js/size.js';
import {
  MAX_BODY_BYTES,
  MIN_CELL,
  normaliseConfig,
  newResponseId,
  buildSubmission,
  parseSubmission,
  validateSubmission,
  storedRecord,
  recordFromSubmission,
  readRecords,
  aggregate,
  recordsToCSV,
  allowedOptions,
  submitResponse,
} from '../js/responses.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => JSON.parse(readFileSync(path.join(here, '../data', file), 'utf8'));
const bank = read('journey.json');
const estimates = read('au-estimates.json');

const SEATS = scenario(bank, 'seat').options.map((o) => o.id);
const SCOPES = scenario(bank, 'scope').options.map((o) => o.id);

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** A completed journey; `choose(situation)` picks each option id after seat and scope. */
function walk(seat, scope, choose) {
  let state = createJourney(bank);
  state = answer(bank, state, seat);
  state = answer(bank, state, scope);
  while (!isComplete(state)) state = answer(bank, state, choose(getSituation(bank, state)));
  return state;
}

const regular = (seat = 'sme', scope = 'regional') => optionIds(walk(seat, scope, () => 'regular'));
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const submissionFor = (ids, n = 1) => buildSubmission(uuid(n), ids);

describe('configuration: off unless every part is set', () => {
  const complete = { enabled: true, endpoint: 'https://example.org/collect', privacyContact: 'privacy@example.org' };

  it('the shipped data/collection.json is disabled', () => {
    const config = normaliseConfig(read('collection.json'));
    assert.equal(config.enabled, false);
    assert.equal(config.endpoint, '');
  });

  it('a missing, broken or odd file means disabled', () => {
    for (const raw of [null, undefined, 'yes', 42, [], {}]) assert.equal(normaliseConfig(raw).enabled, false);
  });

  it('enabled only when enabled is exactly true and endpoint and contact are set', () => {
    assert.equal(normaliseConfig(complete).enabled, true);
    assert.equal(normaliseConfig({ ...complete, enabled: 'true' }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, enabled: 1 }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, enabled: false }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, endpoint: '' }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, endpoint: '   ' }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, privacyContact: '' }).enabled, false);
    assert.equal(normaliseConfig({ ...complete, privacyContact: undefined }).enabled, false);
  });

  it('refuses endpoints that are not https, a same-site path or local development', () => {
    for (const endpoint of ['http://example.org/c', 'javascript:alert(1)', '//evil.example/c', 'ftp://x/y', 'not a url', 'https://user:pw@example.org/c']) {
      assert.equal(normaliseConfig({ ...complete, endpoint }).enabled, false, endpoint);
    }
    for (const endpoint of ['/wp-json/craftit/v1/responses', 'http://127.0.0.1:8080/collect', 'http://localhost:3000/c']) {
      assert.equal(normaliseConfig({ ...complete, endpoint }).enabled, true, endpoint);
    }
  });

  it('keeps the privacy contact for the privacy note even when disabled', () => {
    assert.equal(normaliseConfig({ enabled: false, endpoint: '', privacyContact: 'a@b.eu' }).privacyContact, 'a@b.eu');
  });
});

describe('sending: nothing leaves the browser unless collection is enabled', () => {
  const enabled = { enabled: true, endpoint: 'https://example.org/collect', privacyContact: 'p@example.org' };

  it('disabled: fetch is never called', async () => {
    let calls = 0;
    const fetchFn = async () => {
      calls += 1;
      return { status: 201 };
    };
    const result = await submitResponse(normaliseConfig(null), submissionFor(regular()), fetchFn);
    assert.deepEqual(result, { ok: false, reason: 'disabled' });
    assert.equal(calls, 0);
  });

  it('enabled: one POST to the endpoint with exactly { id, optionIds } and no credentials', async () => {
    const seen = [];
    const fetchFn = async (url, init) => {
      seen.push({ url, init });
      return { status: 201 };
    };
    const ids = regular();
    const result = await submitResponse(enabled, { id: uuid(1), optionIds: ids, scores: { learning: 100 }, extra: 'x' }, fetchFn);
    assert.deepEqual(result, { ok: true });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, enabled.endpoint);
    assert.equal(seen[0].init.method, 'POST');
    assert.equal(seen[0].init.credentials, 'omit');
    assert.equal(seen[0].init.referrerPolicy, 'no-referrer');
    assert.deepEqual(JSON.parse(seen[0].init.body), { id: uuid(1), optionIds: ids });
    assert.deepEqual(Object.keys(JSON.parse(seen[0].init.body)), ['id', 'optionIds']);
  });

  it('200 (already stored) counts as shared; other statuses and network errors do not', async () => {
    const send = (status) => submitResponse(enabled, submissionFor(regular()), async () => ({ status }));
    assert.equal((await send(200)).ok, true);
    assert.equal((await send(403)).ok, false);
    assert.equal((await send(500)).ok, false);
    const down = await submitResponse(enabled, submissionFor(regular()), async () => {
      throw new Error('offline');
    });
    assert.deepEqual(down, { ok: false, reason: 'network' });
  });

  it('a chosen company size travels with the POST; without one the body has no size key', async () => {
    const ids = regular();
    const sent = async (submission) => {
      const seen = [];
      await submitResponse(enabled, submission, async (url, init) => {
        seen.push(JSON.parse(init.body));
        return { status: 201 };
      });
      return seen[0];
    };
    assert.deepEqual(await sent({ id: uuid(1), optionIds: ids, size: 'large' }), { id: uuid(1), optionIds: ids, size: 'large' });
    assert.deepEqual(Object.keys(await sent({ id: uuid(1), optionIds: ids, size: 'large' })), ['id', 'optionIds', 'size']);
    assert.deepEqual(Object.keys(await sent({ id: uuid(1), optionIds: ids })), ['id', 'optionIds'], 'a submission with no size at all');
    assert.deepEqual(Object.keys(await sent({ id: uuid(1), optionIds: ids, size: null })), ['id', 'optionIds'], 'null is not a band');
  });
});

describe('the request body: an id, the option ids and, when chosen, the size', () => {
  const ids = regular();

  it('buildSubmission leaves size out when it is null or undefined', () => {
    for (const size of [null, undefined]) {
      const body = buildSubmission(uuid(1), ids, size);
      assert.deepEqual(Object.keys(body), ['id', 'optionIds']);
      assert.deepEqual(body, { id: uuid(1), optionIds: ids });
    }
    assert.deepEqual(Object.keys(buildSubmission(uuid(1), ids)), ['id', 'optionIds'], 'the default');
  });

  it('buildSubmission adds the band for each of the four sizes, last', () => {
    for (const band of SIZE_BANDS) {
      const body = buildSubmission(uuid(1), ids, band);
      assert.deepEqual(body, { id: uuid(1), optionIds: ids, size: band });
      assert.deepEqual(Object.keys(body), ['id', 'optionIds', 'size']);
    }
  });

  it('buildSubmission throws on anything that is not a band: a programming error, not bad input', () => {
    for (const bad of ['huge', '', 'LARGE', ' micro', 3, 0, true, {}, [], () => {}]) {
      assert.throws(() => buildSubmission(uuid(1), ids, bad), /band/, String(bad));
    }
  });
});

describe('validation', () => {
  it('accepts a complete journey, for every seat and scope', () => {
    for (const seat of SEATS) {
      for (const scope of SCOPES) {
        const checked = validateSubmission(bank, submissionFor(regular(seat, scope)));
        assert.equal(checked.ok, true, `${seat}/${scope}`);
      }
    }
  });

  it('accepts seeded random journeys, including soft answers and follow-ups', () => {
    const r = rng(11);
    for (let i = 0; i < 200; i++) {
      const state = walk(SEATS[Math.floor(r() * SEATS.length)], SCOPES[Math.floor(r() * SCOPES.length)], (sit) => sit.options[Math.floor(r() * sit.options.length)].id);
      assert.equal(validateSubmission(bank, submissionFor(optionIds(state))).ok, true);
    }
  });

  it('rejects unknown fields, including client-sent scores and desk', () => {
    const ids = regular();
    for (const extra of [{ scores: { learning: 100 } }, { desk: 'policy' }, { impact: 'system' }, { au: {} }, { date: '2026-11-01' }, { userAgent: 'x' }, { sizes: ['micro'] }, { chosenSize: 'micro' }]) {
      assert.deepEqual(validateSubmission(bank, { ...submissionFor(ids), ...extra }), { ok: false, error: 'unknown-field' });
    }
  });

  it('accepts a size that is one of the four bands, and reports it back', () => {
    const ids = regular();
    for (const band of SIZE_BANDS) {
      const checked = validateSubmission(bank, buildSubmission(uuid(1), ids, band));
      assert.equal(checked.ok, true, band);
      assert.equal(checked.size, band);
    }
  });

  it('a size that is present must be a band: bad-size, and absent means null', () => {
    const ids = regular();
    for (const bad of [null, 'huge', 3, '', 'Large', ' micro', true, {}, [], ['micro']]) {
      assert.deepEqual(validateSubmission(bank, { id: uuid(1), optionIds: ids, size: bad }), { ok: false, error: 'bad-size' }, String(bad));
    }
    assert.equal(validateSubmission(bank, submissionFor(ids)).size, null, 'no size key at all');
  });

  it('an idempotent retry counts as the same only with the same size', () => {
    const ids = regular();
    const same = (a, b) => a.id === b.id && a.optionIds.join() === b.optionIds.join() && a.size === b.size;
    const plain = submissionFor(ids);
    const withSize = buildSubmission(uuid(1), ids, 'small');
    assert.ok(same(validateSubmission(bank, plain), validateSubmission(bank, { ...plain })), 'both without a size: the same response');
    assert.ok(same(validateSubmission(bank, withSize), validateSubmission(bank, withSize)));
    assert.ok(!same(validateSubmission(bank, plain), validateSubmission(bank, withSize)), 'a size appearing later is a different response');
    assert.ok(!same(validateSubmission(bank, withSize), validateSubmission(bank, buildSubmission(uuid(1), ids, 'medium'))));
  });

  it('rejects missing fields and non-objects', () => {
    assert.equal(validateSubmission(bank, { id: uuid(1) }).error, 'missing-field');
    assert.equal(validateSubmission(bank, { optionIds: regular() }).error, 'missing-field');
    for (const body of [null, 'x', 7, [], undefined]) assert.equal(validateSubmission(bank, body).error, 'not-an-object');
  });

  it('rejects bad ids', () => {
    const ids = regular();
    for (const id of ['', 'abc', '../../etc/passwd', 'ABCDEF00-0000-4000-8000-000000000001', '00000000-0000-1000-8000-000000000001', 42, null, `${uuid(1)}x`]) {
      assert.equal(validateSubmission(bank, { id, optionIds: ids }).error, 'bad-id', String(id));
    }
  });

  it('rejects option ids that do not replay cleanly to a completed journey', () => {
    const ids = regular();
    assert.equal(validateSubmission(bank, submissionFor(ids.slice(0, -1))).error, 'incomplete');
    assert.equal(validateSubmission(bank, submissionFor([ids[0]])).error, 'incomplete');
    assert.equal(validateSubmission(bank, submissionFor([...ids, 'regular'])).error, 'extra-answers');
    assert.equal(validateSubmission(bank, submissionFor([...ids.slice(0, 5), 'no-such-option', ...ids.slice(6)])).error, 'unknown-option');
    assert.equal(validateSubmission(bank, submissionFor([])).error, 'bad-option-ids');
    assert.equal(validateSubmission(bank, { id: uuid(1), optionIds: 'regular' }).error, 'bad-option-ids');
    assert.equal(validateSubmission(bank, { id: uuid(1), optionIds: [...ids.slice(0, 3), 7, ...ids.slice(4)] }).error, 'bad-option-ids');
    assert.equal(validateSubmission(bank, { id: uuid(1), optionIds: [ids[0], 'x'.repeat(65)] }).error, 'bad-option-ids');
    assert.equal(validateSubmission(bank, submissionFor(Array(500).fill('regular'))).error, 'extra-answers');
  });

  it('rejects a valid answer in the wrong place', () => {
    const ids = regular();
    const swapped = [...ids];
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    assert.equal(validateSubmission(bank, submissionFor(swapped)).ok, false);
  });

  it('parseSubmission rejects bodies over the size limit and non-JSON', () => {
    assert.equal(parseSubmission('x'.repeat(MAX_BODY_BYTES + 1)).error, 'too-large');
    assert.equal(parseSubmission(JSON.stringify({ id: uuid(1), optionIds: regular(), pad: 'x'.repeat(MAX_BODY_BYTES) })).error, 'too-large');
    assert.equal(parseSubmission('{nope').error, 'not-json');
    assert.equal(parseSubmission(undefined).error, 'not-text');
    assert.equal(parseSubmission(JSON.stringify(submissionFor(regular()))).ok, true);
  });

  it('a real submission is well inside the size limit', () => {
    assert.ok(JSON.stringify(submissionFor(regular())).length < MAX_BODY_BYTES / 4);
  });

  it('newResponseId makes ids the validator accepts', () => {
    const ids = regular();
    assert.equal(validateSubmission(bank, { id: newResponseId(), optionIds: ids }).ok, true);
    const fallback = { getRandomValues: (bytes) => bytes.fill(255) };
    assert.equal(validateSubmission(bank, { id: newResponseId(fallback), optionIds: ids }).ok, true);
    assert.notEqual(newResponseId(), newResponseId());
  });
});

describe('what is stored, and what is derived', () => {
  it('stores exactly id, date, version and optionIds, plus size only when one was chosen, and the date has no time', () => {
    const ids = regular();
    const record = storedRecord(bank, submissionFor(ids), '2026-11-01');
    assert.deepEqual(Object.keys(record).sort(), ['date', 'id', 'optionIds', 'version']);
    assert.deepEqual(record, { id: uuid(1), date: '2026-11-01', version: bank.version, optionIds: ids });
    assert.match(record.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!JSON.stringify(record).match(/\d{2}:\d{2}/), 'no clock time anywhere');
    assert.ok(!/ip|agent|referrer|cookie/i.test(Object.keys(record).join(',')));
    const chosen = storedRecord(bank, buildSubmission(uuid(1), ids, 'small'), '2026-11-01');
    assert.deepEqual(Object.keys(chosen).sort(), ['date', 'id', 'optionIds', 'size', 'version']);
    assert.equal(chosen.size, 'small');
  });

  it('a record without a size is exactly the record of before: same keys, same order', () => {
    const ids = regular();
    const record = storedRecord(bank, submissionFor(ids), '2026-11-01');
    assert.equal(
      JSON.stringify(record),
      JSON.stringify({ id: uuid(1), date: '2026-11-01', version: bank.version, optionIds: ids }),
    );
    assert.ok(!JSON.stringify(record).includes('size'));
    assert.ok(JSON.stringify(storedRecord(bank, buildSubmission(uuid(1), ids, 'medium'), '2026-11-01')).endsWith(',"size":"medium"}'), 'the size is the last key');
  });

  it('refuses to store a size that is not a band', () => {
    for (const bad of ['huge', null, 3]) {
      assert.throws(() => storedRecord(bank, { ...submissionFor(regular()), size: bad }, '2026-11-01'), /bad-size/, String(bad));
    }
  });

  it('refuses to store something that does not validate, or a date with a time', () => {
    assert.throws(() => storedRecord(bank, { ...submissionFor(regular()), scores: {} }, '2026-11-01'));
    assert.throws(() => storedRecord(bank, submissionFor(regular()), '2026-11-01T10:30:00Z'));
  });

  it('derives desk, impact, scope, scores and the AU vector from the option ids alone', () => {
    const ids = regular('policymaker', 'cross-border');
    const record = recordFromSubmission(bank, submissionFor(ids), '2026-11-01');
    assert.deepEqual(Object.keys(record).sort(), ['au', 'date', 'desk', 'id', 'impact', 'optionIds', 'scope', 'scores', 'size', 'version']);
    assert.equal(record.desk, 'policy');
    assert.equal(record.impact, 'system');
    assert.equal(record.scope, 'cross-border');
    assert.equal(record.size, null, 'no chosen size');
    assert.deepEqual(Object.keys(record.scores), bank.stops);
    assert.equal(Object.keys(record.au).length, 30);
    for (const strand of bank.stops) assert.equal(record.scores[strand], 67, 'all "regular" answers are strength 2: 67');
  });

  it('the derived record carries the chosen size, and only the size is taken as sent', () => {
    const ids = regular('policymaker', 'cross-border');
    const record = recordFromSubmission(bank, buildSubmission(uuid(1), ids, 'micro'), '2026-11-01');
    assert.equal(record.size, 'micro');
    assert.equal(record.desk, 'policy', 'the size changes nothing that is derived');
    assert.equal(record.impact, 'system');
    assert.deepEqual(Object.keys(record.scores), bank.stops);
    for (const strand of bank.stops) assert.equal(record.scores[strand], 67);
  });

  it('a client cannot influence the derived numbers: they come only from optionIds', () => {
    const ids = regular();
    const lying = { ...submissionFor(ids), scores: Object.fromEntries(bank.stops.map((s) => [s, 100])) };
    assert.equal(validateSubmission(bank, lying).ok, false);
    const record = recordFromSubmission(bank, submissionFor(ids), '2026-11-01');
    assert.ok(Object.values(record.scores).every((v) => v === 67));
  });
});

describe('reading a records file', () => {
  const stored = (n, ids) => storedRecord(bank, submissionFor(ids, n), '2026-11-01');

  it('reads a list, or { records }, and derives each record', () => {
    const list = [stored(1, regular('sme')), stored(2, regular('researcher'))];
    assert.equal(readRecords(bank, JSON.stringify(list)).records.length, 2);
    assert.equal(readRecords(bank, JSON.stringify({ records: list })).records.length, 2);
    assert.equal(readRecords(bank, JSON.stringify(list)).records[1].desk, 'research');
  });

  it('skips and counts other versions and records that do not replay', () => {
    const good = stored(1, regular());
    const other = { ...stored(2, regular()), version: 'craftit-journey-0' };
    const broken = { ...stored(3, regular()), optionIds: ['regular'] };
    const parsed = readRecords(bank, JSON.stringify([good, other, broken, 'junk', null]));
    assert.equal(parsed.records.length, 1);
    assert.equal(parsed.skipped, 4);
  });

  it('reads records with or without a size, and skips one whose size is not a band', () => {
    const plain = stored(1, regular('sme'));
    const withSize = storedRecord(bank, buildSubmission(uuid(2), regular('sme'), 'large'), '2026-11-01');
    const parsed = readRecords(bank, JSON.stringify([plain, withSize]));
    assert.equal(parsed.skipped, 0);
    assert.equal(parsed.records[0].size, null, 'a stored record without size reads as not chosen');
    assert.equal(parsed.records[1].size, 'large');
    for (const bad of ['huge', null, 3, '']) {
      const only = readRecords(bank, JSON.stringify([{ ...withSize, size: bad }]));
      assert.deepEqual(only, { records: [], skipped: 1 }, String(bad));
    }
  });

  it('reports a file that is not a list', () => {
    assert.equal(readRecords(bank, 'nope').error, 'not-json');
    assert.equal(readRecords(bank, '{"a":1}').error, 'not-a-list');
  });
});

describe('aggregate: small cells are suppressed', () => {
  /** n full records for a seat, each with its own id. */
  const records = (seat, n, scope = 'regional', startAt = 1) =>
    Array.from({ length: n }, (_, i) => recordFromSubmission(bank, submissionFor(regular(seat, scope), startAt + i), '2026-11-01'));
  const cell = (cells, key) => cells.find((c) => c.key === key);

  it('shows counts of 5 or more, and hides 1 to 4', () => {
    const all = [...records('sme', 7), ...records('researcher', 3, 'regional', 100), ...records('policymaker', 2, 'regional', 150), ...records('student', 12, 'national', 200)];
    const stats = aggregate(bank, all);
    assert.equal(stats.total, 24);
    assert.equal(cell(stats.byDesk, 'business').count, 7);
    assert.equal(cell(stats.byDesk, 'learn').count, 12);
    assert.deepEqual(cell(stats.byDesk, 'research'), { key: 'research', count: null, suppressed: true });
    assert.equal(cell(stats.byDesk, 'policy').suppressed, true);
    assert.equal(cell(stats.byDesk, 'make').count, 0, 'an empty cell is shown as 0');
    assert.equal(cell(stats.byDesk, 'make').suppressed, false);
  });

  it('hides a second cell when exactly one is hidden, so it cannot be got by subtraction', () => {
    const all = [...records('sme', 9), ...records('student', 6, 'regional', 100), ...records('researcher', 2, 'regional', 200)];
    const stats = aggregate(bank, all);
    const hidden = stats.byDesk.filter((c) => c.suppressed).map((c) => c.key).sort();
    assert.deepEqual(hidden, ['learn', 'research'], 'the smallest visible cell goes too');
    assert.equal(cell(stats.byDesk, 'business').count, 9);
  });

  it('hides everything but the total when the total is under 5', () => {
    const stats = aggregate(bank, records('sme', 4));
    assert.equal(stats.total, 4);
    assert.ok(stats.byDesk.every((c) => c.suppressed && c.count === null));
    assert.ok(stats.byScope.every((c) => c.suppressed && c.count === null));
    assert.ok(Object.values(stats.meanScores).every((m) => m.suppressed && m.mean === null));
  });

  it('counts by scope and suppresses there too', () => {
    const all = [...records('sme', 6, 'regional'), ...records('sme', 8, 'national', 100), ...records('sme', 1, 'local', 200)];
    const stats = aggregate(bank, all);
    assert.equal(cell(stats.byScope, 'national').count, 8);
    assert.equal(cell(stats.byScope, 'local').suppressed, true);
    assert.equal(cell(stats.byScope, 'regional').suppressed, true, 'secondary suppression of the smallest visible cell');
  });

  it('mean score per strand, hidden when fewer than 5 scored it', () => {
    const all = records('sme', 6);
    const stats = aggregate(bank, all);
    for (const strand of bank.stops) assert.deepEqual(stats.meanScores[strand], { n: 6, mean: 67, suppressed: false });
    assert.equal(MIN_CELL, 5);
  });

  it('counts by chosen size, "none" for those who did not choose, suppressed the same way', () => {
    const chosen = (band, n, startAt) =>
      Array.from({ length: n }, (_, i) => recordFromSubmission(bank, buildSubmission(uuid(startAt + i), regular('sme'), band), '2026-11-01'));
    const all = [...chosen('large', 6, 1), ...chosen('small', 5, 100), ...chosen('micro', 2, 200), ...chosen('medium', 1, 300), ...records('sme', 7, 'regional', 400)];
    const stats = aggregate(bank, all);
    assert.deepEqual(stats.bySize.map((c) => c.key), [...SIZE_BANDS, 'none']);
    assert.equal(stats.total, 21);
    assert.equal(cell(stats.bySize, 'large').count, 6);
    assert.equal(cell(stats.bySize, 'small').count, 5, 'exactly the minimum is shown');
    assert.equal(cell(stats.bySize, 'none').count, 7);
    assert.equal(cell(stats.bySize, 'micro').count, null);
    assert.equal(cell(stats.bySize, 'micro').suppressed, true);
    assert.equal(cell(stats.bySize, 'medium').suppressed, true);
    assert.equal(
      stats.bySize.filter((c) => c.suppressed).length,
      2,
      'two cells are hidden, so no secondary suppression is needed',
    );
  });

  it('hides the size cells too when the total is under 5', () => {
    const stats = aggregate(bank, [
      recordFromSubmission(bank, buildSubmission(uuid(1), regular('sme'), 'large'), '2026-11-01'),
      recordFromSubmission(bank, submissionFor(regular('sme'), 2), '2026-11-01'),
    ]);
    assert.ok(stats.bySize.every((c) => c.suppressed && c.count === null));
  });
});

describe('AU CSV for many records', () => {
  const full = (seat, n, startAt) => Array.from({ length: n }, (_, i) => recordFromSubmission(bank, submissionFor(regular(seat), startAt + i), '2026-11-01'));

  it('has role, impact, scope, the 30 statement columns, the six scores and the 30 estimate columns, one row per response', () => {
    const csv = recordsToCSV(bank, [...full('sme', 2, 1), ...full('researcher', 1, 50)]);
    const lines = csv.trim().split('\r\n');
    assert.equal(lines.length, 4);
    const headers = lines[0].split(',');
    assert.equal(headers.length, 3 + 30 + 6 + 1 + 30 + 1);
    assert.deepEqual(headers.slice(0, 3), ['role', 'impact', 'scope']);
    assert.deepEqual(headers.slice(3, 33), bank.auItems.map((it) => it.id));
    assert.deepEqual(headers.slice(33, 39), bank.stops.map((s) => `score_${s}`));
    assert.equal(headers[39], 'estimated_statements');
    assert.deepEqual(headers.slice(40, 70), bank.auItems.map((it) => `${it.id}_estimate`));
    assert.equal(headers.at(-2), 'ethics-5_estimate');
    assert.ok(lines.slice(1).every((line) => line.split(',').length === headers.length));
    assert.equal(lines[1].split(',')[0], 'sme');
    assert.equal(lines[3].split(',')[0], 'researcher');
  });

  it('carries no id, date or answer ids', () => {
    const csv = recordsToCSV(bank, full('sme', 1, 1));
    assert.ok(!csv.includes(uuid(1)));
    assert.ok(!csv.includes('2026-11-01'));
    assert.ok(!csv.includes('regular'));
  });

  it('with the estimates table an answer fills only its statement column and an estimate only its own column', () => {
    const states = [walk('sme', 'regional', () => 'regular'), walk('sme', 'regional', () => 'embedded')];
    const rows = states.map((state, i) => recordFromSubmission(bank, submissionFor(optionIds(state), 71 + i), '2026-11-01'));
    const lines = recordsToCSV(bank, rows, estimates).trim().split('\r\n');
    const headers = lines[0].split(',');
    const filled = [];
    states.forEach((state, i) => {
      const cells = lines[i + 1].split(',');
      const vector = auVectorWithEstimates(bank, state, estimates);
      const cols = Object.fromEntries(headers.map((h, j) => [h, cells[j]]));
      const estimated = bank.auItems.filter((it) => vector[it.id].source === 'estimated').map((it) => it.id);
      assert.equal(cols.estimated_statements, estimated.join(';'), `row ${i}`);
      for (const it of bank.auItems) {
        const source = vector[it.id].source;
        assert.equal(cols[it.id] !== '', source === 'answered', `row ${i} ${it.id} answer cell`);
        assert.equal(cols[`${it.id}_estimate`] !== '', source === 'estimated', `row ${i} ${it.id} estimate cell`);
        if (source === 'estimated') assert.equal(cols[`${it.id}_estimate`], String(vector[it.id].value), `row ${i} ${it.id} estimate value`);
      }
      // Read back: every cell is what the single-visitor export makes for the same route, plus the blank size.
      assert.deepEqual(cells, [...exportRow(bank, state, bank.stops, estimates).values.map(String), ''], `row ${i}`);
      filled.push(headers.filter((h, j) => h.endsWith('_estimate') && cells[j] !== ''));
    });
    assert.notDeepEqual(filled[0], filled[1], 'two routes leave different statements to estimate');
  });

  it('without the estimates table the columns are the same and every estimate cell is blank', () => {
    const state = walk('researcher', 'regional', () => 'regular');
    const rows = [recordFromSubmission(bank, submissionFor(optionIds(state), 81), '2026-11-01')];
    const headers = recordsToCSV(bank, rows).trim().split('\r\n')[0].split(',');
    assert.deepEqual(headers, recordsToCSV(bank, rows, estimates).trim().split('\r\n')[0].split(','), 'the headers do not depend on the table');
    const cols = Object.fromEntries(headers.map((h, j) => [h, recordsToCSV(bank, rows).trim().split('\r\n')[1].split(',')[j]]));
    const vector = auVectorWithEstimates(bank, state);
    assert.equal(cols.estimated_statements, '');
    for (const it of bank.auItems) {
      assert.equal(cols[`${it.id}_estimate`], '', `${it.id}_estimate`);
      assert.equal(cols[it.id], vector[it.id].source === 'answered' ? String(vector[it.id].value) : '', it.id);
    }
  });

  it('adds company_size as the last column: the chosen band, or blank', () => {
    const withSize = recordFromSubmission(bank, buildSubmission(uuid(1), regular('sme'), 'large'), '2026-11-01');
    const without = recordFromSubmission(bank, submissionFor(regular('sme'), 2), '2026-11-01');
    const lines = recordsToCSV(bank, [withSize, without]).trim().split('\r\n');
    const headers = lines[0].split(',');
    assert.equal(headers[39], 'estimated_statements', 'the single-visitor columns are where they were');
    assert.equal(headers[70], 'company_size');
    assert.equal(lines[1].split(',')[70], 'large');
    assert.equal(lines[2].split(',')[70], '');
    assert.ok(lines.slice(1).every((line) => line.split(',').length === headers.length));
  });

  it('with no records it is just the header row', () => {
    assert.equal(recordsToCSV(bank, []).trim().split('\r\n').length, 1);
  });
});

describe('allowed-options.json for an endpoint that cannot run this code', () => {
  const file = read('allowed-options.json');

  it('is up to date with journey.json (regenerate with the command in responses.js if this fails)', () => {
    assert.deepEqual(file, allowedOptions(bank));
  });

  it('lists every option of every scenario, and bounds the answer count', () => {
    assert.equal(Object.keys(file.scenarios).length, bank.scenarios.length);
    assert.equal(file.version, bank.version);
    assert.equal(file.minAnswers, 14);
    assert.equal(file.maxAnswers, 16);
    assert.equal(file.maxBodyBytes, MAX_BODY_BYTES);
  });

  it('lists the four bands a size field may hold', () => {
    assert.deepEqual(file.sizes, SIZE_BANDS);
    assert.deepEqual(allowedOptions(bank).sizes, SIZE_BANDS);
  });

  it('every valid journey fits the shape an endpoint can check without the engine', () => {
    const known = new Set(file.optionIds);
    const idPattern = new RegExp(file.idPattern);
    const r = rng(5);
    for (let i = 0; i < 200; i++) {
      const state = walk(SEATS[Math.floor(r() * SEATS.length)], SCOPES[Math.floor(r() * SCOPES.length)], (sit) => sit.options[Math.floor(r() * sit.options.length)].id);
      const ids = optionIds(state);
      assert.ok(ids.length >= file.minAnswers && ids.length <= file.maxAnswers, `length ${ids.length}`);
      assert.ok(ids.every((id) => known.has(id)));
      assert.ok(idPattern.test(uuid(i)));
    }
  });
});
