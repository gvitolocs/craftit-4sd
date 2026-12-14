/** The free-sticker rules that need no page: the cap, what counts as a control, the room a sticker keeps from one,
 *  moving one and throwing one away. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_STICKERS,
  ARM_GROW,
  KEEP_OFF,
  addSticker,
  clearOfControls,
  inBin,
  isFreeSpot,
  moveSticker,
  removeSticker,
  stickerAt,
} from '../js/journey/stickers.js';

/** A list of `n` stickers, oldest first, each marked so the order can be checked. */
const stickers = (n, from = 0) =>
  Array.from({ length: n }, (_, i) => ({ x: 0.1, y: 0.2, shape: 'burst', color: '#d9b13b', tilt: 3, at: from + i }));

const one = (at) => ({ x: 0.5, y: 0.5, shape: 'paper', color: '#00b252', tilt: -7, at });

describe('addSticker', () => {
  it('is a stage of 20 stickers', () => {
    assert.equal(MAX_STICKERS, 20, 'the cap the owner asked for');
  });

  it('adds to a list below the maximum and evicts nothing', () => {
    const list = stickers(MAX_STICKERS - 1);
    const { list: next, evicted } = addSticker(list, one(1));
    assert.equal(next.length, MAX_STICKERS, 'the maximum is reached, not passed');
    assert.equal(evicted, null);
    assert.equal(next[0].at, list[0].at, 'order kept');
    assert.equal(next[next.length - 1].at, 1, 'the new sticker is last');
  });

  it('leaves the list it is given alone', () => {
    const list = stickers(3);
    const before = [...list];
    addSticker(list, one(9));
    assert.deepEqual(list, before);
    assert.equal(list.length, 3);
  });

  it('evicts the oldest when the list is at the maximum', () => {
    const list = stickers(MAX_STICKERS);
    const { list: next, evicted } = addSticker(list, one(99));
    assert.equal(next.length, MAX_STICKERS, 'never more than the maximum');
    assert.equal(evicted.at, 0, 'the first one out goes');
    assert.equal(next[0].at, 1, 'order kept, oldest still first');
    assert.equal(next[next.length - 1].at, 99, 'the new sticker is last');
    assert.ok(!next.includes(evicted));
  });

  it('evicts the oldest of a list that was already too long', () => {
    const { list, evicted } = addSticker(stickers(MAX_STICKERS + 5), one(9));
    assert.equal(list.length, MAX_STICKERS);
    assert.equal(evicted.at, 0);
  });

  it('keeps at most the maximum, the newest winning', () => {
    const given = stickers(MAX_STICKERS + 5);
    const { list } = addSticker(given, one(99));
    assert.equal(list.length, MAX_STICKERS, 'never more than the maximum');
    assert.equal(list[list.length - 1].at, 99, 'the newest stayed');
    const gone = given.length + 1 - MAX_STICKERS; // the ones over the maximum, oldest first
    assert.deepEqual(list.slice(0, -1), given.slice(gone), 'the entries before it are the newest of the list, in their order');
    assert.ok(given.slice(0, gone).every((s) => !list.includes(s)), 'the oldest went');
  });
});

/** A point a quarter of the stage's height from a sticker's centre, on a stage twice as wide as it is tall. */
const R = 0.25;
const where = (x, y) => ({ x, y, aspect: 2 });

describe('stickerAt', () => {
  const list = [
    { ...one(0), x: 0.2, y: 0.3 },
    { ...one(1), x: 0.5, y: 0.5 },
    { ...one(2), x: 0.5, y: 0.5 },
  ];

  it('is the index of the sticker under the point', () => {
    assert.equal(stickerAt(list, where(0.2, 0.3), R), 0);
    assert.equal(stickerAt(list, where(0.5, 0.6), R), 2, 'a little off its centre still means it');
  });

  it('is the newest where they overlap', () => {
    assert.equal(stickerAt(list, where(0.5, 0.5), R), 2, 'the topmost of the two is meant');
    assert.equal(stickerAt([{ x: 0.5, y: 0.5 }, list[2], list[1]], where(0.5, 0.5), R), 2, 'the last of the list');
  });

  it('is -1 for a point on no sticker and for no stickers at all', () => {
    assert.equal(stickerAt(list, where(0.9, 0.9), R), -1);
    assert.equal(stickerAt([], where(0.5, 0.5), R), -1);
    assert.equal(stickerAt(list, where(0.5, 0.9), R), -1, 'a long way off in y');
  });

  it('measures the distance on the screen, not in fractions', () => {
    assert.equal(stickerAt(list, where(0.7, 0.5), R), -1, '0.2 of the width is 0.4 of the height, so past it');
    assert.equal(stickerAt(list, { x: 0.7, y: 0.5 }, R), 2, 'the same 0.2 with no aspect to correct it is inside');
    assert.equal(stickerAt(list, where(0.625, 0.5), R), 2, 'the edge of the radius is inside it');
    assert.equal(stickerAt(list, where(0.63, 0.5), R), -1, 'a hair past the edge is outside');
  });

  it('measures a circle: the same distance in any direction', () => {
    const square = [{ x: 0.5, y: 0.5 }];
    for (const point of [where(0.625, 0.5), where(0.375, 0.5), where(0.5, 0.75), where(0.5, 0.25)]) {
      assert.equal(stickerAt(square, point, R), 0, JSON.stringify(point));
    }
    assert.equal(stickerAt(square, where(0.5625, 0.625), R), 0, 'the diagonal of that circle is inside it');
    assert.equal(stickerAt(square, where(0.75, 0.75), R), -1, 'and its corner is not');
  });
});

describe('moveSticker', () => {
  const list = [
    { ...one(0), x: 0.2, y: 0.3 },
    { ...one(1), x: 0.5, y: 0.5 },
    { ...one(2), x: 0.8, y: 0.1 },
  ];

  it('puts that sticker at the new place and nothing else', () => {
    const next = moveSticker(list, 1, 0.65, 0.25);
    assert.equal(next.length, 3, 'the same length');
    assert.equal(next[1].x, 0.65);
    assert.equal(next[1].y, 0.25);
    assert.deepEqual({ ...next[1], x: 0, y: 0 }, { ...list[1], x: 0, y: 0 }, 'shape, colour and tilt stay');
    for (const i of [0, 2]) assert.equal(next[i], list[i], `the others are the same entries, ${i}`);
    assert.deepEqual(next.map((s) => s.at), [0, 1, 2], 'the same order: a moved sticker is as old as it was');
  });

  it('leaves the list it is given alone', () => {
    const before = list.map((s) => ({ ...s }));
    const next = moveSticker(list, 1, 0.9, 0.9);
    assert.notEqual(next, list, 'a new list');
    assert.notEqual(next[1], list[1], 'and not the same entry either');
    assert.deepEqual(list, before);
  });

  it('keeps a place inside the stage', () => {
    for (const [x, y, ex, ey] of [
      [1.4, -0.2, 1, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [-9, 19, 0, 1],
      [0.4, 0.6, 0.4, 0.6],
    ]) {
      const [, moved] = moveSticker(list, 1, x, y);
      assert.equal(moved.x, ex, `x ${x}`);
      assert.equal(moved.y, ey, `y ${y}`);
      assert.equal(moved.shape, list[1].shape, 'and nothing else about it');
    }
  });

  it('rounds the place to four places', () => {
    const [moved] = moveSticker(list, 0, 0.12345678, 0.98765432);
    assert.equal(moved.x, 0.1235);
    assert.equal(moved.y, 0.9877);
    assert.equal(moveSticker(list, 0, 1 / 3, 2 / 3)[0].x, 0.3333);
  });

  it('changes nothing for an index that is not in the list', () => {
    for (const index of [-1, 3, 1.5, null, undefined, '1']) {
      const next = moveSticker(list, index, 0.5, 0.5);
      assert.equal(next.length, 3, String(index));
      assert.deepEqual(next.map((s) => ({ ...s, el: null })), list.map((s) => ({ ...s, el: null })), String(index));
    }
  });

  it('carries the sticker element along, so a moved one is still the one on the page', () => {
    const el = { tagName: 'SPAN' };
    const withEl = [{ ...list[0], el }, list[1]];
    assert.equal(moveSticker(withEl, 0, 0.4, 0.4)[0].el, el);
  });
});

describe('isFreeSpot', () => {
  /** An element-like stand-in: `closest` answers as it would in the page. */
  const element = (inside) => ({ closest: () => inside });

  it('is a free spot on an element that is not inside a control', () => {
    assert.equal(isFreeSpot(element(null)), true);
    assert.equal(isFreeSpot(element(undefined)), true, 'a closest() that finds nothing');
  });

  it('is not a free spot inside each kind of control', () => {
    for (const tag of ['button', 'a', 'input', 'select', 'textarea', 'summary', 'label', 'dialog']) {
      assert.equal(isFreeSpot(element({ tagName: tag })), false, tag);
    }
    assert.equal(isFreeSpot(element({ role: 'button' })), false, 'role=button');
  });

  it('asks closest about every kind of control at once', () => {
    let asked = '';
    const target = {
      closest: (selector) => {
        asked = selector;
        return null;
      },
    };
    assert.equal(isFreeSpot(target), true);
    for (const kind of ['button', 'a', 'input', 'select', 'textarea', 'summary', 'label', 'dialog', '[role="button"]']) {
      assert.ok(asked.split(', ').includes(kind), `${kind} is in the list`);
    }
  });

  it('is not a free spot without an element to ask', () => {
    assert.equal(isFreeSpot(null), false);
    assert.equal(isFreeSpot(undefined), false);
    assert.equal(isFreeSpot({}), false, 'no closest');
    assert.equal(isFreeSpot('text'), false, 'not even an object');
  });
});

describe('clearOfControls', () => {
  /** A control from (100,100) to (300,180), and the same one 10 px to the right of nothing. */
  const ONE = [{ x: 100, y: 100, width: 200, height: 80 }];

  it('is the room the owner asked for', () => {
    assert.equal(KEEP_OFF, 24, 'a 40 px sticker keeps this from every control');
  });

  it('is never clear inside a control, whose distance is 0', () => {
    assert.equal(clearOfControls({ x: 200, y: 140 }, ONE), false, 'its centre');
    assert.equal(clearOfControls({ x: 100, y: 100 }, ONE), false, 'its corner is on it, not away from it');
    assert.equal(clearOfControls({ x: 300, y: 140 }, ONE), false, 'the edge itself');
    assert.equal(clearOfControls({ x: 150, y: 99 }, ONE), false, 'a hair above its top edge is 1 px away, not 24');
  });

  it('is clear from the edge at the margin and not before it, on every side', () => {
    assert.equal(clearOfControls({ x: 324, y: 140 }, ONE), true, '24 px right of its right edge');
    assert.equal(clearOfControls({ x: 323, y: 140 }, ONE), false, '23 px is not');
    assert.equal(clearOfControls({ x: 76, y: 140 }, ONE), true, 'left');
    assert.equal(clearOfControls({ x: 77, y: 140 }, ONE), false, 'left, one px short');
    assert.equal(clearOfControls({ x: 200, y: 204 }, ONE), true, 'below');
    assert.equal(clearOfControls({ x: 200, y: 203 }, ONE), false, 'below, one px short');
    assert.equal(clearOfControls({ x: 200, y: 76 }, ONE), true, 'above');
    assert.equal(clearOfControls({ x: 200, y: 77 }, ONE), false, 'above, one px short');
  });

  it('measures a corner as the crow flies', () => {
    /** A point `px` out of the box's lower right corner (300,180), along its diagonal. */
    const diag = (px) => ({ x: 300 + px / Math.SQRT2, y: 180 + px / Math.SQRT2 });
    assert.equal(clearOfControls(diag(24), ONE), true, '24 px from the corner, along its diagonal');
    assert.equal(clearOfControls(diag(23), ONE), false, '23 px along it is not');
    assert.equal(clearOfControls({ x: 320, y: 200 }, ONE), true, '20 px past each edge is 28.3 from the corner');
    assert.equal(clearOfControls({ x: 316, y: 196 }, ONE), false, '16 past each is 22.6, whatever the two edges say');
  });

  it('is not clear in a gap narrower than twice the margin', () => {
    const pair = [{ x: 0, y: 0, width: 100, height: 100 }, { x: 110, y: 0, width: 100, height: 100 }];
    assert.equal(clearOfControls({ x: 105, y: 50 }, pair), false, 'the middle of a 10 px gap is 5 px from both tiles');
    assert.equal(clearOfControls({ x: 105, y: 50 }, pair, 5), true, 'a margin of 5 is just what that gap leaves');
    assert.equal(clearOfControls({ x: 105, y: 50 }, pair, 6), false, 'and 6 is more than it does');
    assert.equal(clearOfControls({ x: 50, y: 124 }, pair), true, 'in front of both, 24 px below their edge');
    assert.equal(clearOfControls({ x: 50, y: 123 }, pair), false, 'and one px nearer is not clear');
    const wide = [{ x: 0, y: 0, width: 100, height: 100 }, { x: 160, y: 0, width: 100, height: 100 }];
    assert.equal(clearOfControls({ x: 130, y: 50 }, wide), true, 'a 60 px gap leaves 30 on either side');
  });

  it('is clear wherever there are no controls', () => {
    assert.equal(clearOfControls({ x: 0, y: 0 }, []), true);
    assert.equal(clearOfControls({ x: 1e6, y: -1e6 }, []), true, 'even far outside the stage');
  });

  it('asks for nothing when the margin is 0', () => {
    assert.equal(clearOfControls({ x: 200, y: 140 }, ONE, 0), true, 'a point inside has distance 0, which is the margin');
    assert.equal(clearOfControls({ x: 105, y: 50 }, [{ x: 0, y: 0, width: 100, height: 100 }], 0), true);
    assert.equal(clearOfControls({ x: 200, y: 140 }, ONE, 1), false, 'and one px of margin asks for what it cannot give');
  });
});

describe('removeSticker', () => {
  const list = [
    { ...one(0), x: 0.2, y: 0.3 },
    { ...one(1), x: 0.5, y: 0.5 },
    { ...one(2), x: 0.8, y: 0.1 },
  ];

  it('drops that sticker and nothing else', () => {
    const next = removeSticker(list, 1);
    assert.equal(next.length, 2, 'one fewer on the stage');
    assert.deepEqual(next, [list[0], list[2]], 'the rest in the same order, the same entries');
    assert.equal(next[0], list[0]);
    assert.equal(next[1], list[2]);
  });

  it('leaves the list it is given alone', () => {
    const before = [...list];
    const next = removeSticker(list, 0);
    assert.notEqual(next, list, 'a new list');
    assert.deepEqual(list, before);
    assert.equal(list.length, 3);
  });

  it('makes room under the cap, so the next drop evicts nothing', () => {
    const full = stickers(MAX_STICKERS);
    const { list: next, evicted } = addSticker(removeSticker(full, 0), one(99));
    assert.equal(evicted, null, 'a stage with one thrown away has room for one more');
    assert.equal(next.length, MAX_STICKERS);
    assert.equal(next[next.length - 1].at, 99);
    assert.equal(next[0].at, 1, 'the oldest left is the second of the full stage');
  });

  it('takes the last one off and leaves nothing', () => {
    assert.deepEqual(removeSticker([one(0)], 0), []);
    assert.deepEqual(removeSticker([], 0), [], 'no stickers, nothing to throw away');
  });

  it('changes nothing for an index that is not in the list', () => {
    for (const index of [-1, 3, 1.5, null, undefined, '1']) {
      const next = removeSticker(list, index);
      assert.equal(next.length, 3, String(index));
      assert.deepEqual(next, list, String(index));
      assert.notEqual(next, list, String(index), 'still a copy');
    }
  });
});

/** A bin of 64 px whose top-left corner is at (100, 500): its centre is (132, 532). */
const BIN = { x: 100, y: 500, width: 64, height: 64 };
const HERE = (dx, dy) => ({ x: BIN.x + 32 + dx, y: BIN.y + 32 + dy });

describe('inBin', () => {
  it('is the centre, and everything within a grown circle around it', () => {
    assert.equal(inBin(HERE(0, 0), BIN), true, 'right over it');
    assert.equal(inBin(HERE(20, -20), BIN), true, 'inside the bin itself, off-centre');
    assert.equal(inBin(HERE(30, 30), BIN), true, 'past the box, but inside the 12 px the circle is grown by');
    assert.equal(inBin(HERE(0, 44), BIN), true, 'the edge of that circle is still on it');
    assert.equal(inBin(HERE(0, 44.5), BIN), false, 'a hair past the edge is not');
  });

  it('measures a circle: the same reach in every direction', () => {
    const reach = BIN.width / 2 + ARM_GROW;
    for (const [dx, dy] of [
      [reach, 0],
      [-reach, 0],
      [0, reach],
      [0, -reach],
    ]) {
      assert.equal(inBin(HERE(dx, dy), BIN), true, `${dx}, ${dy}`);
      assert.equal(inBin(HERE(dx + Math.sign(dx) / 2, dy + Math.sign(dy) / 2), BIN), false, `a past ${dx}, ${dy}`);
    }
    assert.equal(inBin(HERE(32, 32), BIN), false, 'the corner of the box is outside the circle');
  });

  it('grows by what it is asked to grow by, and by nothing when it is not grown', () => {
    assert.equal(inBin(HERE(0, 32), BIN, 0), true, 'the box on its own, edge included');
    assert.equal(inBin(HERE(0, 32.5), BIN, 0), false, 'and no further');
    assert.equal(inBin(HERE(0, 32.5), BIN, 1), true, '1 px of reach');
    assert.equal(inBin(HERE(0, 80), BIN, 60), true, 'a reach of 92 px');
    assert.equal(inBin(HERE(0, 0), BIN, -50), true, 'a negative grow is taken as none at all');
  });

  it('reads the bin as painted, at either size it is painted', () => {
    const phone = { x: 24, y: 600, width: 56, height: 56 };
    assert.equal(inBin({ x: 52, y: 628 }, phone), true, 'the middle of a phone bin');
    assert.equal(inBin({ x: 52, y: 668 }, phone), true, 'its grown edge');
    assert.equal(inBin({ x: 52, y: 669 }, phone), false, 'a hair past');
    assert.equal(inBin({ x: 52, y: 601 }, BIN), false, 'the same point on the desktop bin is nowhere near it');
  });
});
