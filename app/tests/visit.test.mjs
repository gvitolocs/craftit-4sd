/** The reload rule: a tab in the middle of a visit resumes, a new visit does not. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ACTIVE_KEY, setActive, resumableIds } from '../js/journey/visit.js';

const KEY = 'craftit.journey.v1';

/** A Storage stand-in backed by a Map. */
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    has: (k) => map.has(k),
  };
}

/** A Storage whose every call throws, like a blocked one. */
const throwing = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
  removeItem() {
    throw new Error('blocked');
  },
};

describe('resumableIds', () => {
  it('returns the saved ids when the tab is active', () => {
    const session = fakeStorage({ [ACTIVE_KEY]: '1' });
    const local = fakeStorage({ [KEY]: JSON.stringify(['craftsperson', 'regional']) });
    assert.deepEqual(resumableIds(session, local, KEY), ['craftsperson', 'regional']);
  });

  it('returns an empty array when the tab is active and nothing is saved yet', () => {
    const session = fakeStorage({ [ACTIVE_KEY]: '1' });
    assert.deepEqual(resumableIds(session, fakeStorage(), KEY), []);
    assert.deepEqual(resumableIds(session, fakeStorage({ [KEY]: '[]' }), KEY), []);
  });

  it('returns null for a new visit, even with saved ids', () => {
    const local = fakeStorage({ [KEY]: JSON.stringify(['craftsperson']) });
    assert.equal(resumableIds(fakeStorage(), local, KEY), null);
  });

  it('returns null for corrupt or non-array JSON', () => {
    const session = fakeStorage({ [ACTIVE_KEY]: '1' });
    for (const bad of ['{not json', '"text"', '42', '{"a":1}', 'null']) {
      assert.equal(resumableIds(session, fakeStorage({ [KEY]: bad }), KEY), null, bad);
    }
  });

  it('returns null when either storage throws on read', () => {
    const session = fakeStorage({ [ACTIVE_KEY]: '1' });
    const local = fakeStorage({ [KEY]: '[]' });
    assert.equal(resumableIds(throwing, local, KEY), null);
    assert.equal(resumableIds(session, throwing, KEY), null);
  });

  it('returns null when the storage itself is missing', () => {
    assert.equal(resumableIds(null, null, KEY), null);
    assert.equal(resumableIds(undefined, fakeStorage(), KEY), null);
  });
});

describe('setActive', () => {
  it('marks the tab, and clears the mark', () => {
    const session = fakeStorage();
    setActive(session, true);
    assert.equal(session.getItem(ACTIVE_KEY), '1');
    assert.deepEqual(resumableIds(session, fakeStorage(), KEY), []);
    setActive(session, false);
    assert.equal(session.has(ACTIVE_KEY), false);
    assert.equal(resumableIds(session, fakeStorage(), KEY), null);
  });

  it('swallows storage errors on write and on clear', () => {
    assert.doesNotThrow(() => setActive(throwing, true));
    assert.doesNotThrow(() => setActive(throwing, false));
    assert.doesNotThrow(() => setActive(null, true));
  });
});
