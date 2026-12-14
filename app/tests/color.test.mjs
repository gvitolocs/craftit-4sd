import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { contrast, textOn, luminance } from '../js/color.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const strands = JSON.parse(readFileSync(path.join(here, '../data/strands.json'), 'utf8'));

test('contrast: known values', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  assert.equal(contrast('#4F94D1', '#4F94D1'), 1);
  assert.ok(luminance('#FFFFFF') > 0.99 && luminance('#000000') === 0);
});

test('a selected option on a strand colour has AA text contrast (4.5:1)', () => {
  for (const s of strands) {
    const fg = textOn(s.color);
    assert.ok(contrast(s.color, fg) >= 4.5, `${s.id}: ${fg} on ${s.color} = ${contrast(s.color, fg).toFixed(2)}`);
  }
});
