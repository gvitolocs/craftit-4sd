/**
 * CF-C033: the soft options under a question — "Not sure", and on some questions "I would need to ask someone who
 * follows this closely" — are framed as frost tiles, the way the answer options above them are. The stylesheet owns the
 * frame; panel.js owns the pressed state that keeps it after a revisit.
 *
 * Both halves are read out of their file rather than imported: there is no browser here for the CSS, and panel.js
 * builds the card inside a function it does not export — the same way work/review-shots/route-transcripts.mjs reads it.
 * So the assertions name the rule and the tag the card is made of, and where one rule has to beat another for the
 * element to look the way it does, the two selectors are weighed against each other rather than trusted. Each rule is
 * read with the query it sits under, because the tile is written twice: once for the sheet, once tighter for a phone.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, '../css/style.css'), 'utf8');
const panelJs = readFileSync(path.join(here, '../js/journey/panel.js'), 'utf8');

/** The sheet's rules as { selectors, body, media }, media being the query a rule sits under, or null at the top. */
function rules(sheet) {
  const text = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const stack = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '{') {
      stack.push(text.slice(start, i).trim());
      start = i + 1;
    } else if (text[i] === '}') {
      const body = text.slice(start, i);
      const header = stack.pop();
      start = i + 1;
      if (header.startsWith('@') || !body.trim()) continue;
      out.push({
        media: stack.length ? stack[stack.length - 1] : null,
        selectors: header.split(',').map((s) => s.trim()).filter(Boolean),
        body,
      });
    }
  }
  return out;
}

const all = rules(css);
/** The one rule at the top of the sheet whose selector list contains `selector`. */
const ruleFor = (selector) => {
  const found = all.filter((r) => !r.media && r.selectors.includes(selector));
  assert.equal(found.length, 1, `${selector} is written once outside any query`);
  return found[0];
};
/** The one rule written under `query` whose selector list contains `selector`. */
const ruleUnder = (query, selector) => {
  const found = all.filter((r) => r.media === query && r.selectors.includes(selector));
  assert.equal(found.length, 1, `${selector} is written once under ${query}`);
  return found[0];
};

/** Class-level specificity: the count that decides between two rules that both reach a soft option. */
const weight = (selector) => (selector.match(/[.[]/g) || []).length;

const PHONE = '@media (max-width: 760px)';
const TILE = '.jr-stage .jr-q-foot .soft-options .quiet-link';
const tileRule = ruleFor(TILE);
const hoverRule = ruleFor(`${TILE}:hover`);
const chosenRule = ruleFor(`${TILE}[aria-pressed="true"]`);
const phoneRule = ruleUnder(PHONE, TILE);

/* ------------------------------------------------------------------ */
/* style.css — the frame                                              */
/* ------------------------------------------------------------------ */

describe('a soft option is a frost tile', () => {
  it('takes the answers’ film, edge, corner and inset', () => {
    assert.match(tileRule.body, /background:\s*var\(--frost-tile-fill\)\s*;/);
    assert.match(tileRule.body, /border:\s*1px solid var\(--frost-tile-edge\)\s*;/);
    assert.match(tileRule.body, /border-radius:\s*var\(--frost-tile-radius\)\s*;/);
    assert.match(tileRule.body, /box-shadow:\s*var\(--frost-tile-inset\)\s*;/);
  });

  it('is padded as a foot control, with room above and below a label that wraps', () => {
    assert.match(tileRule.body, /padding:\s*[1-9]\d*px 14px\s*;/);
  });

  it('lights under the pointer and under the keyboard, as an answer tile lights', () => {
    assert.equal(hoverRule.selectors.length, 2, 'one rule for both reachable states');
    assert.ok(hoverRule.selectors.includes(`${TILE}:focus-visible`));
    assert.match(hoverRule.body, /background:\s*var\(--frost-tile-fill-hover\)\s*;/);
    assert.match(hoverRule.body, /border-color:\s*var\(--frost-tile-edge-here\)\s*;/);
  });

  it('wears the gold edge of a chosen answer, taken now or in an earlier pass', () => {
    assert.equal(chosenRule.selectors.length, 2, 'one rule for both spellings of chosen');
    assert.ok(chosenRule.selectors.includes(`${TILE}.is-chosen`));
    assert.match(chosenRule.body, /background:\s*var\(--frost-tile-fill-hover\)\s*;/);
    assert.match(chosenRule.body, /border-color:\s*var\(--gold\)\s*;/);
    assert.match(chosenRule.body, /box-shadow:\s*inset 0 0 0 1px var\(--gold\), var\(--frost-tile-inset\)\s*;/);
  });

  it('outreaches the frost rule that took the old patch off the quiet links', () => {
    const strip = all.find(
      (r) => !r.media && r.selectors.includes('.jr-stage .jr-q-foot .quiet-link') && /background:\s*none/.test(r.body),
    );
    assert.ok(strip, 'the frost still strips the foot links of their patch');
    assert.ok(
      weight(TILE) > Math.max(...strip.selectors.map(weight)),
      'the tile is written on a selector the strip cannot undo',
    );
  });

  it('frames nothing else in the foot, so “← Back” stays a line of text', () => {
    for (const rule of [tileRule, hoverRule, chosenRule, phoneRule]) {
      for (const selector of rule.selectors) {
        assert.match(selector, /^\.jr-stage \.jr-q-foot \.soft-options \.quiet-link/, `${selector} reaches past the soft options`);
      }
    }
    for (const rule of all.filter((r) => r.selectors.some((s) => s.includes('data-back')))) {
      assert.doesNotMatch(rule.body, /\b(?:border|background|box-shadow)\s*:\s*(?!none)/, 'the back link is framed');
    }
  });

  it('asks nothing of the reduced-motion pass, which the blanket rule still answers for', () => {
    assert.match(tileRule.body, /transition:/);
    assert.doesNotMatch(tileRule.body, /!important/);
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]{0,400}:root:not\(\[data-motion='full'\]\) \*,[\s\S]{0,200}transition: none !important/,
    );
  });
});

describe('two soft options never touch', () => {
  const gaps = all.filter((r) => r.selectors.includes('.soft-options') && /\bgap\s*:/.test(r.body));

  it('are stacked with room for two borders and the air between them', () => {
    assert.ok(gaps.length >= 2, 'the desktop sheet and the phone pass both set the gap');
    for (const rule of gaps) {
      const gap = /\bgap\s*:\s*([^;]+)/.exec(rule.body)[1].trim();
      assert.ok(!/^(0|1px)$/.test(gap), `${gap} presses one tile against the other`);
    }
  });

  it('keep their 44 px target on a phone, and nobody takes their padding off', () => {
    for (const rule of all.filter((r) => r.selectors.includes('.soft-options .quiet-link'))) {
      if (/min-height/.test(rule.body)) assert.match(rule.body, /min-height:\s*44px\s*;/);
      assert.doesNotMatch(rule.body, /padding-top:\s*0/, 'a tile with no vertical padding presses its label on its edge');
    }
  });

  it('sit tighter on a phone than on the sheet, where the foot has less room to spare', () => {
    const phone = Number(/padding:\s*(\d+)px 14px/.exec(phoneRule.body)[1]);
    const sheet = Number(/padding:\s*(\d+)px 14px/.exec(tileRule.body)[1]);
    assert.ok(phone < sheet, `${phone} px above and below on a phone, ${sheet} px on the sheet`);
    assert.match(phoneRule.body, /padding:\s*6px 14px\s*;/, 'and the 14 px sideways stays the same');
  });
});

/* ------------------------------------------------------------------ */
/* panel.js — the state the frame reads                               */
/* ------------------------------------------------------------------ */

/** The source of `name(...)`, from its header to its closing brace. */
function sourceOf(name) {
  const start = panelJs.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `${name} is still in panel.js`);
  let depth = 0;
  for (let i = panelJs.indexOf('{', start); i < panelJs.length; i += 1) {
    if (panelJs[i] === '{') depth += 1;
    else if (panelJs[i] === '}') {
      depth -= 1;
      if (depth === 0) return panelJs.slice(start, i + 1);
    }
  }
  assert.fail(`${name} never closes`);
}

/** The soft-option half of the card: the `.soft-options` container up to the row that closes it. */
function softOptionRegion() {
  const markup = sourceOf('questionMarkup');
  const start = markup.indexOf("'<div class=\"soft-options\">'");
  assert.notEqual(start, -1, 'the card still holds a .soft-options container');
  const end = markup.indexOf("'</div>'", start);
  assert.notEqual(end, -1, 'and still closes it');
  return markup.slice(start, end);
}

describe('a soft option says whether it was the answer', () => {
  const region = softOptionRegion();

  it('is a quiet-link button that carries the pressed state, as an answer tile does', () => {
    assert.match(
      region,
      /<button class="quiet-link" data-id="\$\{esc\(option\.id\)\}" aria-pressed="\$\{\w+\}">/,
      'the button names its option, then its pressed state, before its label',
    );
  });

  it('asks the remembered option the one question the scored tiles ask', () => {
    const [, pressed] = /aria-pressed="\$\{(\w+)\}"/.exec(region);
    const asked = new RegExp(`const ${pressed} = ([^;]+);`).exec(region);
    assert.ok(asked, `${pressed} is worked out beside the button that wears it`);
    assert.match(
      asked[1].trim(),
      /^(?:option\.id === remembered|remembered === option\.id) \? 'true' : 'false'$/,
      'true for the remembered option and for nothing else',
    );
  });

  it('is not the back link, which is not an answer', () => {
    const markup = sourceOf('questionMarkup');
    assert.match(markup, /<button class="quiet-link" data-back>/);
    assert.ok(markup.indexOf('data-back') < markup.indexOf("'<div class=\"soft-options\">'"));
  });
});
