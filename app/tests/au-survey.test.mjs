/**
 * The "Original AU survey" view: values equal auVector(), unasked statements
 * never get a value, the AU survey score uses (mean - 1) x 25, and the CSV
 * (header, quoting, BOM) is clean for Excel.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createJourney, answer, getSituation, isComplete, auVector, auVectorWithEstimates, scenario, exportRow, toCSV, toCSVTable, CSV_BOM } from '../js/pathfinder.js';
import { auSurvey, auScoreOf, auSurveyCSV, stepOf } from '../js/au-survey.js';
import { auSurveyMarkup } from '../js/journey/au-survey-view.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const bank = JSON.parse(readFileSync(path.join(here, '../data/journey.json'), 'utf8'));
const estimates = JSON.parse(readFileSync(path.join(here, '../data/au-estimates.json'), 'utf8'));
const SEATS = scenario(bank, 'seat').options;

function walk(seat, scope, pick) {
  let state = createJourney(bank);
  state = answer(bank, state, seat);
  state = answer(bank, state, scope);
  while (!isComplete(state)) state = answer(bank, state, pick(getSituation(bank, state)));
  return state;
}
const regular = (seat = 'sme') => walk(seat, 'regional', () => 'regular');

/** Reads back what toCSV wrote: drops the BOM, undoes RFC 4180 quoting, splits on CRLF. */
function parseCSV(text) {
  const src = text.startsWith(CSV_BOM) ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

describe('values come from auVector(), nothing else', () => {
  it('every statement value equals auVector()', () => {
    for (const seat of SEATS) {
      const state = regular(seat.id);
      const vector = auVector(bank, state);
      const survey = auSurvey(bank, state);
      const shown = Object.fromEntries(survey.sections.flatMap((s) => s.items.map((i) => [i.id, i.value])));
      assert.deepEqual(shown, vector, seat.id);
    }
  });

  it('has six dimensions in order with 5 statements each, word for word', () => {
    const survey = auSurvey(bank, regular());
    assert.deepEqual(survey.sections.map((s) => s.id), bank.stops);
    assert.equal(survey.total, 30);
    for (const section of survey.sections) {
      assert.equal(section.items.length, 5);
      assert.equal(section.items.map((i) => i.text).join('|'), bank.auItems.filter((i) => i.strand === section.id).map((i) => i.text).join('|'));
      assert.ok(section.name && section.title);
    }
  });

  it('a statement no answer speaks to has no value, no step, no label and no source', () => {
    for (const seat of SEATS) {
      const survey = auSurvey(bank, regular(seat.id));
      const vector = auVector(bank, regular(seat.id));
      for (const item of survey.sections.flatMap((s) => s.items)) {
        if (vector[item.id] === null) {
          assert.equal(item.value, null);
          assert.equal(item.step, null);
          assert.equal(item.label, null);
          assert.equal(item.source, null);
        } else {
          assert.equal(item.source, 'answered');
          assert.equal(item.label, bank.auScale[item.step]);
        }
      }
    }
    // A typical route leaves some statements out, and the view says so rather than guessing.
    assert.ok(auSurvey(bank, regular('researcher')).answered < 30);
  });

  it('counts answered and estimated per dimension', () => {
    const survey = auSurvey(bank, regular('sme'));
    for (const section of survey.sections) {
      assert.equal(section.answered, section.items.filter((i) => i.value !== null).length);
      assert.equal(section.estimated, 0);
    }
    assert.equal(survey.answered, survey.sections.reduce((n, s) => n + s.answered, 0));
  });

  it('the dots round to the nearest whole step on the 1..5 scale', () => {
    assert.equal(stepOf(null), null);
    assert.equal(stepOf(1), 1);
    assert.equal(stepOf(3.33), 3);
    assert.equal(stepOf(3.5), 4);
    assert.equal(stepOf(5), 5);
  });
});

describe('the AU survey score: (mean - 1) x 25 over the statements that have a value', () => {
  it('formula', () => {
    assert.equal(auScoreOf([1, 1, 1]), 0);
    assert.equal(auScoreOf([3, 3]), 50);
    assert.equal(auScoreOf([5, 5, 5, 5, 5]), 100);
    assert.equal(auScoreOf([2, 4]), 50);
    assert.equal(auScoreOf([3, 4, null, null, 5]), 75);
    assert.equal(auScoreOf([4, 5]), 88, 'rounds like the survey: 87.5 -> 88');
    assert.equal(auScoreOf([null, null]), null);
    assert.equal(auScoreOf([]), null);
  });

  it('each dimension score is that formula over its own values, and null without any value', () => {
    for (const seat of SEATS) {
      const survey = auSurvey(bank, regular(seat.id));
      for (const section of survey.sections) {
        assert.equal(section.auScore, auScoreOf(section.items.map((i) => i.value)), `${seat.id} ${section.id}`);
        if (section.answered === 0) assert.equal(section.auScore, null);
      }
    }
  });

  it('is a different scale from the strand score, so the two may differ', () => {
    const survey = auSurvey(bank, regular('sme'));
    const differing = survey.sections.filter((s) => s.auScore !== s.toolScore);
    assert.ok(differing.length > 0, 'all-"regular" gives 67 on the tool scale and 50 on the AU scale');
  });

  it('the view says why the scores differ, and that the values are calculated', () => {
    const html = auSurveyMarkup(auSurvey(bank, regular('sme')), bank.auScale);
    assert.match(html, /calculated differently/);
    assert.match(html, /calculated from the questions you answered here/);
    assert.match(html, /Original AU survey/);
    assert.match(html, /Not asked on your route/);
    assert.ok(!/Your answers in the original/.test(html));
    assert.match(html, /<details class="au-survey"/);
    assert.ok(!/<details[^>]* open/.test(html), 'collapsed by default');
  });

  it('is exact on halves: a mean of 2.3 is 32.5 and rounds up, which doubles cannot promise', () => {
    // With estimates to one decimal, exact halves are common. (2.3 - 1) * 25 is 32.49999999999999 in doubles.
    assert.equal(auScoreOf([2.3, 2.3, 2.3, 2.3, 2.3]), 33);
    assert.equal(auScoreOf([1.9, 1.9, 1.9, 1.9, 1.9]), 23);
    assert.equal(auScoreOf([3.7, 3.7, 3.7, 3.7, 3.7]), 68);
    assert.equal(auScoreOf([1.02]), 1);
  });
});

describe('estimates fill the statements a route did not ask', () => {
  const NEED_ESTIMATES = SEATS.map((seat) => seat.id);

  it('every statement then has a value from 1.0 to 5.0, on every typical route', () => {
    for (const seat of NEED_ESTIMATES) {
      const vector = auVectorWithEstimates(bank, regular(seat), estimates);
      assert.deepEqual(Object.keys(vector), bank.auItems.map((i) => i.id));
      for (const [id, entry] of Object.entries(vector)) {
        assert.ok(entry.value >= 1 && entry.value <= 5, `${seat} ${id}: ${entry.value}`);
        assert.ok(entry.source === 'answered' || entry.source === 'estimated', `${seat} ${id}`);
      }
    }
  });

  it('never changes an answered value, and an estimate is only used where nothing was answered', () => {
    for (const seat of NEED_ESTIMATES) {
      for (const pick of [() => 'regular', () => 'none', () => 'embedded', (s) => (s.options.some((o) => o.id === 'unsure') ? 'unsure' : 'regular')]) {
        const state = walk(seat, 'regional', pick);
        const answered = auVector(bank, state);
        const filled = auVectorWithEstimates(bank, state, estimates);
        for (const item of bank.auItems) {
          if (answered[item.id] !== null) assert.deepEqual(filled[item.id], { value: answered[item.id], source: 'answered' }, `${seat} ${item.id}`);
          else assert.equal(filled[item.id].source, 'estimated', `${seat} ${item.id}`);
        }
      }
    }
  });

  it('estimates follow the respondent: more maturity answered, higher estimate', () => {
    const low = auVectorWithEstimates(bank, walk('researcher', 'regional', () => 'none'), estimates);
    const high = auVectorWithEstimates(bank, walk('researcher', 'regional', () => 'embedded'), estimates);
    let compared = 0;
    for (const item of bank.auItems) {
      if (low[item.id].source !== 'estimated') continue;
      assert.ok(high[item.id].value > low[item.id].value, item.id);
      compared += 1;
    }
    assert.ok(compared > 5);
  });

  const dimensionOf = (id) => bank.auItems.find((i) => i.id === id).strand;
  const answeredIn = (vector, strand) => bank.auItems.filter((i) => i.strand === strand && vector[i.id].source === 'answered');

  it('with 2 or more answered in a dimension, a missing statement there gets the respondent\'s own mean of them', () => {
    let checked = 0;
    for (const seat of NEED_ESTIMATES) {
      for (const pick of [() => 'regular', () => 'none', () => 'embedded', (s) => (s.id.length % 2 ? 'embedded' : 'ad-hoc')]) {
        const vector = auVectorWithEstimates(bank, walk(seat, 'regional', (s) => (s.options.some((o) => o.id === pick(s)) ? pick(s) : s.options[0].id)), estimates);
        for (const item of bank.auItems) {
          if (vector[item.id].source !== 'estimated') continue;
          const given = answeredIn(vector, item.strand);
          if (given.length < 2) continue;
          const sum = given.reduce((n, g) => n + Math.round(vector[g.id].value * 100), 0);
          assert.equal(Math.round(vector[item.id].value * 100), Math.floor((2 * sum + given.length) / (2 * given.length)), `${seat} ${item.id}`);
          checked += 1;
        }
      }
    }
    assert.ok(checked > 100);
  });

  it('three answers of 1 give estimates of exactly 1 (and all 5s exactly 5), whatever the table says', () => {
    const poisoned = structuredClone(estimates);
    for (const row of Object.values(poisoned.table)) for (const cell of Object.values(row)) { cell.dim = [2500, 0]; cell.all = [2500, 0]; cell.none = 2500; }
    for (const [pick, want] of [['none', 1], ['embedded', 5]]) {
      const state = walk('researcher', 'regional', () => pick);
      for (const table of [estimates, poisoned]) {
        const vector = auVectorWithEstimates(bank, state, table);
        let exact = 0;
        for (const item of bank.auItems) {
          if (vector[item.id].source !== 'estimated' || answeredIn(vector, item.strand).length < 2) continue;
          assert.equal(vector[item.id].value, want, item.id);
          exact += 1;
        }
        assert.ok(exact >= 5, 'dimensions with 2 or more answers exist on this route');
      }
    }
  });

  it('only with 0 or 1 answered in the dimension does the table matter', () => {
    const poisoned = structuredClone(estimates);
    for (const row of Object.values(poisoned.table)) for (const cell of Object.values(row)) { cell.dim = [5000, 0]; cell.all = [5000, 0]; cell.none = 5000; }
    for (const seat of NEED_ESTIMATES) {
      const state = regular(seat);
      const a = auVectorWithEstimates(bank, state, estimates);
      const b = auVectorWithEstimates(bank, state, poisoned);
      for (const item of bank.auItems) {
        if (a[item.id].source !== 'estimated') continue;
        const many = answeredIn(a, item.strand).length >= 2;
        if (many) assert.equal(a[item.id].value, b[item.id].value, `${seat} ${item.id}`);
        else assert.equal(b[item.id].value, 5, `${seat} ${item.id}: the table decides`);
      }
    }
  });

  it('without a table, or with a table made for another bank version, nothing is estimated', () => {
    const state = regular('researcher');
    for (const table of [null, undefined, { ...estimates, bankVersion: 'other' }, {}]) {
      const vector = auVectorWithEstimates(bank, state, table);
      for (const item of bank.auItems) assert.equal(vector[item.id].source, vector[item.id].value === null ? null : 'answered');
    }
  });

  it('the view counts answered and estimated per dimension, and every dimension then has a score', () => {
    for (const seat of NEED_ESTIMATES) {
      const survey = auSurvey(bank, regular(seat), estimates);
      assert.equal(survey.answered + survey.estimated, 30);
      for (const section of survey.sections) {
        assert.equal(section.answered + section.estimated, 5);
        assert.equal(section.auScore, auScoreOf(section.items.map((i) => i.value)));
        assert.notEqual(section.auScore, null);
        for (const item of section.items) assert.equal(item.source === 'estimated', item.source !== 'answered');
      }
    }
    // The research desk answers one heritage statement on a typical route: four are estimated.
    const heritage = auSurvey(bank, regular('researcher'), estimates).sections.find((s) => s.id === 'heritage');
    assert.equal(heritage.answered, 1);
    assert.equal(heritage.estimated, 4);
  });

  it('the strand score, stage, facts and route do not depend on the table at all', () => {
    const state = regular('researcher');
    const before = JSON.stringify(auSurvey(bank, state).sections.map((s) => s.toolScore));
    const after = JSON.stringify(auSurvey(bank, state, estimates).sections.map((s) => s.toolScore));
    assert.equal(after, before);
    const poisoned = structuredClone(estimates);
    for (const row of Object.values(poisoned.table)) for (const cell of Object.values(row)) { cell.dim = [5000, 0]; cell.all = [5000, 0]; cell.none = 5000; }
    assert.equal(JSON.stringify(auSurvey(bank, state, poisoned).sections.map((s) => s.toolScore)), before);
  });

  it('the view marks estimates, explains them in one line and says what each score rests on', () => {
    const survey = auSurvey(bank, regular('researcher'), estimates);
    const html = auSurveyMarkup(survey, bank.auScale);
    assert.match(html, /is-estimated/);
    assert.match(html, /class="au-tag">estimated<\/em>/);
    assert.match(html, /Estimated: from your other answers, or with machine learning from plausible scenarios/);
    // Our own wording says nothing about simulated profiles or real data (Martin's statement texts are not ours: one says "real-world").
    const ours = html.replace(/<span class="au-text">.*?<\/span>/g, '');
    assert.ok(!/simulated|real respondents|real.world|1000/i.test(ours), 'no mention of simulated profiles or real data');
    assert.match(html, /Answered: the value comes from your route/);
    assert.match(html, /rests on 1 answered and 4 estimated of 5 statements/);
    assert.match(html, /rests on 3 answered and 2 estimated of 5 statements/);
    assert.match(html, /, estimated"/, 'the dots say it to a screen reader too');
    assert.match(html, /calculated differently/);
    assert.match(html, /<details class="au-survey"/);
    assert.ok(!/<details[^>]* open/.test(html), 'collapsed by default');
    // Without estimates the page carries no mention of them.
    const plain = auSurveyMarkup(auSurvey(bank, regular('researcher')), bank.auScale);
    assert.ok(!/simulated profiles|au-tag|is-estimated/.test(plain));
  });

  it('the one-row CSV keeps answers and estimates in separate columns and lists which ones were estimated', () => {
    const state = regular('researcher');
    const plain = exportRow(bank, state);
    const filled = exportRow(bank, state, bank.stops, estimates);
    assert.deepEqual(filled.headers, plain.headers);
    assert.equal(filled.headers.indexOf('estimated_statements'), 39);
    const vector = auVectorWithEstimates(bank, state, estimates);
    const cols = Object.fromEntries(filled.headers.map((h, i) => [h, filled.values[i]]));
    const estimated = bank.auItems.filter((i) => vector[i.id].source === 'estimated').map((i) => i.id);
    assert.ok(estimated.length > 5);
    assert.equal(cols.estimated_statements, estimated.join(';'));
    for (const item of bank.auItems) {
      const source = vector[item.id].source;
      assert.equal(cols[item.id], source === 'answered' ? vector[item.id].value : '', `${item.id} holds an answer only`);
      assert.equal(cols[`${item.id}_estimate`], source === 'estimated' ? vector[item.id].value : '', `${item.id}_estimate holds the estimate`);
      assert.ok(!(cols[item.id] !== '' && cols[`${item.id}_estimate`] !== ''), `${item.id} is never filled twice`);
    }
    // Without a table: blanks as before, and an empty list.
    const plainCols = Object.fromEntries(plain.headers.map((h, i) => [h, plain.values[i]]));
    assert.equal(plainCols.estimated_statements, '');
    for (const id of estimated) {
      assert.equal(plainCols[id], '');
      assert.equal(plainCols[`${id}_estimate`], '');
    }
    // The strand scores are the same either way.
    for (const stop of bank.stops) assert.equal(cols[`score_${stop}`], plainCols[`score_${stop}`]);
  });

  it('on a few routes a filled statement cell means answered and a filled estimate cell means estimated', () => {
    for (const seat of SEATS.map((s) => s.id)) {
      for (const pick of [() => 'regular', () => 'none', () => 'embedded', (s) => (s.options.some((o) => o.id === 'unsure') ? 'unsure' : 'regular')]) {
        const state = walk(seat, 'regional', pick);
        const vector = auVectorWithEstimates(bank, state, estimates);
        const { headers, values } = exportRow(bank, state, bank.stops, estimates);
        const cols = Object.fromEntries(headers.map((h, i) => [h, values[i]]));
        const listed = cols.estimated_statements === '' ? [] : cols.estimated_statements.split(';');
        assert.deepEqual(listed, bank.auItems.filter((i) => vector[i.id].source === 'estimated').map((i) => i.id), `${seat} list`);
        for (const item of bank.auItems) {
          const source = vector[item.id].source;
          assert.equal(cols[item.id] !== '', source === 'answered', `${seat} ${item.id} answer cell`);
          assert.equal(cols[`${item.id}_estimate`] !== '', source === 'estimated', `${seat} ${item.id} estimate cell`);
        }
      }
    }
  });

  it('the AU view CSV carries the estimates with source "estimated"', () => {
    const csv = auSurveyCSV(auSurvey(bank, regular('researcher'), estimates));
    const rows = csv.trim().split('\r\n').slice(1);
    assert.equal(rows.length, 30);
    assert.ok(rows.some((r) => r.endsWith(',estimated')));
    assert.ok(rows.some((r) => r.endsWith(',answered')));
    assert.ok(!rows.some((r) => r.endsWith(',')), 'no statement is left blank');
  });
});

describe('CSV: header, quoting and Excel', () => {
  it('the one-row download has role, impact, scope, the 30 statement ids, the six scores, estimated_statements and the 30 estimate columns', () => {
    const { headers, values } = exportRow(bank, regular());
    assert.equal(headers.length, 70);
    assert.equal(values.length, 70);
    assert.deepEqual(headers.slice(0, 3), ['role', 'impact', 'scope']);
    assert.deepEqual(headers.slice(3, 33), bank.auItems.map((i) => i.id));
    assert.deepEqual(headers.slice(33, 39), bank.stops.map((s) => `score_${s}`));
    assert.equal(headers[39], 'estimated_statements');
    assert.deepEqual(headers.slice(40), bank.auItems.map((i) => `${i.id}_estimate`));
    assert.equal(headers[40], 'learning-1_estimate');
    const lines = toCSV({ headers, values }).split('\r\n');
    assert.equal(lines[0], headers.join(','));
    assert.equal(lines.length, 3, 'header, one row, trailing line break');
  });

  it('the one-row CSV parses back to exactly the cells exportRow made, and the BOM is unchanged', () => {
    assert.equal(CSV_BOM, '﻿');
    for (const estimates2 of [null, estimates]) {
      const { headers, values } = exportRow(bank, regular('policymaker'), bank.stops, estimates2);
      const rows = parseCSV(CSV_BOM + toCSV({ headers, values }));
      assert.deepEqual(rows[0], headers);
      assert.deepEqual(rows[1], values.map(String));
      assert.equal(rows.length, 2, 'one data row');
    }
  });

  it('the BOM is the UTF-8 byte order mark Excel needs, and the CSV after it is untouched', () => {
    assert.equal(CSV_BOM, '﻿');
    const bytes = new TextEncoder().encode(CSV_BOM + 'a,b\r\n');
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  });

  it('quotes commas, quotes and line breaks (RFC 4180)', () => {
    const csv = toCSVTable(['a', 'b'], [['x, y', 'say "hi"'], ['line\nbreak', 'plain']]);
    assert.equal(csv, 'a,b\r\n"x, y","say ""hi"""\r\n"line\nbreak",plain\r\n');
  });

  it('the AU view CSV has one row per statement with the full text quoted, and blanks when not asked', () => {
    const survey = auSurvey(bank, regular('researcher'));
    const csv = auSurveyCSV(survey);
    const lines = csv.trim().split('\r\n');
    assert.equal(lines[0], 'dimension,statement_id,statement,value,label,source');
    // Statements contain commas: they must be quoted, so a naive split is not used for the count.
    const commaStatement = bank.auItems.find((i) => i.text.includes(','));
    assert.ok(csv.includes(`"${commaStatement.text.replace(/"/g, '""')}"`), 'statement with a comma is quoted');
    assert.equal(csv.split('\r\n').length, 32, '30 statements + header + trailing line break');
    const unasked = survey.sections.flatMap((s) => s.items).filter((i) => i.value === null);
    assert.ok(unasked.length > 0);
    for (const item of unasked) assert.ok(csv.includes(`,${item.id},`) && new RegExp(`,${item.id},"?[^\\r\\n]*,,,\\r?\\n?`).test(csv), item.id);
  });
});
