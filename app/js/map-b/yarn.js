/**
 * The wool the version B globe is wound from (Change CF-C074): one equirectangular canvas of width x width/2,
 * drawn in code — no bitmap, no fetch, no library beside the platform.
 *
 * The ball is windings of yarn over a ground of site blue rgb(79, 148, 209). A winding is a band: a great circle at
 * a random tilt with three to five plies laid parallel to it, and each ply is drawn as a darker-blue shadow, a
 * lighter-blue core and short twist ticks across it. Every band is wound in the blues: the wool is the sea, and a pale
 * band of paper or yellow read as a stripe of land across the countries sewn over it, so neither is wound at all
 * (CF-R300). Short loose fibres stand off the wool. The order of the passes is fixed, every random number comes from
 * the seeded generator below drawn in that same order, so one seed always winds the same ball.
 *
 * The geometry, and why it wraps: the great circle whose unit normal is (a, b, c) is the graph
 *
 *     tan(lat) = -(a * cos(lon) + b * sin(lon)) / c
 *
 * over the whole longitude range, so one pass of lon from -180 to 180 goes once round the sphere: the ply enters the
 * map at x 0 and leaves it at x width at the same height, which makes the texture seamless left to right with no chord
 * ever drawn across the date line. Normals keep c >= 0.05, so no circle runs over a pole and none of its plies
 * encloses one: near the poles the plies graze the edge as a whorl instead of smearing along it.
 *
 * The blues are the house materials: --cm-sky-deep below the wool, --cm-sky on top of it, --cm-sky-mid between the
 * two. yarnTexture() hands the canvas to globe.js, which turns it into a data URL for the globe's material map.
 */

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;

const DEFAULT_WIDTH = 2048;
const MIN_WIDTH = 64;
const MAX_WIDTH = 4096;

const SITE_BLUE = 'rgb(79, 148, 209)'; // the site blue, the ground the wool is wound over
const SKY_DEEP = 'rgb(35, 105, 159)'; // --cm-sky-deep: the shadow side of a ply
const SKY = 'rgb(142, 197, 234)'; // --cm-sky: the lit core of a ply
const SKY_MID = 'rgb(110, 170, 222)'; // between the two, so the plies of a band are not all alike
const WOOL_DARK = 'rgb(24, 74, 116)'; // the groove between windings and the wool underneath them
const PAPER = 'rgb(237, 237, 237)'; // the lint that stands off the wool, never a band: the winding is blue throughout

/* Everything below is a fraction of the map height, so the ball keeps its measure at any texture width. */
const PITCH = 0.0052; // the gap between the plies of a band
const C_MIN = 0.05; // the flattest normal a winding may have: keeps the plies off the poles
const UNDER_BANDS = 12; // broad, dim windings laid first, for the wool beneath
const BANDS = 28; // the windings on top
const PLIES = 3; // a band has PLIES + 0..2 plies
const X_STEP = 6; // sample a ply every so many pixels of longitude
const Y_STEP = 5; // and often enough that the height never jumps more than this
const MAX_POINTS = 4096; // the guard against a runaway sampler, not a design limit
const TICK_EVERY = 1.7; // a twist tick every so many ply pitches
const FIBRES = [[SKY, 0.2, 900], [PAPER, 0.26, 520], [WOOL_DARK, 0.18, 420]]; // colour, alpha, count

/** mulberry32, the small generator motion.js uses: one seed, one burst of numbers, always the same burst. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/**
 * One ply, sampled across the whole map into xs and ys: the small circle at the angular offset
 * `off.base + off.amp * sin(off.wave * lon + off.phase)` from the great circle (a, b, c). The wander is a whole
 * number of cycles over the round, so the ply still closes at the date line.
 *
 * @returns {number} how many points were written
 */
function samplePly(a, b, c, off, width, height, xs, ys) {
  const baseStep = (TAU * X_STEP) / width;
  const minStep = baseStep / 32;
  const yPerRad = height / Math.PI;
  const yAt = (lon) => {
    const s = a * Math.cos(lon) + b * Math.sin(lon);
    let k = Math.sin(off.base + off.amp * Math.sin(off.wave * lon + off.phase)) / Math.hypot(s, c);
    if (k > 1) k = 1;
    else if (k < -1) k = -1;
    return (HALF_PI + Math.atan2(s, c) - Math.asin(k)) * yPerRad;
  };

  let lon = -Math.PI;
  let step = baseStep;
  let y = yAt(lon);
  let n = 0;
  xs[n] = 0;
  ys[n] = y;
  n += 1;

  while (lon < Math.PI) {
    if (n >= MAX_POINTS) {
      xs[n] = width;
      ys[n] = yAt(Math.PI);
      return n + 1;
    }
    const next = Math.min(lon + step, Math.PI);
    const ny = yAt(next);
    const dy = Math.abs(ny - y);
    if (dy > Y_STEP && step > minStep) {
      step *= 0.5; // the ply turns over the pole here: read it more closely rather than cut across it
      continue;
    }
    lon = next;
    y = ny;
    xs[n] = ((lon + Math.PI) / TAU) * width;
    ys[n] = ny;
    n += 1;
    if (dy < Y_STEP * 0.4) step = Math.min(step * 1.8, baseStep);
  }
  return n;
}

/** The ply as a line, and as the short ticks that lean across it to carry the twist. */
function addPly(band, ticks, xs, ys, n, spacing, half, width) {
  band.moveTo(xs[0], ys[0]);
  for (let i = 1; i < n; i += 1) band.lineTo(xs[i], ys[i]);

  let since = spacing;
  for (let i = 1; i < n; i += 1) {
    const dx = xs[i] - xs[i - 1];
    const dy = ys[i] - ys[i - 1];
    const seg = Math.hypot(dx, dy);
    if (seg < 1e-6) continue;
    since += seg;
    if (since < spacing) continue;
    since = 0;

    const ux = dx / seg;
    const uy = dy / seg;
    let tx = -uy * 0.86 + ux * 0.5; // the normal, skewed along the ply: the lay of the twist
    let ty = ux * 0.86 + uy * 0.5;
    const tl = Math.hypot(tx, ty) || 1;
    const hx = (tx / tl) * half;
    const hy = (ty / tl) * half;
    const x = xs[i];
    const y = ys[i];
    ticks.moveTo(x - hx, y - hy);
    ticks.lineTo(x + hx, y + hy);
    if (x - Math.abs(hx) < 0) {
      ticks.moveTo(x - hx + width, y - hy);
      ticks.lineTo(x + hx + width, y + hy);
    } else if (x + Math.abs(hx) > width) {
      ticks.moveTo(x - hx - width, y - hy);
      ticks.lineTo(x + hx - width, y + hy);
    }
  }
}

/** A winding: the band's plies, their shadow, their core, their twist, and the soft shade the band casts below. */
function winding(ctx, width, height, rnd, xs, ys, pitch) {
  const c = C_MIN + rnd() * (1 - C_MIN);
  const reach = Math.sqrt(1 - c * c);
  const azimuth = rnd() * TAU;
  const a = reach * Math.cos(azimuth);
  const b = reach * Math.sin(azimuth);

  const plies = PLIES + Math.floor(rnd() * 3);
  const lean = (rnd() - 0.5) * pitch * 0.4; // the band is not laid dead straight
  const amp = pitch * (0.08 + rnd() * 0.14); // and its plies wander a little as they go
  const wave = 1 + Math.floor(rnd() * 3);
  const phase = rnd() * TAU;
  const core = pick([SKY, SKY, SKY_MID], rnd);
  const pxToRad = Math.PI / height; // the map height is half a round: 180 degrees of latitude
  const off = { base: 0, amp: amp * pxToRad, wave, phase };

  const band = new Path2D();
  const ticks = new Path2D();
  for (let p = 0; p < plies; p += 1) {
    off.base = ((p - (plies - 1) / 2) * pitch + lean) * pxToRad;
    const n = samplePly(a, b, c, off, width, height, xs, ys);
    addPly(band, ticks, xs, ys, n, pitch * TICK_EVERY, pitch * 0.42, width);
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = WOOL_DARK;
  ctx.globalAlpha = 0.14; // the band lies over the wool beneath it
  ctx.lineWidth = pitch * 2;
  ctx.stroke(band);
  ctx.strokeStyle = SKY_DEEP;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = pitch * 1.35;
  ctx.stroke(band);
  ctx.strokeStyle = core;
  ctx.globalAlpha = 0.82;
  ctx.lineWidth = pitch * 0.55;
  ctx.stroke(band);
  ctx.strokeStyle = WOOL_DARK;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(0.8, pitch * 0.18);
  ctx.stroke(ticks);
}

/** The wool under the windings: broad, dim bands at their own tilts, so the surface is not a single layer. */
function underWool(ctx, width, height, rnd, xs, ys, pitch) {
  const pxToRad = Math.PI / height;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = WOOL_DARK;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = pitch * 3.6;
  const off = { base: 0, amp: 0, wave: 1, phase: 0 };
  for (let i = 0; i < UNDER_BANDS; i += 1) {
    const c = C_MIN + rnd() * (1 - C_MIN);
    const reach = Math.sqrt(1 - c * c);
    const azimuth = rnd() * TAU;
    const a = reach * Math.cos(azimuth);
    const b = reach * Math.sin(azimuth);
    ctx.beginPath();
    for (let p = 0; p < 2; p += 1) {
      off.base = (p === 0 ? -1 : 1) * pitch * 1.4 * pxToRad;
      const n = samplePly(a, b, c, off, width, height, xs, ys);
      ctx.moveTo(xs[0], ys[0]);
      for (let k = 1; k < n; k += 1) ctx.lineTo(xs[k], ys[k]);
    }
    ctx.stroke();
  }
}

/** The loose fibres: short hairs standing off the wool, thinner where the map runs out to the poles. */
function fibres(ctx, width, height, rnd, pitch) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.8, pitch * 0.17);
  for (const [colour, alpha, count] of FIBRES) {
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const lat = Math.asin(rnd() * 2 - 1);
      let x = ((rnd() * 2 - 1) * Math.PI + Math.PI) / TAU * width;
      let y = (HALF_PI - lat) * (height / Math.PI);
      let dir = rnd() * TAU;
      const step = (pitch * (1.6 + rnd() * 5) * (0.4 + 0.6 * Math.cos(lat))) / 3;
      const turn = (rnd() - 0.5) * 1.2;
      ctx.moveTo(x, y);
      for (let sgm = 0; sgm < 3; sgm += 1) {
        dir += turn;
        x += Math.cos(dir) * step;
        y += Math.sin(dir) * step;
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = colour;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
}

/**
 * The wound-wool ball as an equirectangular canvas, `width` by `width` / 2, seamless left to right, wound from `seed`.
 *
 * @param {number} [width] the width of the map in pixels; the height is half of it
 * @param {number} [seed] the seed; the same seed winds the same ball
 * @returns {HTMLCanvasElement|null} the canvas, or null with no document to draw on (Node) or no 2d context
 */
export function yarnTexture(width = DEFAULT_WIDTH, seed = 1) {
  if (typeof document === 'undefined') return null;

  const given = Math.round(Number(width));
  const inside = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Number.isFinite(given) ? given : DEFAULT_WIDTH));
  const w = inside - (inside % 2); // even, so the height is exactly half and the map is 2:1
  const h = w / 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rnd = rng(seed);
  const pitch = h * PITCH;

  ctx.fillStyle = SITE_BLUE;
  ctx.fillRect(0, 0, w, h);

  const xs = new Float64Array(MAX_POINTS + 1);
  const ys = new Float64Array(MAX_POINTS + 1);

  underWool(ctx, w, h, rnd, xs, ys, pitch);
  for (let i = 0; i < BANDS; i += 1) winding(ctx, w, h, rnd, xs, ys, pitch);
  fibres(ctx, w, h, rnd, pitch);

  ctx.globalAlpha = 1;
  return canvas;
}
