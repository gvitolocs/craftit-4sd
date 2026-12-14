/**
 * The map data: app/data/ecosystems.json against app/data/strands.json.
 *
 * Nine places from the CRAFT-IT4SD newsletter #11: five replication ecosystems and four pilots. A field the source
 * does not name stays "" (the pilots' organisation) or null (the pageUrl) and these tests let that pass: they check
 * the shape of what is there, never that a value was found.
 *
 * The last test wants a Natural Earth 1:50m Admin 0 countries shapefile, which is not in the repository. It reads
 * one only when MAP_NE_SHP points at its .shp, and skips with a message when that variable is not set.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = async (name) => JSON.parse(await readFile(path.join(here, '../data', name), 'utf8'));

const strands = await load('strands.json');
const strandIds = new Set(strands.map((s) => s.id));

let ecosystems;
try {
  ecosystems = await load('ecosystems.json');
} catch (err) {
  if (err.code === 'ENOENT') throw Error('app/data/ecosystems.json is not written yet');
  throw err;
}

/** The fields every entry carries, and what counts as filled. */
const TEXT = ['name', 'organisation', 'description', 'sourceNote', 'coordinateNote'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/* lat 34..72, lon -25..45: the box the map is drawn in. */
const BOX = { lat: [34, 72], lon: [-25, 45] };
const PILOT = 'https://craft-it4sd.eu/';

/** id, group, marker, and the country the point must fall in: the nine places, in the order the data holds them. */
const PLACES = [
  ['euskadi', 'replication', '1', 'Spain'],
  ['flanders', 'replication', '2', 'Belgium'],
  ['matera', 'replication', '3', 'Italy'],
  ['skane', 'replication', '4', 'Sweden'],
  ['estonia', 'replication', '5', 'Estonia'],
  ['catalonia', 'pilot', 'A', 'Spain'],
  ['central-denmark', 'pilot', 'B', 'Denmark'],
  ['northern-finland', 'pilot', 'C', 'Finland'],
  ['romania', 'pilot', 'D', 'Romania'],
];
const COUNTRY_BY_ID = new Map(PLACES.map(([id, , , country]) => [id, country]));

test('ecosystems.json: an array of entries, each with every field', () => {
  assert.ok(Array.isArray(ecosystems), 'ecosystems.json holds an array');
  const fields = ['id', 'group', 'marker', ...TEXT, 'lat', 'lon', 'strands', 'pageUrl'];
  for (const [i, e] of ecosystems.entries()) {
    assert.ok(e !== null && typeof e === 'object' && !Array.isArray(e), `entry ${i} is an object`);
    for (const key of fields) assert.ok(Object.hasOwn(e, key), `entry ${i}${e.id ? ` (${e.id})` : ''} has the field ${key}`);
    for (const key of TEXT) {
      const v = e[key];
      assert.ok(v === null || typeof v === 'string', `${e.id}.${key} is a string or null, not ${JSON.stringify(v)}`);
    }
  }
});

test('ecosystems.json: ids are unique and slug-shaped', () => {
  const seen = new Set();
  for (const e of ecosystems) {
    assert.equal(typeof e.id, 'string', `${JSON.stringify(e.id)}: the id is a string`);
    assert.match(e.id, SLUG, `${e.id}: the id is a slug`);
    assert.ok(!seen.has(e.id), `${e.id}: the id is used once`);
    seen.add(e.id);
  }
});

test('ecosystems.json: the nine places, each with its group and marker', () => {
  assert.equal(ecosystems.length, 9, `the data holds 9 places, not ${ecosystems.length}`);
  assert.deepEqual(ecosystems.map((e) => e.id), PLACES.map(([id]) => id), 'the ids, in the order the notes give them');
  for (const [id, group, marker] of PLACES) {
    const e = ecosystems.find((x) => x.id === id);
    assert.ok(e, `${id}: the entry is there`);
    assert.equal(e.group, group, `${id}: group is ${group}`);
    assert.equal(e.marker, marker, `${id}: marker is ${marker}`);
  }
});

test('ecosystems.json: a pilot names no organisation, a replication ecosystem does', () => {
  for (const e of ecosystems) {
    if (e.group === 'pilot') assert.equal(e.organisation, '', `${e.id}: the notes name no organisation, so it stays empty`);
    if (e.group === 'replication') assert.ok((e.organisation || '').trim(), `${e.id}: the organisation is named`);
  }
});

/* The old data carried "Romania, Romania" and "Oulu, Oulu, Finland": a place written twice, or once more than the
   ", " parts of the name allow. The sourceNote holds no place of its own, so its ", " parts stand in for one. */
test('ecosystems.json: a name repeats no part of itself, its organisation or its note', () => {
  for (const e of ecosystems) {
    const parts = (e.name || '').split(', ').map((p) => p.trim()).filter((p) => p);
    const seen = new Set();
    for (const part of parts) {
      assert.ok(!seen.has(part), `${e.id}: "${part}" is repeated in its name`);
      seen.add(part);
      assert.notEqual(part, (e.organisation || '').trim(), `${e.id}: "${part}" is the organisation, not a part of the name`);
      for (const note of (e.sourceNote || '').split(', ').map((n) => n.trim()).filter((n) => n)) {
        assert.notEqual(part, note, `${e.id}: "${part}" repeats what the source note says`);
      }
    }
  }
});

test('ecosystems.json: every strand key is a strand', () => {
  for (const e of ecosystems) {
    const s = e.strands;
    assert.ok(s === null || Array.isArray(s), `${e.id}: strands is an array or null, not ${JSON.stringify(s)}`);
    for (const key of s || []) {
      assert.equal(typeof key, 'string', `${e.id}: strand ${JSON.stringify(key)} is a string`);
      assert.ok(strandIds.has(key), `${e.id}: strand ${key} exists in strands.json`);
    }
  }
});

test('ecosystems.json: coordinates stay inside the box, or are null', () => {
  for (const axis of ['lat', 'lon']) {
    const [low, high] = BOX[axis];
    for (const e of ecosystems) {
      const v = e[axis];
      assert.ok(v === null || typeof v === 'number', `${e.id}.${axis} is a number or null, not ${JSON.stringify(v)}`);
      if (v === null) continue;
      assert.ok(Number.isFinite(v), `${e.id}.${axis} is a finite number`);
      assert.ok(v >= low && v <= high, `${e.id}.${axis} ${v} is inside ${low}..${high}`);
    }
  }
});

test('ecosystems.json: every place has a coordinate to put its marker on', () => {
  for (const e of ecosystems) {
    for (const axis of ['lat', 'lon']) {
      assert.equal(typeof e[axis], 'number', `${e.id}.${axis} is a number, not ${JSON.stringify(e[axis])}`);
      assert.ok(e[axis] >= BOX[axis][0] && e[axis] <= BOX[axis][1], `${e.id}.${axis} ${e[axis]} is inside ${BOX[axis].join('..')}`);
    }
  }
});

test('ecosystems.json: a description stays within 60 words', () => {
  for (const e of ecosystems) {
    if (typeof e.description !== 'string' || !e.description.trim()) continue;
    const words = e.description.trim().split(/\s+/).length;
    assert.ok(words <= 60, `${e.id}: the description is ${words} words, at most 60`);
  }
});

test('ecosystems.json: a pageUrl is empty, null, or on the pilot', () => {
  for (const e of ecosystems) {
    const v = e.pageUrl;
    assert.ok(v === null || typeof v === 'string', `${e.id}: pageUrl is a string or null, not ${JSON.stringify(v)}`);
    if (!v) continue;
    assert.ok(v.startsWith(PILOT), `${e.id}: pageUrl ${v} starts with ${PILOT}`);
  }
});

/* -------------------------------------------------------------------------- */
/* offers and wants: the mapping table in app/data/README.md, and rule 4      */
/* -------------------------------------------------------------------------- */

/** id, offers, wants: the nine entries as the six-card figure of newsletter #11 gives them, in file order. */
const OFFERS_WANTS = [
  ['euskadi', ['legislation'], ['heritage', 'ethics']],
  ['flanders', ['heritage', 'ethics', 'legislation'], ['business']],
  ['matera', ['learning', 'ethics'], ['heritage', 'business']],
  ['skane', [], ['legislation', 'digital', 'learning']],
  ['estonia', ['business', 'ethics'], ['learning', 'heritage']],
  ['catalonia', ['legislation', 'business'], []],
  ['central-denmark', ['heritage', 'digital'], []],
  ['northern-finland', ['digital', 'heritage', 'ethics'], []],
  ['romania', ['heritage', 'digital', 'learning'], []],
];

test('ecosystems.json: offers and wants are strand keys, and no key is in both', () => {
  for (const e of ecosystems) {
    for (const field of ['offers', 'wants']) {
      const v = e[field];
      assert.ok(Array.isArray(v), `${e.id}: ${field} is an array, not ${JSON.stringify(v)}`);
      for (const key of v) {
        assert.equal(typeof key, 'string', `${e.id}: ${field} holds ${JSON.stringify(key)}, not a string`);
        assert.ok(strandIds.has(key), `${e.id}: ${field} key ${key} exists in strands.json`);
      }
    }
    const clash = e.offers.filter((key) => e.wants.includes(key));
    assert.deepEqual(clash, [], `${e.id}: ${JSON.stringify(clash)} is offered and wanted, which rule 4 forbids`);
  }
});

test('ecosystems.json: the nine entries hold the offers and wants the figure gives', () => {
  assert.deepEqual(
    ecosystems.map((e) => [e.id, e.offers, e.wants]),
    OFFERS_WANTS,
    'each entry, in file order, with the offers and wants it must hold'
  );
});

/* -------------------------------------------------------------------------- */
/* The shapefile read: only ever from the path MAP_NE_SHP gives               */
/* -------------------------------------------------------------------------- */

const POLYGON_TYPES = new Set([5, 15, 25]); // Polygon, PolygonZ, PolygonM

/**
 * The polygons of a .shp, one per record and in record order, so index i matches record i of the .dbf.
 * A polygon is its rings; a ring is [lon, lat] pairs. A record that holds no geometry reads as null.
 */
async function readPolygons(shpPath) {
  const buf = await readFile(shpPath);
  if (buf.length < 100 || buf.readUInt32BE(0) !== 9994) throw Error(`${shpPath}: not a shapefile (no 9994 file code)`);
  if (!POLYGON_TYPES.has(buf.readInt32LE(32))) throw Error(`${shpPath}: shape type ${buf.readInt32LE(32)} is not a polygon`);

  const polygons = [];
  for (let at = 100; at + 8 <= buf.length;) {
    const bytes = buf.readUInt32BE(at + 4) * 2; // the content length counts 16-bit words
    const rec = at + 8;
    at = rec + bytes;
    if (bytes < 44 || buf.readInt32LE(rec) === 0) {
      polygons.push(null);
      continue;
    }
    const parts = buf.readInt32LE(rec + 36);
    const points = buf.readInt32LE(rec + 40);
    if (parts <= 0 || points <= 0) {
      polygons.push(null);
      continue;
    }
    const rings = [];
    for (let p = 0; p < parts; p += 1) {
      const from = buf.readInt32LE(rec + 44 + 4 * p);
      const to = p + 1 < parts ? buf.readInt32LE(rec + 44 + 4 * (p + 1)) : points;
      const atPoint = rec + 44 + 4 * parts;
      const ring = [];
      for (let i = from; i < to; i += 1) {
        ring.push([buf.readDoubleLE(atPoint + 16 * i), buf.readDoubleLE(atPoint + 16 * i + 8)]);
      }
      if (ring.length > 2) rings.push(ring);
    }
    polygons.push(rings.length ? rings : null);
  }
  return polygons;
}

/** The records of a .dbf, in file order, each an object keyed by upper-case field name (null once deleted). */
async function readDbf(dbfPath) {
  const buf = await readFile(dbfPath);
  if (buf.length < 32) throw Error(`${dbfPath}: not a dBASE file`);
  const count = buf.readUInt32LE(4);
  const headerSize = buf.readUInt16LE(8);
  const recordSize = buf.readUInt16LE(10);

  const fields = [];
  for (let at = 32; at + 32 <= headerSize && buf[at] !== 0x0d; at += 32) {
    const name = buf.toString('latin1', at, at + 11).split('\0')[0].trim().toUpperCase();
    if (name) fields.push({ name, length: buf[at + 16], offset: fields.reduce((n, f) => n + f.length, 0) });
  }
  if (!fields.length) throw Error(`${dbfPath}: no fields in the header`);

  const records = [];
  for (let r = 0; r < count; r += 1) {
    const start = headerSize + r * recordSize;
    if (start + recordSize > buf.length) break;
    if (buf[start] === 0x2a) {
      records.push(null); // a deleted record still holds its place beside the .shp
      continue;
    }
    const record = {};
    for (const f of fields) record[f.name] = buf.toString('utf8', start + 1 + f.offset, start + 1 + f.offset + f.length).trim();
    records.push(record);
  }
  return records;
}

/** A ray cast from the point along +lon: odd crossings of a set of rings puts the point inside them. */
function insideRings(rings, lon, lat) {
  let crossings = 0;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat === yj > lat) continue;
      const at = ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
      if (lon < at) crossings += 1;
    }
  }
  return crossings % 2 === 1;
}

test('polygon crossings include the closing edge and exclude holes', () => {
  const box = [[0, 0], [4, 0], [4, 4], [0, 4]];
  const hole = [[1, 1], [3, 1], [3, 3], [1, 3]];
  assert.equal(insideRings([box, hole], 0.5, 2), true);
  assert.equal(insideRings([box, hole], 2, 2), false);
  assert.equal(insideRings([box], -1, 2), false);
});

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

test('ecosystems.json: each point falls inside its own country, by the shapefile rings', async (t) => {
  const shpPath = process.env.MAP_NE_SHP;
  if (!shpPath) {
    t.skip('MAP_NE_SHP is not set: the Natural Earth shapefile is not in the repository, so the polygon check is skipped');
    return;
  }

  const dbfPath = shpPath.replace(/\.shp$/i, '.dbf');
  const [polygons, records] = await Promise.all([readPolygons(shpPath), readDbf(dbfPath)]);
  assert.equal(
    polygons.length,
    records.length,
    `${shpPath}: ${polygons.length} geometry records, ${dbfPath}: ${records.length} attribute records`
  );

  const byCountry = new Map();
  const add = (key, rings) => {
    if (!key) return;
    const list = byCountry.get(key) || [];
    list.push(rings);
    byCountry.set(key, list);
  };
  polygons.forEach((rings, i) => {
    if (!rings) return;
    const record = records[i] || {};
    add(norm(record.NAME), rings);
    if (norm(record.ADMIN) !== norm(record.NAME)) add(norm(record.ADMIN), rings);
  });

  for (const e of ecosystems) {
    const country = COUNTRY_BY_ID.get(e.id);
    assert.ok(country, `${e.id}: this test knows which country to look for`);
    const rings = byCountry.get(norm(country));
    assert.ok(rings?.length, `${e.id}: the shapefile holds a polygon for ${country} (NAME or ADMIN)`);
    assert.ok(
      rings.some((one) => insideRings(one, e.lon, e.lat)),
      `${e.id}: ${e.lat}, ${e.lon} falls inside ${country}`
    );
  }
});
