/**
 * data/au-estimates.json: the table of estimates for AU statements a route does not ask.
 *
 * - It is generated (tools/au-estimates) from journey.json, personas.toml and the generator sources, and a test fails
 *   when any of them changed since: the numbers must never drift from what produced them.
 * - Its shape is complete (every statement x desk), its numbers are inside the bounds the verified Rust kernel
 *   assumes, and the integer estimator matches hand-worked values.
 * - Estimates stay out of everything but the AU view and its CSV, and out of what is stored or shared.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  createJourney,
  answer,
  getSituation,
  isComplete,
  scores,
  facts,
  profile,
  nextScenarioId,
  auVector,
  estimateTenths,
  constantTenths,
  usableEstimates,
  auVectorWithEstimates,
} from '../js/pathfinder.js';
import { buildSubmission, newResponseId, recordFromSubmission } from '../js/responses.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const read = (rel) => readFileSync(path.join(root, rel));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

const bank = JSON.parse(read('app/data/journey.json'));
const doc = JSON.parse(read('app/data/au-estimates.json'));
const REGENERATE = 'Regenerate it: from the repo root, cargo run --release --manifest-path tools/au-estimates/Cargo.toml (then the differential fixture, see docs/design/VERIFICATION.md).';

function walk(seat, scope, pick) {
  let state = answer(bank, answer(bank, createJourney(bank), seat), scope);
  while (!isComplete(state)) state = answer(bank, state, pick(getSituation(bank, state)));
  return state;
}

describe('the generated table is current', () => {
  it('was made for this question bank', () => {
    assert.equal(doc.bankVersion, bank.version, `au-estimates.json is for ${doc.bankVersion}, the bank is ${bank.version}. ${REGENERATE}`);
  });

  it('was made from this journey.json, this config and this generator', () => {
    assert.equal(doc.inputs.journeySha256, sha(read('app/data/journey.json')), `journey.json changed since au-estimates.json was made. ${REGENERATE}`);
    assert.equal(doc.inputs.configSha256, sha(read('tools/au-estimates/personas.toml')), `personas.toml changed since au-estimates.json was made. ${REGENERATE}`);
    const hash = createHash('sha256');
    for (const file of doc.inputs.generatorFiles) hash.update(file).update('\0').update(read(file)).update('\0');
    assert.equal(hash.digest('hex'), doc.inputs.generatorSha256, `the generator sources changed since au-estimates.json was made. ${REGENERATE}`);
  });

  it('records its seed, 1000 respondents and a fitting/held-out split', () => {
    assert.equal(typeof doc.generator.seed, 'number');
    assert.equal(doc.generator.personas, 1000);
    assert.equal(doc.generator.fitting + doc.generator.heldOut, 1000);
    assert.ok(doc.generator.heldOut > 0);
    assert.equal(typeof doc.generator.version, 'string');
  });

  it('reports its error on the held-out respondents against two baselines, and says what that error means', () => {
    const e = doc.evaluation;
    assert.match(e.what, /NOT with real respondents/);
    for (const cell of [e.unaskedStatements.overall, ...Object.values(e.unaskedStatements.byDimension)]) {
      for (const key of ['rows', 'maeEstimate', 'maeDimensionMean', 'maeOwnDimensionMean']) assert.equal(typeof cell[key], 'number', key);
    }
    assert.deepEqual(Object.keys(e.unaskedStatements.byDimension), bank.stops);
    assert.deepEqual(e.hardestPlaces.map((h) => `${h.desk}/${h.dimension}`), ['research/heritage', 'learn/digital', 'policy/legislation']);
    // The table beats the same constant for everybody; that is the weakest baseline there is.
    assert.ok(e.unaskedStatements.overall.maeEstimate < e.unaskedStatements.overall.maeDimensionMean);
  });
});

describe('the table is complete and inside the bounds the verified kernel assumes', () => {
  it('has an entry for every statement and every desk', () => {
    assert.deepEqual(Object.keys(doc.table), bank.auItems.map((i) => i.id));
    const desks = Object.keys(bank.desks);
    assert.deepEqual(doc.method.desks, desks);
    for (const row of Object.values(doc.table)) {
      assert.deepEqual(Object.keys(row), desks);
      for (const cell of Object.values(row)) {
        for (const pair of [cell.dim, cell.all]) {
          assert.equal(pair.length, 2);
          for (const n of pair) assert.ok(Number.isInteger(n) && Math.abs(n) <= 100000, `${n}`);
        }
        assert.ok(Number.isInteger(cell.none) && Math.abs(cell.none) <= 100000);
      }
    }
  });

  it('usableEstimates accepts it for this bank and nothing else', () => {
    assert.equal(usableEstimates(bank, doc), doc);
    assert.equal(usableEstimates(bank, { ...doc, bankVersion: 'x' }), null);
    assert.equal(usableEstimates(bank, null), null);
    assert.equal(usableEstimates(bank, { bankVersion: bank.version }), null);
  });
});

describe('the integer estimator', () => {
  it('is a + b x evidence in thousandths, rounded to one decimal', () => {
    // evidence 3.00 from two answered values (300 + 300 hundredths)
    assert.equal(estimateTenths([0, 1000], 600, 2), 30);
    assert.equal(estimateTenths([500, 1000], 600, 2), 35);
    assert.equal(estimateTenths([0, 500], 600, 2), 15);
    // evidence 2.33 (233 hundredths) with slope 0.638 and intercept 0.894: 0.894 + 1.486 = 2.380 -> 2.4
    assert.equal(estimateTenths([894, 638], 233, 1), 24);
    assert.equal(estimateTenths([894, 638], 466, 2), 24, 'two values with the same mean give the same estimate');
  });

  it('rounds half up and clamps to 1.0..5.0', () => {
    assert.equal(estimateTenths([50, 0], 300, 1), 1 * 0 + 10, '0.05 rounds up to 0.1 and is lifted to 1.0');
    assert.equal(estimateTenths([2450, 0], 300, 1), 25, '2.45 -> 2.5');
    assert.equal(estimateTenths([100000, 0], 300, 1), 50);
    assert.equal(estimateTenths([-100000, 0], 300, 1), 10);
    assert.equal(estimateTenths([-100000, 100000], 500, 1), 50);
    assert.equal(constantTenths(2739), 27);
    assert.equal(constantTenths(2750), 28);
    assert.equal(constantTenths(-5), 10);
    assert.equal(constantTenths(99999), 50);
  });
});

describe('estimates stay inside the AU view and its CSV', () => {
  it('the router, the scores, the facts and the profile never see the table', () => {
    // Walk the same answers with the same bank: nothing exported by pathfinder.js except auVectorWithEstimates and
    // exportRow takes a table, and none of those two changes a state.
    for (const seat of ['researcher', 'student', 'regional-agency']) {
      const state = walk(seat, 'regional', () => 'regular');
      const frozen = JSON.stringify(state);
      auVectorWithEstimates(bank, state, doc);
      assert.equal(JSON.stringify(state), frozen, 'the state is untouched');
      assert.deepEqual(scores(bank, state), scores(bank, JSON.parse(frozen)));
      assert.equal(JSON.stringify(facts(bank, state)), JSON.stringify(facts(bank, JSON.parse(frozen))));
      assert.equal(profile(bank, state).desk, profile(bank, JSON.parse(frozen)).desk);
      assert.equal(nextScenarioId(bank, state), 'results');
    }
  });

  it('a stored or shared record keeps only option ids and answered values', () => {
    const state = walk('researcher', 'regional', () => 'regular');
    const body = buildSubmission(newResponseId(), state.history.map((h) => h.optionId));
    assert.deepEqual(Object.keys(body).sort(), ['id', 'optionIds'], 'a submission is an id and option ids, nothing else');
    const record = recordFromSubmission(bank, body);
    assert.deepEqual(record.au, auVector(bank, state), 'the derived record holds answered values only');
    assert.ok(Object.values(record.au).some((v) => v === null), 'unasked statements stay null in the record');
    assert.ok(!JSON.stringify(record).includes('estimated'));
  });
});
