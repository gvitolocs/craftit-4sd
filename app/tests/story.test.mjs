/**
 * The picture story, without a browser: the camera maths, the framing data, where a chip may sit and the words
 * of a told mark.
 *
 * Everything here is the same code the page runs, so `node work/review-shots/story-check.mjs` comparing the
 * maths with the live page is a comparison of equals.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  CHIP_CLEAR,
  CHIP_GAP,
  MAX_SCALE,
  MARK_LIMIT,
  PAD,
  RING,
  STAGE_EDGE,
  basePoint,
  cameraTarget,
  chipFits,
  chipPlace,
  chipPlaces,
  coverSize,
  covers,
  frame,
  frameSpot,
  freeStrip,
  gapToRing,
  keepOffRects,
  pictureRect,
  pick,
  pickLast,
  plainFrame,
  ringBox,
  seenSides,
  stageWord,
  toldWord,
  zoomLimit,
} from '../js/journey/story.js';

const json = (file) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
const story = json('story.json');
const journey = json('journey.json');
const SCENES = ['intro', 'learning', 'business', 'legislation', 'digital', 'heritage', 'ethics', 'results'];
const BEATS = ['arrive', 'closer', 'third'];
/** The wide photographs are 1600x900; one scene is a 1280x720 poster. */
const IMAGES = [
  { w: 1600, h: 900 },
  { w: 1280, h: 720 },
];
/** Stage sizes from a small laptop to an ultrawide. The card always sits on the right, as it does on screen. */
const STAGES = [
  { w: 1280, h: 720 },
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 2560, h: 1080 },
];

const cardOnRight = (stage) => ({ x: stage.w * 0.52, y: stage.h * 0.14, w: stage.w * 0.44, h: stage.h * 0.72 });
const context = (stage, image) => {
  const free = freeStrip(stage, [cardOnRight(stage)]);
  return { stage, image, free };
};
const candidates = () =>
  SCENES.flatMap((key) =>
    BEATS.flatMap((beat) =>
      (story.scenes[key][beat] || []).map((candidate) => ({ key, beat, candidate, spec: story.scenes[key] })),
    ),
  );
const shot = (at, scale) => ({ at, scale });

/* ------------------------------------------------------------------ */
/* The camera                                                         */
/* ------------------------------------------------------------------ */

test('every frame covers the whole stage, at every size and on every picture', () => {
  let seen = 0;
  for (const stage of STAGES) {
    for (const image of IMAGES) {
      for (const { candidate, spec } of candidates()) {
        const { transform } = frame({ ...context(stage, image), ...shot(candidate.at, candidate.scale), maxScale: spec.maxScale });
        assert.ok(covers(pictureRect(stage, transform), stage), `${candidate.id} leaves a gap at ${stage.w}x${stage.h}`);
        assert.ok(transform.scale >= 1 && transform.scale <= zoomLimit(spec.maxScale), `${candidate.id} scales out of bounds`);
        seen += 1;
      }
    }
  }
  assert.ok(seen > 80, `only ${seen} candidate frames checked`);
});

test('a scene never zooms past the cap its own photograph carries', () => {
  const stage = { w: 1440, h: 900 };
  const image = { w: 1600, h: 900 };
  for (const { candidate, spec } of candidates()) {
    const { transform } = frame({ ...context(stage, image), ...shot(candidate.at, 2), maxScale: spec.maxScale });
    assert.ok(
      Math.abs(transform.scale - zoomLimit(spec.maxScale)) < 1e-9,
      `${candidate.id}: asked for 2, got ${transform.scale}, cap ${spec.maxScale}`,
    );
    assert.ok(
      cameraTarget({
        spec,
        chosen: { detail: candidate, frame: { transform, spot: { x: 0, y: 0 }, ok: true } },
        mode: 'travel',
        narrow: false,
        frozen: false,
      }).scale <= zoomLimit(spec.maxScale) + 1e-9,
      `${candidate.id} is put on screen past its cap`,
    );
  }
  // A scene with no cap of its own keeps the ceiling; a cap larger than the ceiling is brought back to it.
  assert.equal(zoomLimit(undefined), MAX_SCALE);
  assert.equal(zoomLimit(4), MAX_SCALE);
  assert.equal(zoomLimit(0.5), 1);
});

test('a framed detail is centred in the free area, or the picture has travelled as far as it can', () => {
  const stage = { w: 1440, h: 900 };
  const image = { w: 1600, h: 900 };
  const AXES = [
    { key: 'x', move: 'tx', size: 'w' },
    { key: 'y', move: 'ty', size: 'h' },
  ];
  for (const { candidate, spec } of candidates()) {
    const where = context(stage, image);
    const { ok, spot, transform } = frame({ ...where, ...shot(candidate.at, candidate.scale), maxScale: spec.maxScale });
    if (!ok) continue;
    for (const { key, move, size } of AXES) {
      const centre = where.free[key] + where.free[size] / 2;
      if (Math.abs(spot[key] - centre) < 1) continue;
      const limit = (stage[size] * (transform.scale - 1)) / 2;
      assert.ok(
        Math.abs(transform[move]) >= limit - 0.5,
        `${candidate.id} sits ${spot[key] - centre}px off centre, but the picture could have travelled further`,
      );
    }
  }
});

test('a detail behind the glass card cannot be framed; one beside it can', () => {
  const stage = { w: 1440, h: 866 };
  const where = context(stage, { w: 1600, h: 900 });
  assert.equal(
    frame({ ...where, ...shot([62, 50], 1.25) }).ok,
    false,
    'the grey motif is under the glass card and cannot be brought out of it',
  );
  assert.equal(frame({ ...where, ...shot([46, 21], 1.25) }).ok, true, 'the FSC yarn sheet frames');
});

test('ok means the spot lies inside the free area shrunk by 40 px on every side', () => {
  const stage = { w: 1440, h: 900 };
  const image = { w: 1600, h: 900 };
  const { free } = context(stage, image);
  const room = { x: free.x + PAD, y: free.y + PAD, w: free.w - PAD * 2, h: free.h - PAD * 2 };
  for (const { candidate, spec } of candidates()) {
    const result = frame({ ...context(stage, image), ...shot(candidate.at, candidate.scale), maxScale: spec.maxScale });
    const inside =
      result.spot.x >= room.x &&
      result.spot.x <= room.x + room.w &&
      result.spot.y >= room.y &&
      result.spot.y <= room.y + room.h;
    assert.equal(result.ok, inside, `${candidate.id} disagrees with the shrunk free area`);
  }
});

test('pick takes the first candidate that fits, and skips the used ones', () => {
  const stage = { w: 1440, h: 866 };
  const where = (spec) => ({ ...context(stage, { w: 1600, h: 900 }), maxScale: spec.maxScale });
  const legislation = story.scenes.legislation;
  const list = legislation.closer;
  assert.equal(list[0].id, 'pla', 'the storyboard prefers the PLA sheet first');
  assert.equal(frame({ ...where(legislation), ...shot(list[0].at, list[0].scale) }).ok, false, 'and it sits under the glass card here');
  assert.equal(pick(list, where(legislation)).id, 'goals-wheel', 'the next detail in the list is taken instead');
  assert.equal(pick(list, where(legislation), ['goals-wheel']), null, 'a used detail is never picked again');
  const heritage = story.scenes.heritage;
  assert.equal(pick(heritage.closer, where(heritage), ['tag-11']).id, 'tag-10', 'and the next one that fits comes after it');
  assert.equal(pick([], where(legislation)), null);
});

test('pickLast pans to the furthest detail that fits', () => {
  const stage = { w: 1440, h: 866 };
  const where = context(stage, { w: 1600, h: 900 });
  const spec = story.scenes.heritage;
  const tags = spec.closer;
  const furthest = pickLast(tags, { ...where, maxScale: spec.maxScale }, [spec.arrive[0].id]);
  assert.ok(furthest, 'the heritage pan reaches at least one tag');
  assert.equal(furthest.id, 'tag-11', 'it stops at the tag it can still frame at 1.25, short of tags 9 and 8');
  const used = spec.arrive[0].id;
  const fitted = tags.filter((tag) => tag.id !== used && frame({ ...where, maxScale: spec.maxScale, ...shot(tag.at, tag.scale) }).ok);
  assert.ok(
    fitted.every((tag) => tag.at[0] <= furthest.at[0]),
    'the pan does not stop short of a tag that would have fitted',
  );
});

/** The camera of a scene that is never framed on a detail: the workshop photograph shows people. */
test('a plain scene only ever pushes in on the middle of its picture', () => {
  const spec = story.scenes.learning;
  assert.equal(spec.plain, true, 'the learning scene is plain');
  assert.equal(spec.maxScale, 1.08, 'and its photograph is the smallest of the set');
  assert.deepEqual(
    spec.arrive.map((item) => item.id),
    ['front-table', 'cable', 'wall-text'],
    'its details are the table, the cable and the wall text: nobody else',
  );
  assert.equal(spec.told, 'front-table', 'and the answer is told from the front table');
  for (const stage of STAGES) {
    for (const image of IMAGES) {
      const where = context(stage, image);
      for (const candidate of spec.arrive) {
        const result = frame({ ...where, maxScale: spec.maxScale, ...shot(candidate.at, candidate.scale) });
        const chosen = { detail: { ...candidate, frame: result }, frame: result };
        const cam = cameraTarget({ spec, chosen, mode: 'travel', narrow: false, frozen: false });
        assert.deepEqual(cam, plainFrame(spec.maxScale), `${candidate.id}: a plain scene travels to no detail`);
        assert.equal(cam.tx, 0);
        assert.equal(cam.ty, 0);
        assert.ok(cam.scale <= spec.maxScale, `${candidate.id}: past ${spec.maxScale}`);
        assert.ok(covers(pictureRect(stage, cam), stage), `${candidate.id}: the plain frame leaves a gap`);
      }
    }
  }
  // At the two desktop sizes the wall text is behind the card, so its mark is never drawn; the table and the
  // cable are not.
  for (const stage of [{ w: 1440, h: 900 }, { w: 1920, h: 1080 }]) {
    const where = context(stage, { w: 1600, h: 900 });
    const cam = plainFrame(spec.maxScale);
    for (const candidate of spec.arrive) {
      const spot = frameSpot(candidate.at, stage, where.image, cam);
      const { free } = where;
      const off = spot.x > free.x + free.w || spot.x < free.x || spot.y > free.y + free.h || spot.y < free.y;
      assert.equal(off, candidate.id === 'wall-text', `${candidate.id} at ${stage.w} is where it should not be`);
    }
  }
});

test('the camera is identity when motion is off, and the report pulls back out', () => {
  const spec = story.scenes.business;
  const chosen = { detail: { id: 'fur' }, frame: { transform: { scale: 1.25, tx: -90, ty: 20 } } };
  assert.deepEqual(cameraTarget({ spec, chosen, mode: 'travel', narrow: false, frozen: true }), {
    scale: 1,
    tx: 0,
    ty: 0,
  });
  assert.deepEqual(cameraTarget({ spec, chosen, mode: 'results', narrow: false, frozen: false }), {
    scale: 1,
    tx: 0,
    ty: 0,
  });
  // A phone gets the push-in only, whatever the scene can carry.
  assert.ok(cameraTarget({ spec, chosen: {}, mode: 'travel', narrow: true, frozen: false }).scale <= 1.08);
  // A scene that frames nothing falls back to the same plain push-in.
  assert.deepEqual(cameraTarget({ spec, chosen: { plain: true }, mode: 'travel', narrow: false, frozen: false }), {
    scale: 1.08,
    tx: 0,
    ty: 0,
  });
});

test('the free area is the largest strip beside the card, with 24 px of air', () => {
  const stage = { w: 1440, h: 900 };
  assert.deepEqual(freeStrip(stage, [{ x: 700, y: 100, w: 600, h: 700 }]), { x: 0, y: 0, w: 676, h: 900 });
  assert.deepEqual(freeStrip(stage, []), { x: 0, y: 0, w: 1440, h: 900 }, 'no card, the whole stage is free');
  assert.deepEqual(freeStrip(stage, null), { x: 0, y: 0, w: 1440, h: 900 });
  // A card that fills the stage leaves only the band below it.
  assert.deepEqual(freeStrip(stage, [{ x: 0, y: 0, w: 1440, h: 800 }]), { x: 0, y: 824, w: 1440, h: 76 });
  // A small card in the middle: the strip to its right is by far the largest.
  assert.deepEqual(freeStrip(stage, [{ x: 100, y: 300, w: 200, h: 200 }]), { x: 324, y: 0, w: 1116, h: 900 });
  // The seat chooser covers the stage: what is left is too narrow to frame anything in.
  const seat = freeStrip(stage, [{ x: 24, y: 120, w: 1392, h: 640 }]);
  assert.ok(seat.w * seat.h <= stage.w * 140, 'a near-full card leaves no room to show a detail');
});

test('a spot under the camera is the same spot the frame promised', () => {
  const stage = { w: 1920, h: 1080 };
  const image = { w: 1600, h: 900 };
  for (const { candidate, spec } of candidates()) {
    const where = context(stage, image);
    const result = frame({ ...where, ...shot(candidate.at, candidate.scale), maxScale: spec.maxScale });
    assert.deepEqual(
      frameSpot(candidate.at, stage, image, result.transform),
      result.spot,
      `${candidate.id} lands somewhere else than promised`,
    );
  }
});

test('cover fitting and base points agree with object-fit: cover', () => {
  const stage = { w: 1440, h: 900 };
  const image = { w: 1600, h: 900 };
  const size = coverSize(stage, image);
  assert.equal(size.h, 900);
  assert.ok(size.w > 1440, 'a wider picture than the stage is cropped left and right');
  assert.deepEqual(basePoint([50, 50], stage, image), { x: 720, y: 450 }, 'the centre of the picture is the centre of the stage');
  const corner = basePoint([0, 0], stage, image);
  assert.ok(corner.x < 0, 'the left edge of the picture is off the stage');
  assert.equal(corner.y, 0);
});

/* ------------------------------------------------------------------ */
/* Where a chip may sit                                               */
/* ------------------------------------------------------------------ */

const STAGE = { w: 1440, h: 866 };
const PANEL = cardOnRight(STAGE);
const CAPTION = { x: 58, y: 700, w: 470, h: 88 };
const RAIL = { x: 58, y: 788, w: 1324, h: 78 };
const LOGO = { x: 58, y: 30, w: 130, h: 52 };
const LINK = { x: 1250, y: 30, w: 132, h: 40 };
const FREE = freeStrip(STAGE, [PANEL]);
const CHIP = { w: 150, h: 29 };
const EVERYTHING = [PANEL, CAPTION, RAIL, LOGO, LINK];

test('a chip is offered the roomiest side of its ring first', () => {
  const spot = { x: 200, y: 300 };
  const room = {
    right: FREE.x + FREE.w - spot.x,
    left: spot.x - FREE.x,
    down: FREE.y + FREE.h - spot.y,
    up: spot.y - FREE.y,
  };
  const places = chipPlaces(spot, CHIP, FREE);
  assert.equal(places[0].side, 'down', `${JSON.stringify(room)}: below the ring is where the room is`);
  const sides = [];
  for (const place of places) if (sides.at(-1) !== place.side) sides.push(place.side);
  assert.deepEqual(
    sides,
    Object.keys(room)
      .sort((a, b) => room[b] - room[a])
      .filter((side) => room[side] >= CHIP_GAP),
    'every side is offered, roomiest first, and none of them closer than 28 px to its ring',
  );
  for (const place of places) {
    assert.ok(gapToRing(place.rect, spot) >= CHIP_GAP - 0.01, `${place.side}: too close to its own ring`);
  }
});

test('a chip goes where nothing is in the way, and never past the edge of the stage', () => {
  const SPOTS = [];
  for (const x of [40, 120, 360, 640, 900, 1300, 1420]) for (const y of [20, 60, 300, 520, 700, 800, 860]) SPOTS.push({ x, y });
  let placed = 0;
  let given = 0;
  for (const spot of SPOTS) {
    const places = chipPlaces(spot, CHIP, FREE);
    const free_first = places.findIndex((place) => chipFits(place.rect, STAGE, EVERYTHING));
    const chosen = chipPlace({ spot, box: CHIP, free: FREE, stage: STAGE, avoid: EVERYTHING });
    if (!chosen) {
      given += 1;
      assert.equal(free_first, -1, `${JSON.stringify(spot)}: a place was free and the chip was still not drawn`);
      continue;
    }
    placed += 1;
    assert.ok(chipFits(chosen.rect, STAGE, EVERYTHING), `${JSON.stringify(spot)}: ${chosen.side} touches a card`);
    for (const other of EVERYTHING) {
      const clear =
        chosen.rect.x >= other.x + other.w + CHIP_CLEAR - 0.001 ||
        other.x >= chosen.rect.x + chosen.rect.w + CHIP_CLEAR - 0.001 ||
        chosen.rect.y >= other.y + other.h + CHIP_CLEAR - 0.001 ||
        other.y >= chosen.rect.y + chosen.rect.h + CHIP_CLEAR - 0.001;
      assert.ok(clear, `${JSON.stringify(spot)}: ${chosen.side} comes within ${CHIP_CLEAR} px of a card`);
    }
    assert.ok(
      chosen.rect.x >= STAGE_EDGE &&
        chosen.rect.y >= STAGE_EDGE &&
        chosen.rect.x + chosen.rect.w <= STAGE.w - STAGE_EDGE &&
        chosen.rect.y + chosen.rect.h <= STAGE.h - STAGE_EDGE,
      `${JSON.stringify(spot)}: ${JSON.stringify(chosen.rect)} is not 16 px inside the stage`,
    );
    assert.ok(gapToRing(chosen.rect, spot) >= CHIP_GAP - 0.01, `${JSON.stringify(spot)}: too close to its ring`);
    // It takes the first place that fits, and nothing further down the list over it.
    assert.deepEqual(chosen, places[free_first], `${JSON.stringify(spot)}: skipped a place that was free`);
  }
  assert.ok(placed > 15, `only ${placed} of ${SPOTS.length} spots found room for a chip`);
  assert.ok(given > 5, `${given} spots had nowhere to go: the rule is never applied`);
  // Nothing sits on the bottom rail, and a ring under the logo has nowhere to put its words at all.
  assert.equal(chipPlace({ spot: { x: 30, y: 30 }, box: CHIP, free: FREE, stage: STAGE, avoid: [LOGO] }), null);
});

test('a chip that finds no room is not drawn', () => {
  const none = chipPlace({
    spot: { x: 40, y: 40 },
    box: { w: 120, h: 28 },
    free: { x: 0, y: 0, w: 60, h: 60 },
    stage: STAGE,
    avoid: [],
  });
  assert.equal(none, null, 'a corner with nowhere to put a chip');
  // A ring with every side walled off, however big the stage.
  const wall = { x: 0, y: 0, w: STAGE.w, h: STAGE.h };
  assert.equal(chipPlace({ spot: { x: 400, y: 400 }, box: CHIP, free: FREE, stage: STAGE, avoid: [wall] }), null);
  assert.deepEqual(chipPlaces({ x: 10, y: 10 }, CHIP, { x: 0, y: 0, w: 30, h: 30 }), [], 'no side has 28 px of room');
});

test('two chips of one ring sit on opposite sides of it', () => {
  const ACROSS_SIDE = { right: 'left', left: 'right', up: 'down', down: 'up' };
  const spot = { x: 300, y: 300 };
  const told = chipPlace({ spot, box: { w: 96, h: 29 }, free: FREE, stage: STAGE, avoid: EVERYTHING });
  assert.ok(told, 'the told chip gets its place');
  const wanted = ACROSS_SIDE[told.side];
  const seen = chipPlace({
    spot,
    box: { w: 150, h: 29 },
    free: FREE,
    stage: STAGE,
    avoid: EVERYTHING.concat([told.rect]),
    side: wanted,
  });
  assert.ok(seen, 'and the seen chip still has its side of the ring to itself');
  assert.equal(seen.side, wanted, 'the two chips are on opposite sides of it');
  assert.ok(gapToRing(seen.rect, spot) >= CHIP_GAP - 0.01);
  assert.equal(
    chipPlace({ spot, box: { w: 150, h: 29 }, free: FREE, stage: STAGE, avoid: EVERYTHING.concat([told.rect]), side: told.side }),
    null,
    'a side the gold chip took is not offered twice',
  );
});

test('a seen chip tries the far side of its ring first, and the other sides before it is dropped', () => {
  const spot = { x: 400, y: 300 };
  const first = (free, avoid) => {
    for (const side of seenSides('right')) {
      const place = chipPlace({ spot, box: CHIP, free, stage: STAGE, avoid, side });
      if (place) return place;
    }
    return null;
  };
  const ABOVE = { x: 0, y: 0, w: STAGE.w, h: spot.y - 42 };
  assert.deepEqual(seenSides('right'), ['left', 'up', 'down', 'right'], 'opposite, above, below, then the gold side');
  assert.deepEqual(seenSides('up'), ['down', 'up', 'left', 'right'], 'the same order from any side');
  assert.deepEqual(seenSides(null), [null], 'a ring with no gold chip has every side to choose from');
  assert.equal(first({ x: 0, y: 0, w: 900, h: 800 }, []).side, 'left', 'the far side of the ring first, as it always was');
  assert.equal(first({ x: 380, y: 0, w: 520, h: 800 }, []).side, 'up', 'no room there: above it instead');
  assert.equal(first({ x: 380, y: 0, w: 40, h: 800 }, []).side, 'up', 'and the gold side is not jumped to early');
  assert.equal(first({ x: 380, y: 0, w: 40, h: 800 }, [ABOVE]).side, 'down', 'no room above either: below it');
  assert.equal(first({ x: 373, y: 280, w: 527, h: 40 }, []).side, 'right', 'the side the gold took is the last thing tried');
  assert.equal(first({ x: 380, y: 280, w: 40, h: 40 }, []), null, 'and only a ring with no room on any side loses the chip');
});

test('a plain scene keeps its chips off the people in its photograph', () => {
  const withPeople = SCENES.filter((key) => story.scenes[key].keepOff);
  assert.deepEqual(withPeople, ['learning', 'ethics'], 'only the two plain scenes say where their people are');
  const stage = { w: 1440, h: 866 };
  const image = { w: 1600, h: 900 };
  for (const key of withPeople) {
    const spec = story.scenes[key];
    const cam = plainFrame(spec.maxScale);
    const rects = keepOffRects(spec, stage, image, cam);
    assert.equal(rects.length, spec.keepOff.length, `${key}: every rectangle is carried through the camera`);
    for (const [i, [x, y, w, h]] of spec.keepOff.entries()) {
      assert.ok(w > 0 && h > 0, `${key} ${i}: a rectangle has a width and a height`);
      assert.ok(x >= 0 && y >= 0 && x + w <= 100 && y + h <= 100, `${key} ${i}: percentages of the wide crop`);
      const a = frameSpot([x, y], stage, image, cam);
      const b = frameSpot([x + w, y + h], stage, image, cam);
      assert.deepEqual(rects[i], { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }, `${key} ${i}: the same maths as a detail`);
    }
    // A rectangle in the way moves the chip or loses it, exactly as a card does; it never leaves one on a person.
    const open = { x: 0, y: 0, w: stage.w, h: stage.h };
    const clear = (rect) =>
      rects.every((r) => rect.x + rect.w <= r.x || r.x + r.w <= rect.x || rect.y + rect.h <= r.y || r.y + r.h <= rect.y);
    const middle = rects[Math.floor(rects.length / 2)];
    const spot = { x: middle.x + middle.w / 2, y: middle.y + middle.h / 2 };
    const would = chipPlace({ spot, box: CHIP, free: open, stage, avoid: [] });
    assert.ok(would, `${key}: with nothing named, a chip does land in the middle of these people`);
    assert.ok(!clear(would.rect), `${key}: and it covers one of them`);
    const kept = chipPlace({ spot, box: CHIP, free: open, stage, avoid: rects });
    assert.ok(!kept || clear(kept.rect), `${key}: named in the data, no chip is left on a person`);
  }
});

test('a ring box is the 14 px circle the chip has to keep off', () => {
  const box = ringBox({ x: 100, y: 100 });
  assert.deepEqual(box, { x: 100 - RING / 2, y: 100 - RING / 2, w: RING, h: RING });
  assert.equal(gapToRing(box, { x: 100, y: 100 }), 0, 'its own centre is inside it');
  assert.ok(gapToRing({ x: 158, y: 90, w: 40, h: 20 }, { x: 100, y: 100 }) >= CHIP_GAP);
});

/* ------------------------------------------------------------------ */
/* The framing data                                                   */
/* ------------------------------------------------------------------ */

test('story.json describes every scene of the film', () => {
  assert.deepEqual(Object.keys(story.scenes).sort(), [...SCENES].sort());
  assert.equal(story.version, 1);
  for (const key of SCENES) {
    const spec = story.scenes[key];
    assert.ok(typeof spec.line === 'string' && spec.line.length > 20, `${key} has no caption line`);
    assert.ok(typeof spec.maxScale === 'number' && spec.maxScale >= 1 && spec.maxScale <= MAX_SCALE, `${key} has no zoom cap`);
    for (const beat of BEATS) {
      assert.ok(Array.isArray(spec[beat]), `${key}.${beat} is not a list`);
      if (key !== 'intro' && key !== 'results') assert.ok(spec.arrive.length > 0, `${key} has nothing to arrive on`);
    }
    assert.ok(Array.isArray(spec.seen), `${key}.seen is not a list`);
    const ids = new Set(BEATS.flatMap((beat) => spec[beat].map((item) => item.id)));
    for (const item of spec.seen) {
      assert.ok(ids.has(item.spot), `${key}: the seen mark "${item.label}" names no detail of this scene`);
      assert.ok(typeof item.label === 'string' && item.label.length > 2, `${key}.${item.spot} has no label`);
    }
    if (spec.join) for (const id of spec.join) assert.ok(ids.has(id), `${key}: joined ${id} is not a detail`);
    if (spec.pan) for (const id of spec.pan) assert.ok(ids.has(id), `${key}: panned ${id} is not a detail`);
    if (spec.plain) assert.ok(ids.has(spec.told), `${key}: a plain scene tells from ${spec.told}, which it does not have`);
    for (const beat of BEATS) {
      for (const candidate of spec[beat]) {
        assert.match(candidate.id, /^[a-z0-9-]+$/, `${key}.${beat} has an odd id`);
        assert.ok(Array.isArray(candidate.at) && candidate.at.length === 2, `${candidate.id} has no point`);
        for (const value of candidate.at) assert.ok(value >= 0 && value <= 100, `${candidate.id} is off the picture`);
        assert.ok(
          candidate.scale >= 1 && candidate.scale <= spec.maxScale,
          `${candidate.id} is zoomed to ${candidate.scale}, past its photograph's ${spec.maxScale}`,
        );
      }
    }
  }
  assert.equal(story.scenes.digital.join.length, 2, 'digital is the only pair of spots that is joined');
  assert.equal(story.scenes.learning.plain, true, 'the workshop photograph is plain');
  assert.equal(
    story.scenes.ethics.plain,
    true,
    'the meeting room is plain too: the people are recognisable, so nothing is ringed on one',
  );
  assert.deepEqual(
    SCENES.filter((key) => story.scenes[key].plain),
    ['learning', 'ethics'],
  );
  const spots = story.scenes.results.toldSpots;
  assert.equal(spots.length, journey.stops.length, 'the report marks one spot per strand');
  for (const [x, y] of spots) {
    assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, 'a report spot is off the picture');
  }
});

test('the story names only stops the journey has', () => {
  for (const id of journey.stops) assert.ok(story.scenes[id], `no scene for the ${id} stop`);
  for (const key of Object.keys(story.scenes)) {
    assert.ok(key === 'intro' || key === 'results' || journey.stops.includes(key), `${key} is not a stop of the journey`);
  }
});

test('at most two marks are on screen at a beat', () => {
  assert.equal(MARK_LIMIT, 2, 'the storyboard allows two');
  for (const [key, spec] of Object.entries(story.scenes)) {
    for (const beat of BEATS) {
      const offered = spec.seen.filter((item) => item.beat === undefined || item.beat === beat);
      assert.ok(offered.length <= 4, `${key} offers the visitor a wall of labels at ${beat}`);
    }
  }
});

test('every stop opens on a detail that beat tells a label about', () => {
  const STOPS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'];
  for (const key of STOPS) {
    const spec = story.scenes[key];
    const framed = spec.arrive.map((d) => d.id);
    const opener = spec.seen.find((item) => (!item.beat || item.beat === 'arrive') && framed.includes(item.spot));
    assert.ok(opener, `${key} frames ${framed.join(' or ')} at arrive and tells no label about any of them`);
  }
});

test('every scene says where its photograph came from', () => {
  for (const key of SCENES) {
    const source = story.scenes[key].source;
    assert.ok(source && typeof source === 'object', `${key} does not say where its picture came from`);
    assert.ok(typeof source.by === 'string' && source.by.length > 4, `${key} has no owner in its source`);
    if (source.url !== null) {
      assert.ok(typeof source.title === 'string' && source.title.length > 10, `${key} links a source with no title`);
      assert.match(
        String(source.url),
        /^https:\/\/craft-it4sd\.eu\/[a-z0-9-]+\/$/,
        `${key}'s source is not an article of the project`,
      );
    }
  }
  const STOPS = ['learning', 'business', 'legislation', 'digital', 'heritage', 'ethics'];
  assert.deepEqual(
    STOPS.filter((key) => story.scenes[key].source.url === null),
    ['legislation'],
    'only the legislation board has no article behind it; every other stop links to the one its picture came from',
  );
});

test('a seen label says what the article finds special, not what anyone can see', () => {
  const sentBack = [
    'A cable over every table',
    'Shared tables',
    'The coil',
    'Coiled by hand',
    'Finished pieces',
    "Maker's label",
    'A branch for a rail',
    'The model',
    'The print',
    'Original Prusa i3',
    'A code to scan',
    'The goals wheel',
    'FSC Yarn: Forest Stewardship Council',
    'Experiment · fail · learn · repeat',
  ];
  for (const key of SCENES) {
    for (const item of story.scenes[key].seen) {
      assert.ok(!sentBack.includes(item.label), `${key}: "${item.label}" is a label the owner sent back`);
      assert.ok(!/^Sample \d/.test(item.label), `${key}: "${item.label}" reads a number out instead of a fact`);
      assert.ok(
        item.beat === undefined || BEATS.includes(item.beat),
        `${key}: "${item.label}" is tied to ${item.beat}, which is not a beat`,
      );
      assert.ok(item.label.length > 12, `${key}: "${item.label}" says too little to be worth the room`);
    }
  }
});

/* ------------------------------------------------------------------ */
/* The words of a told mark                                           */
/* ------------------------------------------------------------------ */

test('the told words cover every answer a stop can be given', () => {
  const given = new Set();
  for (const scenario of journey.scenarios) {
    for (const option of scenario.options) {
      // A stop's question, scored or a soft "not sure", is what a mark can say. Who you are (the seat and the
      // scope) is not a level, and those questions have no stop, so they are never marked.
      const marked = scenario.kind !== 'context';
      assert.equal(
        toldWord(option.id) !== null,
        marked,
        `${option.id} is ${marked ? 'an answer at a stop, so it needs words' : 'not an answer at a stop, so it must have none'}`,
      );
      if (marked) given.add(option.id);
    }
  }
  assert.deepEqual(
    [...given].sort(),
    ['ad-hoc', 'ask-policy', 'ask-support', 'embedded', 'none', 'regular', 'unsure'],
    'the answers a stop offers are exactly the seven the map covers',
  );
  assert.equal(toldWord('none'), 'Not yet');
  assert.equal(toldWord('ad-hoc'), 'Now and then');
  assert.equal(toldWord('regular'), 'Regularly');
  assert.equal(toldWord('embedded'), 'Built in');
  assert.equal(toldWord('unsure'), 'Not sure');
  assert.equal(toldWord('ask-policy'), 'Not sure', 'asking someone else is not an answer');
  assert.equal(toldWord('ask-support'), 'Not sure');
  assert.equal(toldWord(''), null);
  assert.equal(toldWord(null), null);
});

test('a score becomes the report word for its stage', () => {
  assert.equal(stageWord(0), 'Early');
  assert.equal(stageWord(29), 'Early');
  assert.equal(stageWord(30), 'Developing');
  assert.equal(stageWord(59), 'Developing');
  assert.equal(stageWord(60), 'Established');
  assert.equal(stageWord(79), 'Established');
  assert.equal(stageWord(100), 'Advanced');
  assert.equal(stageWord(null), null, 'a strand nobody answered is not assessed');
});
