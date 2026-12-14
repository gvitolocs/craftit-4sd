/**
 * CF-C036: the /test bench.
 *
 * The helpers that shape the page are pure, so they are imported and held up to
 * the API contract the classifier on p1 answers to: the address rules, the query
 * rules, the way a number reads, and what a reply turns into. The HTML is read as
 * text rather than parsed — the same way soft-options.test.mjs reads the sheet —
 * because there is no browser here and the structure is what has to be checked:
 * the dropzone, the file input, the four methods, the two files the page loads.
 *
 * The last block is the palette. The lab is allowed no colour that fails WCAG AA
 * for its size, and the strand colours have to be the ones app/data/strands.json
 * says, not a copy that drifted.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  BUILT_IN_METHODS,
  DEFAULT_API_BASE,
  MAX_PDF_BYTES,
  METHOD_DISPLAY_NAMES,
  METHOD_IDS,
  barWidth,
  buildClassifyUrl,
  costLine,
  errorFromReply,
  esc,
  formatBytes,
  formatModelSize,
  formatMs,
  formatPct,
  methodDisplayName,
  renderDocument,
  renderErrorBanner,
  renderResultCard,
  renderResults,
  resolveApiBase,
  safeHref,
  strandClass,
  validatePdfFile,
} from '../js/test-page.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = readFileSync(path.join(here, '../test.html'), 'utf8');
const css = readFileSync(path.join(here, '../css/test.css'), 'utf8');
const pageScript = readFileSync(path.join(here, '../js/test-page.js'), 'utf8');
const strands = JSON.parse(readFileSync(path.join(here, '../data/strands.json'), 'utf8'));

/* ------------------------------------------------------------------ fixtures */

const TOPICS = [
  ['business.a', 'Circular business models', 'business', 0.342],
  ['legislation.a', 'Following new rules', 'legislation', 0.211],
  ['learning.b', 'Skills and training', 'learning', 0.14],
  ['digital.b', 'Data and digital platforms', 'digital', 0.09],
  ['heritage.a', 'Heritage as a source of innovation', 'heritage', 0.07],
  ['ethics.b', 'Inclusion and participation', 'ethics', 0.05],
  ['business.b', 'Collaboration and measuring impact', 'business', 0.03],
  ['learning.a', 'Learning communities and sharing know-how', 'learning', 0.02],
  ['digital.a', 'Access to digital tools', 'digital', 0.02],
  ['heritage.b', 'Passing on craft knowledge', 'heritage', 0.01],
  ['ethics.a', 'Fair use and fair terms', 'ethics', 0.01],
  ['legislation.b', 'Acting on rules', 'legislation', 0.006],
];

/** One method's answer, in the shape POST /classify returns. */
function result(over = {}) {
  return {
    method: 'mlp',
    method_name: 'Distilled Bottleneck MLP (q8)',
    error: null,
    classify_ms: 1.12,
    total_ms: 43.42,
    labels: {
      topics: ['business.a', 'legislation.a'],
      strands: ['business', 'legislation'],
      stage: 'developing',
      impact: ['participant', 'system'],
    },
    weights: {
      topics: TOPICS.map(([id, name, strand, weight], i) => ({
        id,
        name,
        strand,
        weight,
        selected: i < 2,
      })),
      strands: [
        { id: 'business', name: 'Business', weight: 0.481, selected: true },
        { id: 'legislation', name: 'Legislation', weight: 0.3, selected: true },
        { id: 'digital', name: 'Digital', weight: 0.02 },
      ],
      stage: [
        { id: 'developing', weight: 0.562, selected: true },
        { id: 'advanced', weight: 0.3 },
        { id: 'early', weight: 0.138 },
      ],
      impact: [
        { id: 'participant', weight: 0.891, selected: true },
        { id: 'system', weight: 0.204 },
      ],
    },
    evidence: {
      kind: 'neighbours',
      items: [
        { id: 'r001', name: 'Repair café handbook', score: 0.712, topics: ['business.a'], stage: 'developing' },
        { id: 'r002', name: 'EU right to repair', score: 0.61, topics: ['legislation.a'], stage: 'advanced' },
      ],
    },
    accuracy: {
      cv_vs_human: { n: 81, primary_topic: 0.481, primary_strand: 0.605, strand_top2: 0.79, stage: 0.642, stage_f1: 0.44, impact_exact: 0.494, impact_f1: 0.852 },
      cv_vs_teacher: { n: 96, primary_topic: 0.573, topic_top2_recall: 0.74, primary_strand: 0.646, strand_top2: 0.854, stage: 0.771, impact_exact: 0.948 },
      external_vs_teacher: { n: 23, primary_topic: 0.609, primary_strand: 0.609, strand_top2: 0.739, stage: 0.739, impact_exact: 0.913 },
      cost: { model_mb: 1.71, peak_rss_mb: 17.22, mean_ms_doc: 1.06, cpu_ms_doc: 0.87 },
    },
    ...over,
  };
}

/* ------------------------------------------------------------------ helpers */

describe('method names', () => {
  it('renames what the visitor reads and nothing the API takes', () => {
    assert.deepEqual(METHOD_IDS, ['linear', 'mlp', 'gemma', 'all'], 'the ids sent to /classify are untouched');
    assert.deepEqual(Object.keys(METHOD_DISPLAY_NAMES), METHOD_IDS, 'every id has a name, and no name has an id of its own');
    assert.equal(methodDisplayName('linear'), 'Fast');
    assert.equal(methodDisplayName('MLP'), 'Linear', 'an id arrives in any case');
    assert.equal(methodDisplayName('gemma'), 'Smart');
    assert.equal(methodDisplayName('transformer'), '', 'an unknown id keeps the name the API sent');
    assert.equal(methodDisplayName(undefined), '');
  });
});

describe('resolveApiBase', () => {
  it('falls back to p1 with no query at all', () => {
    assert.equal(resolveApiBase(''), DEFAULT_API_BASE);
    assert.equal(resolveApiBase('?method=mlp'), DEFAULT_API_BASE);
    assert.equal(resolveApiBase(undefined), DEFAULT_API_BASE);
  });

  it('takes the ?api= override and drops its trailing slash', () => {
    assert.equal(resolveApiBase('?api=http://localhost:8080/classifier-api/'), 'http://localhost:8080/classifier-api');
    assert.equal(resolveApiBase('?api=http%3A%2F%2F127.0.0.1%3A9%2Fapi%2F%2F'), 'http://127.0.0.1:9/api');
    assert.equal(resolveApiBase('?x=1&api=https%3A%2F%2Fother.test%2Fclassifier-api&y=2'), 'https://other.test/classifier-api');
  });

  it('ignores an override that is not http(s)', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '//only.a.protocol', 'not a url', 'localhost:8080']) {
      assert.equal(resolveApiBase(`?api=${encodeURIComponent(bad)}`), DEFAULT_API_BASE, bad);
    }
  });

  it('ignores an empty override', () => {
    assert.equal(resolveApiBase('?api='), DEFAULT_API_BASE);
    assert.equal(resolveApiBase('?api=%20%20'), DEFAULT_API_BASE);
  });
});

describe('buildClassifyUrl', () => {
  it('names the method and the document', () => {
    assert.equal(
      buildClassifyUrl(DEFAULT_API_BASE, 'mlp', 'Annual report.pdf', 'Annual report'),
      `${DEFAULT_API_BASE}/classify?method=mlp&filename=Annual%20report.pdf&title=Annual%20report`,
    );
  });

  it('accepts each of the four methods, in any case', () => {
    for (const method of ['linear', 'mlp', 'gemma', 'all', 'MLP']) {
      assert.match(buildClassifyUrl(DEFAULT_API_BASE, method), new RegExp(`method=${method.toLowerCase()}$`));
    }
  });

  it('refuses a method the page does not offer', () => {
    for (const bad of ['../../etc/passwd', '', 'teacher', 'gemma;rm', 'lin ear']) {
      assert.throws(() => buildClassifyUrl(DEFAULT_API_BASE, bad), /unknown labeling method/, bad);
    }
  });

  it('refuses a base that is not http(s)', () => {
    assert.throws(() => buildClassifyUrl('javascript:alert(1)', 'mlp'), /not http/);
    assert.throws(() => buildClassifyUrl('', 'mlp'), /not http/);
  });

  it('leaves out what was not given, and encodes what was', () => {
    assert.equal(buildClassifyUrl(DEFAULT_API_BASE, 'all'), `${DEFAULT_API_BASE}/classify?method=all`);
    assert.equal(buildClassifyUrl(`${DEFAULT_API_BASE}/`, 'gemma', 'a&b=c.pdf'), `${DEFAULT_API_BASE}/classify?method=gemma&filename=a%26b%3Dc.pdf`);
  });

  it('says whether to clean the PDF, only when it is told', () => {
    assert.equal(
      buildClassifyUrl(DEFAULT_API_BASE, 'mlp', 'Annual report.pdf', 'Annual report', true),
      `${DEFAULT_API_BASE}/classify?method=mlp&filename=Annual%20report.pdf&title=Annual%20report&preprocess=1`,
    );
    assert.equal(
      buildClassifyUrl(DEFAULT_API_BASE, 'mlp', '', '', false),
      `${DEFAULT_API_BASE}/classify?method=mlp&preprocess=0`,
    );
  });

  it('sends no preprocess at all when the caller did not answer with a boolean', () => {
    // a request written before the toggle existed, or one that passes a string, gets the server default
    const before = `${DEFAULT_API_BASE}/classify?method=mlp&filename=a.pdf&title=A`;
    for (const unset of [undefined, null, '', '1', '0', 1, 0, {}, NaN]) {
      assert.equal(buildClassifyUrl(DEFAULT_API_BASE, 'mlp', 'a.pdf', 'A', unset), before, String(unset));
    }
    assert.equal(buildClassifyUrl(DEFAULT_API_BASE, 'all'), `${DEFAULT_API_BASE}/classify?method=all`);
  });
});

describe('formatting', () => {
  it('reads a 0..1 score as a percentage', () => {
    assert.equal(formatPct(0.342), '34.2%');
    assert.equal(formatPct(1), '100%');
    assert.equal(formatPct(0), '0%');
    assert.equal(formatPct(0.79), '79%');
    assert.equal(formatPct(1.2), '100%');
    assert.equal(formatPct(-0.5), '0%');
    for (const nothing of [null, undefined, '', 'abc', NaN]) assert.equal(formatPct(nothing), '—', String(nothing));
  });

  it('reads a duration in the unit that fits', () => {
    assert.equal(formatMs(1.12), '1.1 ms');
    assert.equal(formatMs(0.87), '0.9 ms');
    assert.equal(formatMs(43.42), '43 ms');
    assert.equal(formatMs(999), '999 ms');
    assert.equal(formatMs(1520), '1.52 s');
    assert.equal(formatMs(42.3), '42 ms');
    for (const nothing of [null, undefined, 'slow']) assert.equal(formatMs(nothing), '—', String(nothing));
  });

  it('reads bytes and megabytes the way the cards say them', () => {
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1483), '1.4 KB');
    assert.equal(formatBytes(4_404_019), '4.2 MB');
    assert.equal(formatModelSize(0.393), '402 KiB');
    assert.equal(formatModelSize(1.71), '1.71 MiB');
    assert.equal(formatModelSize(296), '296 MiB');
    assert.equal(formatModelSize(1600), '1.56 GiB');
    assert.equal(costLine({ model_mb: 1.71, peak_rss_mb: 17.2, mean_ms_doc: 1.06 }), '1.71 MiB · 1.1 ms · 17.2 MB RAM');
    assert.deepEqual(
      BUILT_IN_METHODS.filter((m) => m.cost).map((m) => costLine(m.cost)),
      ['402 KiB · 1 ms · 9.6 MB RAM', '1.71 MiB · 1.1 ms · 17.2 MB RAM', '296 MiB · 1.5 s · 489 MB RAM'],
    );
  });

  it('clamps a weight into a bar width', () => {
    assert.equal(barWidth(0.342), 34.2);
    assert.equal(barWidth(0), 0);
    assert.equal(barWidth(1), 100);
    assert.equal(barWidth(9), 100);
    assert.equal(barWidth('nonsense'), 0);
  });

  it('only lets a known strand colour a surface', () => {
    assert.equal(strandClass('business'), 'tx-s-business');
    assert.equal(strandClass('learning'), 'tx-s-learning');
    assert.equal(strandClass('"><script>'), 'tx-s-none');
    assert.equal(strandClass(undefined), 'tx-s-none');
  });
});

describe('safeHref', () => {
  it('takes an http(s) address, trimmed, and nothing else', () => {
    assert.equal(safeHref('https://craft-it4sd.eu/example.pdf'), 'https://craft-it4sd.eu/example.pdf');
    assert.equal(safeHref('  http://a.test/x  '), 'http://a.test/x');
  });

  it('refuses every scheme that runs, and everything that is not an address', () => {
    for (const bad of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      '  javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      'vbscript:msgbox(1)',
      '//only.a.protocol',
      'craft-it4sd.eu/example.pdf',
      '',
      '   ',
      null,
      undefined,
      42,
      {},
    ]) {
      assert.equal(safeHref(bad), null, String(bad));
    }
  });
});

describe('esc', () => {
  it('escapes every character that could open a tag or close an attribute', () => {
    assert.equal(esc('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    assert.equal(esc("Tom & Jerry's"), 'Tom &amp; Jerry&#39;s');
    assert.equal(esc(null), '');
    assert.equal(esc(undefined), '');
  });

  it('escapes before anything else formats', () => {
    assert.equal(renderErrorBanner('bad <script>'), '<div class="tx-alert" role="alert"><strong>The document was not labeled.</strong><span>bad &lt;script&gt;</span></div>');
  });
});

describe('validatePdfFile', () => {
  it('takes a PDF and nothing else', () => {
    assert.equal(validatePdfFile(null).ok, false);
    assert.equal(validatePdfFile({ name: 'notes.txt', size: 10, type: 'text/plain' }).ok, false);
    assert.equal(validatePdfFile({ name: 'deck.pptx', size: 10, type: '' }).ok, false);
    assert.equal(validatePdfFile({ name: 'report.PDF', size: 10, type: '' }).ok, true);
    assert.equal(validatePdfFile({ name: 'no-extension', size: 10, type: 'application/pdf' }).ok, true);
  });

  it('turns away a PDF past 20 MB, and says by how much', () => {
    assert.equal(validatePdfFile({ name: 'a.pdf', size: MAX_PDF_BYTES, type: 'application/pdf' }).ok, true);
    const big = validatePdfFile({ name: 'a.pdf', size: 51_904_102, type: 'application/pdf' });
    assert.equal(big.ok, false);
    assert.equal(big.error, 'That PDF is 49.5 MB. The lab sends files up to 20 MB.');
  });
});

describe('errorFromReply', () => {
  it('prefers what the API said', () => {
    assert.equal(errorFromReply(400, { error: 'The PDF has no text layer.' }), 'The PDF has no text layer.');
  });

  it('falls back to the status, then to a plain line', () => {
    assert.equal(errorFromReply(502, {}), 'The classifier API replied 502.');
    assert.equal(errorFromReply(0, null), 'The classifier API did not answer.');
    assert.equal(errorFromReply(404, '<html>nope</html>'), 'The classifier API replied 404.');
  });
});

/* ------------------------------------------------------------------ rendering */

describe('renderResultCard', () => {
  const card = renderResultCard(result());

  /** The bars of one weight group, and how many of them the model picked. */
  function group(title) {
    const at = card.indexOf(`>${title}<`);
    assert.ok(at >= 0, `no ${title} group on the card`);
    const start = card.indexOf('<ul class="tx-bars">', at);
    const rows = card.slice(start, card.indexOf('</ul>', start));
    return { rows, count: (rows.match(/<li class="tx-bar/g) || []).length, picked: (rows.match(/is-selected/g) || []).length };
  }

  it('names the method the visitor clicked, with the model behind it', () => {
    assert.match(card, /<h3 class="tx-card-title">Linear<\/h3>/, 'the card answers to the name on the selector');
    assert.match(card, /<p class="tx-card-model">Distilled Bottleneck MLP \(q8\)<\/p>/, 'the backend keeps a quiet line');
    assert.match(card, /labeling 1\.1 ms/);
    assert.match(card, /total 43 ms/);
    assert.match(card, /data-method="mlp"/);
  });

  it('titles every card with the name of its own selector card', () => {
    for (const [method, title] of [
      ['linear', 'Fast'],
      ['mlp', 'Linear'],
      ['gemma', 'Smart'],
    ]) {
      assert.match(renderResultCard(result({ method })), new RegExp(`<h3 class="tx-card-title">${title}</h3>`), method);
    }
    // an id the page does not offer keeps whatever name the API sent
    assert.match(
      renderResultCard({ method: 'unknown-x', method_name: 'Some Other Labeler', classify_ms: 1, total_ms: 1 }),
      /<h3 class="tx-card-title">Some Other Labeler<\/h3>/,
    );
    assert.match(renderResultCard({ method: 'unknown-x' }), /<h3 class="tx-card-title">Unknown x<\/h3>/, 'the id is the fallback');
  });

  it('shows the picked labels as pills, in the colour of their strand', () => {
    assert.match(card, /tx-chip tx-s-business">Circular business models/);
    assert.match(card, /tx-chip tx-s-legislation">Following new rules/);
    assert.match(card, /tx-chip tx-s-business">Business<\/span>/);
    assert.match(card, /tx-chip tx-s-legislation">Legislation<\/span>/);
    assert.match(card, /tx-stage tx-stage-developing">Developing/);
    assert.match(card, /tx-impact tx-impact-participant">Participant/);
    assert.match(card, /tx-impact tx-impact-system">System/);
  });

  it('puts every label key above its chips, so a wrapped pill never lands under the key', () => {
    for (const key of ['Themes', 'Areas', 'Stage &amp; impact']) {
      assert.ok(
        card.includes(`<div class="tx-labels-row"><span class="tx-labels-key">${key}</span><div class="tx-labels-chips">`),
        `${key} nests its pills in .tx-labels-chips`,
      );
    }
    assert.equal((card.match(/<div class="tx-labels-row">/g) || []).length, 3);
    assert.equal((card.match(/<div class="tx-labels-chips">/g) || []).length, 3);
    assert.doesNotMatch(card, /<span class="tx-labels-key">[^<]*<\/span><span class="tx-chip/, 'no pill is a flat sibling of its key');

    const bare = renderResultCard(result({ labels: { topics: ['business.a'], strands: [], stage: '', impact: [] } }));
    assert.equal((bare.match(/<div class="tx-labels-chips">/g) || []).length, 1, 'only the rows that have pills are rendered');
  });

  it('charts all 12 theme weights, heaviest first, the chosen two marked', () => {
    const themes = group('Theme weights');
    assert.equal(themes.count, 12, 'every theme gets a bar');
    assert.equal(themes.picked, 2, 'the top two are marked as chosen');
    assert.ok(themes.rows.includes('Circular business models'), 'the heaviest theme is named');
    assert.ok(themes.rows.includes('style="width:34.2%"'), 'and 34.2% across');
    assert.ok(themes.rows.includes('style="width:0.6%"'), 'the lightest still shows');
    assert.ok(themes.rows.indexOf('Circular business models') < themes.rows.indexOf('Acting on rules'), 'sorted descending');
    assert.ok(themes.rows.includes('tx-bar tx-s-heritage'), 'each bar wears its strand colour');
  });

  it('charts the three stages and the two impact claims', () => {
    assert.equal(group('Stage weights').count, 3);
    assert.equal(group('Impact weights').count, 2);
    const stages = group('Stage weights');
    assert.ok(stages.rows.includes('style="width:56.2%"'), 'developing at 56.2%');
    assert.equal(stages.picked, 1);
    assert.ok(group('Impact weights').rows.includes('style="width:89.1%"'), 'participant at 89.1%');
    assert.match(stages.rows, /<span class="tx-bar-label">Developing<\/span>/);
    assert.match(group('Impact weights').rows, /<span class="tx-bar-label">Participant<\/span>/);
  });

  it('charts the areas the themes roll up into', () => {
    const areas = group('Area weights');
    assert.equal(areas.count, 3);
    assert.equal(areas.picked, 2);
    assert.ok(areas.rows.includes('style="width:48.1%"'), 'business at 48.1%');
    assert.match(areas.rows, /<span class="tx-bar-label">Business<\/span>/);
  });

  it('reports the benchmarked accuracy and the cost', () => {
    assert.match(card, /5-fold CV vs human labels<span class="tx-table-n">n=81<\/span>/);
    assert.match(card, /5-fold CV vs EmbeddingGemma-2<span class="tx-table-n">n=96<\/span>/);
    assert.match(card, /23 external websites vs the teacher<span class="tx-table-n">n=23<\/span>/);
    assert.match(card, /<th scope="row">Primary theme<\/th><td>48\.1%<\/td>/);
    assert.match(card, /<th scope="row">Area in top 2<\/th><td>79%<\/td>/);
    assert.match(card, /<th scope="row">Impact F1<\/th><td>85\.2%<\/td>/);
    assert.match(card, /Cost per document/);
    assert.match(card, /<th scope="row">Peak RAM<\/th><td>17\.2 MB<\/td>/);
    assert.match(card, /<th scope="row">Model on disk<\/th><td>1\.71 MiB<\/td>/);
  });

  it('lists the nearest library resources as the evidence', () => {
    assert.match(card, /nearest library resources/);
    assert.match(card, /Repair caf[eé] handbook/);
    assert.match(card, /tx-ev-score">71\.2%/);
    assert.match(card, /tx-ev-topic tx-s-business">Business a</);
  });

  it('lists a neighbour the library has a page for as a link across the whole row', () => {
    const card = renderResultCard(
      result({
        evidence: {
          kind: 'neighbours',
          items: [
            { id: 'r001', name: 'Repair café handbook', score: 0.712, topics: ['business.a'], link: 'https://craft-it4sd.eu/example.pdf' },
            { id: 'r002', name: 'Not in the library', score: 0.61 },
            { id: 'r003', name: 'Hand-edited nonsense', score: 0.5, link: 'javascript:alert(1)' },
            { id: 'r004', name: 'Padded address', score: 0.4, link: '  https://craft-it4sd.eu/other.pdf ' },
          ],
        },
      }),
    );
    assert.ok(
      card.includes(
        '<li class="tx-ev-item tx-ev-item-link"><a class="tx-ev-link" href="https://craft-it4sd.eu/example.pdf" target="_blank" rel="noopener noreferrer">',
      ),
      'the safe link opens the row',
    );
    assert.ok(card.includes('href="https://craft-it4sd.eu/other.pdf"'), 'and a padded one is trimmed');
    assert.equal((card.match(/<a class="tx-ev-link"/g) || []).length, 2, 'only the rows with a http(s) link are anchors');
    assert.ok(card.includes('<li class="tx-ev-item">'), 'a row without a link stays plain');
    assert.ok(!card.includes('javascript:'), 'javascript: never reaches an href, or anywhere else');
    assert.ok(!/href="(?!https?:\/\/)/.test(card), 'every href on the card is http(s)');
  });

  it('keeps a linked row a rank, a body and a score, with the name marked as leaving the page', () => {
    const card = renderResultCard(
      result({
        evidence: {
          kind: 'neighbours',
          items: [
            {
              id: 'r001',
              name: 'Repair café handbook',
              score: 0.712,
              topics: ['business.a'],
              stage: 'developing',
              link: 'https://craft-it4sd.eu/example.pdf',
            },
          ],
        },
      }),
    );
    const row = card.slice(card.indexOf('tx-ev-item-link'), card.indexOf('</ol>'));
    assert.match(row, /^tx-ev-item-link"><a class="tx-ev-link" href="[^"]+" target="_blank" rel="noopener noreferrer"><span class="tx-ev-rank" aria-hidden="true">1<\/span>/);
    assert.match(row, /<span class="tx-ev-body"><span class="tx-ev-name">Repair café handbook<span class="tx-ev-ext" aria-hidden="true"> ↗<\/span>/);
    assert.match(row, /tx-ev-topic tx-s-business">Business a</);
    assert.match(row, /<span class="tx-ev-stage">Developing<\/span>/);
    assert.match(row, /<span class="tx-ev-score">71\.2%<\/span><\/a><\/li>$/, 'the score sits inside the link, so the row reads as one target');
  });

  it('lists the words that pushed the score when the evidence is features', () => {
    const features = renderResultCard(
      result({
        evidence: {
          kind: 'features',
          items: [
            { term: 'refurbishment', weight: 0.41 },
            { term: 'right to repair', weight: 0.22 },
          ],
        },
      }),
    );
    assert.match(features, /words that pushed the score/);
    assert.match(features, /<li class="tx-ev-word">refurbishment<span class="tx-ev-word-w">41%<\/span>/);
    assert.match(features, /right to repair/);
    assert.doesNotMatch(features, /nearest library resources/);
  });

  it('says so, and stays a card, when the method failed', () => {
    const failed = renderResultCard({ method: 'gemma', method_name: 'EmbeddingGemma-2', error: 'GPU busy: llama.cpp not answering on 8897' });
    assert.match(failed, /tx-card-error/);
    assert.match(failed, /role="alert"/);
    assert.match(failed, /GPU busy: llama\.cpp not answering on 8897/);
    assert.doesNotMatch(failed, /tx-bars/, 'a failed method has no weights to chart');
  });

  it('survives an empty or odd reply', () => {
    for (const odd of [undefined, null, {}, { labels: 'no' }, { weights: { topics: [null, 4] } }]) {
      const cardFor = renderResultCard(odd);
      assert.match(cardFor, /<article class="tx-card/);
      assert.doesNotMatch(cardFor, /undefined|NaN/, String(cardFor.slice(0, 60)));
    }
  });

  it('escapes every string the API sent', () => {
    const payload = result({
      method_name: '<script>steal()</script>',
      filename: 'x.pdf',
      labels: { topics: ['"><img src=a onerror=1>'], strands: [], stage: 'developing', impact: [] },
      evidence: { kind: 'neighbours', items: [{ id: 'r', name: '<b>bold</b>', score: 0.5, topics: ['<i>i</i>'] }] },
      accuracy: null,
    });
    const escaped = renderResultCard(payload);
    assert.ok(!escaped.includes('<script>'), 'no script tag reaches the page');
    assert.ok(!escaped.includes('<img'), 'no image tag reaches the page');
    assert.ok(escaped.includes('&lt;script&gt;steal()&lt;/script&gt;'));
    assert.ok(escaped.includes('&quot;&gt;&lt;img src=a onerror=1&gt;'));
    assert.ok(escaped.includes('&lt;b&gt;bold&lt;/b&gt;'));
    assert.ok(escaped.includes('&lt;i&gt;i&lt;/i&gt;'));
  });

  it('keeps an attribute closed whatever the method id says', () => {
    const hostile = renderResultCard(result({ method: '"><svg onload=1>' }));
    assert.match(hostile, /data-method="&quot;&gt;&lt;svg onload=1&gt;"/);
    assert.ok(!hostile.includes('<svg'), 'the tag never opens');
  });
});

/* ---------------------------------------------------- both kinds of evidence */

describe('renderResultCard · both kinds of evidence on all three methods', () => {
  /** What p1 answers under results[].evidence since CF-C046: both lists, together. */
  const both = {
    features: [
      { term: 'refurbishment', score: 0.41 },
      { term: 'right to repair', score: 0.22 },
    ],
    neighbours: [
      {
        id: 'r001',
        name: 'Repair café handbook',
        score: 0.712,
        topics: ['business.a'],
        stage: 'developing',
        link: 'https://craft-it4sd.eu/example.pdf',
      },
      { id: 'r002', name: 'Not in the library', score: 0.61 },
    ],
  };

  it('renders the words and the nearest resources, the words first', () => {
    const card = renderResultCard(result({ evidence: both }));
    const words = card.indexOf('<ul class="tx-ev-words">');
    const neighbours = card.indexOf('<ol class="tx-ev-list tx-ev-neighbours">');
    assert.ok(words > 0, 'the words block is there');
    assert.ok(neighbours > 0, 'the resources block is there');
    assert.ok(words < neighbours, 'the words come before the resources');
    assert.match(card, /<li class="tx-ev-word">refurbishment<span class="tx-ev-word-w">41%<\/span>/);
    assert.match(card, /<span class="tx-ev-score">71\.2%<\/span>/);
    assert.equal((card.match(/tx-ev-words/g) || []).length, 1, 'one words block, not one per list');
    assert.equal((card.match(/tx-ev-neighbours/g) || []).length, 1);
  });

  it('keeps the two groups adjacent siblings, in the order that lines the columns up', () => {
    const joined =
      '<div class="tx-group"><h4 class="tx-group-title">Why it says so<span class="tx-group-note">words that pushed the score</span></h4>' +
      '<ul class="tx-ev-words">';
    const card = renderResultCard(result({ evidence: both }));
    const at = card.indexOf(joined);
    assert.ok(at > 0, 'the words group opens as a tx-group');
    const rest = card.slice(at);
    assert.ok(
      /^<div class="tx-group">[\s\S]*?<\/ul><\/div><div class="tx-group"><h4 class="tx-group-title">Why it says so<span class="tx-group-note">nearest library resources<\/span><\/h4><ol class="tx-ev-list tx-ev-neighbours">/.test(rest),
      'the resources group follows it immediately, as its own tx-group',
    );
    assert.ok(card.indexOf('</article>') > card.indexOf('tx-ev-neighbours'), 'both blocks stay inside the card');
  });

  it('gives Fast, Linear and Smart the same two blocks in the same order', () => {
    for (const method of ['linear', 'mlp', 'gemma']) {
      const card = renderResultCard(result({ method, evidence: both }));
      assert.equal((card.match(/tx-ev-words/g) || []).length, 1, `${method} shows its words`);
      assert.equal((card.match(/tx-ev-neighbours/g) || []).length, 1, `${method} shows its resources`);
      assert.ok(
        card.indexOf('tx-ev-words') < card.indexOf('tx-ev-neighbours'),
        `${method} puts the words first, so the three columns share one rhythm`,
      );
      assert.equal((card.match(/Why it says so/g) || []).length, 2, `${method} titles both groups`);
    }
  });

  it('keeps a resource with a library page clickable, with its ↗', () => {
    const card = renderResultCard(result({ evidence: both }));
    assert.ok(
      card.includes(
        '<li class="tx-ev-item tx-ev-item-link"><a class="tx-ev-link" href="https://craft-it4sd.eu/example.pdf" target="_blank" rel="noopener noreferrer">',
      ),
      'the safe link opens the row',
    );
    assert.equal((card.match(/<a class="tx-ev-link"/g) || []).length, 1, 'only the row with a link is an anchor');
    assert.match(card, /<span class="tx-ev-ext" aria-hidden="true"> ↗<\/span>/);
    assert.match(card, /Not in the library/, 'a resource with no page still reads');
  });

  it('reads the two lists in preference to the older kind + items shape', () => {
    const mixed = renderResultCard(
      result({
        evidence: {
          kind: 'neighbours',
          items: [{ id: 'stale', name: 'Older payload', score: 0.1 }],
          features: [{ term: 'refurbishment', score: 0.41 }],
          neighbours: [{ id: 'r001', name: 'Repair café handbook', score: 0.712 }],
        },
      }),
    );
    assert.match(mixed, /tx-ev-words/);
    assert.match(mixed, /Repair café handbook/);
    assert.doesNotMatch(mixed, /Older payload/, 'items is no longer read once the API names the lists');
  });

  it('still renders a legacy payload that carries only kind + items', () => {
    const features = renderResultCard(
      result({ evidence: { kind: 'features', items: [{ term: 'refurbishment', weight: 0.41 }] } }),
    );
    assert.equal((features.match(/tx-ev-words/g) || []).length, 1);
    assert.doesNotMatch(features, /tx-ev-neighbours|nearest library resources/);

    const neighbours = renderResultCard(
      result({ evidence: { kind: 'neighbours', items: [{ id: 'r001', name: 'Repair café handbook', score: 0.71 }] } }),
    );
    assert.equal((neighbours.match(/tx-ev-neighbours/g) || []).length, 1);
    assert.doesNotMatch(neighbours, /tx-ev-words|words that pushed the score/);
  });

  it('says nothing when a method gave neither list, and nothing usable', () => {
    for (const evidence of [
      null,
      undefined,
      {},
      'no',
      { features: [], neighbours: [] },
      { kind: 'features', items: [] },
      { kind: 'weird', items: [{ term: 'refurbishment' }] },
      { features: 'no', neighbours: 4 },
      { features: [{ score: 0.2 }], neighbours: [] },
      [{ term: 'refurbishment' }],
    ]) {
      const card = renderResultCard(result({ evidence }));
      assert.doesNotMatch(card, /tx-ev-|Why it says so/, JSON.stringify(evidence));
    }
  });

  it('escapes both lists and lets no unsafe address through', () => {
    const hostile = renderResultCard(
      result({
        evidence: {
          features: [{ term: '<b>bold</b>', score: 0.3 }],
          neighbours: [
            { id: 'r', name: '<script>steal()</script>', score: 0.5, link: 'javascript:alert(1)' },
            { id: 'r2', name: 'Safe', score: 0.4, link: 'https://craft-it4sd.eu/ok.pdf' },
          ],
        },
      }),
    );
    assert.ok(!hostile.includes('<script'), 'no tag reaches the page');
    assert.ok(!hostile.includes('<b>'), 'nor does one out of a term');
    assert.match(hostile, /&lt;b&gt;bold&lt;\/b&gt;/);
    assert.ok(!/href="(?!https?:\/\/)/.test(hostile), 'every href is http(s)');
    assert.equal((hostile.match(/<a class="tx-ev-link"/g) || []).length, 1, 'only the safe address becomes a link');
  });
});

describe('renderResults', () => {
  const payload = {
    filename: 'Annual report.pdf',
    title: 'Annual report',
    words: 742,
    chars: 4891,
    preview: 'The firm rebuilt 40 looms in 2025.',
    extract_ms: 42.3,
    results: [result(), result({ method: 'linear', method_name: 'Distilled Linear (q8)' })],
  };

  it('summarises the extraction, with a way to see the text', () => {
    const doc = renderDocument(payload);
    assert.match(doc, /Annual report\.pdf/);
    assert.match(doc, /<span>Words<\/span><strong>742<\/strong>/);
    assert.match(doc, /<span>Characters<\/span><strong>4,891<\/strong>/);
    assert.match(doc, /<span>Extraction<\/span><strong>42 ms<\/strong>/);
    assert.match(doc, /<details class="tx-doc-preview"><summary>Extracted text<\/summary>/);
    assert.match(doc, /The firm rebuilt 40 looms in 2025\./);
  });

  it('escapes the file name it was handed', () => {
    assert.ok(!renderDocument({ filename: '<svg onload=1>', words: 1 }).includes('<svg'));
  });

  it('reads the block the API nests under payload.document', () => {
    const api = {
      ok: true,
      method: 'all',
      document: {
        source: 'pdf',
        title: 'r001',
        filename: 'r001.pdf',
        words: 23719,
        chars: 172364,
        used_words: 900,
        truncated: true,
        preview: 'The mill closed in 1963 and its looms went to a museum.',
        extract_ms: 4203.13,
      },
      results: [result(), result({ method: 'linear', method_name: 'Distilled Linear (q8)' })],
    };
    const rendered = renderResults(api);
    assert.match(rendered, /<p class="tx-doc-name">r001\.pdf<\/p>/);
    assert.ok(!rendered.includes('Pasted text'), 'the uploaded file is not a paste');
    assert.match(rendered, /<span>Words<\/span><strong>23,719 \(first 900 scored\)<\/strong>/);
    assert.match(rendered, /<span>Characters<\/span><strong>172,364<\/strong>/);
    assert.match(rendered, /<span>Extraction<\/span><strong>4\.2 s<\/strong>/);
    assert.match(rendered, /<details class="tx-doc-preview"><summary>Extracted text<\/summary>/);
    assert.match(rendered, /The mill closed in 1963/);
    assert.equal((rendered.match(/class="tx-doc"/g) || []).length, 1, 'one strip, not one per method');
    // flat still works, and a short document is never described as clipped
    assert.match(renderDocument(api.document), /<p class="tx-doc-name">r001\.pdf<\/p>/);
    assert.match(
      renderDocument({ ...api.document, truncated: false }),
      /<span>Words<\/span><strong>23,719<\/strong>/,
    );
  });

  it('lays two methods side by side, and one full width', () => {
    const two = renderResults(payload);
    assert.match(two, /<div class="tx-results tx-results-grid">/);
    assert.equal((two.match(/<article class="tx-card"/g) || []).length, 2);
    const one = renderResults({ ...payload, results: [result()] });
    assert.match(one, /<div class="tx-results">/);
    assert.equal((one.match(/<article class="tx-card"/g) || []).length, 1);
  });

  it('lays three methods side by side in a three-column grid', () => {
    const three = renderResults({
      ...payload,
      results: [
        result(),
        result({ method: 'linear', method_name: 'Distilled Linear (q8)' }),
        result({ method: 'gemma', method_name: 'EmbeddingGemma-2' }),
      ],
    });
    assert.match(three, /<div class="tx-results tx-results-grid tx-results-three">/);
    assert.equal((three.match(/<article class="tx-card"/g) || []).length, 3);
    const four = renderResults({ ...payload, results: [...payload.results, result({ method: 'gemma' }), result({ method: 'all' })] });
    assert.match(four, /<div class="tx-results tx-results-grid tx-results-three">/, 'more than three stays a three-up grid');
  });

  it('says the reply was empty rather than rendering nothing', () => {
    assert.match(renderResults({ results: [] }), /The API returned no methods\./);
    assert.match(renderResults(null), /The API returned no methods\./);
  });
});

/* ------------------------------------------------------------------ preprocessing */

describe('renderDocument · preprocessing strip', () => {
  /** What p1 answers under payload.document.preprocessing since CF-C043. */
  const cleaned = {
    enabled: true,
    raw_words: 23653,
    clean_words: 18412,
    pages: 63,
    headers_footers_removed: 124,
    toc_lines_removed: 48,
    boilerplate_lines_removed: 22,
    dehyphenated: 91,
    sections_found: ['Executive Summary', 'Introduction', 'Conclusion'],
  };

  it('says what was taken out of a long PDF', () => {
    assert.equal(
      renderDocument({ filename: 'a.pdf', preprocessing: cleaned }),
      '<div class="tx-doc"><p class="tx-doc-name">a.pdf</p>' +
        '<p class="tx-prep-bar"><strong>Cleaned PDF</strong> · 63 pages · 124 headers/footers, 48 ToC, 22 boilerplate removed · 91 dehyphenated · Sections: Executive Summary, Introduction, Conclusion</p>' +
        '<ul class="tx-doc-facts"><li><span>Words</span><strong>—</strong></li><li><span>Characters</span><strong>—</strong></li><li><span>Extraction</span><strong>—</strong></li></ul></div>',
    );
  });

  it('reads a short PDF as one clean line, with every zero count left out', () => {
    const short = renderDocument({
      filename: 'memo.pdf',
      preprocessing: { enabled: true, pages: 4, headers_footers_removed: 0, toc_lines_removed: 0, boilerplate_lines_removed: 0, dehyphenated: 0, sections_found: [] },
    });
    assert.match(short, /<p class="tx-prep-bar"><strong>Cleaned PDF<\/strong> · 4 pages<\/p>/);
    assert.doesNotMatch(short, /removed|dehyphenated|Section/, 'nothing was taken out, so nothing is claimed');
    assert.equal((short.match(/class="tx-prep-bar/g) || []).length, 1);
  });

  it('agrees with the number it just said', () => {
    const one = renderDocument({
      filename: 'a.pdf',
      preprocessing: { ...cleaned, pages: 1, headers_footers_removed: 1, toc_lines_removed: 1, dehyphenated: 1, sections_found: ['Abstract'] },
    });
    assert.match(one, /1 page · 1 header\/footer, 1 ToC line, 22 boilerplate removed · 1 dehyphenated · Section: Abstract/);
  });

  it('labels a run with preprocessing off, so a before/after pair reads', () => {
    const raw = renderDocument({ filename: 'a.pdf', preprocessing: { enabled: false, pages: 63, raw_words: 23653 } });
    assert.match(raw, /<p class="tx-prep-bar tx-prep-bar-raw">Raw PDF text \(preprocessing off\)<\/p>/);
    assert.doesNotMatch(raw, /Cleaned PDF|63 pages/);
  });

  it('says nothing when the API never mentioned preprocessing', () => {
    for (const doc of [
      { filename: 'a.pdf' },
      { filename: 'a.pdf', preprocessing: null },
      { filename: 'a.pdf', preprocessing: {} },
      { filename: 'a.pdf', preprocessing: 'yes' },
    ]) {
      assert.doesNotMatch(renderDocument(doc), /tx-prep-bar/, JSON.stringify(doc));
    }
  });

  it('escapes the section names it was handed, and trims the ones it kept', () => {
    const hostile = renderDocument({
      filename: 'a.pdf',
      preprocessing: { enabled: true, pages: 2, sections_found: ['<script>steal()</script>', '"><img src=x onerror=1>', '', '  Conclusion  '] },
    });
    assert.ok(!hostile.includes('<script'), 'no tag reaches the page');
    assert.ok(!hostile.includes('<img'), 'not one opened out of an attribute either');
    assert.match(hostile, /2 pages · Sections: &lt;script&gt;steal\(\)&lt;\/script&gt;, &quot;&gt;&lt;img src=x onerror=1&gt;, Conclusion/);
  });

  it('survives counts that are not counts, and prints no undefined or NaN', () => {
    const odd = renderDocument({
      filename: 'a.pdf',
      preprocessing: { enabled: true, pages: 'many', headers_footers_removed: null, dehyphenated: NaN, sections_found: 'no' },
    });
    assert.ok(!/undefined|NaN|many/.test(odd), odd);
    assert.match(odd, /<strong>Cleaned PDF<\/strong><\/p>/, 'with nothing to report the bar says only which mode ran');
  });

  it('reaches the page through the block the API nests under payload.document', () => {
    const rendered = renderResults({
      document: { source: 'pdf', filename: 'r001.pdf', words: 18412, chars: 120000, extract_ms: 4203, preprocessing: cleaned },
      results: [result()],
    });
    assert.equal((rendered.match(/class="tx-prep-bar"/g) || []).length, 1, 'one strip, not one per method');
    assert.match(rendered, /Cleaned PDF<\/strong> · 63 pages/);
    assert.match(rendered, /<span>Words<\/span><strong>18,412<\/strong>/);
  });
});

/* ------------------------------------------------------------------ the page */

describe('app/test.html', () => {
  it('is a self-contained lab page', () => {
    assert.match(html, /<link rel="stylesheet" href="css\/test\.css" \/>/);
    assert.match(html, /<script type="module" src="js\/test-page\.js"><\/script>/);
    assert.ok(!html.includes('css/style.css'), 'the lab borrows no rule from the app sheet');
    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<html lang="en">/);
  });

  it('carries a dropzone and a file input that accepts a PDF', () => {
    assert.match(html, /id="dropzone"/);
    assert.match(html, /role="button"[\s\S]{0,80}tabindex="0"/);
    assert.match(html, /<input type="file" id="pdf-input" accept="\.pdf,application\/pdf"/);
    assert.match(html, /id="file-clear"/);
    assert.match(html, /up to 20 MB/);
  });

  it('offers the four methods, and one of them is the default', () => {
    const values = [...html.matchAll(/<input[^>]*type="radio" name="method"[^>]*value="([a-z]+)"/g)].map((m) => m[1]);
    assert.deepEqual(values, ['linear', 'mlp', 'gemma', 'all']);
    assert.match(html, /value="mlp" checked/);
    assert.match(html, /id="classify-btn"/);
    assert.match(html, /Or paste text/);
    assert.match(html, /id="title-input"/);
  });

  it('calls the three labelers Fast, Linear and Smart, in the order it sells them', () => {
    for (const [value, title] of [
      ['linear', 'Fast'],
      ['mlp', 'Linear'],
      ['gemma', 'Smart'],
    ]) {
      assert.match(
        html,
        new RegExp(`<div class="tx-method-card" data-method="${value}">[\\s\\S]{0,300}?<span class="tx-method-name">${title} `),
        `the ${value} card is headed ${title}`,
      );
    }
    assert.match(html, /data-method="all">[\s\S]{0,300}?<span class="tx-method-name">Compare all 3/);
    assert.ok(!/tx-method-name">Distilled/.test(html), 'no card is titled by its model any more');
  });

  it('keeps the model each name hides, small and next to the name', () => {
    assert.match(html, /<span class="tx-method-name">Fast <span class="tx-tag">linear q8<\/span>/);
    assert.match(html, /<span class="tx-method-name">Linear <span class="tx-tag">mlp q8<\/span>/);
    assert.match(html, /<span class="tx-method-name">Smart <span class="tx-tag">neural teacher<\/span>/);
  });

  it('announces what it cannot see', () => {
    assert.match(html, /<main class="tx-main">/);
    assert.match(html, /<header class="tx-header">/);
    assert.match(html, /aria-live="polite"/);
    assert.match(html, /role="status"/);
    assert.match(html, /role="alert"/);
    assert.match(html, /<div class="tx-run-error" id="run-error" hidden>/);
    assert.match(html, /aria-labelledby="step-[123]"/);
    assert.match(html, /aria-controls="paste-pane"/);
  });

  it('offers the PDF clean-up, on by default, inside the upload step', () => {
    assert.match(html, /<label class="tx-prep-toggle">/);
    assert.match(html, /<input type="checkbox" id="preprocess-toggle" checked/);
    assert.equal((html.match(/id="preprocess-toggle"/g) || []).length, 1, 'one toggle, not one per step');
    assert.match(html, /Clean PDF before classifying/);
    assert.match(html, /class="tx-prep-hint"/);
    const step1 = html.slice(html.indexOf('id="step-1"'), html.indexOf('id="step-2"'));
    assert.match(step1, /id="preprocess-toggle"/, 'the toggle sits with the upload it governs');
  });

  it('links back to the tool it sits beside', () => {
    assert.match(html, /href="index\.html"/);
    assert.match(html, /href="resources\.html"/);
    assert.match(html, /PILOT DEMO/);
    assert.match(html, /Resource Classifier Test Lab/);
  });

  it('keeps the server to itself: no status pill, no availability chip', () => {
    assert.ok(!html.includes('api-status'), 'the header carries no #api-status');
    assert.ok(!html.includes('p1 API'), 'the header does not name the API');
    assert.ok(!html.includes('data-avail'), 'a method card carries no availability chip');
    assert.ok(!html.includes('AVAILABLE'), 'nothing on the page reads AVAILABLE');
  });

  it('still reads /methods for the cost lines, in silence', () => {
    assert.match(pageScript, /fetch\(`\$\{apiBase\}\/methods`/);
    assert.match(pageScript, /applyMethods\(BUILT_IN_METHODS\)/, 'the built-in lines are there before any reply');
    assert.ok(!pageScript.includes('setPill'), 'the pill plumbing is gone');
    assert.ok(!pageScript.includes('data-avail'), 'no chip is updated any more');
  });

  it('says the card names in the status line, not the model names', () => {
    assert.match(pageScript, /export const METHOD_DISPLAY_NAMES = \{[\s\S]*?linear: 'Fast'[\s\S]*?mlp: 'Linear'[\s\S]*?gemma: 'Smart'/);
    assert.match(
      pageScript,
      /const runnerName = \(method\) => \(method === 'all' \? 'all three labelers' : methodDisplayName\(method\) \|\| method\)/,
      'both status messages go through the same map the cards use',
    );
    for (const stale of ['the linear student', 'the MLP student']) {
      assert.ok(!pageScript.includes(stale), `"${stale}" is no longer what a run is called`);
    }
  });

  it('sends the clean-up choice with an upload, and nothing for a paste', () => {
    assert.match(pageScript, /const prepToggle = \$\('#preprocess-toggle'\)/);
    assert.match(pageScript, /const preprocess = prepToggle \? prepToggle\.checked : true/);
    assert.match(pageScript, /buildClassifyUrl\(apiBase, method,[^)]*chosen \? preprocess : undefined\)/);
  });
});

describe('app/css/test.css', () => {
  /** Relative luminance and contrast, as WCAG defines them. */
  const channel = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const token = (name) => {
    const m = css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`, 'i'));
    assert.ok(m, `--${name} is not in the sheet`);
    return m[1];
  };

  it('keeps every ink at least 4.5:1 against what it sits on', () => {
    const ink = token('ink');
    const paper = token('paper');
    const bg = token('bg');
    const gold = token('gold');
    const pairs = [
      [ink, paper],
      [ink, bg],
      [ink, gold], // the gold button, the gold PDF mark, the gold tile
      [token('muted'), paper],
      [token('muted'), bg],
      [token('gold-deep'), paper], // gold read as words
      [token('gold-deep'), token('gold-tint')],
      [token('sky-deep'), paper], // sky read as words, and the focus ring's ink
      [token('sky-deep'), token('sky-soft')],
      [token('muted'), token('sky-soft')], // the label keys on the predicted-labels tint box
      [ink, token('s-learning-tint')],
      [ink, token('s-business-tint')],
      [ink, token('s-legislation-tint')],
      [ink, token('s-digital-tint')],
      [ink, token('s-heritage-tint')],
      [ink, token('s-ethics-tint')],
      [ink, token('s-none-tint')],
      [ink, token('gold-tint')], // the clean-up toggle, ticked
      [token('muted'), token('gold-tint')], // its hint, on the same tint
      ['#ffffff', ink],
    ];
    for (const [fore, back] of pairs) {
      assert.ok(contrast(fore, back) >= 4.5, `${fore} on ${back} is only ${contrast(fore, back).toFixed(2)}:1`);
    }
  });

  it('tints each strand surface pale enough to hold navy type', () => {
    for (const strand of strands) {
      const tint = token(`s-${strand.id}-tint`);
      assert.ok(contrast(token('ink'), tint) >= 7, `${strand.id} tint too dark for its words`);
      assert.notEqual(tint.toLowerCase(), token('ink'), strand.id);
    }
  });

  it('uses the strand colours the data file names', () => {
    for (const strand of strands) {
      assert.equal(token(`s-${strand.id}`).toLowerCase(), strand.color.toLowerCase(), strand.id);
    }
  });

  it('keeps the three cards side by side and the label rows stacked', () => {
    assert.match(css, /\.tx-wrap\s*\{[^}]*max-width:\s*1400px/, 'the page is wide enough for three columns');
    assert.match(css, /\.tx-results-grid\.tx-results-three\s*\{[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(css, /\.tx-results-grid\.tx-results-three\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(css, /\.tx-card,\s*\.tx-card > \*\s*\{[^}]*min-width:\s*0;/);
    assert.match(css, /\.tx-labels-row\s*\{[^}]*display:\s*grid/);
    assert.match(css, /\.tx-labels-chips\s*\{[^}]*flex-wrap:\s*wrap/);
    assert.doesNotMatch(css, /\.tx-labels-key\s*\{[^}]*min-width/, 'the key is an eyebrow, not a column');
  });

  it('fits all four method cards inside step 02 at every width', () => {
    // one column first, then 2 then 4: every track is minmax(0, 1fr), so a long tagline narrows a card instead of widening the row
    assert.match(css, /\.tx-methods\s*\{[^}]*grid-template-columns:\s*1fr;/, 'the narrow layout is the default');
    assert.match(
      css,
      /@media \(min-width: 640px\)\s*\{[\s\S]*?\.tx-methods\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
      'two side by side from 640px',
    );
    assert.match(
      css,
      /@media \(min-width: 1080px\)\s*\{[\s\S]*?\.tx-methods\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/,
      'all four from 1080px',
    );
    assert.ok(
      css.indexOf('@media (min-width: 640px)') < css.indexOf('@media (min-width: 1080px)'),
      'the wider rule comes last, or the fourth breakpoint never wins',
    );
    assert.match(css, /\.tx-method-card\s*\{[^}]*min-width:\s*0;/, 'a card may shrink below its content');
    assert.match(css, /\.tx-methods\s*\{[^}]*min-width:\s*0;/, 'the fieldset itself refuses to widen the step');
    assert.doesNotMatch(css, /\.tx-methods\s*\{[^}]*minmax\(\d{3}px/, 'no track floor that four cards could overflow');
    assert.doesNotMatch(css, /\.tx-methods\s*\{[^}]*auto-fit/, 'the columns are chosen, not fitted to a minimum width');
  });

  it('keeps the accuracy table readable', () => {
    // a parenthesised attribute selector is not a selector at all: the rule would be dropped silently.
    assert.match(css, /\.tx-table th\[scope="row"\]\s*\{[^}]*text-align: start/);
    assert.doesNotMatch(css, /th\(/, 'no th(...) pseudo-looking selector');
  });

  it('makes a linked neighbour row look clickable', () => {
    assert.match(css, /\.tx-ev-item-link\s*\{[^}]*padding:\s*0/, 'the row padding moves onto the anchor, so it is one target');
    assert.match(css, /\.tx-ev-link\s*\{[^}]*display:\s*grid/);
    assert.match(css, /\.tx-ev-link\s*\{[^}]*grid-template-columns:\s*auto minmax\(0, 1fr\) auto/);
    assert.match(css, /\.tx-ev-link\s*\{[^}]*text-decoration:\s*none/);
    assert.match(css, /\.tx-ev-link\s*\{[^}]*color:\s*inherit/);
    assert.match(css, /\.tx-ev-item-link:has\(a\):hover\s*,\s*\.tx-ev-item-link:focus-within\s*\{[^}]*border-color/);
    assert.match(css, /\.tx-ev-link:hover\s*,\s*\.tx-ev-link:focus-visible\s*\{[^}]*background:\s*var\(--sky-soft\)/);
    assert.match(css, /\.tx-ev-link:hover \.tx-ev-name\s*\{[^}]*text-decoration:\s*underline/);
    assert.match(css, /\.tx-ev-link\s*\{[^}]*cursor:\s*pointer/);
  });

  it('keeps no rule for the status pill or the availability chip', () => {
    assert.doesNotMatch(css, /\.tx-pill|\.tx-dot|\.tx-avail|\.tx-method-meta/);
  });

  it('styles the clean-up toggle and the strip it earns', () => {
    assert.match(css, /\.tx-prep-toggle\s*\{[^}]*display:\s*flex/);
    assert.match(css, /\.tx-prep-toggle\s*\{[^}]*cursor:\s*var\(--hand-point, pointer\)/, 'the whole box is the control');
    assert.match(css, /\.tx-prep-toggle:has\(input:checked\)\s*\{[^}]*background:\s*var\(--gold-tint\)/);
    assert.match(css, /\.tx-prep-toggle input\s*\{[^}]*accent-color:\s*var\(--sky-deep\)/);
    assert.match(css, /\.tx-prep-hint\s*\{[^}]*color:\s*var\(--muted\)/);
    assert.match(css, /\.tx-prep-bar\s*\{[^}]*border-left:\s*3px solid var\(--gold\)/);
    assert.match(css, /\.tx-prep-bar\s*\{[^}]*border-radius:\s*8px/);
    assert.match(css, /\.tx-prep-bar\s*\{[^}]*max-width:\s*100%/, 'a long section list never widens the strip');
    assert.match(css, /\.tx-prep-bar\s*\{[^}]*overflow-wrap:\s*anywhere/);
    assert.match(css, /\.tx-prep-bar strong\s*\{[^}]*color:\s*var\(--gold-deep\)/);
    assert.match(css, /\.tx-prep-bar-raw\s*\{[^}]*border-radius:\s*999px/, 'the off run is one short pill');
    assert.match(css, /\.tx-prep-bar-raw\s*\{[^}]*background:\s*var\(--s-none-tint\)/, 'and quieter than the on one');
  });

  it('honours a visitor who asked for no motion', () => {
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  });
});
