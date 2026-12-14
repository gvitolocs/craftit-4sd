import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { SEAT_GROUPS, groupSeatOptions } from '../js/journey/seat-groups.js';

const bank = JSON.parse(await readFile(new URL('../data/journey.json', import.meta.url), 'utf8'));
const seat = bank.scenarios.find((scenario) => scenario.id === bank.seat);

test('every seat option sits in exactly one column, under three headings', () => {
  const columns = groupSeatOptions(seat.options);
  assert.deepEqual(
    columns.map((column) => column.title),
    ['Making and learning', 'Running and connecting', 'Shaping the ecosystem'],
  );
  const shown = columns.flatMap((column) => column.options.map((option) => option.id));
  assert.equal(shown.length, seat.options.length);
  assert.deepEqual([...shown].sort(), seat.options.map((option) => option.id).sort());
  assert.ok(columns.every((column) => column.options.length === 4));
});

test('the map names only real seat options, and never one twice', () => {
  const real = new Set(seat.options.map((option) => option.id));
  const named = SEAT_GROUPS.flatMap((group) => group.ids);
  assert.ok(named.every((id) => real.has(id)), 'a mapped id is not a seat option');
  assert.equal(new Set(named).size, named.length);
});

test('columns keep the order of the map, and the option objects are passed through untouched', () => {
  const columns = groupSeatOptions(seat.options);
  assert.deepEqual(
    columns[0].options.map((option) => option.label),
    ['Make by hand', 'Design or create', 'Study and learn', 'Work across roles'],
  );
  assert.deepEqual(
    columns[1].options.map((option) => option.label),
    ['Run a company', 'Build a business', 'Connect businesses', 'Run a hub'],
  );
  assert.deepEqual(
    columns[2].options.map((option) => option.label),
    ['Shape policy', 'Develop a region', 'Research and test', 'Coordinate projects'],
  );
  assert.equal(columns[0].options[0], seat.options.find((option) => option.id === 'craftsperson'));
});

test('an option the map does not know still appears, in the last column', () => {
  const extra = { id: 'new-seat', label: 'A new seat' };
  const columns = groupSeatOptions([...seat.options, extra]);
  const last = columns[columns.length - 1];
  assert.equal(last.options.at(-1), extra);
  assert.equal(columns.flatMap((column) => column.options).length, seat.options.length + 1);
});

test('an unmapped option is kept even when no mapped option is present', () => {
  const only = [{ id: 'x', label: 'X' }];
  const columns = groupSeatOptions(only);
  assert.equal(columns.length, 1);
  assert.equal(columns[0].options[0], only[0]);
});
