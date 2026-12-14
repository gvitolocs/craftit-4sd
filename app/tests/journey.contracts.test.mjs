/**
 * Journey contracts: the question bank (data/journey.json) and the adaptive
 * router (js/pathfinder.js) agree with docs/design/ADAPTIVE-ASSESSMENT.md.
 * If the doc and the code disagree, the code and these tests win.
 *
 * Randomised walks use a fixed seed, so a failure reproduces exactly.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  RESULTS,
  createJourney,
  getSituation,
  answer,
  replay,
  undo,
  isComplete,
  nextScenarioId,
  followupFor,
  scores,
  facts,
  auVector,
  exportRow,
  toCSV,
  profile,
  scenario,
  optionIds,
} from '../js/pathfinder.js';
import { LABELS } from '../js/journey/rail.js';
import { captionText, kickerText } from '../js/journey/panel.js';
import { seatLabel } from '../js/journey/report.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const bank = JSON.parse(readFileSync(path.join(here, '../data/journey.json'), 'utf8'));
const strands = JSON.parse(readFileSync(path.join(here, '../data/strands.json'), 'utf8'));

const DESKS = Object.keys(bank.desks);
const SEATS = scenario(bank, 'seat').options;
const SCOPES = scenario(bank, 'scope').options.map((o) => o.id);
const SYSTEM = ['support', 'policy', 'research'];
const slotOf = (id) => bank.slots.findIndex((s) => s.ask.includes(id));
const seatFor = (desk) => SEATS.find((o) => o.desk === desk).id;

/** The declared length table (also in docs/design/ADAPTIVE-ASSESSMENT.md). */
const LENGTHS = {
  make: { min: 14, typical: 14, max: 16 },
  business: { min: 14, typical: 14, max: 16 },
  learn: { min: 14, typical: 14, max: 16 },
  support: { min: 14, typical: 14, max: 16 },
  policy: { min: 14, typical: 14, max: 16 },
  research: { min: 14, typical: 14, max: 16 },
};

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Walk to the results; `choose(situation)` returns an option id. */
function walk(seat, scope, choose) {
  let s = createJourney(bank);
  s = answer(bank, s, seat);
  s = answer(bank, s, scope);
  for (let guard = 0; guard < 40 && !isComplete(s); guard++) s = answer(bank, s, choose(getSituation(bank, s)));
  assert.ok(isComplete(s), 'the walk reaches the results');
  return s;
}

/** The typical path: regional scope, every answer at strength 2 ("regular"): no follow-up fires. */
const typical = (seat) => walk(seat, 'regional', () => 'regular');

/** Many seeded random walks over every seat, scope and option (soft ones included). */
function randomWalks(n = 400, seed = 7) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const seat = SEATS[Math.floor(r() * SEATS.length)].id;
    const scope = SCOPES[Math.floor(r() * SCOPES.length)];
    out.push(walk(seat, scope, (sit) => sit.options[Math.floor(r() * sit.options.length)].id));
  }
  return out;
}
const WALKS = randomWalks(1200);

describe('the route', () => {
  it('Q1 is the seat and Q2 the scope, both unscored context', () => {
    const s0 = createJourney(bank);
    assert.equal(s0.current, 'seat');
    const s1 = answer(bank, s0, 'craftsperson');
    assert.equal(s1.current, 'scope');
    for (const id of ['seat', 'scope']) assert.equal(scenario(bank, id).kind, 'context');
    const s2 = answer(bank, s1, 'local');
    assert.ok(s2.history.every((h) => !h.scored), 'context answers are never scored');
  });

  it('every seat maps to a desk and an impact level; "several" is the support desk with impact both', () => {
    for (const o of SEATS) {
      assert.ok(DESKS.includes(o.desk), `${o.id} -> ${o.desk}`);
      assert.ok(['participant', 'system', 'both'].includes(o.impact));
    }
    const several = SEATS.find((o) => o.id === 'several');
    assert.deepEqual([several.desk, several.impact], ['support', 'both']);
    const p = profile(bank, answer(bank, answer(bank, createJourney(bank), 'policymaker'), 'national'));
    assert.deepEqual([p.desk, p.impact, p.role, p.scope], ['policy', 'system', 'policymaker', 'national']);
  });

  it('exactly one question per slot, on every path', () => {
    for (const s of WALKS) {
      const perSlot = new Map();
      for (const h of s.history) {
        const i = slotOf(h.scenarioId);
        if (i >= 0) perSlot.set(i, (perSlot.get(i) || 0) + 1);
      }
      assert.equal(perSlot.size, bank.slots.length, 'every slot asks a question');
      for (const n of perSlot.values()) assert.equal(n, 1, 'never two questions from one slot');
    }
  });

  it('never two versions of one fact (covers), and the never-asked-together pairs hold', () => {
    for (const s of WALKS) {
      const seen = new Set();
      for (const h of s.history) {
        for (const t of scenario(bank, h.scenarioId).covers || []) {
          assert.ok(!seen.has(t), `topic ${t} covered twice`);
          seen.add(t);
        }
      }
    }
    // The versions of one slot share its topic, so they are alternatives.
    for (const slot of bank.slots) {
      for (const id of slot.ask) assert.ok(scenario(bank, id).covers.includes(slot.id), `${id} covers ${slot.id}`);
    }
  });

  it('never back-tracks: slot positions only increase, follow-ups sit right after their trigger', () => {
    for (const s of WALKS) {
      let last = -1;
      s.history.forEach((h, i) => {
        const pos = slotOf(h.scenarioId);
        if (pos >= 0) {
          assert.ok(pos > last, `${h.scenarioId} after slot ${last}`);
          last = pos;
        } else {
          const rule = bank.followupRules.find((r) => r.ask === h.scenarioId);
          assert.ok(rule, `${h.scenarioId} is a declared follow-up`);
          assert.equal(scenario(bank, s.history[i - 1].scenarioId).slot, rule.after, 'right after its trigger');
        }
      });
    }
  });

  it('at most two follow-ups per journey', () => {
    let fired = 0;
    for (const s of WALKS) {
      const n = s.history.filter((h) => h.kind === 'followup').length;
      assert.ok(n <= bank.maxFollowups);
      fired += n;
    }
    assert.ok(fired > 0, 'follow-ups do fire on some paths');
    assert.equal(bank.maxFollowups, 2);
  });

  it('every desk reaches the results and asks at least one scored question per strand', () => {
    for (const desk of DESKS) {
      const s = typical(seatFor(desk));
      assert.equal(s.current, RESULTS);
      for (const st of bank.stops) assert.ok(s.history.some((h) => h.strand === st && h.scored), `${desk}: ${st}`);
    }
    for (const s of WALKS) {
      for (const st of bank.stops) {
        assert.ok(s.history.some((h) => h.strand === st && scenario(bank, h.scenarioId).kind !== 'context'), st);
      }
    }
  });

  it('each desk hears its own version where one exists, the common question otherwise', () => {
    for (const desk of DESKS) {
      const s = typical(seatFor(desk));
      for (const slot of bank.slots.slice(2)) {
        const asked = s.history.find((h) => slot.ask.includes(h.scenarioId)).scenarioId;
        const own = slot.ask.find((id) => (scenario(bank, id).desks || []).includes(desk));
        assert.equal(asked, own || slot.ask[slot.ask.length - 1], `${desk} at ${slot.id}`);
      }
    }
  });

  it('path lengths per desk match the declared table (14 to 16)', () => {
    const seen = Object.fromEntries(DESKS.map((d) => [d, []]));
    for (const s of WALKS) seen[profile(bank, s).desk].push(s.history.length);
    for (const desk of DESKS) {
      // Extremes: the strongest and the weakest answers, cross-border, so every rule can fire.
      seen[desk].push(walk(seatFor(desk), 'cross-border', () => 'embedded').history.length);
      seen[desk].push(walk(seatFor(desk), 'cross-border', (sit) => (sit.options.some((o) => o.id === 'none') ? 'none' : sit.options[0].id)).history.length);
      const got = { min: Math.min(...seen[desk]), typical: typical(seatFor(desk)).history.length, max: Math.max(...seen[desk]) };
      assert.deepEqual(got, LENGTHS[desk], desk);
      assert.ok(got.min >= 14 && got.max <= 18, `${desk} within 14-18`);
    }
  });
});

describe('follow-ups', () => {
  const at = (seat, scope, pick) => walk(seat, scope, pick);

  it('a strong answer asks for proof; a weak one from a system desk asks who could move it', () => {
    const strong = at('craftsperson', 'local', () => 'embedded');
    assert.deepEqual(strong.history.filter((h) => h.kind === 'followup').map((h) => h.scenarioId), ['learning.proof', 'business.proof']);
    const weak = at('cluster-manager', 'local', (sit) => (sit.options.some((o) => o.id === 'none') ? 'none' : sit.options[0].id));
    assert.deepEqual(weak.history.filter((h) => h.kind === 'followup').map((h) => h.scenarioId), ['business.mover', 'legislation.mover']);
    const weakMaker = at('craftsperson', 'local', (sit) => (sit.options.some((o) => o.id === 'none') ? 'none' : sit.options[0].id));
    assert.equal(weakMaker.history.filter((h) => h.kind === 'followup').length, 0, 'participant desks get no "who could move it"');
  });

  it('cross-border scope plus the digital stop asks the data-sharing question', () => {
    const s = at('sme', 'cross-border', () => 'regular');
    const i = s.history.findIndex((h) => h.scenarioId === 'digital.datashare');
    assert.ok(i > 0);
    assert.equal(scenario(bank, s.history[i - 1].scenarioId).slot, 'digital.b');
    assert.ok(!at('sme', 'national', () => 'regular').history.some((h) => h.scenarioId === 'digital.datashare'));
  });

  it('follow-ups fire exactly when their rule says so (rules restated here, independently)', () => {
    for (const s of WALKS) {
      const prof = profile(bank, s);
      let used = 0;
      s.history.forEach((h, i) => {
        if (h.kind === 'followup') used += 1;
        const next = s.history[i + 1];
        const sc = scenario(bank, h.scenarioId);
        const expected = used < 2 && bank.followupRules.find((r) => {
          if (r.after !== sc.slot) return false;
          if (s.history.some((x) => x.scenarioId === r.ask)) {
            const at2 = s.history.findIndex((x) => x.scenarioId === r.ask);
            if (at2 <= i) return false;
          }
          if ((r.minStrength !== undefined || r.maxStrength !== undefined) && !h.scored) return false;
          if (r.minStrength !== undefined && h.strength < r.minStrength) return false;
          if (r.maxStrength !== undefined && h.strength > r.maxStrength) return false;
          if (r.desks && !r.desks.includes(prof.desk)) return false;
          if (r.when && !r.when.answer.scope.includes(prof.scope)) return false;
          return true;
        });
        if (expected) assert.equal(next && next.scenarioId, expected.ask, `${h.scenarioId} -> ${expected.ask}`);
        else if (next) assert.notEqual(scenario(bank, next.scenarioId).kind, 'followup', `no follow-up after ${h.scenarioId}`);
      });
    }
  });

  it('a soft answer never triggers a strength rule', () => {
    const s = walk('policymaker', 'local', () => 'unsure');
    assert.equal(s.history.filter((h) => h.kind === 'followup').length, 0);
    assert.equal(followupFor(bank, { ...s, history: s.history.slice(0, 4) }), null);
  });
});

describe('deferral', () => {
  it('"I would have to ask ..." closes the deferred desk’s versions for the rest of the path', () => {
    let s = answer(bank, answer(bank, createJourney(bank), 'policymaker'), 'regional');
    s = answer(bank, s, 'regular'); // learning.share (policy has no version here)
    assert.equal(s.current, 'learning.upskill.policy');
    s = answer(bank, s, 'ask-policy');
    assert.ok(profile(bank, s).defers.has('policy'));
    while (!isComplete(s)) s = answer(bank, s, 'regular');
    const later = s.history.slice(4).map((h) => h.scenarioId);
    assert.ok(later.includes('business.circular'), 'the common question replaces the policy version');
    for (const id of later) assert.ok(!(scenario(bank, id).desks || []).includes('policy'), `${id} is not a policy version`);
    // Without the deferral the same respondent hears the policy versions.
    assert.ok(typical('policymaker').history.some((h) => h.scenarioId === 'business.circular.policy'));
  });

  it('deferral options are soft (never scored) and name a real desk', () => {
    for (const sc of bank.scenarios) {
      for (const o of sc.options.filter((x) => x.defersTo)) {
        assert.ok(o.soft, `${sc.id}/${o.id} is soft`);
        assert.ok(DESKS.includes(o.defersTo));
      }
    }
  });
});

describe('replay and undo', () => {
  it('replaying the saved option ids gives the same state', () => {
    for (const s of WALKS.slice(0, 300)) assert.deepEqual(replay(bank, optionIds(s)), s);
  });

  it('undo equals the replayed prefix, and back then forward is stable', () => {
    for (const s of WALKS.slice(0, 200)) {
      const ids = optionIds(s);
      const back = undo(bank, s);
      assert.deepEqual(back, replay(bank, ids.slice(0, -1)));
      assert.deepEqual(answer(bank, back, ids[ids.length - 1]), s);
    }
  });

  it('a stale saved id stops the replay at the last valid step', () => {
    const s = replay(bank, ['craftsperson', 'local', 'regular', 'no-such-option', 'regular']);
    assert.equal(s.history.length, 3);
    assert.equal(s.current, nextScenarioId(bank, s));
  });
});

describe('scoring', () => {
  it('score = round(mean(strength / 3) x 100) per strand; soft, context and unanswered are excluded', () => {
    const s = typical('craftsperson');
    for (const st of bank.stops) assert.equal(scores(bank, s)[st], 67);
    const top = walk('craftsperson', 'local', () => 'embedded');
    for (const st of bank.stops) assert.equal(scores(bank, top)[st], 100);
    // learning: 3 + 1 -> mean(1, 1/3) = 0.667 -> 67; then a soft answer changes nothing.
    let m = answer(bank, answer(bank, createJourney(bank), 'sme'), 'local');
    m = answer(bank, m, 'embedded');
    m = answer(bank, m, 'ad-hoc');
    assert.equal(scores(bank, m).learning, 67);
    assert.equal(scores(bank, m).business, null, 'unanswered strand is not assessed');
  });

  it('the soft option is never scored, and an all-soft journey is "not assessed" everywhere', () => {
    for (const s of WALKS) for (const h of s.history.filter((x) => x.soft)) assert.equal(h.scored, false);
    const s = walk('researcher', 'national', () => 'unsure');
    for (const st of bank.stops) assert.equal(scores(bank, s)[st], null);
  });

  it('every scored question has four rungs 0..3 and exactly one "not sure" soft option', () => {
    for (const sc of bank.scenarios.filter((x) => x.kind !== 'context')) {
      const scored = sc.options.filter((o) => !o.soft);
      assert.deepEqual(scored.map((o) => o.strength), [0, 1, 2, 3], sc.id);
      assert.equal(sc.options.filter((o) => o.id === 'unsure' && o.soft).length, 1, sc.id);
      for (const o of scored) assert.ok(o.fact && o.fact.length > 10, `${sc.id}/${o.id} has a fact`);
    }
  });

  it('weights are declared, equal by default', () => {
    assert.equal(bank.weights.default, 1);
    assert.deepEqual(bank.weights.scenarios, {});
  });

  it('facts: the respondent’s scored answers, in their words, per strand', () => {
    const s = typical('craftsperson');
    const f = facts(bank, s);
    for (const st of bank.stops) assert.equal(f[st].length, 2);
    assert.equal(f.learning[0].text, 'I bring my samples and recipe to a maker group.');
  });

  /** One answer, printed the way the report prints it: the fact of a scored one, the label of a soft one after its topic. */
  const noteOf = (sc, o) =>
    facts(bank, {
      version: bank.version,
      current: RESULTS,
      history: [
        {
          scenarioId: sc.id,
          optionId: o.id,
          strand: sc.strand,
          kind: sc.kind,
          strength: o.strength ?? null,
          soft: !!o.soft,
          scored: !o.soft && sc.kind !== 'context',
          label: o.label,
          fact: o.fact ?? null,
          flags: o.flags || [],
        },
      ],
    })[sc.strand][0].text;

  it('a line after the topic word keeps every capital that is not there to start the sentence', () => {
    const begins = bank.scenarios
      .filter((sc) => sc.strand)
      .flatMap((sc) => sc.options.filter((o) => /^I\b/.test(o.soft ? o.label : o.fact || '')).map((o) => [sc, o]));
    assert.ok(begins.length > 20, `${begins.length} answers begin with the pronoun I: the bank is the test`);
    for (const [sc, o] of begins) {
      const as = o.soft ? `${sc.topic}: ${o.label}` : o.fact;
      assert.equal(noteOf(sc, o), as, `${sc.id}/${o.id}: the report prints the words as the button had them`);
    }
    // An ordinary sentence does go down after the topic word.
    const sc = scenario(bank, 'business.collab');
    assert.equal(noteOf(sc, sc.options.find((o) => o.id === 'unsure')), `${sc.topic}: not sure`);
  });
});

describe('the card kicker', () => {
  const shortLabel = (seatId) => bank.desks[SEATS.find((o) => o.id === seatId).desk].label.split(':')[0];

  it('names the stop once when the stop and the desk are the same word', () => {
    assert.equal(kickerText('Business', 'Business'), 'Business');
    assert.equal(kickerText('Learning', 'Learning'), 'Learning');
    assert.equal(kickerText('Regulation', 'Making'), 'Regulation · Making');
    assert.equal(kickerText('Ethics', 'A closer look'), 'Ethics · A closer look');
    for (const seat of SEATS) {
      for (let i = 0; i < LABELS.length; i++) {
        const kicker = kickerText(LABELS[i], shortLabel(seat.id));
        assert.ok(!/(\w+) · \1\b/i.test(kicker), `${seat.id} on stop ${i}: ${kicker}`);
      }
    }
  });
});

describe('the caption over a stop', () => {
  it('keeps the count and the stop name apart in copied text', () => {
    assert.equal(captionText(0, 'Learning').replace(/<[^>]+>/g, ''), '01 / 06 Learning');
    assert.equal(captionText(5, 'Ethics').replace(/<[^>]+>/g, ''), '06 / 06 Ethics');
    for (let i = 0; i < LABELS.length; i++) {
      const text = captionText(i, LABELS[i]).replace(/<[^>]+>/g, '');
      assert.match(text, /^0[1-6] \/ 06 [A-Z]/, text);
      assert.ok(!/\s\s/.test(text), `${text}: one space, no more`);
    }
  });
});

describe('the report opening line', () => {
  it('names the seat the visitor chose, as the seat chooser labels it', () => {
    for (const seat of SEATS) {
      for (const scope of SCOPES) {
        const named = seatLabel(bank, profile(bank, replay(bank, [seat.id, scope])));
        assert.equal(named, seat.label, `${seat.id} · ${scope}: the report says "${named}", the chooser says "${seat.label}"`);
      }
    }
    // Four desks cover several seats, so the desk's short word could not say which seat was chosen.
    for (const [desk, entry] of Object.entries(bank.desks)) {
      const onDesk = SEATS.filter((seat) => seat.desk === desk);
      if (onDesk.length < 2) continue;
      const short = entry.label.split(':')[0];
      assert.notEqual(seatLabel(bank, profile(bank, replay(bank, [onDesk[0].id, 'regional']))), short, `${desk}: the seat, not the desk`);
    }
  });
});

describe('AU survey continuity', () => {
  const RUNG_TO_AU = { 0: [1], 1: [2], 2: [3, 4], 3: [5] };

  it('auItems are Martin’s 30 statements, 5 per strand, in order', () => {
    assert.equal(bank.auItems.length, 30);
    const order = strands.map((s) => s.id);
    assert.deepEqual([...new Set(bank.auItems.map((a) => a.strand))], order);
    for (const id of order) {
      assert.deepEqual(bank.auItems.filter((a) => a.strand === id).map((a) => a.id), [1, 2, 3, 4, 5].map((n) => `${id}-${n}`));
    }
  });

  it('every scored option has an au mapping to statements of its own strand, on the declared rung scale', () => {
    const ids = new Set(bank.auItems.map((a) => a.id));
    for (const sc of bank.scenarios.filter((x) => x.kind !== 'context')) {
      for (const o of sc.options.filter((x) => !x.soft)) {
        const entries = Object.entries(o.au || {});
        assert.ok(entries.length > 0, `${sc.id}/${o.id} has au`);
        for (const [stmt, v] of entries) {
          assert.ok(ids.has(stmt), stmt);
          assert.ok(stmt.startsWith(`${sc.strand}-`), `${sc.id}: ${stmt} is in its strand`);
          assert.ok(RUNG_TO_AU[o.strength].includes(v), `${sc.id}/${o.id}: rung ${o.strength} -> ${v}`);
        }
      }
      for (const o of sc.options.filter((x) => x.soft)) assert.equal(o.au, undefined, `${sc.id}/${o.id}: soft has no au`);
    }
  });

  it('auVector covers all 30 statements across the union of the desks’ typical paths', () => {
    const covered = new Set();
    for (const desk of DESKS) {
      const v = auVector(bank, typical(seatFor(desk)));
      for (const [k, x] of Object.entries(v)) if (x !== null) covered.add(k);
    }
    assert.equal(covered.size, 30, `missing: ${bank.auItems.map((a) => a.id).filter((id) => !covered.has(id)).join(', ')}`);
  });

  it('auVector averages per statement and leaves uncovered ones blank', () => {
    const s = typical('craftsperson');
    const v = auVector(bank, s);
    assert.deepEqual(Object.keys(v), bank.auItems.map((a) => a.id));
    assert.equal(v['learning-1'], 3); // learning.share.make "regular"
    assert.equal(v['learning-2'], null, 'not asked on this path');
    const soft = auVector(bank, walk('craftsperson', 'local', () => 'unsure'));
    assert.ok(Object.values(soft).every((x) => x === null));
  });

  it('the export row and CSV: role, impact, scope, 30 statements in order, 6 scores, 30 estimate columns', () => {
    const s = typical('regional-agency');
    const row = exportRow(bank, s);
    assert.deepEqual(row.headers.slice(0, 3), ['role', 'impact', 'scope']);
    assert.deepEqual(row.headers.slice(3, 33), bank.auItems.map((a) => a.id));
    assert.deepEqual(row.headers.slice(33, 39), bank.stops.map((id) => `score_${id}`));
    assert.equal(row.headers[39], 'estimated_statements');
    assert.equal(row.headers.length, 70);
    assert.deepEqual(row.headers.slice(40, 70), bank.auItems.map((a) => `${a.id}_estimate`));
    assert.deepEqual(row.values.slice(0, 3), ['regional-agency', 'system', 'regional']);
    const csv = toCSV(row);
    const lines = csv.trim().split('\r\n');
    assert.equal(lines.length, 2);
    assert.equal(lines[1].split(',').length, 70);
    assert.equal(toCSV({ headers: ['a'], values: ['x, "y"'] }), 'a\r\n"x, ""y"""\r\n');
  });
});

describe('wording', () => {
  it('scope fills {area}; no placeholder is ever shown', () => {
    for (const s of WALKS.slice(0, 200)) {
      const ids = optionIds(s);
      for (let i = 0; i < ids.length; i++) {
        const sit = getSituation(bank, replay(bank, ids.slice(0, i)));
        assert.ok(!/\{area\}/.test(sit.prompt + sit.options.map((o) => o.label).join(' ')), sit.id);
      }
    }
    // One question further, because the card the two context answers land on carries no area word of its own.
    const s = replay(bank, ['craftsperson', 'cross-border', 'unsure']);
    assert.match(getSituation(bank, s).prompt, /the countries you work in/);
  });

  it('no label and no fact carries {area}: the report prints an option label as stored', () => {
    for (const sc of bank.scenarios) {
      for (const o of sc.options) {
        assert.ok(!/\{area\}/.test(o.label || ''), `${sc.id}/${o.id}: nextStepMarkup prints this label to the report`);
        assert.ok(!/\{area\}/.test(o.fact || ''), `${sc.id}/${o.id}: the report prints this fact as stored`);
      }
    }
  });

  it('follow-ups say why they are asked', () => {
    for (const sc of bank.scenarios.filter((x) => x.kind === 'followup')) assert.ok(sc.why, sc.id);
  });
});

describe('stage copy limits', () => {
  it('every scene fits the declared copy budget and every seat has a useful sub line', () => {
    for (const sc of bank.scenarios) {
      for (const area of Object.values(bank.areaWords)) assert.ok(sc.prompt.replaceAll('{area}', area).length <= 170, `${sc.id}: rendered prompt <= 170 characters`);
      assert.ok(sc.detail, `${sc.id}: quiet detail line`);
      assert.ok(!/—/.test(sc.prompt + sc.detail), `${sc.id}: no em dash in visible copy`);
      for (const o of sc.options) {
        assert.ok(o.label.length <= 95, `${sc.id}/${o.id}: answer <= 95 characters`);
        assert.ok(!/—|\b(?:somewhat|fully|to a great extent)\b/i.test(o.label), `${sc.id}/${o.id}: story, not a scale label`);
      }
    }
    for (const o of SEATS) assert.ok(o.sub, `${o.id}: seat sub line`);
  });
});

describe('emphasis', () => {
  const GENERIC = new Set(['you', 'your', 'find', 'send', 'offer', 'other', 'do', 'happens', 'can']);

  it('every scenario marks exactly one meaningful term that appears in its prompt', () => {
    for (const sc of bank.scenarios) {
      assert.ok(Array.isArray(sc.emph) && sc.emph.length === 1, `${sc.id}: one emphasis phrase`);
      const phrase = sc.emph[0];
      assert.ok(
        sc.prompt.toLowerCase().includes(phrase.toLowerCase()),
        `${sc.id}: "${phrase}" appears in the prompt`,
      );
      assert.ok(!GENERIC.has(phrase.toLowerCase()), `${sc.id}: "${phrase}" is not a generic word`);
      for (const word of phrase.toLowerCase().split(/\s+/)) {
        assert.ok(!GENERIC.has(word), `${sc.id}: "${word}" is not a pronoun or generic verb`);
      }
    }
  });
});
