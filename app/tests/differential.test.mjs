/**
 * Differential test: the JavaScript is what runs in the browser, so it is checked against the Rust side.
 *
 * tools/craftit-verify (emit-fixture) walks the real question bank with the Rust port of the router and the
 * Verus-verified arithmetic, and writes cases: option ids in, and what it computed (route, six strand scores, 30 AU
 * values in hundredths, the estimated ones, six AU survey scores). This test replays every case through
 * pathfinder.js and au-survey.js and requires EXACT agreement. A proof about Rust says nothing about this JavaScript
 * until this test passes.
 *
 * The fixture is generated and kept out of git (it is megabytes):
 *   tools/craftit-verify/run-all.sh        (does everything), or
 *   emit-fixture app/data/journey.json app/data/au-estimates.json work/verify-fixtures/differential.json --variants 4 --random 50000
 * Without it this test is skipped with a note, unless CRAFTIT_REQUIRE_DIFFERENTIAL=1 (then a missing fixture fails).
 * CRAFTIT_FIXTURE names another fixture file.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { replay, isComplete, scores, auVector } from '../js/pathfinder.js';
import { auSurvey } from '../js/au-survey.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const fixturePath = process.env.CRAFTIT_FIXTURE || path.join(root, 'work/verify-fixtures/differential.json');
const required = process.env.CRAFTIT_REQUIRE_DIFFERENTIAL === '1';
const sha = (file) => createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex');

const bank = JSON.parse(readFileSync(path.join(root, 'app/data/journey.json'), 'utf8'));
const estimates = JSON.parse(readFileSync(path.join(root, 'app/data/au-estimates.json'), 'utf8'));
const scenarioIndex = new Map(bank.scenarios.map((s, i) => [s.id, i]));

describe('JavaScript against the Rust/Verus side', { skip: !existsSync(fixturePath) && !required ? `no fixture at ${fixturePath}; run tools/craftit-verify/run-all.sh` : false }, () => {
  it('replays every fixture case with exact agreement', (t) => {
    assert.ok(existsSync(fixturePath), `the differential fixture is missing: ${fixturePath}`);
    const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
    assert.equal(fixture.bankVersion, bank.version);
    assert.equal(fixture.journeySha256, sha('app/data/journey.json'), 'journey.json changed since the fixture was made: regenerate it');
    assert.equal(fixture.estimatesSha256, sha('app/data/au-estimates.json'), 'au-estimates.json changed since the fixture was made: regenerate it');
    assert.deepEqual(fixture.statements, bank.auItems.map((i) => i.id));

    const problems = [];
    const note = (i, what, got, want) => {
      if (problems.length < 8) problems.push(`case ${i} (${fixture.cases[i].o.join(',')}): ${what}: js ${JSON.stringify(got)} vs rust ${JSON.stringify(want)}`);
      else if (problems.length === 8) problems.push('... more');
    };
    let bad = 0;
    fixture.cases.forEach((c, i) => {
      const state = replay(bank, c.o);
      let ok = true;
      const fail = (what, got, want) => {
        ok = false;
        note(i, what, got, want);
      };
      if (!isComplete(state)) return fail('did not reach the results', state.current, 'results');
      const route = state.history.map((h) => scenarioIndex.get(h.scenarioId));
      if (JSON.stringify(route) !== JSON.stringify(c.r)) fail('route', route, c.r);
      if (JSON.stringify(state.history.map((h) => h.optionId)) !== JSON.stringify(c.o)) fail('replayed option ids', state.history.map((h) => h.optionId), c.o);
      const sc = scores(bank, state);
      const strand = bank.stops.map((id) => (sc[id] === null ? -1 : sc[id]));
      if (JSON.stringify(strand) !== JSON.stringify(c.s)) fail('strand scores', strand, c.s);
      const au = auVector(bank, state);
      const answered = bank.auItems.map((it) => (au[it.id] === null ? 0 : Math.round(au[it.id] * 100)));
      if (JSON.stringify(answered) !== JSON.stringify(c.a)) fail('answered AU values (hundredths)', answered, c.a);
      const survey = auSurvey(bank, state, estimates);
      const items = survey.sections.flatMap((s) => s.items);
      const wantEstimated = new Map(c.f);
      items.forEach((item, k) => {
        const hundredths = Math.round(item.value * 100);
        if (wantEstimated.has(k)) {
          if (item.source !== 'estimated' || hundredths !== wantEstimated.get(k)) fail(`statement ${item.id}`, [item.source, hundredths], ['estimated', wantEstimated.get(k)]);
        } else if (item.source !== 'answered' || hundredths !== c.a[k]) {
          fail(`statement ${item.id}`, [item.source, hundredths], ['answered', c.a[k]]);
        }
      });
      const ausc = survey.sections.map((s) => (s.auScore === null ? -1 : s.auScore));
      if (JSON.stringify(ausc) !== JSON.stringify(c.u)) fail('AU survey scores', ausc, c.u);
      if (!ok) bad += 1;
    });
    t.diagnostic(`${fixture.cases.length} cases (${fixture.routeCases} from enumerated route classes, ${fixture.randomCases} random walks) replayed; ${bad} disagree`);
    assert.equal(bad, 0, problems.join('\n'));
  });
});
