import { visitKey, videoEdition } from './edition.js';
/**
 * The results stage and the written report.
 *
 * The stage is a single viewport: the radar on the left, the two-tone
 * headline and focus picks on the right. The report below it is the printable,
 * light version with every stop, the client's stage wording, resources and the
 * scoring method.
 */

import { scores, facts, profile, exportRow, toCSV, optionIds, usableEstimates, CSV_BOM } from '../pathfinder.js';
import { focusStrands, stageFor, bandFor, recommend, gapsFor, moreFor } from '../recommend.js';
import { motionOff, EASE } from '../motion.js';
import { shapeSVG } from '../shapes.js';
import { esc } from './panel.js';
import { LABELS } from './rail.js';
import { mountShareCard } from './share.js';
import { illustration, scoreBar, threadRule, watchStops } from './illustrations.js';
import { mountAuSurvey } from './au-survey-view.js';
import { resourceCardMarkup, armCardImages, kindLabel, safeHref } from '../resource-card.js';
import { SIZE_BANDS, sizeDesks, estimateSize, effectiveSize } from '../size.js';

/** What a stop's score reads as, per band (bandFor): shown to the visitor, not used for the picks. */
const BAND_TEXT = {
  early: 'Early · capabilities largely absent or not a priority; activity is ad hoc or absent.',
  developing: 'Developing · part of strategies and practices, with growing collaboration and initiatives.',
  established: 'Established · embedded in everyday practice across the ecosystem, with regular collaboration.',
  advanced: 'Advanced · embedded across the ecosystem, continuously improved and a driver of innovation.',
};

const RADAR_CENTER = { x: 260, y: 240 };
const GRID_RADIUS = 148;

function focusItem(strands, scoresById, id) {
  const index = strands.findIndex((strand) => strand.id === id);
  return (
    '<div class="focus-item">' +
    `<span>${esc(LABELS[index])}</span>` +
    `<b class="score" data-score="${scoresById[id]}">${scoresById[id]}<small>/ 100</small></b>` +
    '</div>'
  );
}

/**
 * The sentence that says the build-on pick was a tie. `labels` are the short names
 * of the other stops on the same score, in stop order; empty means nothing tied.
 *
 * @param {number} score  the score they share
 * @param {string[]} labels  short stop labels
 * @returns {string|null}
 */
export function tieNote(score, labels) {
  if (!Array.isArray(labels) || labels.length === 0) return null;
  const who = labels.length <= 2 ? labels.join(' and ') : `${labels.length} other areas`;
  return `Tied with ${who} at ${score}. The first in stop order is shown.`;
}

/** The tie line under the build-on item, or nothing when nothing was tied. */
function tieMarkup(strands, scoresById, focus) {
  if (!focus.buildOn || !focus.tied?.length) return '';
  const labels = focus.tied.map((id) => LABELS[strands.findIndex((strand) => strand.id === id)]);
  return `<p class="focus-tie">${esc(tieNote(scoresById[focus.buildOn], labels))}</p>`;
}

function point(index, radius) {
  return [
    RADAR_CENTER.x + Math.sin((index * Math.PI) / 3) * radius,
    RADAR_CENTER.y - Math.cos((index * Math.PI) / 3) * radius,
  ];
}

function radar(strands, scoresById) {
  const polygonPoints = (radiusFor) =>
    strands
      .map((strand, index) =>
        point(index, typeof radiusFor === 'function' ? radiusFor(strand) : radiusFor).join(','),
      )
      .join(' ');

  const grid = [0.25, 0.5, 0.75, 1]
    .map((step) => `<polygon points="${polygonPoints(GRID_RADIUS * step)}" class="radar-grid"/>`)
    .join('');

  const axes = strands
    .map((strand, index) => {
      const [x, y] = point(index, GRID_RADIUS);
      const isTop = index === 0;
      const isBottom = index === 3;
      const isRight = index === 1 || index === 2;
      // Outward-aligned anchors so a label at score 100 never crosses back over the vertex icon.
      const anchor = isTop || isBottom ? 'middle' : isRight ? 'start' : 'end';
      const labelX = isTop || isBottom ? x : isRight ? x + 16 : x - 16;
      const labelY = isTop ? y - 24 : isBottom ? y + 30 : y + 5;
      const score = scoresById[strand.id] ?? '–';
      return (
        `<path d="M${RADAR_CENTER.x} ${RADAR_CENTER.y}L${x} ${y}" class="radar-grid"/>` +
        `<text x="${labelX}" y="${labelY}" text-anchor="${anchor}">` +
        `${esc(LABELS[index])}<tspan class="radar-score" dx="5">${esc(score)}</tspan></text>`
      );
    })
    .join('');

  const points = strands
    .map((strand, index) => {
      const [x, y] = point(index, (GRID_RADIUS * (scoresById[strand.id] ?? 0)) / 100);
      return (
        `<g transform="translate(${x - 9},${y - 9})">` +
        '<g class="radar-point">' +
        `<svg width="18" height="18" viewBox="0 0 300 304" fill="${esc(strand.color)}"><use href="#shape-${esc(strand.shape)}"/></svg>` +
        '</g></g>'
      );
    })
    .join('');

  const label = strands
    .map((strand, index) => `${LABELS[index]} ${scoresById[strand.id] ?? 'not assessed'}`)
    .join(', ');

  return (
    `<svg class="radar" viewBox="0 0 520 480" role="img" aria-label="Scores by area: ${esc(label)}">` +
    '<defs><clipPath id="radar-draw"><rect class="radar-wipe" x="0" y="0" width="520" height="480"/></clipPath></defs>' +
    grid +
    axes +
    `<g class="radar-polygon" clip-path="url(#radar-draw)"><polygon points="${polygonPoints(
      (strand) => (GRID_RADIUS * (scoresById[strand.id] ?? 0)) / 100,
    )}"/></g>` +
    points +
    '</svg>'
  );
}

function resultsMarkup(strands, scoresById) {
  const focus = focusStrands(scoresById, strands);
  const buildOn = focus.buildOn
    ? focusItem(strands, scoresById, focus.buildOn) + tieMarkup(strands, scoresById, focus)
    : '<p>Not assessed</p>';
  const explore = focus.exploreNext.map((id) => focusItem(strands, scoresById, id)).join('');
  const exploreFallback = focus.evenly
    ? 'Your assessed areas are evenly developed. Choose a shared priority.'
    : 'Use the report to choose a first conversation.';

  return (
    '<div class="radar-glass">' +
    '<p class="jr-kicker">Your ecosystem · six areas</p>' +
    radar(strands, scoresById) +
    '<p class="radar-note">Your view today, a starting point for conversation.</p>' +
    '</div>' +
    '<div class="result-focus">' +
    '<p class="jr-kicker">A direction to take forward</p>' +
    '<h1>Where your ecosystem stands.<br><span>And where to focus next.</span></h1>' +
    '<h2>Build on</h2>' +
    buildOn +
    '<h2>Explore next</h2>' +
    (explore || `<p>${exploreFallback}</p>`) +
    '<a class="quiet-link report-jump" href="#report">Read your report ↓</a>' +
    '<button class="quiet-link" id="results-back">← Back to answers</button>' +
    '</div>'
  );
}

/** The quiet line under a recommended card: the answer that called for it. */
function becauseMarkup(bank, pick) {
  const fits = pick.sizeMatch ? '<span class="res-fits">Fits your size</span>' : '';
  if (!pick.because) return fits ? `<p class="res-because">${fits}</p>` : '';
  const topic =
    bank.scenarios.find((scenario) => scenario.id === pick.because.scenarioId)?.topic || '';
  // Both lines end the same way: a full stop, outside the quotes.
  const text = pick.because.soft
    ? `Because you were not sure about: ${topic}.`
    : `Because you said: "${pick.because.label}".`;
  return `<p class="res-because">${esc(text)}${fits}</p>`;
}

const SIZE_KEY = visitKey('craftit.size.v1');
const SIZE_LABELS = {
  micro: 'Under 10 people',
  small: '10 to 49 people',
  medium: '50 to 249 people',
  large: '250 or more people',
};

/** The size the respondent chose, or null. Storage can throw, and an invalid stored value counts as not chosen. */
function storedSize() {
  try {
    const value = window.localStorage.getItem(SIZE_KEY);
    return SIZE_BANDS.includes(value) ? value : null;
  } catch {
    return null;
  }
}

function storeSize(size) {
  try {
    if (size) window.localStorage.setItem(SIZE_KEY, size);
    else window.localStorage.removeItem(SIZE_KEY);
  } catch {
    /* storage may be disabled; the choice still works until the page closes */
  }
}

/** Forget the chosen size (used when a new journey starts). */
export function forgetSize() {
  storeSize(null);
}

/** The status line under the size buttons. */
function sizeStatus(chosen, estimate) {
  if (chosen) return `Resources chosen for: ${SIZE_LABELS[chosen]}. Tap it again to clear.`;
  if (estimate) {
    return `Our guess: ${SIZE_LABELS[estimate.size]}, from your answers and EU sector figures. Tap a size to correct it.`;
  }
  return 'Not set: resources are not filtered by size.';
}

/** The optional size step: it only changes which resources are suggested, never the results. */
function sizeStepMarkup(chosen, estimate) {
  const buttons = SIZE_BANDS.map(
    (band) =>
      `<button type="button" class="size-opt" data-size="${band}" aria-pressed="${chosen === band}">${esc(SIZE_LABELS[band])}</button>`,
  ).join('');
  return (
    '<section class="size-step">' +
    '<h3>How big is your organisation?</h3>' +
    '<p class="size-note">Optional. It only changes which resources we suggest, never your results.</p>' +
    `<div class="size-opts">${buttons}</div>` +
    `<p class="size-status" aria-live="polite">${esc(sizeStatus(chosen, estimate))}</p>` +
    '</section>'
  );
}

/** The EU funding acknowledgement, with the emblem and wording used on craft-it4sd.eu. */
const EU_FUNDING =
  '<div class="eu-funding"><img src="assets/brand/eu-funded.webp" width="991" height="208" alt="Funded by the European Union">' +
  '<p>Funded by the European Union. Views and opinions expressed are however those of the author(s) only and do not ' +
  'necessarily reflect those of the European Union or the European Research Executive Agency (REA). Neither the ' +
  'European Union nor the granting authority can be held responsible for them.</p></div>';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "Sep 2025" for a YYYY-MM or YYYY-MM-DD date, "2026" for a resource whose page only ever
 * gives the year; "Undated" when there is no date at all.
 */
export function monthLabel(date) {
  const d = typeof date === 'string' ? date.trim() : '';
  if (/^\d{4}$/.test(d)) return d;
  const m = d.match(/^(\d{4})-(\d{2})/);
  const month = m ? Number(m[2]) : 0;
  return m && month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${m[1]}` : 'Undated';
}

/**
 * The collapsed "More on …" list under a stop's two picks: every other
 * published resource of the strand (including ones shown at other stops),
 * newest first. Each row is one link opening in a new tab, like the cards.
 * A resource whose address is not http(s) is left out: the row is a link, so
 * there is nothing honest to show for it.
 * Empty (and left out) when there is nothing to list.
 */
function moreMarkup(strand, index, resources, pickIds) {
  const more = moreFor(resources, strand.id, pickIds).filter((resource) => safeHref(resource.link));
  if (more.length === 0) return '';
  const rows = more
    .map((resource) => {
      const meta = [kindLabel(resource), monthLabel(resource.date)].join(' · ');
      return (
        '<li>' +
        `<a class="res-more-link" href="${esc(safeHref(resource.link))}" target="_blank" rel="noopener noreferrer">` +
        `<span class="res-more-name">${esc(resource.name || '(untitled)')}</span>` +
        `<span class="res-more-meta">${esc(meta)}</span>` +
        '</a></li>'
      );
    })
    .join('');
  return (
    `<details class="res-more"><summary>More on ${esc(LABELS[index])} (${more.length})</summary>` +
    `<ul class="res-more-list">${rows}</ul></details>`
  );
}

/** The "Next step" line for a scored answer that is not yet the strongest option. */
function nextStepMarkup(bank, fact) {
  if (fact.soft || fact.strength == null || fact.strength >= bank.maxStrength) return '';
  const scenario = bank.scenarios.find((item) => item.id === fact.scenarioId);
  if (!scenario) return '';
  const strengths = scenario.options
    .map((option) => option.strength)
    .filter((value) => typeof value === 'number');
  const next =
    strengths.find((value) => value === fact.strength + 1) ??
    [...strengths].filter((value) => value > fact.strength).sort((a, b) => a - b)[0];
  if (next == null) return '';
  const label = scenario.options.find((option) => option.strength === next)?.label;
  return label ? `<span class="fact-next">Next step: ${esc(label)}</span>` : '';
}

function stopMarkup(bank, strand, index, scoresById, factsByStrand, resources, profileData, used, images, strands, history, vectors, size, sizes) {
  const score = scoresById[strand.id];
  const stage = stageFor(score);
  const band = bandFor(score);
  const gaps = gapsFor(history, strand.id, vectors, bank.maxStrength, bank);
  const picks = stage ? recommend(resources, strand.id, stage, profileData.impact, 2, used, gaps, vectors, size, sizes) : [];
  picks.forEach((resource) => used.add(resource.id));
  // A stop with no stage shows no picks and no "more" list.
  const more = stage ? moreMarkup(strand, index, resources, picks.map((pick) => pick.id)) : '';

  const resourceMarkup = picks
    .map(
      (resource) =>
        `<div class="res-pick">${resourceCardMarkup(resource, { images, strands, heading: 'h5' })}${becauseMarkup(bank, resource)}</div>`,
    )
    .join('');

  // With no picks but a "more" list (everything was picked at earlier stops),
  // the list alone carries the resources; only a stop with neither says so.
  const picksMarkup = resourceMarkup
    ? `<div class="res-grid">${resourceMarkup}</div>`
    : more
      ? ''
      : '<p>No matched published resource for this stop. Browse the library for a starting point.</p>';

  const factMarkup = factsByStrand[strand.id]
    .map((fact) => {
      const topic =
        bank.scenarios.find((scenario) => scenario.id === fact.scenarioId)?.topic || '';
      return (
        `<li${fact.soft ? ' class="muted"' : ''}><span class="fact-topic">${esc(topic)}</span>` +
        `${esc(fact.text)}${nextStepMarkup(bank, fact)}</li>`
      );
    })
    .join('');

  return (
    `<article class="report-stop" style="--strand:${esc(strand.color)}">` +
    '<div class="report-stop-side">' +
    '<div class="report-stop-head">' +
    shapeSVG(strand.shape) +
    '<div>' +
    `<p class="jr-kicker">${String(index + 1).padStart(2, '0')} · ${esc(LABELS[index])}</p>` +
    `<h3>${score === null ? 'Not assessed' : `${esc(score)} / 100`}</h3>` +
    `<p>${band ? BAND_TEXT[band] : 'No scored answer at this stop'}</p>` +
    '</div></div>' +
    scoreBar(score) +
    illustration(strand.id) +
    '</div>' +
    '<div class="report-stop-body">' +
    `<p>${esc(strand.description)}</p>` +
    `<ul class="facts">${factMarkup}</ul>` +
    '<h4>Resources to try</h4>' +
    picksMarkup +
    more +
    '</div></article>'
  );
}

/** The stops, with picks for `size` (null: no size). Each call starts a fresh set of used resources. */
function stopsMarkup({ bank, strands, resources, profileData, scoresById, factsByStrand, images, history, vectors, size, sizes }) {
  const used = new Set();
  return strands
    .map((strand, index) =>
      stopMarkup(bank, strand, index, scoresById, factsByStrand, resources, profileData, used, images, strands, history, vectors, size, sizes),
    )
    .join('');
}

/** The report opens with the seat the visitor chose, in the words the seat chooser labels it with. */
export function seatLabel(bank, profileData) {
  const seat = bank.scenarios.find((scenario) => scenario.id === bank.seat);
  return seat?.options.find((option) => option.id === profileData.role)?.label || '';
}

function reportMarkup({ sharing, estimating = false, sizeStep = '', stops, bank, strands, profileData }) {

  return (
    '<div class="report-inner">' +
    '<header class="report-hero">' +
    '<picture class="report-hero-pic" aria-hidden="true">' +
    // The animated edition ends on the same atelier keyframe the stage shows, so the report opens on it too.
    (videoEdition
      ? '<img src="media/videos/results.webp" alt="" decoding="async">'
      : '<source type="image/avif" srcset="media/results.avif">' +
        '<img src="media/results.webp" alt="" decoding="async">') +
    '</picture>' +
    '<div class="report-hero-glass">' +
    '<p class="jr-kicker">CRAFT IT 4SD · Your report</p>' +
    '<h2>What you told us,<br><span>stop by stop.</span></h2>' +
    `<p class="report-lede">${esc(seatLabel(bank, profileData))} · ${esc(
      bank.areaWords[profileData.scope],
    )}. These are your observations, not an independent audit of the ecosystem.</p>` +
    '<p class="report-note">Pilot version. The questions are a working draft for review by CRAFT-IT4SD.</p>' +
    '</div></header>' +
    sizeStep +
    `<div class="report-stops">${stops}</div>` +
    '<div id="au-slot"></div>' +
    '<section class="scoring">' +
    threadRule() +
    '<p class="jr-kicker">How the scores are calculated</p>' +
    '<p>Each scored answer carries 0, 1, 2 or 3 points. For each area we divide the mean by 3 and multiply by 100, then round. All questions carry equal weight. Context questions, "Not sure" answers and answers that defer to another seat are excluded. An area with no scored answers is marked Not assessed.</p>' +
    '<p>Early is below 30, developing is 30 to 59, established is 60 to 79, and advanced is 80 to 100. These are pilot bands, not certification. Resources are labelled early, developing or advanced, so established and advanced scores draw on the same ones. A closer-look question counts like any other scored answer. Scores reflect the questions on your route.</p>' +
    "<p>The download keeps the AU survey's 30-statement columns. Each scored choice maps to its related statements: rung 0 → 1, rung 1 → 2, rung 2 → 3 or 4, rung 3 → 5. Repeated observations are averaged." +
    (estimating
      ? ' A statement your route did not ask is filled with an estimate: from your other answers in that area, or with machine learning from plausible scenarios. In the CSV your answers and the estimates are in separate columns: a statement\'s own column holds an answer only, its _estimate column an estimate only, and estimated_statements lists them. They are marked in the Original AU survey. They never enter the scores, bands or resources above. They stay in this page and in the CSV you download, and they are never sent to us.'
      : ' Statements your route did not ask stay blank.') +
    '</p>' +
    '</section>' +
    '<div id="share-slot"></div>' +
    '<div class="report-actions">' +
    '<button class="btn" id="print">Print or save as PDF ↗</button>' +
    '<span class="download-group"><button class="btn outline" id="download">Download CSV</button>' +
    '<span class="download-note">Original AU survey format</span></span>' +
    '<button class="quiet-link" id="restart">Start again</button>' +
    '<a class="quiet-link" href="resources.html">All resources ↗</a>' +
    '</div>' +
    `<p class="report-foot">Your answers stay in your browser${sharing ? ' unless you choose to share them' : ''}. CRAFT IT 4SD · Pilot assessment</p>` +
    EU_FUNDING +
    '</div>'
  );
}

function animateResults(resultEl) {
  if (motionOff()) return;

  resultEl.querySelectorAll('.radar-point').forEach((pointEl, index) => {
    pointEl.animate(
      [
        { transform: `translate(${index % 2 ? 160 : -160}px,-120px) rotate(-200deg) scale(2)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 1100, delay: 140 + index * 85, easing: EASE.out, fill: 'backwards' },
    );
  });

  resultEl
    .querySelector('.radar-wipe')
    .animate([{ transform: 'translateX(-500px)' }, { transform: 'translateX(0)' }], {
      duration: 1400,
      delay: 350,
      easing: EASE.out,
      fill: 'backwards',
    });

  const start = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / 1200);
    resultEl.querySelectorAll('[data-score]').forEach((el) => {
      const target = Number(el.dataset.score);
      el.innerHTML = `${Math.round(target * (1 - (1 - progress) ** 3))}<small>/ 100</small>`;
    });
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * `collection` is { config, fetchFn }: the normalised data/collection.json and
 * the fetch to send with. The share card appears only when config.enabled.
 */
export function showReport({ bank, state, strands, resources, images = {}, estimates = null, vectors = null, sizeModel = null, resourceSizes = null, resultEl, reportEl, onRestart, collection }) {
  const scoresById = scores(bank, state);
  const factsByStrand = facts(bank, state);
  const profileData = profile(bank, state);

  resultEl.innerHTML = resultsMarkup(strands, scoresById);
  resultEl.hidden = false;
  reportEl.hidden = false;

  // The size step: only for desks that have it, and only with both data files. The size steers the picks and
  // nothing else; the scores, facts and CSV above are computed without it.
  const sizes = resourceSizes?.sizes ?? null;
  const sizeOn = Boolean(sizeModel && sizes && sizeDesks.includes(profileData.desk));
  const answers = Object.fromEntries(state.history.map((h) => [h.scenarioId, h.optionId]));
  const estimate = sizeOn ? estimateSize(sizeModel, profileData.desk, answers) : null;
  let chosen = sizeOn ? storedSize() : null;
  const rankingSize = () => (sizeOn ? effectiveSize(chosen, estimate).size : null);
  const stopsFor = () =>
    stopsMarkup({
      bank, strands, resources, profileData, scoresById, factsByStrand, images,
      history: state.history, vectors, size: rankingSize(), sizes: sizeOn ? sizes : null,
    });

  reportEl.innerHTML = reportMarkup({
    bank,
    strands,
    profileData,
    sharing: Boolean(collection?.config?.enabled),
    estimating: Boolean(usableEstimates(bank, estimates)),
    sizeStep: sizeOn ? sizeStepMarkup(chosen, estimate) : '',
    stops: stopsFor(),
  });

  mountAuSurvey(reportEl.querySelector('#au-slot'), bank, state, estimates);

  // Everything that belongs to the stops, so it runs for the first render and for each re-render after a size change.
  const wireStops = (stopsEl) => {
    watchStops(stopsEl);
    armCardImages(stopsEl);
  };
  wireStops(reportEl.querySelector('.report-stops'));
  armCardImages(reportEl);

  if (sizeOn) {
    const stepEl = reportEl.querySelector('.size-step');
    const statusEl = stepEl.querySelector('.size-status');
    stepEl.addEventListener('click', (event) => {
      const button = event.target.closest('.size-opt');
      if (!button) return;
      chosen = chosen === button.dataset.size ? null : button.dataset.size;
      storeSize(chosen);
      stepEl.querySelectorAll('.size-opt').forEach((el) => {
        el.setAttribute('aria-pressed', String(el.dataset.size === chosen));
      });
      statusEl.textContent = sizeStatus(chosen, estimate);

      // Re-render the stops in place: same scroll position, drawings that were already drawn stay drawn, focus
      // stays on the button (it is outside the replaced part). The results and radar are not touched.
      const stopsEl = reportEl.querySelector('.report-stops');
      const drawn = [...stopsEl.querySelectorAll('.report-stop')].map((el) => el.classList.contains('is-drawn'));
      const y = window.scrollY;
      stopsEl.innerHTML = stopsFor();
      stopsEl.querySelectorAll('.report-stop').forEach((el, i) => {
        if (drawn[i]) el.classList.add('art-armed', 'is-drawn');
      });
      wireStops(stopsEl);
      if (window.scrollY !== y) window.scrollTo(0, y);
    });
  }

  mountShareCard(reportEl.querySelector('#share-slot'), {
    config: collection?.config,
    optionIds: optionIds(state),
    fetchFn: collection?.fetchFn,
    // Only a desk with the size step can have chosen a size; the estimate never goes.
    getSize: sizeOn ? () => chosen : null,
  });

  reportEl.querySelector('#print').onclick = () => window.print();
  reportEl.querySelector('#restart').onclick = onRestart;
  reportEl.querySelector('#download').onclick = () => {
    const url = URL.createObjectURL(
      new Blob([CSV_BOM + toCSV(exportRow(bank, state, bank.stops, usableEstimates(bank, estimates)))], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'craftit-au-answers.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  animateResults(resultEl);
}
