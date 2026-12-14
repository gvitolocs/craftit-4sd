/**
 * The "Original AU survey" section of the report: the old survey as the
 * respondent would have filled it in, with values calculated from this
 * journey, and, where the route did not touch a statement, a clearly marked
 * estimate (see ../au-survey.js). Collapsed by default (<details>), opened for
 * print. The dots fill in when it is opened.
 */

import { auSurvey, auSurveyCSV } from '../au-survey.js';
import { CSV_BOM, usableEstimates } from '../pathfinder.js';
import { esc } from './panel.js';

const DOTS = [1, 2, 3, 4, 5];

function dotsMarkup(item, scale) {
  const on = item.step ?? 0;
  const estimated = item.source === 'estimated';
  const label = item.step === null ? 'Not asked on your route' : `${item.step} of 5, ${scale[item.step]}${estimated ? ', estimated' : ''}`;
  return (
    `<span class="au-dots" role="img" aria-label="${esc(label)}">` +
    DOTS.map((n) => `<i class="${n <= on ? 'on' : ''}" style="--k:${n}"></i>`).join('') +
    '</span>'
  );
}

function itemMarkup(item, scale) {
  const estimated = item.source === 'estimated';
  const answer =
    item.source === null
      ? '<span class="au-none">Not asked on your route</span>'
      : `<span class="au-value"><b>${item.value}</b> ${esc(item.label)}${estimated ? ' <em class="au-tag">estimated</em>' : ''}</span>`;
  return (
    `<li class="au-item${estimated ? ' is-estimated' : ''}">` +
    `<span class="au-text">${esc(item.text)}</span>` +
    `<span class="au-answer">${dotsMarkup(item, scale)}${answer}</span>` +
    '</li>'
  );
}

/** What a dimension's score rests on: how many of its statements were answered and how many estimated. */
function rests(section) {
  if (section.estimated === 0) return `rests on ${section.answered} of ${section.total} statements, all answered on your route`;
  if (section.answered === 0) return `rests on estimates alone: none of the ${section.total} statements was answered on your route`;
  return `rests on ${section.answered} answered and ${section.estimated} estimated of ${section.total} statements`;
}

function sectionMarkup(section, index, scale) {
  const score =
    section.auScore === null
      ? '<p class="au-score">AU survey score: not available, because no statement here has a value on your route.</p>'
      : `<p class="au-score">AU survey score: <b>${section.auScore} / 100</b>` +
        `<span>${rests(section)}</span></p>`;
  return (
    '<section class="au-section">' +
    `<p class="jr-kicker">${String(index + 1).padStart(2, '0')}</p>` +
    `<h4>${esc(section.name)}</h4>` +
    `<p class="au-title">${esc(section.title)}</p>` +
    `<ol class="au-items">${section.items.map((item) => itemMarkup(item, scale)).join('')}</ol>` +
    score +
    '</section>'
  );
}

/** Markup for the whole section, from a survey view (auSurvey()). */
export function auSurveyMarkup(survey, scale) {
  const legend = Object.entries(scale)
    .map(([value, label]) => `<li><b>${value}</b> ${esc(label)}</li>`)
    .join('');
  const hasEstimates = survey.estimated > 0;
  const key = hasEstimates
    ? '<p class="au-key">' +
      '<span class="au-key-item"><span class="au-dots" aria-hidden="true"><i class="on"></i></span>Answered: the value comes from your route</span>' +
      '<span class="au-key-item is-estimated"><span class="au-dots" aria-hidden="true"><i class="on"></i></span>' +
      '<span><em class="au-tag">estimated</em> Estimated: from your other answers, or with machine learning from plausible scenarios</span></span>' +
      '</p>'
    : '';
  return (
    '<details class="au-survey" id="au-survey">' +
    '<summary><span class="au-summary-title">Original AU survey</span>' +
    '<span class="au-summary-hint">The old 30-statement survey, filled in from your answers</span>' +
    '<span class="au-toggle" aria-hidden="true"></span></summary>' +
    '<div class="au-body">' +
    '<p class="au-intro">This is the original AU survey with its 30 statements. The values are calculated from the questions you answered here. You did not answer these statements directly.' +
    (hasEstimates ? ' Where your route did not touch a statement, an estimate is shown instead and marked <em class="au-tag">estimated</em>.' : '') +
    '</p>' +
    key +
    '<p class="au-intro">Each AU survey score uses the survey\'s own formula, (mean − 1) × 25, over every statement that has a value' +
    (hasEstimates ? ', answered or estimated, and says how many of each it rests on' : '') +
    '. It is calculated differently from the area scores above, which use your answers only, so the two can differ. That is expected, not an error.</p>' +
    `<ul class="au-legend" aria-label="The survey scale">${legend}</ul>` +
    survey.sections.map((section, index) => sectionMarkup(section, index, scale)).join('') +
    `<p class="au-count">${survey.answered} of ${survey.total} statements had a value on your route.${hasEstimates ? ` The other ${survey.estimated} are estimated.` : ''}</p>` +
    '<button class="btn outline" id="au-download" type="button">Download this view (CSV)</button>' +
    '</div></details>'
  );
}

/** Fill the slot, wire the download, and open the section while printing. */
export function mountAuSurvey(slot, bank, state, estimates = null) {
  if (!slot) return;
  const survey = auSurvey(bank, state, usableEstimates(bank, estimates));
  slot.innerHTML = auSurveyMarkup(survey, bank.auScale);

  const details = slot.querySelector('details');
  slot.querySelector('#au-download').onclick = () => {
    const url = URL.createObjectURL(new Blob([CSV_BOM + auSurveyCSV(survey)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'craftit-original-au-survey.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Print shows the section open, then puts it back as it was.
  let wasOpen = details.open;
  window.addEventListener('beforeprint', () => {
    if (!details.isConnected) return;
    wasOpen = details.open;
    details.open = true;
  });
  window.addEventListener('afterprint', () => {
    if (!details.isConnected) return;
    details.open = wasOpen;
  });
}
