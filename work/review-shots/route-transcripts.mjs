/**
 * Route transcripts: for every start (seat × scope) of the assessment, the exact
 * words a visitor on that start sees, question by question and route by route.
 *
 *     node work/review-shots/route-transcripts.mjs      (from the repo root)
 *
 * It writes work/route-review/: starts/<seat>__<scope>.md (48), shared.md,
 * INDEX.md. It changes no app code, no data and no test: everything a visitor
 * sees comes from the app's own modules (js/pathfinder.js for the router, the
 * situation, the facts and the placeholder filling; js/journey/rail.js for the
 * stop labels; js/journey/report.js for the tie note; js/au-survey.js for the
 * survey view). Where a string is assembled in a module that cannot be imported
 * under Node (js/app.js, js/resources.js) or is a constant that its module does
 * not export (js/journey/report.js, js/journey/au-survey-view.js, js/journey/panel.js),
 * the literal is read out of that file's source text and the file says so.
 *
 * Deterministic: no clock, no randomness other than the seeded walks of the
 * second gate, no iteration over anything unordered. The same bytes every run.
 *
 * Two gates, both exit 1 on failure:
 *  1. the route totals the exhaustive Rust check reports (docs/design/VERIFICATION.md
 *     section 2): 2292 (seat, scope, route) combinations, 334 distinct question
 *     sequences, every route 14 to 16 questions long;
 *  2. 200 seeded random walks through the real router (the generator
 *     app/tests/journey.contracts.test.mjs uses): every screen a walk shows
 *     appears word for word in its start's file, and the walk's scenario order is
 *     one of the routes that file lists.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createJourney,
  getSituation,
  answer,
  isComplete,
  profile,
  facts,
  scenario,
  exportRow,
  toCSV,
} from '../../app/js/pathfinder.js';
import { LABELS } from '../../app/js/journey/rail.js';
import { kickerText } from '../../app/js/journey/panel.js';
import { tieNote } from '../../app/js/journey/report.js';
import { SEAT_GROUPS, groupSeatOptions } from '../../app/js/journey/seat-groups.js';
import { LEVEL_WORDS, NOT_SURE, BAND_WORDS, toldWord, stageWord } from '../../app/js/journey/story.js';
import { bandFor, stageFor } from '../../app/js/recommend.js';
import { SIZE_BANDS, sizeDesks } from '../../app/js/size.js';
import { typeLabel } from '../../app/js/resource-card.js';
import { auSurvey, auSurveyCSV } from '../../app/js/au-survey.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const appDir = join(repoRoot, 'app');
const outDir = join(repoRoot, 'work', 'route-review');

const bank = JSON.parse(readFileSync(join(appDir, 'data', 'journey.json'), 'utf8'));
const strands = JSON.parse(readFileSync(join(appDir, 'data', 'strands.json'), 'utf8'));
const resources = JSON.parse(readFileSync(join(appDir, 'data', 'resources.json'), 'utf8'));

/** The gate, from docs/design/VERIFICATION.md section 2. */
const EXPECT = { combinations: 2292, sequences: 334, minLength: 14, maxLength: 16 };
const WALKS = 200;

const SEATS = scenario(bank, bank.seat).options;
const SCOPES = scenario(bank, bank.scope).options.map((o) => o.id);

const src = (rel) => readFileSync(join(appDir, rel), 'utf8');
const appJs = src('js/app.js');
const reportJs = src('js/journey/report.js');
const panelJs = src('js/journey/panel.js');
const auViewJs = src('js/journey/au-survey-view.js');
const shareJs = src('js/journey/share.js');
const resourcesJs = src('js/resources.js');
const indexHtml = src('self-assessment-tool.html');
const resourcesHtml = src('resources.html');

/* ------------------------------------------------------------------ */
/* 1. What the router reads: the state signature                        */
/* ------------------------------------------------------------------ */

/**
 * The option ids a `when` clause names: those answers are read by id, every
 * other answer only by its scored flag and its strength (see docs/design/
 * VERIFICATION.md section 2, "Why merging answers is sound").
 */
const WHEN_IDS = [
  ...new Set([
    ...bank.scenarios.flatMap((sc) => Object.keys(sc.when?.answer || {})),
    ...bank.followupRules.flatMap((rule) => Object.keys(rule.when?.answer || {})),
  ]),
].sort();

const FOLLOWUP_IDS = new Set(bank.followupRules.map((rule) => rule.ask));

function signature(state) {
  const prof = profile(bank, state);
  const answered = state.history.map((h) => h.scenarioId).sort();
  const chosen = new Map(state.history.map((h) => [h.scenarioId, h.optionId]));
  const when = WHEN_IDS.map((id) => `${id}=${chosen.get(id) ?? ''}`).join(',');
  const last = state.history[state.history.length - 1];
  const lastSig = last ? `${last.scenarioId}|${last.scored ? 1 : 0}|${last.strength ?? ''}|${last.kind}` : '';
  return [prof.desk, prof.scope, [...prof.defers].sort().join(','), answered.join(','), when, lastSig].join('#');
}

/* ------------------------------------------------------------------ */
/* 2. Every route of a start                                            */
/* ------------------------------------------------------------------ */

/** The condition of a follow-up rule, as the bank declares it. */
function ruleCondition(rule) {
  const parts = [`after slot ${rule.after}`];
  if (rule.minStrength !== undefined) parts.push(`strength ${rule.minStrength} and above`);
  if (rule.maxStrength !== undefined) parts.push(`strength ${rule.maxStrength} and below`);
  if (rule.desks) parts.push(`desk ${rule.desks.join(' or ')}`);
  for (const [id, allowed] of Object.entries(rule.when?.answer || {})) parts.push(`${id} = ${allowed.join(' or ')}`);
  return parts.join(', ');
}

const RULE_BY_ASK = new Map(bank.followupRules.map((rule) => [rule.ask, rule]));

/** One answer path, as the ordered scenario ids plus the follow-up triggers. */
function describeRoute(history) {
  return history.map((entry, i) => {
    if (entry.kind !== 'followup') return { id: entry.scenarioId, followup: null };
    const trigger = history[i - 1];
    const rule = RULE_BY_ASK.get(entry.scenarioId);
    return {
      id: entry.scenarioId,
      followup: {
        after: trigger.scenarioId,
        strength: trigger.scored ? String(trigger.strength) : 'not scored',
        optionId: trigger.optionId,
        rule: rule ? ruleCondition(rule) : 'no declared rule',
      },
    };
  });
}

/**
 * Walk every answer of every start through the real router. Answers the router
 * cannot tell apart reach the same signature and share one subtree, so every
 * distinct route is found once and the walk finishes.
 */
function enumerateStart(seatId, scopeId) {
  const seen = new Set();
  const routes = new Map();
  const screens = new Map();
  let states = 0;

  const visit = (state) => {
    if (isComplete(state)) {
      const route = describeRoute(state.history);
      const key = route.map((step) => step.id).join('>');
      if (!routes.has(key)) routes.set(key, route);
      return;
    }
    const sig = signature(state);
    if (seen.has(sig)) return;
    seen.add(sig);
    states += 1;

    const sit = getSituation(bank, state);
    const raw = scenario(bank, sit.id);
    if (!screens.has(sit.id)) screens.set(sit.id, renderScreen(state, raw));
    for (const opt of raw.options) visit(answer(bank, state, opt.id));
  };

  let start = createJourney(bank);
  screens.set(bank.seat, renderScreen(start, scenario(bank, bank.seat)));
  start = answer(bank, start, seatId);
  screens.set(bank.scope, renderScreen(start, scenario(bank, bank.scope)));
  start = answer(bank, start, scopeId);
  visit(start);
  return {
    seatId,
    scopeId,
    routes: [...routes.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    screens,
    states,
  };
}

/* ------------------------------------------------------------------ */
/* 3. A screen exactly as the card and the report render it             */
/* ------------------------------------------------------------------ */

const PLACEHOLDER = /\{area\}/g;

/**
 * Fill {area} exactly as js/pathfinder.js `word()` does, and wrap what the placeholder
 * filled in ⟦⟧. Removing the two marks gives back the words the app produces.
 */
function marked(text, scopeId) {
  if (!text) return '';
  const area = (scopeId && bank.areaWords[scopeId]) || bank.areaWords.default;
  return text.split(PLACEHOLDER).join(`⟦${area}⟧`);
}

const strandIndexOf = (id) => strands.findIndex((s) => s.id === id);

/** deskShortLabel + kickerFor, as js/app.js assembles them (app.js cannot be imported). */
function kickerFor(seatId, raw) {
  const index = strandIndexOf(raw.strand);
  if (index < 0) return raw.id === bank.seat ? lit(appJs, 'perspectiveKicker') : lit(appJs, 'networkKicker');
  if (raw.kind === 'followup') return kickerText(LABELS[index], lit(appJs, 'closerLook'));
  const desk = bank.desks[SEATS.find((o) => o.id === seatId).desk];
  return kickerText(LABELS[index], desk.label.split(':')[0]);
}

/** captionFor, as js/app.js assembles it. */
function stageCaption(raw) {
  const index = strandIndexOf(raw.strand);
  if (index < 0) return raw.id === bank.scope ? lit(appJs, 'scopeCaption') : lit(appJs, 'seatCaption');
  return `${String(index + 1).padStart(2, '0')} / 06 ${LABELS[index]}`;
}

/**
 * The "Next step: …" line report.js prints under a fact, by the same rule
 * (report.js nextStepMarkup): the label of the next stronger option of the same
 * scenario, nothing for a soft answer, an unanswered strength or the strongest.
 */
function nextStepLine(raw, strength, soft) {
  if (soft || strength == null || strength >= bank.maxStrength) return null;
  const strengths = raw.options.map((o) => o.strength).filter((v) => typeof v === 'number');
  const next = strengths.find((v) => v === strength + 1) ?? [...strengths].filter((v) => v > strength).sort((a, b) => a - b)[0];
  if (next == null) return null;
  const label = raw.options.find((o) => o.strength === next)?.label;
  return label ? `${lit(reportJs, 'nextStep')}${label}` : null;
}

/**
 * One scenario as this start shows it: the card's lines from getSituation (the app's own
 * placeholder filling), the report's sentence for every answer from facts(), the next step
 * by report.js's rule, the kicker and the caption by app.js's rule.
 */
function renderScreen(stateBefore, raw) {
  const sit = getSituation(bank, stateBefore);
  const scopeId = profile(bank, stateBefore).scope;

  // The marks only wrap what the placeholder filled: strip them and the app's own words must stand.
  const check = (markedText, words, where) => {
    if (markedText.replace(/[⟦⟧]/g, '') !== words) throw new Error(`marking changed the words at ${where}`);
  };

  const shown = (opt) => sit.options.find((o) => o.id === opt.id);
  // js/journey/panel.js shows the scored answers as tiles first, then the soft ones as quiet links.
  const order = [...raw.options.filter((o) => !o.soft), ...raw.options.filter((o) => o.soft)];
  const answers = order.map((opt) => {
    const after = answer(bank, stateBefore, opt.id);
    const own = (facts(bank, after)[raw.strand] ?? []).filter((f) => f.scenarioId === raw.id).at(-1) ?? null;
    const labelMarked = marked(opt.label, scopeId);
    check(labelMarked, shown(opt).label, `${raw.id}/${opt.id} label`);
    const factMarked = own ? marked(own.text, scopeId) : null;
    if (factMarked) check(factMarked, own.text, `${raw.id}/${opt.id} report sentence`);
    return {
      id: opt.id,
      label: shown(opt).label,
      labelMarked,
      sub: opt.sub ?? null,
      soft: !!opt.soft,
      strength: opt.strength ?? null,
      fact: own ? own.text : null,
      factMarked,
      next: nextStepLine(raw, own ? own.strength : null, !own || own.soft),
    };
  });

  const promptMarked = marked(raw.prompt, scopeId);
  check(promptMarked, sit.prompt, `${raw.id} prompt`);
  const detailMarked = marked(raw.detail, scopeId);
  check(detailMarked, sit.detail ?? '', `${raw.id} detail line`);

  return {
    id: raw.id,
    stop: raw.strand,
    slot: raw.slot ?? null,
    kind: raw.kind,
    topic: raw.topic ?? null,
    seatId: stateBefore.history[0]?.optionId ?? null,
    kicker: kickerFor(stateBefore.history[0]?.optionId ?? null, raw),
    caption: stageCaption(raw),
    prompt: sit.prompt,
    promptMarked,
    detail: sit.detail ?? '',
    detailMarked,
    // getSituation passes `why` through unfiled, so it is shown exactly as the bank writes it.
    why: sit.why ?? null,
    answers,
  };
}

/* ------------------------------------------------------------------ */
/* 4. Literals read out of source text                                  */
/* ------------------------------------------------------------------ */

/** Named literals this script extracts from source text (reported at the end). */
const extracted = [];

const NAMED = {
  // app.js: the kicker and the caption are assembled there, and app.js touches the document at
  // module scope, so it cannot be imported under Node.
  perspectiveKicker: [appJs, /situation\.id === 'seat' \? '([^']+)' : '([^']+)'/, 1, 'js/app.js kickerFor, the seat kicker'],
  networkKicker: [appJs, /situation\.id === 'seat' \? '([^']+)' : '([^']+)'/, 2, 'js/app.js kickerFor, the scope kicker'],
  closerLook: [appJs, /situation\.kind === 'followup' \? '([^']+)'/, 1, 'js/app.js kickerFor, the follow-up context'],
  seatCaption: [
    appJs,
    /if \(!strand\) return situationId === 'scope' \? '([^']+)' : '([^']+)';/,
    2,
    'js/app.js captionFor, the caption over the seat chooser',
  ],
  scopeCaption: [
    appJs,
    /if \(!strand\) return situationId === 'scope' \? '([^']+)' : '([^']+)';/,
    1,
    'js/app.js captionFor, the caption over the scope chooser',
  ],
  // report.js can be imported but does not export its copy; nextStepMarkup prints this prefix.
  nextStep: [reportJs, /Next step: /, 0, 'js/journey/report.js nextStepMarkup, the prefix'],
  // panel.js renders the Back link on every question card.
  backLink: [panelJs, /data-back>([^<]+)</, 1, 'js/journey/panel.js questionMarkup, the back link'],
  // app.js writes the caption that stands over the photograph before the journey starts.
  introCaption: [appJs, /\$\('#stage-caption'\)\.textContent = '([^']+)';/, 1, 'js/app.js renderStage, the caption of the intro'],
  // The two download names, set where the button is wired.
  csvName: [reportJs, /link\.download = '([^']+)'/, 1, 'js/journey/report.js the report download, its file name'],
  auCsvName: [auViewJs, /link\.download = '([^']+)'/, 1, 'js/journey/au-survey-view.js the AU download, its file name'],
};

/** Pull one literal out of a source file by its anchor, and remember that we did. */
function lit(sourceFile, name) {
  const [, re, group, where] = NAMED[name];
  const m = sourceFile.match(re);
  if (!m) throw new Error(`could not find the literal ${name} in ${where}`);
  if (!extracted.some((e) => e.name === name)) extracted.push({ name, where });
  return group ? m[group] : m[0];
}

const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
const unescapePair = (pair) => (pair[0] !== '\\' ? pair : pair[1] in ESCAPES ? ESCAPES[pair[1]] : pair[1]);
const unescapeAll = (s) => s.replace(/\\(.)/g, (_, c) => (c in ESCAPES ? ESCAPES[c] : c));

function readQuoted(body, at) {
  const quote = body[at];
  let out = '';
  let i = at + 1;
  while (i < body.length) {
    if (body[i] === '\\') {
      out += unescapePair(body.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (body[i] === quote) return { kind: quote, text: out, end: i + 1 };
    out += body[i];
    i += 1;
  }
  throw new Error(`unterminated ${quote} string`);
}

/** The inside of a template literal, with its ${…} expressions kept so the line can be reassembled. */
function readTemplate(body, at) {
  let out = '';
  let i = at + 1;
  while (i < body.length) {
    if (body[i] === '\\') {
      out += unescapePair(body.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (body[i] === '`') return { kind: '`', text: out, end: i + 1 };
    if (body[i] === '$' && body[i + 1] === '{') {
      let depth = 1;
      let j = i + 2;
      let expr = '';
      while (j < body.length && depth) {
        const c = body[j];
        if (c === '{') depth += 1;
        else if (c === '}') {
          depth -= 1;
          if (!depth) break;
        }
        expr += c;
        j += 1;
      }
      out += `\${${expr}}`;
      i = j + 1;
      continue;
    }
    out += body[i];
    i += 1;
  }
  throw new Error('unterminated template literal');
}

/** Every string literal of a piece of source, in source order, comments skipped. */
function literalsIn(body) {
  const out = [];
  let i = 0;
  while (i < body.length) {
    const c = body[i];
    if (c === '/' && body[i + 1] === '/') {
      const nl = body.indexOf('\n', i);
      i = nl < 0 ? body.length : nl + 1;
      continue;
    }
    if (c === '/' && body[i + 1] === '*') {
      const end = body.indexOf('*/', i + 2);
      i = end < 0 ? body.length : end + 2;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const found = c === '`' ? readTemplate(body, i) : readQuoted(body, i);
      out.push(found);
      i = found.end;
      continue;
    }
    i += 1;
  }
  return out;
}

const REGION = new Map();

/** The source of one named region: a function or a top-level constant. */
function regionOf(sourceFile, startRe, endRe, where) {
  if (!REGION.has(where)) {
    const start = sourceFile.search(startRe);
    if (start < 0) throw new Error(`region not found: ${where}`);
    const tail = sourceFile.slice(start);
    const stop = tail.search(endRe);
    if (stop < 0) throw new Error(`region has no end: ${where}`);
    REGION.set(where, tail.slice(0, stop + tail.match(endRe)[0].length));
  }
  return REGION.get(where);
}

/**
 * A literal carries words when something is left after its markup and its expressions are
 * removed, and what is left could be read aloud: a single lower-case token is a class name,
 * an attribute value or a data id, not a word of the interface.
 */
const hasWords = (text) => {
  const bare = text.replace(/<[^>]*>/g, '').replace(/\$\{[^}]*\}/g, '').trim();
  if (!bare) return false;
  return /\s/.test(bare) || /[^\x00-\x7F]/.test(bare) || /^[A-Z]/.test(bare);
};

const KIND = { "'": 's', '"': 'd', '`': 't' };

/**
 * The words of one source region: every literal that carries any, in source order.
 * `s|` single-quoted, `d|` double-quoted, `t|` a template literal with its ${…} kept.
 */
function regionWords(sourceFile, startRe, endRe, where) {
  const body = regionOf(sourceFile, startRe, endRe, where);
  const lines = literalsIn(body)
    .filter((l) => hasWords(l.text))
    .map((l) => `  ${KIND[l.kind]}| ${l.text.split('\n').join('\n  |')}`);
  if (!lines.length) throw new Error(`region has no words: ${where}`);
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return lines;
}

/** A quoted key/value object read out of source text, as [key, value] pairs in source order. */
function regionPairs(sourceFile, startRe, endRe, where) {
  const body = regionOf(sourceFile, startRe, endRe, where);
  const re =
    /(?:^|[{,\s])(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([A-Za-z_$][\w$]*))\s*:\s*'((?:[^'\\]|\\.)*)'/gm;
  const pairs = [];
  let m;
  while ((m = re.exec(body))) pairs.push([unescapeAll(m[1] ?? m[2] ?? m[3]), unescapeAll(m[4])]);
  if (!pairs.length) throw new Error(`object has no pairs: ${where}`);
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return pairs;
}

/** An array of `{ id: '…', label: '…' }` read out of source text, as [id, label] pairs. */
function regionIdLabels(sourceFile, startRe, endRe, where) {
  const body = regionOf(sourceFile, startRe, endRe, where);
  const re = /id:\s*'([^']+)'\s*,\s*label:\s*'([^']+)'/g;
  const pairs = [];
  let m;
  while ((m = re.exec(body))) pairs.push([unescapeAll(m[1]), unescapeAll(m[2])]);
  if (!pairs.length) throw new Error(`no id/label pairs: ${where}`);
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return pairs;
}

const entities = (s) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** The visible text nodes of an HTML element, each exactly as it stands in the file. */
function htmlText(source, openRe, where) {
  const match = openRe.exec(source);
  if (!match) throw new Error(`element not found: ${where}`);
  const tag = match[1];
  const after = source.slice(match.index);
  const stop = after.search(new RegExp(`</${tag}>`));
  if (stop < 0) throw new Error(`element has no end: ${where}`);
  const clean = after
    .slice(0, stop)
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '');
  const texts = clean
    .split(/<[^>]*>/)
    .map((part) => entities(part).trim())
    .filter(Boolean);
  if (!texts.length) throw new Error(`element has no text: ${where}`);
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return texts;
}

/** Every value of one attribute inside an HTML element, as the file writes it. */
function htmlAttrs(source, startRe, endRe, name, where) {
  const body = regionOf(source, startRe, endRe, where);
  const re = new RegExp(`\\b${name}="([^"]*)"`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(body))) out.push(entities(m[1]));
  if (!out.length) throw new Error(`no ${name} attribute: ${where}`);
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return out;
}

/* ------------------------------------------------------------------ */
/* 5. The enumeration                                                   */
/* ------------------------------------------------------------------ */

const starts = [];
for (const seat of SEATS) {
  for (const scopeId of SCOPES) starts.push(enumerateStart(seat.id, scopeId));
}

const allRoutes = starts.flatMap((start) => start.routes.map(([key]) => key));
const sequences = new Set(allRoutes).size;
const lengths = allRoutes.map((key) => key.split('>').length);
const lengthTally = lengths.reduce((acc, n) => ({ ...acc, [n]: (acc[n] ?? 0) + 1 }), {});

console.log(`starts: ${starts.length}`);
console.log(`(seat, scope, route) combinations: ${allRoutes.length}`);
console.log(`distinct question sequences: ${sequences}`);
console.log(`route lengths: ${Object.entries(lengthTally).map(([k, v]) => `${k} x ${v}`).join(', ')}`);
console.log(`router states explored: ${starts.reduce((n, s) => n + s.states, 0)}`);

let failed = false;
const fail = (msg) => {
  failed = true;
  console.error(`GATE: ${msg}`);
};

if (allRoutes.length !== EXPECT.combinations) fail(`expected ${EXPECT.combinations} combinations, got ${allRoutes.length}`);
if (sequences !== EXPECT.sequences) fail(`expected ${EXPECT.sequences} distinct sequences, got ${sequences}`);
const tooShort = lengths.filter((n) => n < EXPECT.minLength).length;
const tooLong = lengths.filter((n) => n > EXPECT.maxLength).length;

if (tooShort || tooLong) fail(`${tooShort} routes shorter than ${EXPECT.minLength}, ${tooLong} longer than ${EXPECT.maxLength}`);
if (failed) process.exit(1);

/* ------------------------------------------------------------------ */
/* 6. starts/<seat>__<scope>.md                                         */
/* ------------------------------------------------------------------ */


const dq = (text) => `"${text}"`;

const KIND_TEXT = {
  context: 'a context question, never scored',
  core: 'a base question, the one for every desk',
  desk: 'a base question written for one desk',
  followup: 'a follow-up',
};

/** Where a scenario sits in the order a visitor meets it. */
function askOrder(raw) {
  const slot = bank.slots.findIndex((s) => s.ask.includes(raw.id));
  if (slot >= 0) return { at: slot, text: `in slot \`${raw.slot}\` (${slot + 1} of ${bank.slots.length} slots)` };
  const rule = RULE_BY_ASK.get(raw.id);
  const after = bank.slots.findIndex((s) => s.id === rule?.after);
  return { at: after + 0.5, text: `with no slot of its own, immediately after slot \`${rule?.after}\`` };
}

const seatOption = (id) => SEATS.find((o) => o.id === id);
const scopeOption = (id) => scenario(bank, bank.scope).options.find((o) => o.id === id);

function screenBlock(screen) {
  const raw = scenario(bank, screen.id);
  const rule = RULE_BY_ASK.get(raw.id);
  const byId = new Map(raw.options.map((o) => [o.id, o]));
  const out = [`#### \`${screen.id}\``, ''];
  out.push(`- What it is: ${KIND_TEXT[raw.kind]}; asked ${askOrder(raw).text}`);
  if (raw.desks) out.push(`- Chosen for desk: ${raw.desks.map((d) => `\`${d}\``).join(', ')}`);
  if (raw.covers)
    out.push(
      `- Topic it covers${raw.slot ? ', which closes the other versions of that slot for the rest of the visit' : ''}: ${raw.covers.map((t) => `\`${t}\``).join(', ')}`,
    );
  if (rule) out.push(`- Fires when: ${ruleCondition(rule)}`);
  out.push(`- Kicker line above the question, as the card shows it: ${dq(screen.kicker)}`);
  out.push(`- Caption line over the photograph: ${dq(screen.caption)}`);
  out.push(`- Prompt: ${screen.promptMarked}`);
  if (screen.detail) out.push(`- Quiet detail line under the prompt: ${dq(screen.detailMarked)}`);
  if (screen.why) out.push(`- The "why this question" line a follow-up prints: ${dq(screen.why)}`);
  if (raw.topic) out.push(`- Topic word the report prints before the sentence for this question: ${dq(raw.topic)}`);
  if (raw.emph?.length) out.push(`- Words the card prints with emphasis: ${raw.emph.map((w) => dq(w)).join(', ')}`);
  out.push(`- Answers, in the order the card shows them:`);
  screen.answers.forEach((a, i) => {
    const opt = byId.get(a.id);
    const tags = [`option id \`${a.id}\``];
    tags.push(a.strength == null ? 'no strength, so never scored' : `strength ${a.strength}`);
    if (a.soft) tags.push('a soft answer: the card shows it as a quiet link after the tiles');
    if (a.sub) tags.push(`sub line ${dq(a.sub)}`);
    if (raw.id === bank.seat) tags.push(`desk \`${opt.desk}\``, `impact \`${opt.impact}\``);
    if (raw.id === bank.scope) tags.push(`fills \`{area}\` with ${marked('{area}', a.id)}`);
    if (opt.defersTo) tags.push(`defers to desk \`${opt.defersTo}\` for the rest of the visit`);
    out.push(`  ${i + 1}. ${dq(a.labelMarked)} — ${tags.join(', ')}`);
    out.push(`     - The report's sentence for this answer: ${a.factMarked ? dq(a.factMarked) : 'none, this answer prints no sentence'}`);
    out.push(`     - Its next-step line: ${a.next ? dq(a.next) : 'none'}`);
  });
  out.push('');
  return out;
}

function groupHeading(stopId) {
  if (!stopId) return ['### Before the six stops: your seat and your network', ''];
  const index = strandIndexOf(stopId);
  const strand = strands[index];
  const au = bank.auSections.find((item) => item.id === stopId);
  return [
    `### Stop ${index + 1} of ${strands.length} · \`${stopId}\` · ${dq(LABELS[index])}`,
    '',
    `- The rail (\`js/journey/rail.js\`) and the card kicker show this stop as ${dq(LABELS[index])}. \`app/data/strands.json\` gives it the short name ${dq(strand.short)} and the full name ${dq(strand.name)}; \`app/data/journey.json\` \`auSections\` gives it the AU section name ${dq(au?.name)} and the AU question ${dq(au?.title)}.`,
    '',
  ];
}

function routeLine(index, route) {
  const parts = route.map((step) => {
    if (!step.followup) return `\`${step.id}\``;
    const f = step.followup;
    return `\`${step.id}\` (follow-up after \`${f.after}\`, where this route answered \`${f.optionId}\` at ${f.strength === 'not scored' ? 'not scored' : `strength ${f.strength}`}; rule: ${f.rule})`;
  });
  return `${index + 1}. (${route.length}) ${parts.join(' → ')}`;
}

function startMarkdown(start) {
  const seat = seatOption(start.seatId);
  const scope = scopeOption(start.scopeId);
  const desk = bank.desks[seat.desk];
  const column = groupSeatOptions(SEATS).find((c) => c.options.some((o) => o.id === start.seatId));
  const screens = [...start.screens.values()].sort((a, b) => {
    const d = askOrder(scenario(bank, a.id)).at - askOrder(scenario(bank, b.id)).at;
    return d || (a.id < b.id ? -1 : 1);
  });
  const byStop = new Map();
  for (const screen of screens) {
    const key = screen.stop ?? '';
    if (!byStop.has(key)) byStop.set(key, []);
    byStop.get(key).push(screen);
  }

  const L = [];
  L.push(`# Start: seat \`${start.seatId}\` × scope \`${start.scopeId}\``);
  L.push('');
  L.push(
    'Generated by `work/review-shots/route-transcripts.mjs`. Every word here is the app\'s own: the situation, the placeholder filling and the report sentence come from `app/js/pathfinder.js` (`getSituation`, `facts`), the answer order from `app/js/journey/panel.js`, the next-step line from the rule in `app/js/journey/report.js` (`nextStepMarkup`), the kicker and the caption from the rules in `app/js/app.js`. Nothing is reworded and nothing is left out.',
  );
  L.push('');
  L.push('`⟦…⟧` marks the words a `{area}` placeholder was filled with. Remove the two marks and the line is exactly what a visitor reads. A visitor on this start never sees the unmarked form.');
  L.push('');
  L.push('## The start');
  L.push('');
  L.push(`- Seat, as the chooser shows it: ${dq(seat.label)} with the sub line ${dq(seat.sub)}`);
  L.push(`- Seat option id \`${seat.id}\`, the value the CSV export prints in its \`role\` column`);
  L.push(`- Column of the chooser it sits in (\`js/journey/seat-groups.js\`): ${dq(column.title)}`);
  L.push(`- Desk: \`${seat.desk}\`, shown in the bank as ${dq(desk.label)}`);
  L.push(`- Desk label as a card kicker prints it (\`js/app.js\` \`deskShortLabel\`: the part before the colon): ${dq(desk.label.split(':')[0])}`);
  L.push(`- Impact level: the seat option says \`${seat.impact}\`, the desk says \`${desk.impact}\``);
  L.push(`- Scope, as the chooser shows it: ${dq(scope.label)} with the sub line ${dq(scope.sub)}`);
  L.push(`- Scope option id \`${start.scopeId}\``);
  L.push(`- The words a \`{area}\` placeholder is filled with on this start: ${marked('{area}', start.scopeId)}`);
  L.push(`- A scope with no word of its own falls back to \`areaWords.default\`: ${dq(bank.areaWords.default)} (\`app/data/journey.json\`)`);
  L.push('');
  L.push(`## Screens: ${screens.length} scenarios this start can show`);
  L.push('');
  L.push('Every scenario that can appear on any route of this start, grouped by stop in rail order and, inside a group, in the order a visitor meets them. Each is shown exactly as this start renders it, with every answer.');
  L.push('');
  for (const stopId of [...byStop.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : strandIndexOf(a) - strandIndexOf(b)))) {
    L.push(...groupHeading(stopId));
    for (const screen of byStop.get(stopId)) L.push(...screenBlock(screen));
  }

  L.push(`## Routes: ${start.routes.length} routes from this start`);
  L.push('');
  L.push(
    'Each line is one route: the ordered list of scenario ids a visitor on this start is asked, from the first question to the last. A follow-up is written after its trigger with the answer class that fires it on this route — the question before it, the option chosen there and its strength — and the rule from `app/data/journey.json` `followupRules` that fired it.',
  );
  L.push('');
  start.routes.forEach(([key, route], i) => L.push(routeLine(i, route)));
  L.push('');
  L.push(`Count: ${start.routes.length} routes.`);
  const tally = start.routes.reduce((acc, [key]) => {
    const n = key.split('>').length;
    return { ...acc, [n]: (acc[n] ?? 0) + 1 };
  }, {});
  L.push(`Lengths: ${Object.entries(tally).map(([n, c]) => `${n} questions × ${c}`).join(', ')}.`);
  L.push('');
  return L;
}

mkdirSync(join(outDir, 'starts'), { recursive: true });
const written = [];
for (const start of starts) {
  const rel = `starts/${start.seatId}__${start.scopeId}.md`;
  writeFileSync(join(outDir, rel), startMarkdown(start).join('\n'));
  written.push(rel);
}

/* ------------------------------------------------------------------ */
/* 7. shared.md                                                           */
/* ------------------------------------------------------------------ */

const region = (sourceFile, startRe, endRe, where, emptyText = 'it writes no words of its own, only markup') => {
  const body = regionOf(sourceFile, startRe, endRe, where);
  const lines = literalsIn(body)
    .filter((l) => hasWords(l.text))
    .map((l) => `  ${KIND[l.kind]}| ${l.text.split('\n').join('\n  |')}`);
  if (!lines.length) return [`- \`${where}\`: ${emptyText}`, ''];
  if (!extracted.some((e) => e.name === where)) extracted.push({ name: where, where });
  return [`- Words of \`${where}\`, in the order the file writes them:`, '', '```', ...lines, '```', ''];
};

const walkTo = (seatId, scopeId, choose) => {
  let s = answer(bank, answer(bank, createJourney(bank), seatId), scopeId);
  for (let guard = 0; guard < 40 && !isComplete(s); guard += 1) s = answer(bank, s, choose(getSituation(bank, s)));
  return s;
};

/** The typical path of the contract tests: regional scope, every answer at strength 2. */
const typical = walkTo('craftsperson', 'regional', () => 'regular');

/** Runs of scores a classifier function answers the same way, so the thresholds are the app's own. */
function scoreRuns(fn) {
  const runs = [];
  for (let score = 0; score <= 100; score += 1) {
    const value = fn(score);
    const last = runs[runs.length - 1];
    if (last && last.value === value) last.to = score;
    else runs.push({ value, from: score, to: score });
  }
  return runs.map((r) => `${r.from}–${r.to}: ${r.value ?? 'nothing'}`).join(' · ');
}

const SH = [];
const head = (title, ...lines) => {
  SH.push(`## ${title}`, '', ...lines, '');
};

SH.push('# The words every visitor sees, whatever the route');
SH.push('');
SH.push('Generated by `work/review-shots/route-transcripts.mjs`. The words of one route are in `starts/`; these are the words a visitor sees on every route, taken from the module or the HTML file that owns them, with that file named beside them.');
SH.push('');
SH.push('## How each line below was obtained');
SH.push('');
SH.push('- A bullet, a table cell or a fenced line coming from `app/data/*.json` or from a function a module exports is the app\'s own text, called here.');
SH.push('- A line starting `s|`, `d|` or `t|` is a string literal **read out of a source file as text**: `s|` single-quoted, `d|` double-quoted, `t|` a template literal, with its `${…}` kept exactly as the code writes it because what stands there depends on the journey. Markup-only literals and comments are left out; what is left is in source order.');
SH.push('- The text is read that way where the words are assembled in a module that cannot be imported under Node because it touches the document while it loads (`app/js/app.js`, `app/js/resources.js`, `app/resources.html`), or where the module that owns them does not export them (`app/js/journey/report.js`, `app/js/journey/panel.js`, `app/js/journey/au-survey-view.js`, `app/js/journey/share.js`, `app/js/resource-card.js`). Every one of them is named beside itself, and all of them are listed at the end of this file.');
SH.push('');

head(
  'The page around the journey (`app/index.html`, `app/js/app.js`)',
  `- The browser tab is titled ${dq(htmlText(indexHtml, /<(title)[^>]*>/, 'index.html page title').join(''))} (\`app/index.html\`).`,
  `- The bar above everything says, in its three parts: ${htmlText(indexHtml, /<(div) class="pilot-bar"[^>]*>/, 'index.html pilot bar').map(dq).join(', ')} (\`app/index.html\`).`,
  `- The header's links and controls read: ${htmlText(indexHtml, /<(header) class="stage-header"[^>]*>/, 'index.html stage header').map(dq).join(', ')} (\`app/index.html\`).`,
  `- Their names for a screen reader: ${htmlAttrs(indexHtml, /<(header) class="stage-header"/, /<\/header>/, 'aria-label', 'index.html header aria-labels').map(dq).join(', ')}; the picture there carries the alt text ${htmlAttrs(indexHtml, /<(header) class="stage-header"/, /<\/header>/, 'alt', 'index.html header alt texts').map(dq).join(', ')} (\`app/index.html\`).`,
  `- While a stop is being asked, the caption over the photograph says ${dq(lit(appJs, 'introCaption'))} before the journey starts and, for a stop, the number of the stop and its rail label — \`js/app.js\` \`captionFor\`, e.g. ${dq('01 / 06 Learning')}.`,
  `- The report's own footer line and the funding note are in the sections below (\`js/journey/report.js\`).`,
);

head(
  'The intro screen',
  'All of it is static markup in `app/index.html`, so the words are there verbatim:',
  '',
  '```',
  ...htmlText(indexHtml, /<(div) id="intro"[^>]*>/, 'index.html intro screen').map((line) => `h| ${line}`),
  '```',
  '',
  `- The picture of the funding note carries the alt text ${dq(htmlAttrs(indexHtml, /<(div) id="intro"/, /<\/div>/, 'alt', 'index.html intro alt text').join(', '))} (\`app/index.html\`).`,
  `- \`js/app.js\` writes the closing paragraph again, with the sharing clause, when \`app/data/collection.json\` turns response collection on:`,
  '',
  '```',
  ...regionWords(appJs, /if \(collectionConfig\.enabled\) \{/, /^\s*\}/m, 'js/app.js intro note when collection is on'),
  '```',
  '',
  '- The dialog behind the definition link:',
  '',
  '```',
  ...htmlText(indexHtml, /<(dialog)[^>]*id="definition"[^>]*>/, 'index.html ecosystem definition dialog').map((line) => `h| ${line}`),
  '```',
);

const seatColumns = groupSeatOptions(SEATS);
head(
  'The seat question, with all its options (`app/data/journey.json`, `app/js/journey/seat-groups.js`)',
  `The card shows it under the kicker ${dq(lit(appJs, 'perspectiveKicker'))} (\`js/app.js\` \`kickerFor\`), grouped in the three columns of \`seat-groups.js\`.`,
  '',
  '| Column | Label | Sub line | Option id | Desk | Impact |',
  '| --- | --- | --- | --- | --- | --- |',
  ...seatColumns.flatMap((column) =>
    column.options.map(
      (o) => `| ${dq(column.title)} | ${dq(o.label)} | ${dq(o.sub ?? '')} | \`${o.id}\` | \`${o.desk}\` | \`${o.impact}\` |`,
    ),
  ),
  '',
  `- \`app/js/journey/seat-groups.js\` writes the column titles as ${SEAT_GROUPS.map((g) => dq(g.title)).join(', ')} for the option ids ${SEAT_GROUPS.map((g) => `\`${g.ids.join('`, \`')}\``).join(', ')}.`,
);

head(
  'The scope question, with all its options, and the words it fills in (`app/data/journey.json`)',
  `The card shows it under the kicker ${dq(lit(appJs, 'networkKicker'))}.`,
  '',
  '| Label | Sub line | Option id | The words \`{area}\` becomes |',
  '| --- | --- | --- | --- |',
  ...scenario(bank, bank.scope).options.map(
    (o) => `| ${dq(o.label)} | ${dq(o.sub ?? '')} | \`${o.id}\` | ${dq(bank.areaWords[o.id] ?? bank.areaWords.default)} |`,
  ),
  '',
  `- A scope the bank has no word for falls back to \`areaWords.default\`: ${dq(bank.areaWords.default)}.`,
  `- \`js/pathfinder.js\` \`word()\` does the filling and \`getSituation\` hands the filled text to the card; every \`{area}\` of the bank sits in a question prompt.`,
);

head(
  'The six stops and every name they carry',
  'The same six areas are named in four places. A reviewer comparing wording across a route should know which of these a given screen prints.',
  '',
  '| Rail label (`js/journey/rail.js`) | Stop id (`journey.json`) | Short (`strands.json`) | Full name (`strands.json`) | AU section name (`journey.json`) |',
  '| --- | --- | --- | --- | --- |',
  ...strands.map(
    (s, i) =>
      `| ${dq(LABELS[i])} | \`${s.id}\` | ${dq(s.short)} | ${dq(s.name)} | ${dq(bank.auSections.find((a) => a.id === s.id)?.name)} |`,
  ),
  '',
  'The question each stop asks, as `strands.json` writes it, and as `journey.json` `auSections` writes the AU section:',
  '',
  ...strands.flatMap((s) => {
    const au = bank.auSections.find((a) => a.id === s.id);
    return [
      `- \`${s.id}\`: ${dq(s.prompt)}`,
      `  - AU section: ${dq(au?.title)}${au?.title === s.prompt ? ' — the same words' : ' — different words from the strand prompt above'}`,
      `  - Description shown on the report and the resources page: ${dq(s.description)}`,
    ];
  }),
  '',
  'The desk labels, which the card kicker prints (the part before the colon), and the impact level each desk carries:',
  '',
  '| Desk id | Label in `journey.json` | As a kicker | Impact |',
  '| --- | --- | --- | --- |',
  ...Object.entries(bank.desks).map(
    ([id, desk]) => `| \`${id}\` | ${dq(desk.label)} | ${dq(desk.label.split(':')[0])} | \`${desk.impact}\` |`,
  ),
);

head(
  'The question card (`app/js/journey/panel.js`)',
  `- Every card carries the way back: ${dq(lit(panelJs, 'backLink'))}.`,
  '- The card itself is built by `questionMarkup`, its answers by `optionMarkup`, and the seat chooser by `seatColumnsMarkup`. Their words:',
  '',
  ...region(panelJs, /function questionMarkup\(/, /^\}/m, 'js/journey/panel.js questionMarkup'),
  ...region(panelJs, /function optionMarkup\(/, /^\}/m, 'js/journey/panel.js optionMarkup'),
  ...region(panelJs, /function seatColumnsMarkup\(/, /^\}/m, 'js/journey/panel.js seatColumnsMarkup'),
  '- The question text, the detail line and the answer labels are in the per-start files, already filled for the scope of that start.',
);

head('The results screen (`app/js/journey/report.js`)', ...region(reportJs, /function resultsMarkup\(/, /^\}/m, 'js/journey/report.js resultsMarkup'));

const bandPairs = regionPairs(reportJs, /const BAND_TEXT = \{/, /^\};/m, 'js/journey/report.js BAND_TEXT');
const sizeLabelPairs = regionPairs(reportJs, /const SIZE_LABELS = \{/, /^\};/m, 'js/journey/report.js SIZE_LABELS');
head(
  'The four bands, their sentences and where each begins (`app/js/journey/report.js`, `app/js/recommend.js`)',
  'The word a score is shown as, and the sentence that goes with it:',
  '',
  '| Band | Words (`report.js` `BAND_TEXT`) | Scores that get it (`recommend.js` `bandFor`) |',
  '| --- | --- | --- |',
  ...bandPairs.map(([band, text]) => {
    const run = scoreRuns(bandFor).split(' · ').find((each) => each.endsWith(`: ${band}`)) ?? 'never';
    return `| \`${band}\` | ${dq(text)} | ${run.replace(`: ${band}`, '')} |`;
  }),
  '',
  `- \`recommend.js\` \`bandFor\` answers, score by score: ${scoreRuns(bandFor)}.`,
  `- \`recommend.js\` \`stageFor\`, which chooses the resources rather than the word, answers: ${scoreRuns(stageFor)}.`,
  '- The paragraph that explains the bands to the visitor, and the estimates clause added when estimates are in use, are the long literals of `reportMarkup` below.',
);

head(
  'The report (`app/js/journey/report.js`)',
  'The head of the report, the lede sentence that names the band, the band explanation paragraph, the download buttons and the footer:',
  '',
  ...region(reportJs, /function reportMarkup\(/, /^\}/m, 'js/journey/report.js reportMarkup'),
  'One block per stop, with its score, its picks and their reasons:',
  '',
  ...region(reportJs, /function stopMarkup\(/, /^\}/m, 'js/journey/report.js stopMarkup'),
  'The line that says why a resource was picked, and the line under the further ones:',
  '',
  ...region(reportJs, /function becauseMarkup\(/, /^\}/m, 'js/journey/report.js becauseMarkup'),
  ...region(reportJs, /function moreMarkup\(/, /^\}/m, 'js/journey/report.js moreMarkup'),
  'The next-step line under a report sentence — the label of the next stronger answer of the same question, and nothing for a soft answer, an unanswered strength or the strongest one:',
  '',
  ...region(reportJs, /function nextStepMarkup\(/, /^\}/m, 'js/journey/report.js nextStepMarkup'),
  'The size step, which only appears for the two desks `app/js/size.js` lists as \`sizeDesks\`:',
  '',
  ...region(reportJs, /function sizeStepMarkup\(/, /^\}/m, 'js/journey/report.js sizeStepMarkup'),
  ...region(reportJs, /function sizeStatus\(/, /^\}/m, 'js/journey/report.js sizeStatus'),
  '',
  `Size bands (\`app/js/size.js\` \`SIZE_BANDS\`): ${SIZE_BANDS.map((b) => `\`${b}\``).join(', ')} — desks asked: ${sizeDesks.map((d) => `\`${d}\``).join(', ')}.`,
  `Labels (\`report.js\` \`SIZE_LABELS\`): ${sizeLabelPairs.map(([k, v]) => `\`${k}\` → ${dq(v)}`).join(', ')}.`,
  '',
  `The funding note at the end of the report (\`report.js\` \`EU_FUNDING\`):`,
  '',
  '```',
  ...regionWords(reportJs, /const EU_FUNDING =/, /;\n/m, 'js/journey/report.js EU_FUNDING'),
  '```',
);

head(
  'The tie note (`app/js/journey/report.js`)',
  '`tieNote(score, labels)` is exported, so these are the forms it can produce:',
  '',
  ...[
    ['no other stop on that score', [LABELS[0]]],
    ['one other stop', [LABELS[0], LABELS[1]]],
    ['two other stops', [LABELS[0], LABELS[1], LABELS[2]]],
    ['three other stops', [LABELS[0], LABELS[1], LABELS[2], LABELS[3]]],
  ].map(([what, labels]) => {
    const note = tieNote(62, labels);
    return `- ${what}: ${note ? dq(note) : 'nothing'}.`;
  }),
  `- With no labels at all the function returns ${tieNote(62, []) === null ? 'null, and the report prints no line' : 'a line'}.`,
  `- The labels it is given are the rail labels of the stops, in stop order (\`tieMarkup\` in \`report.js\`).`,
);

head(
  'The Original AU survey view (`app/js/journey/au-survey-view.js`, `app/data/journey.json`)',
  'The section headings are `auSections` of `journey.json`; the scale is its `auScale`:',
  '',
  ...bank.auSections.map((a) => `- \`${a.id}\` — name ${dq(a.name)}, question ${dq(a.title)}.`),
  '',
  ...Object.entries(bank.auScale).map(([step, label]) => `- Step ${step}: ${dq(label)}.`),
  '',
  'The view itself:',
  '',
  ...region(auViewJs, /export function auSurveyMarkup\(/, /^\}/m, 'js/journey/au-survey-view.js auSurveyMarkup'),
  ...region(auViewJs, /function sectionMarkup\(/, /^\}/m, 'js/journey/au-survey-view.js sectionMarkup'),
  ...region(auViewJs, /function itemMarkup\(/, /^\}/m, 'js/journey/au-survey-view.js itemMarkup'),
  ...region(auViewJs, /function dotsMarkup\(/, /^\}/m, 'js/journey/au-survey-view.js dotsMarkup'),
  ...region(auViewJs, /function rests\(/, /^\}/m, 'js/journey/au-survey-view.js rests'),
  '',
  'The 30 statements themselves, with the section each belongs to (`journey.json` `auItems`):',
  '',
  '| Id | Stop | Statement |',
  '| --- | --- | --- |',
  ...bank.auItems.map((it) => `| \`${it.id}\` | \`${it.strand}\` | ${dq(it.text)} |`),
);

const csvHeader = toCSV(exportRow(bank, typical)).split('\r\n')[0];
const auHeader = auSurveyCSV(auSurvey(bank, typical)).split('\r\n')[0];
head(
  'The CSV downloads (`app/js/pathfinder.js`, `app/js/au-survey.js`, `app/js/journey/report.js`)',
  `- The report's button and the note beside it are literals of \`reportMarkup\` above; the file it saves is named \`${lit(reportJs, 'csvName')}\`.`,
  `- The AU survey view's button is a literal of \`auSurveyMarkup\` above; its file is named \`${lit(auViewJs, 'auCsvName')}\`.`,
  `- \`pathfinder.js\` \`exportRow\` + \`toCSV\` write one row per visitor. Their header line, in full:`,
  '',
  '```',
  csvHeader,
  '```',
  '',
  `- \`au-survey.js\` \`auSurveyCSV\` writes the long form of the same answers. Its header line:`,
  '',
  '```',
  auHeader,
  '```',
  '',
  `- Both files begin with \`CSV_BOM\` (\`pathfinder.js\`), the UTF-8 byte-order mark, so a spreadsheet reads them as UTF-8.`,
  `- The \`role\`, \`impact\` and \`scope\` cells hold the option ids of the first two answers, and the statement cells the AU values — the data, not new words.`,
);

const stageFilter = regionIdLabels(resourcesJs, /const STAGES = \[/, /^\];/m, 'js/resources.js STAGES');
const impactFilter = regionIdLabels(resourcesJs, /const IMPACTS = \[/, /^\];/m, 'js/resources.js IMPACTS');
const typeLabels = regionPairs(
  src('js/resource-card.js'),
  /const TYPE_LABELS = \{/,
  /^\};/m,
  'js/resource-card.js TYPE_LABELS',
);
const rawTypes = [...new Set(resources.map((r) => r.type).filter(Boolean))].sort();
head(
  'The resource library (`app/resources.html`, `app/js/resources.js`, `app/js/resource-card.js`)',
  'The page, its filters and its cards, as the files write them:',
  '',
  '```',
  ...htmlText(resourcesHtml, /<(section) class="band hero-band[^"]*"[^>]*>/, 'resources.html hero').map((line) => `h| ${line}`),
  '```',
  '',
  '```',
  ...htmlText(resourcesHtml, /<(section) class="filters"[^>]*>/, 'resources.html filters').map((line) => `h| ${line}`),
  '```',
  '',
  `- The search box asks: ${dq(htmlAttrs(resourcesHtml, /<(section) class="filters"/, /<\/section>/, 'placeholder', 'resources.html filter placeholders').join(', '))}.`,
  `- Their names for a screen reader: ${htmlAttrs(resourcesHtml, /<(main) class="wrap res-main"/, /<\/main>/, 'aria-label', 'resources.html filter aria-labels').map(dq).join(', ')}.`,
  '',
  `- \`app/js/resources.js\` fills the strand filter from \`strands.json\` (\`name\`, listed with the stops above) and the type filter from the resource data itself, and adds the "all" entry of each select:`,
  '',
  '```',
  ...regionWords(resourcesJs, /function populateFilters\(/, /^\}/m, 'js/resources.js populateFilters'),
  '```',
  '',
  `- Stages the filter offers (\`resources.js\` \`STAGES\`): ${stageFilter.map(([id, label]) => `\`${id}\` → ${dq(label)}`).join(', ')}. \`app/resources.html\` writes its options into the markup itself: the same three, plus \`all\` → ${dq('All stages')} and \`none\` → ${dq('No stage')}.`,
  `- Impact levels (\`resources.js\` \`IMPACTS\`): ${impactFilter.map(([id, label]) => `\`${id}\` → ${dq(label)}`).join(', ')}.`,
  `- The resource types in \`app/data/resources.json\` and the short label \`resource-card.js\` puts on a card for each, from every type that occurs in the data:`,
  '',
  '| Type in `resources.json` | Card label (`typeLabel`) |',
  '| --- | --- |',
  ...rawTypes.map((t) => `| ${dq(t)} | ${dq(typeLabel(t))} |`),
  '',
  `- A type \`TYPE_LABELS\` does not list falls back to the first word of the type (\`resource-card.js\` \`typeLabel\`). Its literal table: ${typeLabels.map(([k, v]) => `${dq(k)} → ${dq(v)}`).join(', ')}.`,
);

head(
  'The share card (`app/js/journey/share.js`)',
  'Only when `app/data/collection.json` turns response collection on:',
  '',
  ...region(shareJs, /function cardMarkup\(/, /^\}/m, 'js/journey/share.js cardMarkup'),
);

head(
  'The level words on the stage marks (`app/js/journey/story.js`)',
  'The picture story writes a word for the chosen answer on each mark, and a word for a score:',
  '',
  `- \`LEVEL_WORDS\`: ${Object.entries(LEVEL_WORDS).map(([k, v]) => `\`${k}\` → ${dq(v)}`).join(', ')}.`,
  `- \`NOT_SURE\`: ${dq(NOT_SURE)}. \`toldWord\` answers ${dq(toldWord('unsure'))} for \`unsure\` and for an \`ask-…\` option, ${dq(toldWord('regular'))} for \`regular\`, and nothing for a seat or scope option (\`${toldWord('craftsperson')}\`).`,
  `- \`BAND_WORDS\`: ${Object.entries(BAND_WORDS).map(([k, v]) => `\`${k}\` → ${dq(v)}`).join(', ')}. \`stageWord(62)\` is ${dq(stageWord(62))}; the report's own band word is \`BAND_TEXT\` above.`,
);

head(
  'Not in this file',
  '- The words of one route — prompts, detail lines, answers, report sentences, next steps — are in `starts/`, filled for that start\'s scope.',
  '- `app/data/story.json` writes the captions the photograph story hangs under the picture and the labels of its marks. They come from data, not from a module, and they change with the state of the journey; the reviewer of a route reads them on screen, not here.',
  '- `app/responses.html` and `app/js/responses-page.js` are the coordinator\'s view of collected answers, not a visitor\'s.',
  '- `app/js/motion.js`, `app/js/cursors.js`, `app/js/journey/stickers.js` and `app/js/journey/hand.js` draw the motion, the pointer and the stickers; the only words they own are the reduce-motion control listed above.',
);

SH.push('## Literals read out of source text');
SH.push('');
SH.push('Every string above that Node could not hand over, and where it was read from:');
SH.push('');
SH.push('| Read as text from | What |');
SH.push('| --- | --- |');
for (const item of [...new Map(extracted.map((i) => [i.where, i])).values()]) {
  const at = item.where.indexOf(' ');
  SH.push(`| \`app/${item.where.slice(0, at)}\` | ${item.where.slice(at + 1)} |`);
}
SH.push('');
writeFileSync(join(outDir, 'shared.md'), SH.join('\n'));
written.push('shared.md');

/* ------------------------------------------------------------------ */
/* 8. INDEX.md                                                          */
/* ------------------------------------------------------------------ */

const seenIn = new Map();
for (const start of starts) {
  for (const id of start.screens.keys()) {
    if (!seenIn.has(id)) seenIn.set(id, []);
    seenIn.get(id).push(`${start.seatId} × ${start.scopeId}`);
  }
}

const orderOf = (id) => {
  const slot = bank.slots.findIndex((s) => s.ask.includes(id));
  if (slot >= 0) return slot;
  const rule = RULE_BY_ASK.get(id);
  return bank.slots.findIndex((s) => s.id === rule?.after) + 0.5;
};

const IX = [];
IX.push('# Route review: index');
IX.push('');
IX.push(
  'Generated by `work/review-shots/route-transcripts.mjs` (`node work/review-shots/route-transcripts.mjs`, run from the repo root). It writes this directory: one file per start under `starts/`, `shared.md` for the words every visitor sees whatever the route, and this index.',
);
IX.push('');
IX.push('Each start file holds three things: the start as the chooser shows it, every screen that start can show exactly as it renders there, and every route of that start as the ordered list of scenario ids a visitor is asked.');
IX.push('');
IX.push(`## The totals the run checks`);
IX.push('');
IX.push('| What | Expected | This run |');
IX.push('| --- | --- | --- |');
IX.push(`| (seat, scope, route) combinations | ${EXPECT.combinations} | ${allRoutes.length} |`);
IX.push(`| distinct question sequences over all starts | ${EXPECT.sequences} | ${sequences} |`);
IX.push(
  `| every route 14 to 16 questions long | ${EXPECT.minLength}–${EXPECT.maxLength} | ${Object.entries(lengthTally)
    .map(([n, c]) => `${n} × ${c}`)
    .join(', ')} |`,
);
IX.push(`| starts | ${SEATS.length * SCOPES.length} | ${starts.length} |`);
IX.push('');
IX.push('Expected: the exhaustive Rust enumeration in `docs/design/VERIFICATION.md` section 2. The script exits 1 when its own numbers differ, so these rows can only ever say the two agree.');
IX.push('');
IX.push('## The 48 starts');
IX.push('');
IX.push('| Seat | Scope | Desk | Routes | Screens | File |');
IX.push('| --- | --- | --- | --- | --- | --- |');
for (const start of starts) {
  IX.push(
    `| \`${start.seatId}\` | \`${start.scopeId}\` | \`${seatOption(start.seatId).desk}\` | ${start.routes.length} | ${start.screens.size} | [\`starts/${start.seatId}__${start.scopeId}.md\`](starts/${start.seatId}__${start.scopeId}.md) |`,
  );
}
IX.push('');
IX.push(`## Every scenario id and the starts that can see it`);
IX.push('');
IX.push(
  `${seenIn.size} scenarios appear on at least one route. Listed in the order a visitor meets them: the slot order, with a follow-up right after the slot that triggers it.`,
);
IX.push('');
IX.push('| Scenario | Kind | Stop | Starts that can see it |');
IX.push('| --- | --- | --- | --- |');
for (const id of [...seenIn.keys()].sort((a, b) => orderOf(a) - orderOf(b) || (a < b ? -1 : 1))) {
  const raw = scenario(bank, id);
  const who = seenIn.get(id);
  IX.push(
    `| \`${id}\` | ${raw.kind} | ${raw.strand ? `\`${raw.strand}\`` : '—'} | ${who.length === starts.length ? `all ${who.length}` : `${who.length}: ${who.map((w) => `\`${w}\``).join(', ')}`} |`,
  );
}
IX.push('');
IX.push('## Reading the files');
IX.push('');
IX.push('- `shared.md` — the words of the page, the chooser, the card, the results, the report, the AU survey, the downloads and the resource library, each with the file that owns it.');
IX.push('- `starts/<seat>__<scope>.md` — one start. `⟦…⟧` marks the words a `{area}` placeholder was filled with; remove the two marks and the line is what a visitor reads.');
IX.push('- Routes are numbered from 1; the number in brackets after it is how many questions that route asks, follow-ups included.');
IX.push('');
writeFileSync(join(outDir, 'INDEX.md'), IX.join('\n'));
written.push('INDEX.md');

/* ------------------------------------------------------------------ */
/* 9. Gate 2: seeded walks against the files as written                  */
/* ------------------------------------------------------------------ */

/** The generator of app/tests/journey.contracts.test.mjs, step for step. */
const rng = (seed) => {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
};

const fileText = new Map(written.map((rel) => [rel, readFileSync(join(outDir, rel), 'utf8')]));

/** The routes a start file lists, read back from the file. */
const listedRoutes = new Map();
for (const rel of written) {
  if (!rel.startsWith('starts/')) continue;
  const set = new Set();
  for (const m of fileText.get(rel).matchAll(/^\d+\. \((\d+)\) (.+)$/gm)) {
    const ids = m[2].split(' → ').map((part) => {
      const step = part.match(/^`([^`]+)`/);
      if (!step) throw new Error(`unparsable route step in ${rel}: ${part}`);
      return step[1];
    });
    if (ids.length !== Number(m[1])) throw new Error(`route length disagrees with its own list in ${rel}`);
    set.add(ids.join('>'));
  }
  if (!set.size) throw new Error(`no route could be read back from ${rel}`);
  if (set.size !== new Map(starts.map((s) => [`${s.seatId}__${s.scopeId}.md`, s.routes.length])).get(rel.slice(7)))
    throw new Error(`${rel} lists a different number of routes than the walk found`);
  listedRoutes.set(rel, set);
}

const walk = rng(7);
const gaps = [];
let screensWalked = 0;
let wordsWalked = 0;

/** Every word one screen of a walk puts on the page, as the start file writes it. */
function screenLines(state, raw, chosenId, seatId, scopeId) {
  const sit = getSituation(bank, state);
  const after = answer(bank, state, chosenId);
  const own = (facts(bank, after)[raw.strand] ?? []).filter((f) => f.scenarioId === raw.id).at(-1) ?? null;
  const next = renderScreen(state, raw).answers.find((a) => a.id === chosenId)?.next;
  return [
    `#### \`${raw.id}\``,
    `- Kicker line above the question, as the card shows it: ${dq(kickerFor(seatId, raw))}`,
    `- Caption line over the photograph: ${dq(stageCaption(raw))}`,
    `- Prompt: ${marked(raw.prompt, scopeId)}`,
    ...(raw.detail ? [`- Quiet detail line under the prompt: ${dq(marked(raw.detail, scopeId))}`] : []),
    ...(sit.why ? [`- The "why this question" line a follow-up prints: ${dq(sit.why)}`] : []),
    ...raw.options.map((o) => dq(marked(o.label, scopeId))),
    ...(own ? [`- The report's sentence for this answer: ${dq(marked(own.text, scopeId))}`] : []),
    ...(next ? [`- Its next-step line: ${dq(next)}`] : []),
  ];
}

for (let i = 0; i < WALKS; i += 1) {
  const seatId = SEATS[Math.floor(walk() * SEATS.length)].id;
  const scopeId = SCOPES[Math.floor(walk() * SCOPES.length)];
  const rel = `starts/${seatId}__${scopeId}.md`;
  const text = fileText.get(rel);
  const order = [];

  const record = (state, id, chosenId) => {
    const raw = scenario(bank, id);
    order.push(id);
    screensWalked += 1;
    for (const line of screenLines(state, raw, chosenId, seatId, scopeId)) {
      wordsWalked += 1;
      if (!text.includes(line)) gaps.push(`walk ${i}, ${rel}: the file does not contain ${line}`);
    }
  };

  let state = createJourney(bank);
  record(state, bank.seat, seatId);
  state = answer(bank, state, seatId);
  record(state, bank.scope, scopeId);
  state = answer(bank, state, scopeId);

  for (let guard = 0; guard < 40 && !isComplete(state); guard += 1) {
    const sit = getSituation(bank, state);
    const chosen = sit.options[Math.floor(walk() * sit.options.length)];
    record(state, sit.id, chosen.id);
    state = answer(bank, state, chosen.id);
  }

  if (!isComplete(state)) {
    gaps.push(`walk ${i} did not reach the results`);
    continue;
  }
  if (!listedRoutes.get(rel).has(order.join('>'))) gaps.push(`walk ${i}: ${order.join('>')} is not a route ${rel} lists`);
}

console.log(`gate 2: ${WALKS} seeded walks, ${screensWalked} screens shown, ${wordsWalked} words looked for in the files`);
if (gaps.length) {
  for (const gap of gaps.slice(0, 10)) console.error(`GATE: ${gap}`);
  console.error(`GATE: ${gaps.length} of them, first 10 shown`);
  process.exit(1);
}
console.log('gate 2: every screen of every walk is in its start file, word for word, and every walk is a route that file lists');

/* ------------------------------------------------------------------ */
/* 10. Summary                                                          */
/* ------------------------------------------------------------------ */

console.log(`files written under work/route-review/: ${written.length} (${written.length - 2} starts, shared.md, INDEX.md)`);
const readAsText = [...new Set(extracted.map((item) => item.where))];
console.log(`strings read out of source text instead of imported: ${readAsText.length}`);
for (const where of readAsText) console.log(`  ${where}`);
