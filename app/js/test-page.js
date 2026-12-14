/**
 * The /test bench (CF-C036): one document, three labelers.
 *
 * Everything that shapes what the visitor sees — the URL override, the number
 * formatting, the escaping, the cards that the API reply turns into — is a pure
 * function exported at the bottom of this file, so app/tests/test-page.test.mjs
 * can hold it up without a browser. Only `start()` touches the document, and it
 * is called when there is one.
 *
 * The API lives on p1. Its address is the DEFAULT_API_BASE below, or whatever
 * `?api=` says, so a local run of the Rust binary can be pointed at without a
 * rebuild. When the API cannot be reached the page keeps its built-in summary of
 * the three methods and says so, rather than showing four empty cards.
 */

import { installCursors } from './cursors.js';

export const DEFAULT_API_BASE = 'https://craftit-wp.92.5.153.117.nip.io/classifier-api';
export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const METHOD_IDS = ['linear', 'mlp', 'gemma', 'all'];

/**
 * What the visitor is shown for each labeler, on the cards and on the answers.
 * The ids the API takes are a separate question and stay untouched.
 */
export const METHOD_DISPLAY_NAMES = {
  linear: 'Fast',
  mlp: 'Linear',
  gemma: 'Smart',
  all: 'Compare all 3',
};

/** The name of a method id, or '' when the id is not one of ours. */
export function methodDisplayName(method) {
  return METHOD_DISPLAY_NAMES[String(method ?? '').toLowerCase()] || '';
}

/** The ids the label vocabulary knows. Anything else from the API stays unstyled. */
export const STRAND_IDS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'];
export const STAGE_IDS = ['early', 'developing', 'advanced'];
export const IMPACT_IDS = ['participant', 'system'];

/** What the labelers cost, from the bench in tools/resource-classifier, used until /methods answers. */
export const BUILT_IN_METHODS = [
  { id: 'linear', name: 'Distilled Linear (q8)', cost: { model_mb: 0.393, peak_rss_mb: 9.6, mean_ms_doc: 1.0 } },
  { id: 'mlp', name: 'Distilled Bottleneck MLP (q8)', cost: { model_mb: 1.71, peak_rss_mb: 17.2, mean_ms_doc: 1.06 } },
  { id: 'gemma', name: 'EmbeddingGemma-2 (Neural Teacher)', cost: { model_mb: 296, peak_rss_mb: 489, mean_ms_doc: 1500 } },
  { id: 'all', name: 'Compare all 3 side-by-side', cost: null },
];

const STAGE_LABELS = { early: 'Early', developing: 'Developing', advanced: 'Advanced' };
const IMPACT_LABELS = { participant: 'Participant', system: 'System' };
const METRIC_LABELS = {
  primary_topic: 'Primary theme',
  topic_top2_recall: 'Theme in top 2',
  primary_strand: 'Primary area',
  strand_top2: 'Area in top 2',
  stage: 'Stage',
  stage_f1: 'Stage F1',
  impact_exact: 'Impact exact',
  impact_f1: 'Impact F1',
  model_mb: 'Model on disk',
  peak_rss_mb: 'Peak RAM',
  mean_ms_doc: 'Mean time / doc',
  cpu_ms_doc: 'CPU time / doc',
};
const ACCURACY_GROUPS = [
  ['cv_vs_human', '5-fold CV vs human labels'],
  ['cv_vs_teacher', '5-fold CV vs EmbeddingGemma-2'],
  ['external_vs_teacher', '23 external websites vs the teacher'],
];

/* ------------------------------------------------------------------ formatting */

/** Escape text for an HTML text node or attribute. Same contract as journey/panel.js. */
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]),
  );

/**
 * The only link worth putting in an `href`: an http(s) address, trimmed, or null.
 *
 * Escaping does not make a scheme safe — `javascript:` and `data:` run when clicked.
 * Same contract as resource-card.js, which answers '' instead of null.
 */
export function safeHref(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

/** A number, or a string that says one. null, "" and "abc" are the absence of a measurement. */
const isFiniteNumber = (value) =>
  typeof value === 'number'
    ? Number.isFinite(value)
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));

/** A 0..1 score as a percentage: 0.342 -> "34.2%". */
export function formatPct(score, digits = 1) {
  if (!isFiniteNumber(score)) return '—';
  const pct = Math.max(0, Math.min(100, Number(score) * 100));
  return `${Number(pct.toFixed(digits))}%`;
}

/** A duration in milliseconds, in the unit that reads best: 1.12 -> "1.1 ms", 1520 -> "1.52 s". */
export function formatMs(ms) {
  if (!isFiniteNumber(ms)) return '—';
  const n = Number(ms);
  if (n < 10) return `${Number(n.toFixed(1))} ms`;
  if (n < 1000) return `${Math.round(n)} ms`;
  return `${Number((n / 1000).toFixed(2))} s`;
}

/** Bytes the way the file chip says them: 1483 -> "1.4 KB", 4_404_019 -> "4.2 MB". */
export function formatBytes(bytes) {
  if (!isFiniteNumber(bytes)) return '—';
  const n = Number(bytes);
  if (n < 1024) return `${Math.round(n)} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb < 10 ? Number(kb.toFixed(1)) : Math.round(kb)} KB`;
  return `${Number((kb / 1024).toFixed(1))} MB`;
}

/** A model size in megabytes, in the unit it belongs to: 0.393 -> "402 KiB", 1.71 -> "1.71 MiB". */
export function formatModelSize(mb) {
  if (!isFiniteNumber(mb)) return '—';
  const n = Number(mb);
  if (n <= 0) return '—';
  if (n < 1) return `${Math.round(n * 1024)} KiB`;
  if (n < 1024) return `${n < 10 ? Number(n.toFixed(2)) : Math.round(n)} MiB`;
  return `${Number((n / 1024).toFixed(2))} GiB`;
}

/** Resident memory: 9.6 -> "9.6 MB", 1600 -> "1.6 GB". */
export function formatRam(mb) {
  if (!isFiniteNumber(mb)) return '—';
  const n = Number(mb);
  return n < 1024 ? `${Number(n.toFixed(1))} MB` : `${Number((n / 1024).toFixed(1))} GB`;
}

/** The one line under a method card: "1.71 MiB · 1.1 ms · 17.2 MB RAM". */
export function costLine(cost) {
  if (!cost) return '';
  return [formatModelSize(cost.model_mb), formatMs(cost.mean_ms_doc), `${formatRam(cost.peak_rss_mb)} RAM`]
    .filter((part) => part && part !== '—')
    .join(' · ');
}

/** A weight turned into a bar width, clamped so a bad score cannot break the layout. */
export function barWidth(weight) {
  if (!isFiniteNumber(weight)) return 0;
  return Math.max(0, Math.min(100, Number(weight) * 100));
}

/** "business.a" when nothing better is known: the id is a fallback, never the label. */
export function prettyId(id) {
  const text = String(id ?? '').replace(/[._-]+/g, ' ').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A strand id only becomes a class when we know that strand's colour. */
export function strandClass(id) {
  return STRAND_IDS.includes(id) ? `tx-s-${id}` : 'tx-s-none';
}

/** A stage or impact id only becomes a class when the vocabulary knows it. */
export function knownClass(id, known, prefix) {
  return known.includes(id) ? `${prefix}-${id}` : '';
}

/* ------------------------------------------------------------------ requests */

/** Is this something a browser may be told to fetch? Only http(s), never javascript:. */
export function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value ?? '').trim());
}

/**
 * Where the classifier API lives: the p1 default, or the `?api=` override, which
 * has to be an http(s) origin or it is ignored. No trailing slash.
 */
export function resolveApiBase(search = '') {
  const raw = String(search ?? '').trim();
  let override = null;
  try {
    override = new URLSearchParams(raw).get('api');
  } catch {
    return DEFAULT_API_BASE;
  }
  if (!override) return DEFAULT_API_BASE;
  const value = override.trim();
  if (!isHttpUrl(value)) return DEFAULT_API_BASE;
  return value.replace(/\/+$/, '');
}

/**
 * The classify URL. The method has to be one of the four the page offers; a
 * filename or title of "" is left out rather than sent empty. `preprocess` is
 * only sent when it is a real boolean, so a caller that says nothing gets the
 * server default and old calls keep the URL they always had.
 */
export function buildClassifyUrl(apiBase, method, filename = '', title = '', preprocess) {
  const base = String(apiBase ?? '').trim().replace(/\/+$/, '');
  if (!isHttpUrl(base)) throw new Error(`classifier API address is not http(s): ${base}`);
  const key = String(method ?? '').toLowerCase();
  if (!METHOD_IDS.includes(key)) throw new Error(`unknown labeling method: ${method}`);
  const q = encodeURIComponent;
  let url = `${base}/classify?method=${q(key)}`;
  const name = String(filename ?? '').trim();
  if (name) url += `&filename=${q(name)}`;
  const head = String(title ?? '').trim();
  if (head) url += `&title=${q(head)}`;
  if (typeof preprocess === 'boolean') url += `&preprocess=${preprocess ? 1 : 0}`;
  return url;
}

/** A file the lab will take: a PDF, and no bigger than the API is set for. */
export function validatePdfFile(file) {
  if (!file) return { ok: false, error: 'Choose a PDF first.' };
  const name = String(file.name ?? '');
  const type = String(file.type ?? '');
  if (!/\.pdf$/i.test(name) && type !== 'application/pdf') {
    return { ok: false, error: 'Only PDF files are labeled here.' };
  }
  const size = Number(file.size ?? 0);
  if (size > MAX_PDF_BYTES) {
    return { ok: false, error: `That PDF is ${formatBytes(size)}. The lab sends files up to ${formatBytes(MAX_PDF_BYTES)}.` };
  }
  return { ok: true, error: '' };
}

/** The first sentence of an API failure, or the status if it said nothing. */
export function errorFromReply(status, body) {
  const said = body && typeof body.error === 'string' ? body.error.trim() : '';
  if (said) return said;
  if (status) return `The classifier API replied ${status}.`;
  return 'The classifier API did not answer.';
}

/* ------------------------------------------------------------------ rendering */

function nameFor(entry, id) {
  return String(entry?.name ?? '').trim() || prettyId(id);
}

/** The weights of one head, heaviest first, so the bars read as a ranking. */
export function sortedWeights(list, limit = Infinity) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((entry) => entry && typeof entry === 'object')
    .slice()
    .sort((a, b) => Number(b?.weight ?? 0) - Number(a?.weight ?? 0))
    .slice(0, limit === Infinity ? undefined : limit);
}

function barRow(entry, { byStrand, fallback }) {
  const id = String(entry.id ?? '');
  const label = nameFor(entry, id);
  const strand = String(entry.strand ?? id.split('.')[0] ?? '');
  const cls = [byStrand ? strandClass(strand) : '', entry.selected === true ? 'is-selected' : ''].filter(Boolean);
  return (
    `<li class="tx-bar ${cls.join(' ')}">` +
    `<span class="tx-bar-label">${esc(label) || esc(prettyId(fallback))}</span>` +
    `<span class="tx-bar-track" aria-hidden="true"><span class="tx-bar-fill" style="width:${barWidth(entry.weight)}%"></span></span>` +
    `<span class="tx-bar-pct">${formatPct(entry.weight)}</span>` +
    `</li>`
  );
}

function barGroup(title, list, { byStrand, fallback, note }) {
  const rows = sortedWeights(list);
  if (!rows.length) return '';
  return (
    `<div class="tx-group">` +
    `<h4 class="tx-group-title">${esc(title)}${note ? `<span class="tx-group-note">${esc(note)}</span>` : ''}</h4>` +
    `<ul class="tx-bars">${rows.map((entry) => barRow(entry, { byStrand, fallback })).join('')}</ul>` +
    `</div>`
  );
}

function labelPills(title, ids, weights, { forTopic }) {
  const byId = new Map((Array.isArray(weights) ? weights : []).map((w) => [String(w?.id ?? ''), w]));
  const pills = (Array.isArray(ids) ? ids : [])
    .map((raw) => {
      const id = String(raw ?? '');
      const entry = byId.get(id);
      const cls = strandClass(forTopic ? String(entry?.strand ?? id.split('.')[0]) : id);
      return `<span class="tx-chip ${cls}">${esc(nameFor(entry, id))}</span>`;
    })
    .join('');
  if (!pills) return '';
  return `<div class="tx-labels-row"><span class="tx-labels-key">${esc(title)}</span><div class="tx-labels-chips">${pills}</div></div>`;
}

function accuracyTable(accuracy) {
  if (!accuracy || typeof accuracy !== 'object') return '';
  const rows = [];
  for (const [key, heading] of ACCURACY_GROUPS) {
    const block = accuracy[key];
    if (!block || typeof block !== 'object') continue;
    const metrics = Object.keys(METRIC_LABELS)
      .filter((metric) => isFiniteNumber(block[metric]))
      .map((metric) => `<tr><th scope="row">${esc(METRIC_LABELS[metric])}</th><td>${formatPct(block[metric])}</td></tr>`)
      .join('');
    if (!metrics) continue;
    const n = isFiniteNumber(block.n) ? `<span class="tx-table-n">n=${Math.round(Number(block.n))}</span>` : '';
    rows.push(`<tr class="tx-table-head"><th colspan="2" scope="colgroup">${esc(heading)}${n}</th></tr>${metrics}`);
  }
  const cost = accuracy.cost;
  if (cost && typeof cost === 'object') {
    const cells = [
      ['model_mb', formatModelSize(cost.model_mb)],
      ['peak_rss_mb', formatRam(cost.peak_rss_mb)],
      ['mean_ms_doc', formatMs(cost.mean_ms_doc)],
      ['cpu_ms_doc', formatMs(cost.cpu_ms_doc)],
    ]
      .filter(([, value]) => value !== '—')
      .map(([metric, value]) => `<tr><th scope="row">${esc(METRIC_LABELS[metric])}</th><td>${esc(value)}</td></tr>`)
      .join('');
    if (cells) rows.push(`<tr class="tx-table-head"><th colspan="2" scope="colgroup">Cost per document</th></tr>${cells}`);
  }
  if (!rows.length) return '';
  return (
    `<div class="tx-group">` +
    `<h4 class="tx-group-title">Benchmarked accuracy and resource weights</h4>` +
    `<table class="tx-table"><tbody>${rows.join('')}</tbody></table>` +
    `</div>`
  );
}

function neighbourRows(neighbours) {
  return neighbours
    .slice(0, 5)
    .map((item, i) => {
      const topics = (Array.isArray(item?.topics) ? item.topics : [])
        .map((id) => `<span class="tx-ev-topic ${strandClass(String(id).split('.')[0])}">${esc(prettyId(id))}</span>`)
        .join('');
      const stage = STAGE_LABELS[String(item?.stage ?? '')] || '';
      const href = safeHref(item?.link);
      const row =
        `<span class="tx-ev-rank" aria-hidden="true">${i + 1}</span>` +
        `<span class="tx-ev-body"><span class="tx-ev-name">${esc(nameFor(item, item?.id))}` +
        `${href ? '<span class="tx-ev-ext" aria-hidden="true"> ↗</span>' : ''}</span>` +
        `${topics || stage ? `<span class="tx-ev-meta">${topics}${stage ? `<span class="tx-ev-stage">${esc(stage)}</span>` : ''}</span>` : ''}</span>` +
        `<span class="tx-ev-score">${formatPct(item?.score)}</span>`;
      return href
        ? `<li class="tx-ev-item tx-ev-item-link">` +
          `<a class="tx-ev-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${row}</a>` +
          `</li>`
        : `<li class="tx-ev-item">${row}</li>`;
    })
    .join('');
}

function featurePills(features) {
  return features
    .slice(0, 12)
    .map((item) => {
      const term = String(item?.term ?? item?.name ?? item?.id ?? '').trim();
      if (!term) return '';
      const weight = isFiniteNumber(item?.weight) ? item.weight : item?.score;
      return `<li class="tx-ev-word">${esc(term)}<span class="tx-ev-word-w">${formatPct(weight)}</span></li>`;
    })
    .filter(Boolean)
    .join('');
}

/**
 * What a method stood on. Since CF-C046 the API answers with both lists on all
 * three methods, so both are shown, always in the same order: the words first,
 * the resources second, so the three cards keep one rhythm side by side.
 * `kind` + `items` is the older shape and still renders.
 */
function evidenceBlock(evidence) {
  if (!evidence || typeof evidence !== 'object') return '';
  const items = Array.isArray(evidence.items) ? evidence.items : [];
  const features = Array.isArray(evidence.features)
    ? evidence.features
    : evidence.kind === 'features' && items.length
      ? items
      : [];
  const neighbours = Array.isArray(evidence.neighbours)
    ? evidence.neighbours
    : evidence.kind === 'neighbours' && items.length
      ? items
      : [];

  const pills = features.length ? featurePills(features) : '';
  const rows = neighbours.length ? neighbourRows(neighbours) : '';
  return (
    (pills
      ? `<div class="tx-group">` +
        `<h4 class="tx-group-title">Why it says so<span class="tx-group-note">words that pushed the score</span></h4>` +
        `<ul class="tx-ev-words">${pills}</ul>` +
        `</div>`
      : '') +
    (rows
      ? `<div class="tx-group">` +
        `<h4 class="tx-group-title">Why it says so<span class="tx-group-note">nearest library resources</span></h4>` +
        `<ol class="tx-ev-list tx-ev-neighbours">${rows}</ol>` +
        `</div>`
      : '')
  );
}

/**
 * One method's answer as a card: the labels it picked, the weight behind every
 * one of them, what the bench says about how often it is right, and the evidence
 * it stands on. A method that failed comes back as a card that says so.
 */
export function renderResultCard(result) {
  const entry = result && typeof result === 'object' ? result : {};
  const method = String(entry.method ?? '').toLowerCase();
  const backend = String(entry.method_name ?? '').trim();
  const shown = methodDisplayName(method);
  const name = shown || backend || prettyId(method) || 'Method';
  // the model behind the name the visitor clicked, kept small so the names match the cards
  const model = shown && backend && backend !== shown ? `<p class="tx-card-model">${esc(backend)}</p>` : '';
  const head =
    `<header class="tx-card-head">` +
    `<div class="tx-card-names"><h3 class="tx-card-title">${esc(name)}</h3>${model}</div>` +
    `<p class="tx-card-times"><span>labeling ${formatMs(entry.classify_ms)}</span><span>total ${formatMs(entry.total_ms)}</span></p>` +
    `</header>`;

  if (entry.error) {
    return (
      `<article class="tx-card tx-card-error" data-method="${esc(method)}">` +
      head +
      `<p class="tx-card-error-line" role="alert">${esc(String(entry.error))}</p>` +
      `</article>`
    );
  }

  const labels = entry.labels && typeof entry.labels === 'object' ? entry.labels : {};
  const weights = entry.weights && typeof entry.weights === 'object' ? entry.weights : {};
  const stage = STAGE_LABELS[String(labels.stage ?? '')] || prettyId(labels.stage);
  const stageChip = labels.stage ? `<span class="tx-chip tx-stage ${knownClass(String(labels.stage), STAGE_IDS, 'tx-stage')}">${esc(stage)}</span>` : '';
  const impacts = (Array.isArray(labels.impact) ? labels.impact : [])
    .map((id) => `<span class="tx-chip tx-impact ${knownClass(String(id), IMPACT_IDS, 'tx-impact')}">${esc(IMPACT_LABELS[String(id)] || prettyId(id))}</span>`)
    .join('');

  return (
    `<article class="tx-card" data-method="${esc(method)}">` +
    head +
    `<div class="tx-labels">` +
    labelPills('Themes', labels.topics, weights.topics, { forTopic: true }) +
    labelPills('Areas', labels.strands, weights.strands, { forTopic: false }) +
    (stageChip || impacts
      ? `<div class="tx-labels-row"><span class="tx-labels-key">Stage &amp; impact</span><div class="tx-labels-chips">${stageChip}${impacts}</div></div>`
      : '') +
    `</div>` +
    barGroup('Theme weights', weights.topics, { byStrand: true, fallback: 'theme', note: 'all 12, heaviest first' }) +
    barGroup('Area weights', weights.strands, { byStrand: true, fallback: 'strand', note: 'the six areas' }) +
    barGroup('Stage weights', weights.stage, { byStrand: false, fallback: 'stage', note: '' }) +
    barGroup('Impact weights', weights.impact, { byStrand: false, fallback: 'impact', note: 'each claim on its own' }) +
    accuracyTable(entry.accuracy) +
    evidenceBlock(entry.evidence) +
    `</article>`
  );
}

/** A whole number the way the strip says it: 172364 -> "172,364", nothing said -> "—". */
const count = (value) => (isFiniteNumber(value) ? Math.round(Number(value)).toLocaleString('en-GB') : '—');

/**
 * One line on what preprocessing did to the PDF, so a before/after pair of
 * screenshots says which mode ran and what it cost. A count of zero is left out
 * rather than reported, so a four-page memo reads "Cleaned PDF · 4 pages".
 */
function preprocessLine(preprocessing) {
  if (!preprocessing || typeof preprocessing !== 'object') return '';
  if (preprocessing.enabled === false) {
    return '<p class="tx-prep-bar tx-prep-bar-raw">Raw PDF text (preprocessing off)</p>';
  }
  if (preprocessing.enabled !== true) return '';
  const num = (value) => (isFiniteNumber(value) && Number(value) > 0 ? Math.round(Number(value)) : null);
  const parts = [];
  const pages = num(preprocessing.pages);
  if (pages !== null) parts.push(`${count(pages)} ${pages === 1 ? 'page' : 'pages'}`);
  const removed = [
    [num(preprocessing.headers_footers_removed), 'header/footer', 'headers/footers'],
    [num(preprocessing.toc_lines_removed), 'ToC line', 'ToC'],
    [num(preprocessing.boilerplate_lines_removed), 'boilerplate line', 'boilerplate'],
  ]
    .filter(([value]) => value !== null)
    .map(([value, one, many]) => `${count(value)} ${value === 1 ? one : many}`)
    .join(', ');
  if (removed) parts.push(`${removed} removed`);
  const dehyphenated = num(preprocessing.dehyphenated);
  if (dehyphenated !== null) parts.push(`${count(dehyphenated)} dehyphenated`);
  const sections = (Array.isArray(preprocessing.sections_found) ? preprocessing.sections_found : [])
    .map((name) => String(name ?? '').trim())
    .filter(Boolean);
  if (sections.length) parts.push(`${sections.length === 1 ? 'Section' : 'Sections'}: ${esc(sections.join(', '))}`);
  return `<p class="tx-prep-bar"><strong>Cleaned PDF</strong>${parts.length ? ` · ${parts.join(' · ')}` : ''}</p>`;
}

/** The extraction strip: what the PDF turned into before anything was labeled. */
export function renderDocument(doc) {
  // the classify endpoint nests this block under payload.document; the paste path hands it over flat
  const inner =
    doc && typeof doc === 'object' && doc.document && typeof doc.document === 'object' ? doc.document : doc;
  const data = inner && typeof inner === 'object' ? inner : {};
  // only the first used_words were scored, so the full word count would overstate what was read
  const words =
    data.truncated && isFiniteNumber(data.used_words)
      ? `${count(data.words)} (first ${count(data.used_words)} scored)`
      : count(data.words);
  const facts = [
    ['Words', words],
    ['Characters', count(data.chars)],
    ['Extraction', formatMs(data.extract_ms)],
  ];
  const prep = preprocessLine(data.preprocessing);
  return (
    `<div class="tx-doc">` +
    `<p class="tx-doc-name">${esc(String(data.filename ?? data.title ?? 'Pasted text'))}</p>` +
    prep +
    `<ul class="tx-doc-facts">${facts.map(([key, value]) => `<li><span>${esc(key)}</span><strong>${esc(value)}</strong></li>`).join('')}</ul>` +
    (data.preview
      ? `<details class="tx-doc-preview"><summary>Extracted text</summary><p>${esc(String(data.preview))}</p></details>`
      : '') +
    `</div>`
  );
}

/** The whole answer: the strip, then one card per method, side by side when there is more than one. */
export function renderResults(payload) {
  const data = payload && typeof payload === 'object' ? payload : {};
  const results = Array.isArray(data.results) ? data.results : [];
  const grid =
    results.length >= 3
      ? 'tx-results tx-results-grid tx-results-three'
      : results.length > 1
        ? 'tx-results tx-results-grid'
        : 'tx-results';
  return (
    renderDocument(data) +
    `<div class="${grid}">${results.map((result) => renderResultCard(result)).join('') || '<p class="tx-empty">The API returned no methods.</p>'}</div>`
  );
}

/** A failure that is not one method's fault: the whole request went wrong. */
export function renderErrorBanner(message) {
  return `<div class="tx-alert" role="alert"><strong>The document was not labeled.</strong><span>${esc(message)}</span></div>`;
}

/* ------------------------------------------------------------------ the page */

function start() {
  if (typeof document === 'undefined') return;
  installCursors();

  const $ = (selector) => document.querySelector(selector);
  const apiBase = resolveApiBase(typeof window !== 'undefined' ? window.location.search : '');

  const dropzone = $('#dropzone');
  const fileInput = $('#pdf-input');
  const fileChip = $('#file-chip');
  const fileError = $('#file-error');
  const titleInput = $('#title-input');
  const prepToggle = $('#preprocess-toggle');
  const pasteToggle = $('#paste-toggle');
  const pastePane = $('#paste-pane');
  const pasteText = $('#paste-text');
  const runButton = $('#classify-btn');
  const runError = $('#run-error');
  const runStatus = $('#run-status');
  const elapsed = $('#elapsed');
  const elapsedValue = $('#elapsed-value');
  const resultsStep = $('#results-step');
  const resultsBox = $('#results');
  const docBox = $('#doc-summary');
  if (!dropzone || !runButton) return;

  let chosen = null;
  let timer = null;

  const say = (message) => {
    runStatus.textContent = message || '';
  };

  const fail = (message) => {
    runError.hidden = false;
    runError.innerHTML = renderErrorBanner(message);
  };

  const clearFailure = () => {
    runError.hidden = true;
    runError.textContent = '';
  };

  function showFile(file) {
    const check = validatePdfFile(file);
    if (!check.ok) {
      chosen = null;
      fileChip.hidden = true;
      fileError.hidden = false;
      fileError.textContent = check.error;
      fileInput.value = '';
      return;
    }
    fileError.hidden = true;
    chosen = file;
    $('#file-name').textContent = file.name;
    $('#file-size').textContent = formatBytes(file.size);
    fileChip.hidden = false;
    if (!titleInput.value.trim()) titleInput.value = file.name.replace(/\.pdf$/i, '');
    say('');
  }

  function forgetFile() {
    chosen = null;
    fileInput.value = '';
    fileChip.hidden = true;
    fileError.hidden = true;
  }

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    fileInput.click();
  });
  fileInput.addEventListener('change', () => showFile(fileInput.files[0]));

  for (const event of ['dragenter', 'dragover']) {
    dropzone.addEventListener(event, (e) => {
      e.preventDefault();
      dropzone.classList.add('is-over');
    });
  }
  const stopOver = (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-over');
  };
  dropzone.addEventListener('dragleave', stopOver);
  dropzone.addEventListener('drop', (event) => {
    stopOver(event);
    const file = event.dataTransfer?.files?.[0];
    if (file) showFile(file);
  });

  $('#file-clear').addEventListener('click', forgetFile);

  pasteToggle.addEventListener('click', () => {
    const open = pasteToggle.getAttribute('aria-expanded') !== 'true';
    pasteToggle.setAttribute('aria-expanded', String(open));
    pastePane.hidden = !open;
    pasteToggle.querySelector('.tx-caret').textContent = open ? '↑' : '↓';
    if (open) pasteText.focus();
  });

  const chosenMethod = () => document.querySelector('input[name="method"]:checked')?.value ?? 'mlp';
  const runnerName = (method) => (method === 'all' ? 'all three labelers' : methodDisplayName(method) || method);

  function stopTimer() {
    if (timer) clearInterval(timer);
    timer = null;
    elapsed.hidden = true;
  }

  function startTimer() {
    const t0 = Date.now();
    elapsed.hidden = false;
    elapsedValue.textContent = '0 ms';
    timer = setInterval(() => {
      elapsedValue.textContent = formatMs(Date.now() - t0);
    }, 100);
  }

  async function run() {
    clearFailure();
    stopTimer();
    const text = pasteText.value.trim();
    if (!chosen && !text) {
      fail('Add a PDF, or open "Or paste text" and write something for the labelers to read.');
      return;
    }
    const method = chosenMethod();
    const title = titleInput.value.trim();
    const preprocess = prepToggle ? prepToggle.checked : true;
    let url;
    try {
      // text pasted from a page has no PDF furniture to strip, so only an upload answers the toggle
      url = buildClassifyUrl(apiBase, method, chosen ? chosen.name : '', title, chosen ? preprocess : undefined);
    } catch (error) {
      fail(error.message);
      return;
    }

    runButton.disabled = true;
    runButton.setAttribute('aria-busy', 'true');
    say(`${chosen ? `Reading ${chosen.name}` : 'Reading the pasted text'} with ${runnerName(method)}…`);
    startTimer();

    const init = { method: 'POST', headers: {}, body: null };
    if (chosen) {
      init.headers['Content-Type'] = 'application/pdf';
      init.body = chosen;
    } else {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify({ method, title, description: '', text });
    }

    let reply;
    try {
      reply = await fetch(url, init);
    } catch {
      stopTimer();
      runButton.disabled = false;
      runButton.removeAttribute('aria-busy');
      say('');
      resultsStep.hidden = true;
      fail('The browser could not reach it. Check that the API is up, or pass ?api=http://localhost:PORT/classifier-api to use a local run.');
      return;
    }

    let payload = null;
    try {
      payload = await reply.json();
    } catch {
      payload = null;
    }
    stopTimer();
    runButton.disabled = false;
    runButton.removeAttribute('aria-busy');

    if (!reply.ok) {
      say('');
      resultsStep.hidden = true;
      fail(errorFromReply(reply.status, payload));
      return;
    }

    say(`Labeled in ${formatMs(payload?.results?.[0]?.total_ms)} with ${runnerName(method)}.`);
    runError.hidden = true;
    docBox.innerHTML = '';
    resultsBox.innerHTML = renderResults(payload);
    resultsStep.hidden = false;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    resultsStep.querySelector('h2').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  runButton.addEventListener('click', run);

  /** The cost line on a card, from /methods or from the bench. */
  function applyMethods(list) {
    const byId = new Map((Array.isArray(list) ? list : []).map((m) => [String(m?.id ?? ''), m]));
    for (const card of document.querySelectorAll('.tx-method-card')) {
      const id = card.dataset.method;
      const info = byId.get(id) || BUILT_IN_METHODS.find((m) => m.id === id) || {};
      const costLineOnCard = card.querySelector('[data-cost]');
      const line = id === 'all' ? 'all three, in one request' : costLine(info.cost);
      if (costLineOnCard && line) costLineOnCard.textContent = line;
    }
  }

  async function loadMethods() {
    applyMethods(BUILT_IN_METHODS);
    let reply;
    try {
      reply = await fetch(`${apiBase}/methods`, { headers: { Accept: 'application/json' } });
    } catch {
      return;
    }
    if (!reply.ok) return;
    let data;
    try {
      data = await reply.json();
    } catch {
      return;
    }
    if (Array.isArray(data?.methods)) applyMethods(data.methods);
  }

  for (const card of document.querySelectorAll('.tx-method-card')) {
    card.querySelector('input').addEventListener('change', clearFailure);
  }
  pasteText.addEventListener('input', clearFailure);
  fileInput.addEventListener('change', clearFailure);

  loadMethods();
}

start();
