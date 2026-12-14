/**
 * The page gestures need no page: the cursor values js/cursors.js builds must be shaped the way CSS wants,
 * point where the gesture says they point, and stay small enough for a browser to accept.
 */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';

import { glovePage } from './glove-page.mjs'; // before the glove: motion.js looks for a window once, at import
import { SIZE, cursorProperties, installCursors, waveCursor } from '../js/cursors.js';

const GESTURE = { '--hand-wave': 'wave', '--hand-open': 'open', '--hand-point': 'point', '--hand-thumb': 'thumb' };
const LIMIT = 8 * 1024; // a cursor image is a URL in a stylesheet: a few kB, not a diagram

/** `url("data:image/svg+xml,…") 12 34, pointer` split into its three promises. */
function parse(value) {
  const m = value.match(/^url\("data:image\/svg\+xml,([^"]+)"\) (\d+) (\d+), (default|pointer|text)$/) || [];
  const [, encoded, x, y, fallback] = m;
  assert.ok(m.length > 0, `not a cursor value: ${value.slice(0, 70)}…`);
  return { svg: decodeURIComponent(encoded), x: Number(x), y: Number(y), fallback };
}

/** Well formed enough for a browser: one root, every tag closed, every attribute quoted. */
function assertBalanced(svg) {
  const stack = [];
  const tags = svg.match(/<[^>]*>/g) || [];
  assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'), 'one svg root, closed');
  assert.equal((svg.match(/<svg/g) || []).length - (svg.match(/<\/svg>/g) || []).length, 0, 'svg tags balance');
  for (const tag of tags) {
    const name = tag.match(/^<\/?([\w-]+)/)[1];
    if (tag.startsWith('</')) {
      assert.equal(stack.pop(), name, `</${name}> closes what it should`);
    } else {
      assert.ok(!/>="[^"]*$/.test(tag), 'attributes are quoted');
      if (!tag.endsWith('/>')) stack.push(name);
    }
  }
  assert.deepEqual(stack, [], 'nothing left open');
}

describe('the gesture cursors', () => {
  const props = cursorProperties();

  it('are the four the pages dress up as, and nothing else', () => {
    assert.deepEqual(Object.keys(props).sort(), Object.keys(GESTURE).sort());
  });

  for (const [name, gesture] of Object.entries(GESTURE)) {
    it(`${name} is a cursor value the CSS can use`, () => {
      const { svg, x, y, fallback } = parse(props[name]);
      assert.ok(x < SIZE && y < SIZE, `the hotspot is inside the ${SIZE} px image, not at ${x},${y}`);
      assert.ok(['default', 'pointer'].includes(fallback), `${gesture} stands in for a standard cursor`);
      assert.ok(svg.length < LIMIT, `${(svg.length / 1024).toFixed(1)} kB of drawing is under ${LIMIT / 1024} kB`);
      assertBalanced(svg);
    });

    it(`${name} says which gesture it is and is drawn as one glove`, () => {
      const { svg } = parse(props[name]);
      const root = svg.match(/^<svg[^>]*>/)[0];
      assert.match(root, new RegExp(`data-gesture="${gesture}"`), 'a check can tell the gestures apart');
      assert.match(root, new RegExp(`width="${SIZE}" height="${SIZE}"`), 'the image is the size it claims');
      const view = root.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/);
      assert.ok(view, 'a viewBox of four numbers');
      assert.equal(Number(view[3]), Number(view[4]), 'square, so the hand is not stretched');
      assert.match(svg, /stroke="#0b1c2d" stroke-width="2.6"/, 'the same ink as the pinching hand');
      assert.match(svg, /stroke="#ffffff" stroke-width="5"/, 'the same white halo under it');
      assert.match(svg, /fill="#ffffff"/, 'a white glove');
    });
  }

  it('are the same every time they are asked for, so nothing is redrawn per element', () => {
    assert.deepEqual(cursorProperties(), props);
  });

  it('are handed to the page as custom properties, once', () => {
    const set = {};
    const root = { style: { setProperty: (k, v) => (set[k] = v) }, dataset: {} };
    installCursors(root);
    installCursors(root);
    assert.deepEqual(Object.keys(set).sort(), Object.keys(GESTURE).sort());
    assert.equal(set['--hand-point'], props['--hand-point'], 'installing twice writes the same glove');
    assert.equal(root.dataset.cursors, 'on');
  });

  it('stay quiet where there is no fine pointer to dress', () => {
    const seen = [];
    const root = { style: { setProperty: (k, v) => seen.push(k), removeProperty: () => {} }, dataset: {} };
    assert.equal(installCursors(root), root, 'the page is handed back');
    assert.deepEqual(seen, Object.keys(GESTURE), 'the four gestures, and no rocking timer');
    assert.deepEqual(
      process.getActiveResourcesInfo().filter((kind) => kind === 'Timeout'),
      [],
      'nothing left running',
    );
  });
});

describe('the wave', () => {
  const upright = waveCursor(0);
  const left = waveCursor(-1);
  const right = waveCursor(1);
  const drawn = (frame) => decodeURIComponent(frame.match(/xml,([^"]+)/)[1]);

  it('has two pre-rendered frames that rock against an upright hand', () => {
    assert.notEqual(left, right, 'the frames are different hands');
    assert.notEqual(left, upright);
    assert.notEqual(right, upright);
    assert.ok(!drawn(upright).includes('rotate('), 'upright is not turned at all');
    for (const [frame, angle] of [[left, -10], [right, 10]]) {
      assert.ok(drawn(frame).includes(`rotate(${angle} 30 55)`), `the hand turns ${angle}° at the wrist`);
      assert.match(drawn(frame), /<svg[^>]*data-gesture="wave"/, 'still the wave');
    }
  });

  it('keeps its pointing in place while the hand moves', () => {
    const at = (frame) => {
      const { x, y } = parse(frame);
      return `${x},${y}`;
    };
    assert.equal(at(left), at(upright), 'the palm stays under the pointer as the hand rocks');
    assert.equal(at(right), at(upright));
  });
});

/**
 * The bursts of the greeting hand, on a clock the test turns: the numbers are the page's ROCK_EVERY, ROCK_SWAPS
 * and ROCK_REST (js/cursors.js), written out here so a change of rhythm has to be wanted twice.
 */
describe('the wave greets in bursts', () => {
  const EVERY = 350; // a swap, back and forth
  const SWAPS = 6; // of them, in one burst
  const REST = 2400; // ms the upright hand rests before the next burst
  const BURST = ['10', '-10', '10', '-10', '10', '-10']; // the two frames, alternating

  /** Which frame of the wave a written value is: 'upright', or the angle the hand is turned by. */
  const frameOf = (value) => {
    const svg = decodeURIComponent(value.match(/xml,([^"]+)/)[1]);
    const angle = /rotate\((-?[\d.]+) /.exec(svg);
    return angle ? angle[1] : 'upright';
  };

  /**
   * The clock, turned 50 ms at a time: the fake clock fires the timers already booked when it moves, so a chain that
   * books its next swap from inside a swap only gets as far as the last one a single turn could reach.
   */
  const turn = (ms) => {
    for (let left = ms; left > 0; left -= 50) mock.timers.tick(Math.min(50, left));
  };

  /** A desktop pointer, the intro shown, the clock in the test's hand, and nothing left running after. */
  const rocking = async (wanted, test) => {
    glovePage.reset();
    glovePage.fine(true);
    if (wanted.reduced) glovePage.reduced(true);
    glovePage.journey('intro');
    const root = glovePage.root();
    const wave = () => root.waves().map(frameOf);
    try {
      mock.timers.enable({ apis: ['setTimeout'] });
      installCursors(root);
      await test(root, wave);
    } finally {
      mock.timers.reset(); // what was pending is dropped, so one test leaves no timer for the next
      glovePage.reset();
    }
  };

  it('swaps six times, rests upright, and greets again', async () => {
    await rocking({}, (root, wave) => {
      assert.deepEqual(wave(), ['upright'], 'the wave stands upright before the first swap');
      turn(EVERY * SWAPS + EVERY); // the burst, and the step that ends it
      const first = wave().slice(1);
      assert.deepEqual(first, [...BURST, 'upright'], `the first burst is ${SWAPS} alternating swaps, then rest`);
      turn(REST - 50);
      assert.equal(wave().length, SWAPS + 2, 'nothing is written while the hand rests');
      turn(50);
      assert.equal(wave().length, SWAPS + 3, 'the next burst begins at the end of the rest, to the millisecond');
      assert.notEqual(wave()[SWAPS + 2], 'upright', 'and it begins with a swap, not with the hand standing still');
      turn(EVERY * (SWAPS - 1));
      assert.deepEqual(wave().slice(SWAPS + 2), BURST, 'and is a burst too');
      turn(EVERY);
      assert.equal(wave().at(-1), 'upright', 'and comes to rest the same way');
      const names = new Set(root.writes.slice(4).map(([name]) => name));
      assert.deepEqual([...names], ['--hand-wave'], 'a swap writes that one custom property and nothing else');
    });
  });

  it('writes nothing and runs no timer while the page is out of sight', async () => {
    await rocking({}, (root, wave) => {
      turn(EVERY * 2);
      const seen = wave();
      assert.equal(seen.length, 3, 'two swaps in');
      glovePage.hide();
      assert.deepEqual(wave(), seen, 'going out of sight writes nothing');
      turn(10 * REST);
      assert.deepEqual(wave(), seen, 'and no timer runs while it is hidden');
      glovePage.reveal();
      assert.deepEqual(wave(), seen, 'coming back starts the burst rather than landing one');
      turn(EVERY * (SWAPS + 1));
      assert.deepEqual(wave().slice(seen.length), [...BURST, 'upright'], 'a whole burst, then rest again');
    });
  });

  it('stops the moment the intro is gone, upright, and greets once when it is back', async () => {
    await rocking({}, (root, wave) => {
      turn(EVERY * 2);
      glovePage.show('seat');
      assert.equal(wave().at(-1), 'upright', 'the hand is upright as soon as the question is up');
      const stopped = wave().length;
      turn(10 * REST);
      assert.equal(wave().length, stopped, 'and it never moves again while the intro is not shown');
      glovePage.show('intro');
      turn(EVERY);
      assert.equal(wave().length, stopped + 1, 'one burst chain starts when the intro is shown again');
      turn(EVERY);
      assert.equal(wave().length, stopped + 2, 'one swap per step: still the one chain');
    });
  });

  it('is one chain, however often the intro is written or the page comes back into view', async () => {
    await rocking({}, (root, wave) => {
      turn(EVERY);
      assert.equal(wave().length, 2, 'one swap for the first step');
      glovePage.show('intro'); // what the app's first render does over the mode the markup already carries
      glovePage.show('intro');
      turn(EVERY);
      assert.equal(wave().length, 3, 'one swap per step, not one per chain');
      glovePage.hide();
      glovePage.reveal();
      glovePage.reveal();
      turn(EVERY);
      assert.equal(wave().length, 4, 'and coming back restarts the waiting burst, without doubling it');
    });
  });

  it('never rocks when motion is reduced', async () => {
    await rocking({ reduced: true }, (root, wave) => {
      turn(10 * REST);
      assert.deepEqual(wave(), ['upright'], 'the hand stands still for the whole visit');
    });
  });

  it('takes a reduced-motion preference that arrives mid-burst at the next swap', async () => {
    await rocking({}, (root, wave) => {
      turn(EVERY);
      assert.equal(wave().length, 2, 'it rocks while motion is wanted');
      glovePage.reduced(true);
      turn(EVERY);
      assert.deepEqual(wave(), ['upright', ...BURST.slice(0, 1), 'upright'], 'the next swap finds it, upright');
      turn(10 * REST);
      assert.equal(wave().length, 3, 'and the bursts do not start again');
    });
  });
});
