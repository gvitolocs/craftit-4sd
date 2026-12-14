/**
 * Company size (app/js/size.js): unit tests, and a replay of the Rust posteriors.
 *
 * `size-evidence --emit-fixture` computes the posterior for every combination of answers (3125 cases) from the
 * rounded table in app/data/size-model.json; this test requires the JavaScript to agree within 1e-9.
 * The fixture is generated and kept out of git:
 *   tools/size-evidence/target/release/size-evidence --emit-fixture tools/size-evidence/size-model.json work/verify-fixtures/size-posteriors.json
 * Without it that one test is skipped with a note, unless CRAFTIT_REQUIRE_DIFFERENTIAL=1 (then a missing fixture fails).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { SIZE_BANDS, sizeDesks, posterior, estimateSize, effectiveSize } from '../js/size.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const fixturePath = process.env.CRAFTIT_SIZE_FIXTURE || path.join(root, 'work/verify-fixtures/size-posteriors.json');
const required = process.env.CRAFTIT_REQUIRE_DIFFERENTIAL === '1';
const model = JSON.parse(readFileSync(path.join(root, 'app/data/size-model.json'), 'utf8'));
const bank = JSON.parse(readFileSync(path.join(root, 'app/data/journey.json'), 'utf8'));

const all = (level) => Object.fromEntries(Object.keys(model.questions).map((id) => [id, level]));
const sum = (a) => a.reduce((s, v) => s + v, 0);

describe('size model data', () => {
  it('has four bands, a prior that sums to 1 and a threshold', () => {
    assert.deepEqual(model.bands, SIZE_BANDS);
    assert.equal(model.prior.length, 4);
    assert.ok(Math.abs(sum(model.prior) - 1) < 1e-9);
    assert.equal(model.threshold, 0.6);
  });
  it('asks only questions and levels that exist in the journey bank', () => {
    for (const [id, levels] of Object.entries(model.questions)) {
      const scenario = bank.scenarios.find((s) => s.id === id);
      assert.ok(scenario, `${id} is a scenario`);
      for (const [level, row] of Object.entries(levels)) {
        assert.ok(scenario.options.some((o) => o.id === level), `${id}: ${level} is an option`);
        assert.equal(row.length, 4);
      }
    }
  });
});

describe('posterior', () => {
  it('is the prior with no answers, and always sums to 1', () => {
    assert.deepEqual(posterior(model, {}), model.prior.map((v) => v / sum(model.prior)));
    for (const level of ['none', 'ad-hoc', 'regular', 'embedded']) {
      assert.ok(Math.abs(sum(posterior(model, all(level))) - 1) < 1e-12);
    }
  });
  it('ignores unknown questions and option ids that are not a level', () => {
    const base = posterior(model, { 'learning.upskill.business': 'regular' });
    const noisy = posterior(model, {
      'learning.upskill.business': 'regular',
      'digital.share.business': 'unsure',
      'heritage.pass.business': 'ask-the-team',
      'no.such.question': 'none',
      'business.circular.business': 'embedded',
    });
    assert.deepEqual(noisy, base);
  });
  it('moves towards larger firms as the answers get stronger', () => {
    assert.ok(posterior(model, all('embedded'))[3] > posterior(model, all('none'))[3]);
    assert.ok(posterior(model, all('none'))[0] > posterior(model, all('embedded'))[0]);
  });
});

describe('estimateSize', () => {
  it('is null for a desk without the size step, or without a model', () => {
    assert.deepEqual(sizeDesks, ['business', 'make']);
    assert.equal(estimateSize(model, 'policy', all('none')), null);
    assert.equal(estimateSize(model, 'learn', {}), null);
    assert.equal(estimateSize(null, 'business', {}), null);
    assert.equal(estimateSize(undefined, 'make', {}), null);
  });
  it('is the prior (micro) for the make desk, which is asked no model question', () => {
    const e = estimateSize(model, 'make', { 'learning.upskill.business': 'unsure' });
    assert.equal(e.size, 'micro');
    assert.ok(e.p >= model.threshold);
  });
  it('names the most probable band when it reaches the threshold, else null', () => {
    const none = estimateSize(model, 'business', all('none'));
    assert.equal(none.size, 'micro');
    assert.ok(none.p >= 0.6);
    // Middling answers across the board leave no band at 60%: medium is the best guess (about 50%).
    assert.equal(estimateSize(model, 'business', all('regular')), null);
    assert.equal(estimateSize({ ...model, threshold: 0.4 }, 'business', all('regular')).size, 'medium');
    assert.equal(estimateSize(model, 'business', all('embedded')).size, 'large');
  });
});

describe('effectiveSize', () => {
  it('prefers the chosen band, then the estimate, else none', () => {
    assert.deepEqual(effectiveSize('large', { size: 'micro', p: 0.9 }), { size: 'large', basis: 'chosen' });
    assert.deepEqual(effectiveSize(null, { size: 'micro', p: 0.9 }), { size: 'micro', basis: 'estimated' });
    assert.deepEqual(effectiveSize('huge', { size: 'small', p: 0.7 }), { size: 'small', basis: 'estimated' });
    assert.deepEqual(effectiveSize(undefined, null), { size: null, basis: 'none' });
    assert.deepEqual(effectiveSize('', undefined), { size: null, basis: 'none' });
  });
});

describe('JavaScript against the Rust posteriors', { skip: !existsSync(fixturePath) && !required ? `no fixture at ${fixturePath}; run tools/craftit-verify/run-all.sh` : false }, () => {
  it('agrees on every combination of answers within 1e-9', () => {
    assert.ok(existsSync(fixturePath), `the size fixture is missing: ${fixturePath}`);
    const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
    assert.equal(fixture.cases.length, 5 ** Object.keys(model.questions).length);
    for (const c of fixture.cases) {
      const got = posterior(model, c.answers);
      c.posterior.forEach((p, i) => {
        assert.ok(Math.abs(got[i] - p) < 1e-9, `${JSON.stringify(c.answers)}: band ${i} ${got[i]} vs ${p}`);
      });
    }
  });
});
