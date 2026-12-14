/**
 * The order a thread goes onto the ball in (app/js/map-b/globe.js, CF-C092), against a stub of the arc line globe.gl
 * hangs on an arc row.
 *
 * A11 in work/review-shots/map-b-check.mjs reads every link on the ball on every animation frame of the page and asks
 * one thing of it: a thread wears its pattern from the first pixel it paints (CF-R369). A place clicked while the
 * opening runs failed that (CF-C092), because the click took every link the opening had not reached onto the ball in
 * one task — ink and all — while globe.gl was still binding lines for them a task at a time. Each of those links was
 * painted first in the dash and the phase the vendor gives a line of its own, and sewn up on the frame after.
 *
 * So the rules this pins are the ones the fix is made of: a link is never in the picture before its stitch has run for
 * the line it stands on, a link shown after its line ran in the dark is given the phase its stitch writes, and a record
 * stands on the line its row carries now rather than on the one it was last given. They are read off the page's own
 * functions — hangArc, darkArc, rehangArcs, lineOf, lineFor — over a stub that answers the way globe.gl's arc material
 * does: a whole tube, a dash of its own off the row, a step for its ticker to carry the phase by, and a visibility
 * nobody asked the page about.
 *
 * What a unit test cannot reach: the opening's act queue and the order globe.gl's digest and ticker run in are inside
 * createGlobe, behind a WebGL context and behind the vendor's own task scheduling. The frame loop's gate for a held link
 * is reached here — `shouldStayAwake` stands at module scope so that the bounded wait is pinned as well as the cue it
 * waits on, `rehangArcs` saying a link is still waiting for its line and stopping to say so the frame it is sewn — while
 * what the loop is woken by in a browser, and the frames it spends once awake, are what A11 runs there for and nothing
 * here stands in for.
 *
 *   node --test app/tests/map-b-dash-order.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  lineOf,
  lineFor,
  hangArc,
  darkArc,
  rehangArcs,
  shouldStayAwake,
  DASH_LEN as REST_DASH,
  DASH_GAP as REST_GAP,
  DASH_MS as RUN_MS,
} from '../js/map-b/globe.js';

/* What a thread is owed from its first pixel: the resting pitch, and a phase that only ever moves by the run's own pace.
   REST_DASH, REST_GAP and RUN_MS are this file's own names for app/js/map-b/globe.js's DASH_LEN, DASH_GAP and DASH_MS,
   imported above, so that nothing here restates a number the page owns. work/review-shots/map-b-check.mjs (A11) is not
   where those names come from: it reads the resting pattern off the ball under the names REST_DASH and REST_GAP, which
   it declares itself, and names no run pace at all. */
const STEP = 1000 / RUN_MS; // what globe.gl hands its ticker per second, off the same arcDashAnimateTime
const FRAME_MS = 16; // a frame of the page, to the ms
const TOL = 1e-6; // the check's own: finer than the float the shader keeps a knob in
const SLOW = 1 / 6000; // the pace the check lets a phase run at, with its slack and its play round that
const SLACK = 3;
const ROOM = 0.01;

/** The row `arcRows` hands globe.gl: born out of the picture, its ink and its dash both at nothing (CF-R347). */
function arcRow(key) {
  return { key, from: 'a', to: 'b', strand: 'x', color: '#1d1d1b', rgb: [29, 29, 27], ink: 0, on: false, alt: 0.1 };
}

/** The record the ball keeps for one link, as `buildArcs` keeps it. */
function arcRec(key) {
  return { key, row: arcRow(key), line: null, shown: false, stitched: false, geo: null, p: 0 };
}

/** A ball of `n` links, sewn once and every one of them out of the picture (CF-R326). */
function ball(n) {
  const arcs = new Map();
  for (let i = 0; i < n; i += 1) arcs.set(`l${i}`, arcRec(`l${i}`));
  for (const rec of arcs.values()) darkArc(rec, lineOf(rec.row));
  return arcs;
}

/**
 * The digest: globe.gl builds a line for the row in a task of its own and hangs it under `__threeObjArc`, at what its
 * own accessors say the row is — the dash length off `arc.on`, the ink off the colour `arcColor` answers with — with
 * the tube whole, the line visible and a step given to its ticker, whether or not the page ever meant to draw it
 * (CF-R347, and the whole of CF-C092's trouble).
 */
function bind(row, { segments = 4, perSegment = 6 } = {}) {
  const count = segments * perSegment;
  const array = new Float32Array(count * 4);
  for (let i = 3; i < array.length; i += 4) array[i] = row.ink;
  const geometry = {
    parameters: { tubularSegments: segments },
    index: { count },
    attributes: { color: { itemSize: 4, array, needsUpdate: false }, position: { count } },
    draw: { start: 0, count: Infinity }, // a tube the digest built is whole until somebody cuts it
    setDrawRange(start, count) {
      this.draw = { start, count };
    },
  };
  const uniforms = {
    dashOffset: { value: 0 },
    dashSize: { value: row.on ? REST_DASH : 0 },
    gapSize: { value: REST_GAP },
    dashTranslate: { value: 0 },
  };
  const children = [{ type: 'Mesh', visible: true, material: { uniforms }, geometry, __dashAnimateStep: STEP }];
  const group = { visible: true, children };
  children[0].parent = group;
  row.__threeObjArc = group;
  return children[0];
}

/** The knobs of the line a record stands on. */
const knobs = (rec) => rec.line.material.uniforms;

/**
 * Whether a line has a pixel to wear a pattern on — the same three tests the browser check paints by: visible down its
 * chain, some of its tube let through the draw range, and ink written into its vertices.
 */
function painted(line) {
  if (!line) return false;
  for (let n = line; n; n = n.parent) if (n.visible === false) return false;
  const geo = line.geometry;
  const letThrough = geo.draw.count === Infinity ? geo.index.count : geo.draw.count;
  if (!(letThrough > 0)) return false;
  return geo.attributes.color.array[3] > 0;
}

/** globe.gl's own ticker: every line with a step has its phase carried, on the ball or off it. */
function carry(line, ms = FRAME_MS) {
  if (!line.__dashAnimateStep) return;
  const u = line.material.uniforms.dashTranslate;
  u.value = (u.value + line.__dashAnimateStep * (ms / 1000)) % 1e9;
}

/**
 * The phase a link is sewn at, read off a link sewn just now rather than restated here: the page owns how it was worked
 * out, and this file only asks that a link be given that phase and keep it.
 */
function sewnPhase() {
  const rec = arcRec('sewn');
  hangArc(rec, bind(rec.row), 1, false);
  return knobs(rec).dashTranslate.value;
}

/**
 * What the browser check keeps per link, in the shape it keeps it: a disagreement every time a link is painted wearing
 * a pattern other than the resting one, or has its phase step further in a frame than the run's own pace over the time
 * that passed allows. It finds a link's line the way the check finds it — off the row, not off the page's own cache —
 * since the thing being tested is a line the page has not noticed yet.
 */
function watcher() {
  const seen = new Map();
  const first = new Map();
  const faults = [];
  return {
    faults,
    first,
    look(arcs, at) {
      for (const rec of arcs.values()) {
        const line = lineOf(rec.row);
        if (!line || !painted(line)) continue;
        const u = line.material.uniforms;
        if (Math.abs(u.dashSize.value - REST_DASH) > TOL) {
          faults.push(`${rec.key} wore dashSize ${u.dashSize.value} at ${at} ms, off the resting ${REST_DASH}`);
        }
        if (Math.abs(u.gapSize.value - REST_GAP) > TOL) {
          faults.push(`${rec.key} wore gapSize ${u.gapSize.value} at ${at} ms, off the resting ${REST_GAP}`);
        }
        const before = seen.get(rec.key);
        if (before) {
          const dt = Math.max(1, at - before.at);
          const step = u.dashTranslate.value - before.phase;
          const allow = dt * SLOW * SLACK + ROOM;
          if (step < -TOL) faults.push(`${rec.key} ran its phase back from ${before.phase} to ${u.dashTranslate.value} at ${at} ms`);
          else if (step > allow) faults.push(`${rec.key} stepped ${step} in ${dt} ms at ${at} ms, over the ${allow} its pace allows`);
        } else {
          first.set(rec.key, at);
        }
        seen.set(rec.key, { at, phase: u.dashTranslate.value });
      }
    },
  };
}

test('the stub is the shape the page reads its line off, and the row is what it reads it off', () => {
  const rec = arcRec('l0');
  assert.equal(lineOf(rec.row), null, 'a row the digest has not reached has no line to sew a pattern onto');
  assert.equal(lineFor(rec), null, 'and the record the ball keeps has no line to stand on either');
  const line = bind(rec.row);
  assert.equal(lineOf(rec.row), line, 'the line the digest hung on the row is the one the page finds and writes');
  assert.equal(lineFor(rec), line, 'and the record reads it off the row rather than keeping an answer of its own');
  rec.stitched = true;
  assert.equal(lineFor(rec), line, 'asking again stands on the same line');
  assert.equal(rec.stitched, true, 'and a row whose line has not moved keeps the stitch it was given');
  assert.equal(
    line.parent,
    rec.row.__threeObjArc,
    'the tube the page writes its pattern onto is the one the digest hangs under the group it keeps on the row',
  );
});

test('a link taken onto the ball before its line is bound is held out of the picture, not painted unstitched', () => {
  const rec = arcRec('l0');
  const arcs = new Map([[rec.key, rec]]);
  const hung = hangArc(rec, lineFor(rec), 1, false); // the click's `live`, one task before the digest
  assert.equal(hung, false, 'a link with no line is not on the ball yet, whatever the page asked for it');
  assert.equal(rec.shown, true, 'the page does hold it: its turn came, and its line has not');
  assert.equal(rec.stitched, false, 'no pattern was written onto a line that was not there to take it');
  assert.equal(rec.row.on, false, 'and the row is left with no dash in it, so the shader has no pixel to let through');
  assert.equal(rec.row.ink, 0, 'and with no ink, so the digest that does come round builds it out of the picture');
  assert.equal(
    rehangArcs(arcs, false),
    true,
    'and the page keeps saying a link is waiting for its line, which is the cue the frame loop stays awake on',
  );
  const line = bind(rec.row);
  assert.equal(painted(line), false, 'the line bound for it after the fact paints nothing: no ink, no dash, no turn');
  assert.equal(rec.row.on, false, 'and the row it was bound from still says out of the picture');
  assert.equal(rec.row.ink, 0, 'and still at no ink, so a digest reading the row again finds it out of the picture');
});

test('the frame the line comes in is the frame it is sewn on, and its first painted frame wears the whole pattern', () => {
  const arcs = ball(1);
  const rec = arcs.get('l0');
  hangArc(rec, lineFor(rec), 1, false); // taken onto the ball with no line under it
  const line = bind(rec.row); // globe.gl's digest, a task later
  carry(line, 400); // and its ticker has been carrying a phase nobody gave it since the moment it was bound
  assert.equal(painted(line), false, 'the line the digest hung is out of the picture until the page sews it');
  assert.equal(
    line.material.uniforms.dashSize.value,
    0,
    'and it wears no dash at all, which is not the pattern the ball runs at',
  );
  const waited = rehangArcs(arcs, false); // the page's frame, which is the first frame it could have been painted in
  const u = knobs(rec);
  assert.equal(waited, false, 'and the frame it was sewn on is the frame the page stops waiting for it');
  assert.ok(painted(line), 'the link is on the ball now, and only now');
  assert.equal(line.visible, true, 'and it is visible only now');
  assert.equal(u.dashSize.value, REST_DASH, 'its first painted frame carries the resting pitch it is owed');
  assert.equal(u.gapSize.value, REST_GAP, 'and the gap of that pitch');
  assert.equal(
    u.dashTranslate.value,
    sewnPhase(),
    'and the phase its own stitch writes, not the one its ticker ran to',
  );
  assert.equal(u.dashOffset.value, 0, 'and no offset: the whole pattern in the one breath');
  assert.equal(line.__dashAnimateStep, STEP, 'and its dashes run from there, carried by the ticker globe.gl gives it');
  assert.equal(rec.row.on, true, 'and only now does its row say it is in the picture');
  assert.equal(rec.stitched, true, 'and it is sewn: the frame its line came in is the frame it was sewn on');
});

test('a link the opening has not reached is stopped out of the ticker, and is sewn with its own phase when its turn comes', () => {
  const arcs = ball(1);
  const rec = arcs.get('l0');
  const line = bind(rec.row); // bound while it was never asked onto the ball
  assert.equal(rehangArcs(arcs, false), false, 'nothing waits on a line here: this one came in');
  assert.equal(line.__dashAnimateStep, 0, 'a link the ball is not holding runs nowhere, digest or no digest');
  assert.equal(line.visible, false, 'and it is out of the picture');
  assert.equal(painted(line), false, 'and paints nothing');
  assert.equal(rec.row.on, false, 'and its row says so still, so a digest that reads it binds it out of the picture');
  assert.equal(rec.row.ink, 0, 'and at no ink');
  line.__dashAnimateStep = STEP; // a refresh: globe.gl hands every line it updates a step again
  line.visible = true;
  rehangArcs(arcs, false);
  assert.equal(line.__dashAnimateStep, 0, 'the page puts it back out of the ticker, however often it is re-armed');
  assert.equal(line.visible, false, 'and back out of the picture');
  carry(line, 3000);
  assert.equal(knobs(rec).dashTranslate.value, 0, 'its phase is not carried in the dark to be written over later');
  line.__dashAnimateStep = STEP; // and the digest arms it once more, with none of the page's frames coming between
  carry(line, 900);
  const dark = knobs(rec).dashTranslate.value;
  assert.ok(dark > 0, 'so the phase did run in the dark this time, standing somewhere else entirely');
  hangArc(rec, line, 1, false); // its turn comes
  assert.equal(line.visible, true, 'and the page puts the visibility back on a line it had hidden');
  assert.equal(painted(line), true, 'and the link is in the picture');
  assert.equal(
    knobs(rec).dashTranslate.value,
    sewnPhase(),
    'with the phase its own stitch writes and not the one the dark ran to',
  );
  assert.equal(rec.row.on, true, 'and its row says it is in the picture');
  assert.equal(rec.row.ink, 1, 'with its ink whole');
});

test('a thread already running is never handed a second phase', () => {
  const arcs = ball(1);
  const rec = arcs.get('l0');
  hangArc(rec, lineFor(rec), 1, false);
  const line = bind(rec.row);
  rehangArcs(arcs, false);
  const u = knobs(rec);
  const kept = u.dashTranslate.value;
  carry(line, 2000); // 2 s of dashes travelling the arc: well past the phase a stitch starts at
  assert.notEqual(u.dashTranslate.value, kept, 'the ticker really did carry it');
  const ran = u.dashTranslate.value;
  hangArc(rec, line, 1, false); // snap(), an answer, a chip: any hand that puts the link at rest again
  rehangArcs(arcs, false);
  assert.equal(u.dashTranslate.value, ran, 'and not one of them moves a stitch of a thread already sewn');
  assert.equal(u.dashSize.value, REST_DASH, 'while it runs it wears the resting pattern and nothing else');
  assert.equal(u.gapSize.value, REST_GAP, 'and the gap of it');
  carry(line, 500);
  assert.notEqual(u.dashTranslate.value, ran, 'and it is still running, carried by the step the page gave it');
});

test('motion off sews the same pattern and runs it nowhere', () => {
  const rec = arcRec('still');
  hangArc(rec, bind(rec.row), 1, true); // motion off: the same pattern, standing still
  const u = knobs(rec);
  const run = arcRec('run');
  hangArc(run, bind(run.row), 1, false); // the same link with motion on
  const v = knobs(run);
  assert.equal(u.dashSize.value, v.dashSize.value, 'the pitch a still thread wears is the pitch the ball runs at');
  assert.equal(u.gapSize.value, v.gapSize.value, 'and the gap of it');
  assert.equal(u.dashTranslate.value, v.dashTranslate.value, 'and the phase its stitch writes');
  assert.equal(u.dashSize.value, REST_DASH, 'and a dashed thread that never runs, and never a solid one (CF-R369)');
  assert.equal(u.gapSize.value, REST_GAP, 'and the gap of that pitch');
  assert.equal(rec.line.__dashAnimateStep, 0, 'and no step for a ticker that has nothing to move');
  assert.ok(run.line.__dashAnimateStep > 0, 'while a thread that runs has one, at the pace the whole ball runs at');
});

test('a row globe.gl moved to a line of its own is stood on by the record that was last given the other', () => {
  const rec = arcRec('l0');
  assert.equal(lineFor(rec), null, 'with no line bound there is nothing to stand on yet');
  const stale = bind(rec.row); // the digest binds a line for the row
  assert.equal(lineFor(rec), stale, 'and the record stands on it');
  hangArc(rec, lineFor(rec), 1, false);
  assert.equal(rec.line, stale, 'sewn onto the line it stood on');
  const moved = bind(rec.row); // a rebind, an arc sewn over: globe.gl hangs the row on a line of its own
  assert.notEqual(moved, stale, 'and it is not the line the record was last given');
  assert.equal(lineOf(rec.row), moved, 'which is what the row says it stands on now');
  assert.equal(rec.line, stale, 'while the record still keeps the line it was given');
  assert.equal(lineFor(rec), moved, 'and asking again stands it on the line the row carries, not on the one it cached');
  assert.equal(rec.stitched, false, 'and it is unstitched: the pattern its old line wore went off the ball with it');
  hangArc(rec, lineFor(rec), 1, false); // an answer: `live`, `ink`, `dark` and `drawIn` all read the line this way
  assert.equal(rec.line, moved, 'and it stands on the new line');
  assert.equal(rec.stitched, true, 'and it is sewn again on the frame it is seen');
  assert.equal(rec.geo, moved.geometry, 'and the share of the tube it is drawn at is written onto the new line');
  const u = knobs(rec);
  assert.equal(u.dashSize.value, REST_DASH, 'and the new line wears the resting pitch');
  assert.equal(u.gapSize.value, REST_GAP, 'and the gap of that pitch');
  assert.equal(u.dashTranslate.value, sewnPhase(), 'and the phase its stitch writes, not the 0 the digest gave it');
  assert.equal(rec.row.ink, 1, 'and the ink is written onto the line it stands on now');
});

/**
 * The turn A11 plays and this pins: the rows handed over, the digest binding them a line at a time, and a click ending
 * the opening while it is still at it — every frame read the way the browser check reads it.
 */
test('a place clicked while the opening runs never paints a thread before it is sewn', () => {
  const arcs = ball(12);
  const links = [...arcs.values()];
  const CLICK = 6; // frames in, with 6 of the 12 lines still unbound behind it
  const FRAMES = 40;
  const bound = new Map(); // key -> the frame the digest bound its line on
  const lines = [];
  const watch = watcher();
  let held = 0; // how many the click took onto the ball with no line under them
  for (let f = 0; f < FRAMES; f += 1) {
    const at = f * FRAME_MS;
    watch.look(arcs, at); // the check reads the ball at the top of the frame
    if (lines.length < links.length) {
      const next = lines.length; // the one row the digest reaches this frame
      lines.push(bind(links[next].row)); // globe.gl's digest: one row to a frame
      bound.set(links[next].key, f);
    }
    for (const line of lines) carry(line); // and its ticker, which is what the frame is painted from
    watch.look(arcs, at);
    if (f === CLICK) {
      for (const rec of links) {
        const line = lineFor(rec);
        if (!line) held += 1;
        hangArc(rec, line, 1, false); // endIntro(true), one task
      }
    }
    rehangArcs(arcs, false); // the page's own frame
    watch.look(arcs, at); // and the renderer's, which paints the frame the page has just written
  }
  assert.equal(bound.size, links.length, 'the digest bound every line it said it bound');
  assert.ok(held > 0, 'the click landed with links still unbound, or the story this plays was never played');
  assert.ok(
    [...watch.first.values()].some((at) => at > CLICK * FRAME_MS),
    'no link was first painted after the click, so the click was never the thing being read',
  );
  assert.equal(
    links.filter((rec) => rec.shown && painted(lineOf(rec.row))).length,
    links.length,
    'a link the click took onto the ball was never painted: a thread the page asked for is left invisible for good',
  );
  for (const rec of links) {
    const came = Math.max(CLICK, bound.get(rec.key)) * FRAME_MS;
    assert.equal(
      watch.first.get(rec.key),
      came,
      `${rec.key} was first painted at ${watch.first.get(rec.key)} ms, and not on the frame ${came} ms its line came in, or the frame it was taken onto the ball`,
    );
  }
  assert.deepEqual(
    watch.faults.slice(0, 4),
    [],
    `${watch.faults.length} readings wore a pattern other than the resting ${REST_DASH}/${REST_GAP} or moved their phase other than evenly: ${watch.faults.slice(0, 4).join('; ')}`,
  );
});

test('a line a record moved off is taken out of the picture and out of the ticker with it', () => {
  const rec = arcRec('l0');
  const left = bind(rec.row); // the digest binds a line for the row and the record stands on it
  assert.equal(lineFor(rec), left, 'which is the line it stands on');
  hangArc(rec, lineFor(rec), 1, false);
  assert.equal(left.visible, true, 'and the line it stands on is on the ball, with the link drawn onto it');
  assert.ok(left.__dashAnimateStep > 0, 'and its dashes run, carried by the ticker globe.gl gave it');
  const moved = bind(rec.row); // a rebind, an arc sewn over: globe.gl hangs the row on a line of its own
  assert.notEqual(moved, left, 'and it is not the line the record was given');
  assert.equal(lineFor(rec), moved, 'which is what asking the record for its line finds');
  assert.equal(rec.line, moved, 'and the record stands on it now');
  assert.equal(rec.stitched, false, 'and it is unstitched, since the pattern its old line wore went off the ball');
  assert.equal(
    left.visible,
    false,
    'and the line it left is out of the picture: the row no longer carries it, so nothing puts it back',
  );
  assert.equal(
    left.__dashAnimateStep,
    0,
    'and it is out of the ticker too, which would otherwise carry a phase nobody sees',
  );
  assert.equal(
    moved.visible,
    true,
    'while the line it stands on is the one the digest hung, left as the digest left it',
  );
  assert.equal(
    rec.row.on,
    true,
    'and the row — which belongs to the line it stands on now — is untouched by the line it left',
  );
  assert.equal(rec.row.ink, 1, 'with its ink whole');
  hangArc(rec, lineFor(rec), 1, false); // an answer, on the line the record stands on now
  assert.equal(rec.stitched, true, 'and it is sewn again on the frame it is seen');
  assert.equal(left.visible, false, 'and the line it left stays out of the picture through it');
  assert.equal(moved.visible, true, 'while the line it stands on is the one the ball draws');
});

test('a held link keeps the frame loop awake up to the wait it is owed, and no longer', () => {
  /* The length of the wait is the page's own and is not what is pinned here: what is pinned is that a link held with no
     line keeps the loop awake for as long as the wait it was given lasts, however long the ball has been up, and that
     the wait ends rather than running for ever. `waitUntil` is the moment the wait ends, on the clock the frames are
     asked for. */
  const WAIT = 10000;
  const at = 240000; // two minutes after the page loaded: the wait is measured from now, not from the ball's birth
  const held = { running: false, frames: 0, settled: true, actsLen: 0, waiting: true, now: at, waitUntil: at + WAIT };
  assert.equal(shouldStayAwake(held), true, 'a link the ball holds with no line yet keeps the loop awake for it');
  assert.equal(shouldStayAwake({ ...held, now: at + WAIT - 1 }), true, 'and right up to the last ms of the wait');
  assert.equal(
    shouldStayAwake({ ...held, now: at + WAIT }),
    false,
    'and gives up at the end of it, rather than spinning frames and layout for ever',
  );
  assert.equal(
    shouldStayAwake({ ...held, now: at + WAIT + 60000 }),
    false,
    'and a minute later it is still given up on',
  );
  assert.equal(
    shouldStayAwake({ ...held, waiting: false }),
    false,
    'while a ball with no link held for a line sleeps at once, as it always has',
  );
  assert.equal(
    shouldStayAwake({ ...held, waiting: false, now: 0, waitUntil: 0 }),
    false,
    'and a wait that was never asked for keeps nothing awake',
  );
  // What the loop has always stayed awake for is left exactly as it was by the wait.
  assert.equal(shouldStayAwake({ ...held, waiting: false, running: true }), true, 'a drag keeps it awake');
  assert.equal(shouldStayAwake({ ...held, waiting: false, frames: 1 }), true, 'and the frames of patch room');
  assert.equal(shouldStayAwake({ ...held, waiting: false, settled: false }), true, 'and a ball not yet at rest');
  assert.equal(
    shouldStayAwake({ ...held, waiting: false, actsLen: 1 }),
    true,
    'and the acts the opening was brought by',
  );
});