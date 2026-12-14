/**
 * The private results page. It holds no data and has no login: an authorised
 * person chooses a records file, which is read locally in the browser and
 * never uploaded. It shows the total, counts by desk, scope and chosen company
 * size and the mean score per strand (any group under 5 is hidden), and offers
 * the AU CSV.
 *
 * The one place records come from is loadRecordsFromFile. When a real
 * endpoint exists, replace what the file input calls with a function that
 * returns the same text and the rest of the page stays as it is.
 */

import { readRecords, aggregate, recordsToCSV, MIN_CELL } from './responses.js';
import { scenario } from './pathfinder.js';
import { esc } from './journey/panel.js';
import { installCursors } from './cursors.js';

installCursors(); // the pointer glove, before anything else is drawn

const $ = (selector) => document.querySelector(selector);

/** The EU bands, in the wording the report's size step uses, plus those who did not pick one. */
const SIZE_LABELS = {
  micro: 'Under 10 people',
  small: '10 to 49',
  medium: '50 to 249',
  large: '250 or more',
  none: 'Not given',
};

/** The text of the records file the person chose. */
function loadRecordsFromFile(file) {
  return file.text();
}

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function cellValue(cell) {
  return cell.suppressed ? `<span class="is-hidden">fewer than ${MIN_CELL}</span>` : String(cell.count);
}

function breakdownTable(title, rows) {
  return (
    `<section class="plain-card"><h2>${esc(title)}</h2>` +
    '<table class="stat-table"><tbody>' +
    rows.map(([label, cell]) => `<tr><td>${esc(label)}</td><td>${cellValue(cell)}</td></tr>`).join('') +
    '</tbody></table></section>'
  );
}

function meansTable(strands, means) {
  const rows = strands
    .map((strand) => {
      const m = means[strand.id];
      const value = m.suppressed ? `<span class="is-hidden">fewer than ${MIN_CELL}</span>` : `${m.mean} / 100 (${m.n} responses)`;
      return `<tr><td>${esc(strand.short)}</td><td>${value}</td></tr>`;
    })
    .join('');
  return `<section class="plain-card"><h2>Mean score per strand</h2><table class="stat-table"><tbody>${rows}</tbody></table></section>`;
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function show(bank, strands, parsed, estimates = null) {
  const out = $('#results');
  const stats = aggregate(bank, parsed.records);
  const deskLabel = (key) => bank.desks[key].label;
  const scopeLabel = new Map(scenario(bank, bank.scope).options.map((o) => [o.id, o.label]));

  out.innerHTML =
    `<section class="plain-card"><h2>Total</h2><p><strong>${stats.total}</strong> responses` +
    (parsed.skipped ? `<br><span class="note-line">${parsed.skipped} records in the file were left out: another question set version, or answers that do not replay cleanly.</span>` : '') +
    `</p><p class="note-line">Any group with fewer than ${MIN_CELL} responses is hidden, and a second group may be hidden with it so the hidden number cannot be worked out.</p></section>` +
    breakdownTable('By desk', stats.byDesk.map((cell) => [deskLabel(cell.key), cell])) +
    breakdownTable('By scope', stats.byScope.map((cell) => [scopeLabel.get(cell.key), cell])) +
    breakdownTable('By company size', stats.bySize.map((cell) => [SIZE_LABELS[cell.key], cell])) +
    meansTable(strands, stats.meanScores) +
    '<section class="plain-card"><h2>Download</h2>' +
    '<p>One row per response in the AU survey format. This file has every row, so keep it with the same care as the records file.</p>' +
    '<button class="btn" id="csv" type="button">Download AU CSV</button></section>';
  out.hidden = false;

  $('#csv').onclick = () => download('craftit-au-responses.csv', recordsToCSV(bank, parsed.records, estimates));
}

async function init() {
  const status = $('#load-status');
  let bank;
  let strands;
  let estimates = null;
  try {
    [bank, strands] = await Promise.all([loadJSON('data/journey.json'), loadJSON('data/strands.json')]);
  } catch {
    status.textContent = 'The page could not load the question set. Please reload.';
    return;
  }
  // Optional: estimates for statements a route did not ask; the CSV gives each one its own _estimate column, blank without the table.
  estimates = await loadJSON('data/au-estimates.json').catch(() => null);

  $('#records-file').onchange = async (event) => {
    const file = event.target.files[0];
    $('#results').hidden = true;
    if (!file) return;
    const parsed = readRecords(bank, await loadRecordsFromFile(file));
    if (parsed.error) {
      status.textContent = 'That file is not a JSON list of records.';
      return;
    }
    status.textContent = `${file.name} read in this browser.`;
    show(bank, bank.stops.map((id) => strands.find((s) => s.id === id)), parsed, estimates);
  };
}

init();
