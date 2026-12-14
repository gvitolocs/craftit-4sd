/**
 * Dates that are only a year, and the display word a resource may carry instead of its type label.
 *
 *   node --test app/tests/date-and-kind.test.mjs
 *
 * A resource page that never states more than the year is still dated (owner, 2026-12-02: r085 is
 * "Scientific Publication · Undated" — "this is dated"), so `monthLabel` says "2026" and `byNewest`
 * ranks the year as the start of that year. `kindLabel` is the word tools/xlsx-parse copies from
 * source/resource-labels.json into resources.json (r055 is a game, not a "digital tool").
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { monthLabel } from '../js/journey/report.js';
import { byNewest, moreFor } from '../js/recommend.js';
import { kindLabel, typeLabel } from '../js/resource-card.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const resources = JSON.parse(readFileSync(path.join(here, '../data/resources.json'), 'utf8'));
const labels = JSON.parse(readFileSync(path.join(here, '../../source/resource-labels.json'), 'utf8'));
const byId = Object.fromEntries(resources.map((r) => [r.id, r]));

describe('monthLabel', () => {
  it('reads a bare year as the year itself', () => {
    assert.equal(monthLabel('2026'), '2026');
    assert.equal(monthLabel(' 2025 '), '2025');
  });
  it('reads a month and a day as the month of that year', () => {
    assert.equal(monthLabel('2025-12'), 'Dec 2025');
    assert.equal(monthLabel('2026-06-04'), 'Jun 2026');
  });
  it('reads no date as Undated', () => {
    for (const d of [null, undefined, '', '   ', 'undated', '2026-13', '26', '20260', '5']) {
      assert.equal(monthLabel(d), 'Undated', `monthLabel(${JSON.stringify(d)})`);
    }
  });
});

describe('byNewest with a year-only date', () => {
  const at = (date) => ({ id: date ?? 'none', name: date ?? 'none', date });
  const sorted = (list) => [...list].sort(byNewest).map((r) => r.id);

  // A year alone is the first day of that year, so it is newer than anything of the year before
  // and older than any month of that year that the pages do date. byNewest lists newest first.
  it('is newer than every date of the year before', () => {
    assert.deepEqual(sorted([at('2026'), at('2025-12-31')]), ['2026', '2025-12-31']);
  });
  it('is older than any dated month of the same year', () => {
    assert.deepEqual(sorted([at('2026'), at('2026-02'), at('2026-06-04')]), ['2026-06-04', '2026-02', '2026']);
  });
  it('leaves an undated resource last', () => {
    assert.deepEqual(sorted([at(null), at('2026'), at('2020-02')]), ['2026', '2020-02', 'none']);
  });
  it('orders a whole list of them the same way', () => {
    const list = [at('2025'), at('2026-03'), at(null), at('2025-12-22'), at('2024-07'), at('2025-06')];
    assert.deepEqual(sorted(list), ['2026-03', '2025-12-22', '2025-06', '2025', '2024-07', 'none']);
  });
});

describe('kindLabel', () => {
  it('prefers the resource kind', () => {
    assert.equal(kindLabel({ kind: 'Playable game', type: 'Software / Digital Tool' }), 'Playable game');
    assert.equal(kindLabel({ kind: '  Video  ', type: 'Video' }), 'Video', 'surrounding space is dropped');
  });
  it('falls back to the type label without a kind', () => {
    assert.equal(kindLabel({ type: 'Software / Digital Tool' }), 'Software');
    assert.equal(kindLabel({ type: 'Guide' }), 'Guide');
    assert.equal(kindLabel({}), typeLabel(undefined));
    assert.equal(kindLabel({ kind: '', type: 'Guide' }), 'Guide', 'an empty kind is no kind');
  });
});

describe('the shipped data', () => {
  it('has the seven hand-checked dates', () => {
    const want = {
      r079: '2025',
      r081: '2026',
      r082: '2026',
      r056: '2026-06-04',
      r057: '2025-12-09',
      r083: '2025-12-22',
      r012: '2025-12-16',
    };
    for (const [id, date] of Object.entries(want)) assert.equal(byId[id].date, date, `${id}.date`);
  });
  it('has a date, a source and an evidence line for each of them in resource-dates.json', () => {
    const dates = JSON.parse(readFileSync(path.join(here, '../data/resource-dates.json'), 'utf8'));
    for (const id of ['r079', 'r081', 'r082', 'r056', 'r057', 'r083', 'r012']) {
      const entry = dates.dates[id];
      assert.ok(entry, `${id} is in resource-dates.json`);
      assert.equal(entry.source, 'manual', `${id}.source`);
      assert.ok(typeof entry.evidence === 'string' && entry.evidence.length > 0, `${id}.evidence`);
      assert.equal(entry.date, byId[id].date, `${id}: dates file and resources.json disagree`);
    }
  });
  it('carries a kind only where the labels file gives one, and every kind is a short word', () => {
    for (const r of resources) {
      assert.equal(r.kind, labels.kind[r.id], `${r.id}.kind`);
      if (r.kind) assert.ok(r.kind.length <= 24 && r.kind.trim() === r.kind, `${r.id}.kind is not a display word`);
    }
    assert.deepEqual(
      Object.fromEntries(Object.entries(labels.kind).sort()),
      { r055: 'Playable game', r056: 'Video', r057: 'Video', r098: 'Printable files' },
      'the kinds the owner asked for',
    );
  });
  it('never writes the generic type label as Digital tool', () => {
    const words = new Set(resources.map((r) => r.type).filter(Boolean));
    for (const type of words) assert.notEqual(typeLabel(type), 'Digital tool', `typeLabel(${JSON.stringify(type)})`);
    for (const r of resources) assert.doesNotMatch(kindLabel(r), /\bdigital tool\b/i, `${r.id} reads as a digital tool`);
  });
  it('lists a year-only resource among the newest of its strand', () => {
    const r081 = byId.r081;
    assert.ok(r081.strands?.length, 'r081 belongs to a strand');
    const more = moreFor(resources, r081.strands[0], []);
    const dated = more.filter((r) => r.date);
    assert.ok(dated.length > 1, `strand ${r081.strands[0]} has dated resources to order`);
    const at = more.findIndex((r) => r.id === 'r081');
    assert.ok(at >= 0, 'r081 is in its own strand list');
    // "2026" is the first day of 2026, so every dated resource of 2026 is newer and listed first.
    const yearSiblings = more.filter((r) => /^2026-\d{2}/.test(r.date ?? ''));
    assert.ok(yearSiblings.length > 0, 'the strand has another 2026 resource to sort against');
    for (const sibling of yearSiblings) {
      assert.ok(at > more.findIndex((r) => r.id === sibling.id), `${sibling.id} (${sibling.date}) is not listed before 2026`);
    }
    const priorYear = more.filter((r) => typeof r.date === 'string' && r.date < '2025');
    for (const older of priorYear) {
      assert.ok(at < more.findIndex((r) => r.id === older.id), `2026 is not listed before ${older.id} (${older.date})`);
    }
  });
});
