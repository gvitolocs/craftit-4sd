/**
 * Nothing is shown twice.
 *
 * The eight stops of the assessment, the five photographs of the Playbook and the still the tool opens on were all
 * cut from different client uploads, and no one of them is standing in for another. A reused picture is a promise
 * the credits cannot keep: the same dress forms behind the intro and behind the report said the ecosystem map was
 * the thing the journey had been about the whole time.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { Stage } from '../js/journey/stage.js';

const json = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const manifest = json('../media/manifest.json');
const photos = json('../data/playbook-photos.json');
const KEYS = ['intro', 'learning', 'business', 'legislation', 'digital', 'heritage', 'ethics', 'results'];

/** Every file an image entry names: one path, or one per format. */
const filesOf = (entry) => (!entry ? [] : typeof entry === 'string' ? [entry] : Object.values(entry));
/** The paths of a srcset, without their width descriptors. */
const descriptors = (srcset) => (srcset || '').split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
const name = (file) => path.basename(file);
const size = (url) => {
  try {
    return statSync(url).size;
  } catch {
    return 0;
  }
};
/** A manifest path is under app/media/, a playbook path under app/. */
const isOnDisk = (file, base, label) => assert.ok(size(new URL(file, base)) > 0, `${label}: ${file} is missing or empty`);

/* The eight stops the assessment walks. The intro has no wide of its own: the last frame of its film is the still. */
const stops = [
  ['intro', { ...manifest.intro, wide: manifest.intro.posterLast }],
  ...Object.entries(manifest.strands),
  ['results', manifest.results],
];

test('the eight assessment stops are eight different photographs, each with its own upload behind it', () => {
  assert.deepEqual(stops.map(([key]) => key), KEYS);
  const sources = new Set();
  const files = new Set();
  for (const [key, entry] of stops) {
    assert.ok(entry.alt.length > 20, `${key} has no alt`);
    assert.match(String(entry.sourceUrl), /^https:\/\/craft-it4sd\.eu\/wp-content\/uploads\/.+$/, `${key} names no client upload`);
    sources.add(entry.sourceUrl);
    const list = filesOf(entry.wide).concat(filesOf(entry.portrait));
    assert.ok(list.length >= 2, `${key} has no formats to serve`);
    for (const file of list) {
      isOnDisk(file, new URL('../media/', import.meta.url), key);
      assert.ok(!files.has(name(file)), `${name(file)} is shown at ${key} and somewhere it was already shown`);
      files.add(name(file));
    }
  }
  assert.equal(sources.size, 8, 'eight stops, eight different uploads');
  // The two that used to be the same photograph.
  assert.notEqual(manifest.intro.posterLast.webp, manifest.results.wide.webp, 'the intro still shows the report picture');
  assert.notEqual(manifest.intro.portrait.webp, manifest.results.portrait.webp, 'the intro portrait still shows the report portrait');
});

test('the playbook photographs are its own five, and not one of them is an assessment still', () => {
  assert.deepEqual(Object.keys(photos), ['opener', 'stop-1', 'stop-2', 'stop-3', 'stop-4']);
  const app = new URL('../', import.meta.url);
  const assessment = new Set(stops.flatMap(([, entry]) => filesOf(entry.wide).concat(filesOf(entry.portrait)).map(name)));
  const urls = new Set(stops.map(([, entry]) => entry.sourceUrl));
  const seen = new Set();
  for (const [key, entry] of Object.entries(photos)) {
    assert.ok(entry.credit.length > 2, `${key} names no credit`);
    assert.match(String(entry.sourceUrl), /^https:\/\/craft-it4sd\.eu\/[a-z0-9-]+\/$/, `${key} links no page of the project`);
    const list = new Set([entry.file].concat(descriptors(entry.srcset)));
    for (const file of list) {
      isOnDisk(file, app, key);
      assert.ok(!assessment.has(name(file)), `${key} reuses the assessment picture ${name(file)}`);
    }
    assert.ok(!seen.has(name(entry.file)), `${name(entry.file)} heads ${key} and another stop`);
    seen.add(name(entry.file));
  }
  const cdn = Object.values(photos)
    .flatMap((entry) => Object.values(entry))
    .filter((value) => typeof value === 'string' && /wp-content\/uploads\//.test(value));
  assert.deepEqual(cdn.filter((url) => urls.has(url)), [], 'a playbook photograph is one of the assessment uploads');
});

test('the intro screen shows the intro photograph, not the one the report closes on', () => {
  const stage = { manifest, order: Object.keys(manifest.strands) };
  const shown = Stage.prototype.entryFor.call(stage, 'intro');
  assert.equal(shown.wide, manifest.intro.posterLast, 'the last frame of the film is the still under it');
  assert.equal(shown.portrait, manifest.intro.portrait);
  assert.equal(shown.alt, manifest.intro.alt);
  assert.equal(shown.sourceUrl, manifest.intro.sourceUrl);
  assert.notEqual(shown.wide.webp, manifest.results.wide.webp, 'the intro is still handed the report photograph');
  assert.notEqual(shown.portrait.webp, manifest.results.portrait.webp, 'and still its portrait');

  assert.equal(Stage.prototype.entryFor.call(stage, 'results'), manifest.results);
  assert.equal(Stage.prototype.entryFor.call(stage, 'learning'), manifest.strands.learning);
  // A manifest that never gave the intro a still of its own keeps falling back to the report picture.
  assert.equal(Stage.prototype.entryFor.call({ ...stage, manifest: { ...manifest, intro: {} } }, 'intro'), manifest.results);
});
