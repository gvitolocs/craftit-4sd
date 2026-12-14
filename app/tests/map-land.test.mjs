/**
 * The land module: app/js/map-b/land.js against the places in app/data/ecosystems.json.
 *
 * Every place must sit inside the country its newsletter maps it to, so a pin lands on land and not on water.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

let ecosystems;
try {
  ecosystems = JSON.parse(await readFile(path.join(here, '../data/ecosystems.json'), 'utf8'));
} catch (err) {
  if (err.code === 'ENOENT') throw Error('app/data/ecosystems.json is not written yet');
  throw err;
}

let LAND;
try {
  ({ LAND } = await import('../js/map-b/land.js'));
} catch (err) {
  if (err.code === 'ERR_MODULE_NOT_FOUND' || err.code === 'ENOENT') {
    throw Error('land.js is not built yet: app/js/map-b/land.js does not exist');
  }
  throw err;
}

/** The country of each place, the newsletter #11 mapping. */
const COUNTRY = {
  catalonia: 'Spain',
  'central-denmark': 'Denmark',
  'northern-finland': 'Finland',
  romania: 'Romania',
  euskadi: 'Spain',
  flanders: 'Belgium',
  matera: 'Italy',
  skane: 'Sweden',
  estonia: 'Estonia',
};

/** Ray casting, as point_in_ring in tools/map-outline/src/main.rs. */
function pointInRing(ring, [x, y]) {
  let hit = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) hit = !hit;
  }
  return hit;
}

test('LAND: a world of countries, each with rings to draw', () => {
  assert.ok(Array.isArray(LAND), 'LAND holds an array');
  assert.ok(LAND.length >= 150, `LAND holds ${LAND.length} entries, at least 150`);
  for (const [i, entry] of LAND.entries()) {
    assert.ok(entry !== null && typeof entry === 'object' && !Array.isArray(entry), `entry ${i} is an object`);
    assert.equal(typeof entry.name, 'string', `entry ${i} has a name that is a string`);
    assert.ok(entry.name.trim(), `entry ${i} has a non-empty name`);
    assert.ok(Array.isArray(entry.rings), `entry ${i} (${entry.name}) has a rings array`);
    assert.ok(entry.rings.length > 0, `entry ${i} (${entry.name}) has rings, not an empty array`);
    assert.notEqual(entry.name.trim().toLowerCase(), 'antarctica', `entry ${i} is not Antarctica`);
  }
});

test('LAND: a place lies inside its country', () => {
  for (const place of ecosystems) {
    const country = COUNTRY[place.id];
    assert.ok(country !== undefined, `${place.id}: the place is in the country table`);
    assert.equal(typeof place.lat, 'number', `${place.id}: the lat is a number`);
    assert.equal(typeof place.lon, 'number', `${place.id}: the lon is a number`);
    const point = [place.lon, place.lat];

    const entries = LAND.filter((entry) => entry.name === country);
    assert.ok(entries.length > 0, `${place.id}: LAND has no entry named ${country}`);
    const inside = entries.some((entry) => entry.rings.some((ring) => pointInRing(ring, point)));
    assert.ok(inside, `${place.id}: ${point} is outside ${country}`);
  }
});