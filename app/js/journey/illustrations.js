/**
 * Hand-made line illustrations for the six strands, and the score bar.
 *
 * Each drawing is inline SVG in a 240 x 170 box: navy 1.5px lines (.ln), a gold
 * thread (.th) with white stitches that can flow along it (.flow), and light
 * blue fills (.fl). Every line carries pathLength="100" and a stagger index
 * (--i), so the CSS can draw them one after another with stroke-dashoffset.
 *
 * Motion (see css/style.css, "Report art"): when a stop scrolls into view the
 * lines draw themselves once; afterwards a gentle loop runs only while the stop
 * is on screen. Only transform, opacity and stroke-dashoffset are animated.
 * With reduced motion nothing is armed and the finished drawing is shown.
 *
 * The drawings are decorative: the SVG is aria-hidden, the score text carries
 * the meaning.
 */

import { motionOff } from '../motion.js';

/* ------------------------------------------------------------------ */
/* Tiny drawing helpers                                                 */
/* ------------------------------------------------------------------ */

/** A builder that numbers its pieces, so they draw in the order they were added. */
function pen() {
  let i = 0;
  const attr = () => `pathLength="100" style="--i:${i++}"`;
  return {
    /** Navy line. */
    ln: (d) => `<path class="ln" ${attr()} d="${d}"/>`,
    /** Light blue fill with no outline (fades in). */
    fl: (d) => `<path class="fl" d="${d}"/>`,
    /** Gold thread. */
    th: (d) => `<path class="th" ${attr()} d="${d}"/>`,
    /** White stitches that flow along a gold thread. */
    flow: (d) => `<path class="flow" d="${d}"/>`,
    circle: (cx, cy, r, cls = 'ln') => `<circle class="${cls}" ${attr()} cx="${cx}" cy="${cy}" r="${r}"/>`,
  };
}

/** A smooth closed curve through points (quadratic curves between midpoints). */
function smoothClosed(points) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = points.length;
  const start = mid(points[n - 1], points[0]);
  let d = `M${start[0]} ${start[1]}`;
  for (let k = 0; k < n; k++) {
    const m = mid(points[k], points[(k + 1) % n]);
    d += ` Q${points[k][0]} ${points[k][1]} ${m[0]} ${m[1]}`;
  }
  return `${d}Z`;
}

const wrap = (label, inner) =>
  `<svg class="stop-art" viewBox="0 0 240 170" aria-hidden="true" focusable="false" data-art="${label}">${inner}</svg>`;

/* ------------------------------------------------------------------ */
/* The six drawings                                                     */
/* ------------------------------------------------------------------ */

/** Learning: a needle and thread stitching between an open book and a swatch. */
function learning() {
  const p = pen();
  const thread = 'M62 112C84 40 128 36 156 82';
  return (
    p.fl('M62 84C46 76 28 76 16 80V134C28 130 46 130 62 138Z') +
    p.fl('M62 84C78 76 96 76 108 80V134C96 130 78 130 62 138Z') +
    p.fl('M152 62L214 56L218 120L156 126Z') +
    p.ln('M62 84C46 76 28 76 16 80V134C28 130 46 130 62 138C78 130 96 130 108 134V80C96 76 78 76 62 84Z') +
    p.ln('M62 84V138') +
    p.ln('M26 92C36 90 46 92 54 96M26 104C36 102 46 104 54 108M26 116C36 114 46 116 54 120') +
    p.ln('M70 96C78 92 88 90 98 92M70 108C78 104 88 102 98 104') +
    p.ln('M152 62L214 56L218 120L156 126Z') +
    p.ln('M160 76L210 72M162 90L212 86M164 104L214 100M166 118L216 114') +
    p.ln('M168 68L172 122M184 66L188 120M200 64L204 118') +
    p.th(thread) +
    p.flow(thread) +
    '<g class="bob needle">' +
    p.ln('M138 52L182 90') +
    p.ln('M134 49C132 44 138 40 141 46C143 50 138 54 134 49Z') +
    '</g>'
  );
}

/** Business: a jacket with a stitched repair patch, inside a circular arrow. */
function business() {
  const p = pen();
  const patch = 'M97 98H125V124H97Z';
  const arc = (r, a0, a1) => {
    const pt = (a) => [(120 + r * Math.cos((a * Math.PI) / 180)).toFixed(1), (85 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)];
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const head = (r, a, dir) => {
    // A small open arrowhead at angle a, pointing along the clockwise tangent.
    const rad = (a * Math.PI) / 180;
    const cx = 120 + r * Math.cos(rad);
    const cy = 85 + r * Math.sin(rad);
    const tx = -Math.sin(rad) * dir;
    const ty = Math.cos(rad) * dir;
    const nx = Math.cos(rad);
    const ny = Math.sin(rad);
    const back = 9;
    const side = 6;
    const ax = cx - tx * back + nx * side;
    const ay = cy - ty * back + ny * side;
    const bx = cx - tx * back - nx * side;
    const by = cy - ty * back - ny * side;
    return `M${ax.toFixed(1)} ${ay.toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
  };
  return (
    '<g class="spin">' +
    p.ln(arc(70, 200, 330)) +
    p.ln(head(70, 330, 1)) +
    p.ln(arc(70, 20, 150)) +
    p.ln(head(70, 150, 1)) +
    '</g>' +
    p.fl('M97 52L84 60L78 112L90 114L93 86V128H147V86L150 114L162 112L156 60L143 52L120 74Z') +
    p.ln('M97 52L84 60L78 112L90 114L93 86V128H147V86L150 114L162 112L156 60L143 52') +
    p.ln('M97 52L120 74L143 52') +
    p.ln('M106 52L120 66L134 52') +
    p.ln('M120 74V128') +
    p.fl(patch) +
    p.ln(patch) +
    p.th('M101 102H121V120H101Z') +
    p.flow('M101 102H121V120H101Z') +
    p.th('M105 111H117M111 106V116') +
    p.ln('M132 100H140') +
    p.ln('M132 108H140')
  );
}

/** Legislation: a document with a garment care label and ticks. */
function legislation() {
  const p = pen();
  const tick = (x, y) => `M${x} ${y}L${x + 5} ${y + 5}L${x + 14} ${y - 6}`;
  return (
    p.fl('M50 22H128L152 46V148H50Z') +
    p.ln('M50 22H128L152 46V148H50Z') +
    p.ln('M128 22V46H152') +
    p.th(tick(62, 70)) +
    p.ln('M86 66H138') +
    p.th(tick(62, 92)) +
    p.ln('M86 88H138') +
    p.th(tick(62, 114)) +
    p.ln('M86 110H124') +
    p.ln('M62 132H110') +
    '<g class="swing">' +
    p.fl('M150 96H214V148H150Z') +
    p.ln('M150 96H214V148H150Z') +
    p.ln('M158 96V88C158 76 176 76 176 88V96') +
    p.th('M176 88C176 82 168 80 168 84') +
    p.ln('M160 118H182L178 134H164Z') +
    p.ln('M163 124C167 121 171 127 175 124') +
    p.ln('M192 106L206 106L199 120Z') +
    p.ln('M192 128H206V142H192Z') +
    p.circle(199, 135, 5) +
    '</g>'
  );
}

/** Digital: a 3D-printer nozzle laying layers, fed by a filament (the dotted data line) that enters the top of the
 * extruder and moves with it. */
function digital() {
  const p = pen();
  const data = 'M24 54C40 20 58 70 80 38S118 2 120 14';
  const layers = [120, 108, 96, 84]
    .map((y, k) => p.ln(`M${78 + k * 3} ${y}H${162 - k * 3}`) + p.ln(`M${82 + k * 3} ${y - 4}H${158 - k * 3}`))
    .join('');
  return (
    p.ln('M44 140H196') +
    p.ln('M60 140V150M180 140V150') +
    p.fl('M78 132H162V122H78Z') +
    p.ln('M78 132H162V122H78Z') +
    layers +
    '<g class="slide nozzle">' +
    p.th(data) +
    p.flow(data) +
    p.fl('M100 14H140V28H100Z') +
    p.ln('M100 14H140V28H100Z') +
    p.ln('M104 28H136L128 54H112Z') +
    p.ln('M114 54L120 64L126 54') +
    p.th('M120 64V70') +
    p.ln('M110 20H130') +
    '</g>'
  );
}

/** Heritage: an interlacing weave with a diamond folk motif. */
function heritage() {
  const p = pen();
  const size = 5;
  const band = 22;
  const gap = 6;
  const x0 = 50;
  const y0 = 15;
  const at = (k) => k * (band + gap);
  let out = '';
  // Strand fills first (horizontal, then vertical), then the outlines.
  for (let r = 0; r < size; r++) {
    const y = y0 + at(r);
    out += `<path class="fh" d="M${x0} ${y}H${x0 + 140}V${y + band}H${x0}Z"/>`;
  }
  for (let c = 0; c < size; c++) {
    const x = x0 + at(c);
    out += `<path class="fv" d="M${x} ${y0}H${x + band}V${y0 + 140}H${x}Z"/>`;
  }
  for (let r = 0; r < size; r++) {
    const y = y0 + at(r);
    out += p.ln(`M${x0} ${y}H${x0 + 140}M${x0} ${y + band}H${x0 + 140}`);
  }
  for (let c = 0; c < size; c++) {
    const x = x0 + at(c);
    out += p.ln(`M${x} ${y0}V${y0 + 140}M${x + band} ${y0}V${y0 + 140}`);
  }
  // At every crossing one strand passes over the other: redraw that strand across it.
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const x = x0 + at(c);
      const y = y0 + at(r);
      if ((r + c) % 2 === 0) {
        out += `<path class="fh over" d="M${x - 1} ${y}H${x + band + 1}V${y + band}H${x - 1}Z"/>`;
        out += p.ln(`M${x - 1} ${y}H${x + band + 1}M${x - 1} ${y + band}H${x + band + 1}`);
      } else {
        out += `<path class="fv over" d="M${x} ${y - 1}H${x + band}V${y + band + 1}H${x}Z"/>`;
        out += p.ln(`M${x} ${y - 1}V${y + band + 1}M${x + band} ${y - 1}V${y + band + 1}`);
      }
    }
  }
  const diamond = 'M120 36L162 85L120 134L78 85Z';
  return (
    out +
    p.th(diamond) +
    p.flow(diamond) +
    p.ln('M120 62L140 85L120 108L100 85Z') +
    p.circle(120, 85, 4, 'th')
  );
}

/** Ethics: community dots joined by a shared thread, with two overlapping circles. */
function ethics() {
  const p = pen();
  const dots = [
    [26, 62],
    [62, 24],
    [120, 14],
    [180, 24],
    [214, 62],
    [198, 130],
    [120, 156],
    [42, 130],
  ];
  const thread = smoothClosed(dots);
  // The thread passes through the midpoints of the control points: put the dots there.
  const onThread = dots.map((point, k) => {
    const next = dots[(k + 1) % dots.length];
    return [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
  });
  return (
    '<circle class="fl" cx="100" cy="85" r="42"/>' +
    '<circle class="fl" cx="140" cy="85" r="42"/>' +
    p.circle(100, 85, 42) +
    p.circle(140, 85, 42) +
    p.th(thread) +
    p.flow(thread) +
    onThread.map(([x, y], k) => `<circle class="dot" style="--d:${k}" cx="${x}" cy="${y}" r="6"/>`).join('')
  );
}

const DRAWINGS = { learning, business, legislation, digital, heritage, ethics };

/** The drawing for a strand id as inline SVG (empty string for an unknown strand). */
export function illustration(strandId) {
  const draw = DRAWINGS[strandId];
  return draw ? wrap(strandId, draw()) : '';
}

export const ILLUSTRATED = Object.keys(DRAWINGS);

/* ------------------------------------------------------------------ */
/* Score bar                                                            */
/* ------------------------------------------------------------------ */

/** A thin score bar: light blue fill with a gold end. Empty for a strand that was not assessed. */
export function scoreBar(score) {
  if (score === null || score === undefined) return '';
  const ratio = Math.max(0.012, Math.min(1, score / 100));
  return (
    `<div class="score-bar" role="img" aria-label="Score ${score} out of 100">` +
    `<span class="score-fill" style="--score:${ratio}"></span></div>`
  );
}

/* ------------------------------------------------------------------ */
/* A quiet stitched line used as a divider                              */
/* ------------------------------------------------------------------ */

/** A long gold running stitch with a small needle at one end. Decorative; hidden in print. */
export function threadRule() {
  return (
    '<svg class="thread-rule" viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<path class="thread-rule-line" d="M0 15C120 3 240 27 360 15S600 3 720 15S900 27 1000 15"/>' +
    '</svg>'
  );
}

/* ------------------------------------------------------------------ */
/* Motion: draw once when scrolled into view, loop only while visible   */
/* ------------------------------------------------------------------ */

/**
 * Arm the stops under `root`. Each `.report-stop` gets `art-armed` (hides the
 * art ready to draw), then `is-drawn` once it is first seen, and `is-live`
 * only while it is on screen (the loops pause otherwise). With reduced motion,
 * or no IntersectionObserver, nothing is armed and the finished art shows.
 */
export function watchStops(root) {
  const stops = [...root.querySelectorAll('.report-stop')];
  if (motionOff() || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const stop = entry.target;
        if (entry.isIntersecting) {
          stop.classList.add('is-drawn', 'is-live');
        } else {
          stop.classList.remove('is-live');
        }
      }
    },
    { threshold: 0.25 },
  );
  for (const stop of stops) {
    stop.classList.add('art-armed');
    observer.observe(stop);
  }
}
