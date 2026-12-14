/** Run from the repo root: TMPDIR=$HOME/scratch/tmp node work/review-shots/playbook-c-check.mjs
 *
 * "/playbook-c" is the pattern book with the pattern pieces taken out of it: one chapter per strand of the
 * report, its five parts folding out behind their own buttons, the photographs of the three stops, the six label
 * cards of the pilot exercise and the two questions as the closing. The owner looked at the piece drawings and
 * the dress form they fly to — "what are those they are ugly" — so the drawings, their "CUT n" labels, the form
 * with its button and panel, the finished garment with its headings, and every flight between them are off the
 * page, and check 15 fails the book if one of them, or a word of theirs, is still on it. GSAP and its plugins
 * served the unfolding and the flight, so they may leave the page with them and are asked for by name nowhere
 * here; the slide-in of js/slide.js is not one of them and stays read. This reads the page as served — the same
 * local static server with cleanUrls that playbook-check.mjs uses — at 360x740, 800x900 and 1440x900 with motion
 * on, then once with reduced motion, and once more at 375x812 with every part shut to read how short a folded
 * phone page is.
 *
 * Per size, in one page:
 *  1 load      five .c-chapter under main#pc, <html> carrying the motion class, and the page module loaded by its
 *              own script tag, with any vendor library the page still asks for before it;
 *  2 structure one chapter per strand of app/data/playbook.json, in that order, under the report's own title — the
 *              opener leads with that h1, with nothing over it and no line in square brackets in it — on
 *              its strand's colour band, each with its five parts of the sheet — why, what was done, what
 *              transfers, how to replicate, the resources — each a button over its own body, one .c-step per
 *              replicate item and one .c-case per case, each with its page, six .c-card under their own heading,
 *              two questions, and the photographs of stop-1 to stop-3 with their credits;
 *  2b fold     below 760px every part starts shut behind its own button and the chapter keeps its title and one
 *              short line; each button is then pressed, and aria-expanded flips, the body
 *              shows, and every item inside reads at opacity 1, is not cut and is not covered — the first part is
 *              pressed twice, to show it shuts again as well. A wider screen starts with the parts open and says
 *              so, and presses nothing: open there is read from aria-expanded and the body alone, because the
 *              slide-in the site shares (js/slide.js) holds every part the reader has not reached back at
 *              opacity 0 — each part is then scrolled into the window and must come to opacity 1 with no
 *              slide-pending left on it.
 *  3 scroll    the whole page, wheel in steps with waits, which is where the parts come in with the slide;
 *  4 fit       no horizontal scroll, and no text element outside the window, covered by anything unrelated, or cut
 *              off by its own box — read only where the page has come to rest (the same box twice, 240 ms apart);
 *  5 legible   every .c-step and .c-card at opacity 1;
 *  8 toggle    a case button opens and shuts by click, by Enter and by Space, with aria-expanded and the body
 *              agreeing at every step, on the element its aria-controls names;
 *  9 idle      six seconds of nothing: no transform moved, no endless animation ran;
 * 10 quiet     no page or console errors, no failed request, no response of 400 or over;
 * 11 hosts     every request stayed on this server.
 *
 * 12 delivered one load with scripts off: the pilot bar, the noscript link to /playbook and the four footer links.
 * 13 still     reducedMotion:'reduce' at 1440x900 and 360x740: html.still, every part and every case body and
 *              every paragraph visible, no folded line left over, nothing animating, nothing wider than the window.
 * 14 height    one load at 375x812 with every part shut: the page is at most 15000px tall and the whole of the
 *              report — every reason, case, transfer, step and resource of the data — is still in the document.
 *
 * Two sizes of their own, 375x812 and 1280x900, read what the drawings left behind:
 * 15 bare      no pattern piece, no "Cut n" label, no dress form with its button and panel, no garment drawing and
 *              no flying clone anywhere in the document; and the words they printed — "Cut 1", "Dress form",
 *              "The finished garment", "One garment, five pieces", the five piece names and a piece count like
 *              "0 of 5 pieces" — are nowhere in what the page reads. The report's own prose talks about garments
 *              and the data puts it on the page (check 14 demands every one of those strings), so "garment" is
 *              asked of the page's own headings, kickers, labels and buttons, where it has no business.
 * 16 head      every chapter, its head brought into the window and read at rest: it opens on its .c-chapter-head,
 *              the strand's label stands first in it and the chapter title second, both show, and the distance
 *              from the top of the chapter down to that label and to that title is the same in every chapter.
 *              js/slide.js lets an item in only once its top passes 88% of the window, and this stop puts the
 *              chapter top at 18% of it, so a tall title can leave the chapter line under that line — the slide
 *              waiting for a reader, not the page holding a word back. Every line still held is therefore brought
 *              up into the window and read there before no slide-pending is required; the two distances are read
 *              at the 18% stop itself, before that scroll.
 *
 * (6 and 7 read the pieces as they unfolded and the form as they filled. They went with the drawings.)
 *
 * The pictures go to work/review-shots/playbook-c-check-out/ (a folder git ignores): one full-page shot per size,
 * one per chapter and the closing at 360 and at 1440, cut into viewport-high slices when the browser refuses one
 * very tall picture. report.txt there carries one line per check with its value, and the run ends non-zero on any
 * failure.
 *
 * Uses a locally installed Playwright/Chrome and never adds an app dependency.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

let pw;
for (const p of [process.env.PLAYWRIGHT_MODULE, 'playwright', '/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'].filter(Boolean)) {
  try {
    pw = await import(p.startsWith('/') ? pathToFileURL(p) : p);
    break;
  } catch {
    /* try the next location */
  }
}
if (!pw) throw Error('Set PLAYWRIGHT_MODULE to an installed Playwright module.');

const root = resolve('app');
const OUT = 'work/review-shots/playbook-c-check-out';
await mkdir(OUT, { recursive: true });

const DATA = JSON.parse(await readFile(resolve(root, 'data/playbook.json'), 'utf8'));
const PHOTOS = JSON.parse(await readFile(resolve(root, 'data/playbook-photos.json'), 'utf8'));

/** render.js cuts a part only where the data holds a row with words in it, so a part is counted the same way. */
const filled = (list, key) => (Array.isArray(list) ? list : []).filter((row) => words(row && row[key])).length;

/** The part names render.js cuts, in the order it cuts them, each with the heading the design fixes for it. */
const PARTS = [
  ['why', 'Why it matters', 'why'],
  ['did', 'What CRAFT-IT4SD did', 'cases'],
  ['transfer', 'What transfers', 'transfers'],
  ['steps', 'How to replicate', 'steps'],
  ['res', 'Resources', 'resources'],
];

const STRANDS = DATA.strands.map((s) => {
  const counts = {
    why: filled(s.why, 'text'),
    cases: filled(s.cases, 'text'),
    transfers: filled(s.transfers, 'text'),
    steps: filled(s.replicate, 'text'),
    resources: filled(s.resources, 'title'),
  };
  return {
    id: s.toolArea.id,
    name: s.toolArea.name,
    number: s.chapter.number,
    title: words(s.chapter.title),
    pages: s.chapter.pages,
    why: s.why.length,
    cases: s.cases.length,
    transfers: s.transfers.length,
    steps: s.replicate.length,
    resources: s.resources.length,
    keys: PARTS.filter(([, , field]) => counts[field] > 0).map(([key]) => key),
    counts,
  };
});

/** The width a chapter is folded at, from render.js's own PHONE_Q (max-width: 759.98px). */
const PHONE_MAX = 759.98;

/** Every word of the report the data holds, in the pages' own order: what a folded page must still carry. */
const REPORT_WORDS = DATA.strands.flatMap((s) => [
  ...(Array.isArray(s.why) ? s.why : []).map((r) => words(r && r.text)),
  ...(Array.isArray(s.cases) ? s.cases : []).map((r) => words(r && r.text)),
  ...(Array.isArray(s.transfers) ? s.transfers : []).map((r) => words(r && r.text)),
  ...(Array.isArray(s.replicate) ? s.replicate : []).map((r) => words(r && r.text)),
  ...(Array.isArray(s.resources) ? s.resources : []).map((r) => words(r && r.title)),
]).filter(Boolean);

/** The band colour each strand is cut from, as the design fixes it. */
const BAND = {
  business: [252, 54, 77],
  legislation: [79, 148, 209],
  digital: [0, 178, 82],
  learning: [250, 156, 74],
  heritage: [250, 201, 61],
};

/** The six label cards and the two questions are content.js's own; read when it loads, counted as six and two if not. */
let CARDS = null;
let QUESTIONS = null;
try {
  const m = await import(pathToFileURL(resolve(root, 'js/playbook-c/content.js')).href);
  if (Array.isArray(m.CARDS)) CARDS = m.CARDS;
  if (Array.isArray(m.QUESTIONS)) QUESTIONS = m.QUESTIONS;
} catch {
  /* the check falls back to the six cards and two questions the design fixes */
}

const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf', '.txt': 'text/plain',
};

/** cleanUrls, as app/vercel.json turns them on: an extensionless path is that .html file. */
const serve = async (p) => {
  for (const c of extname(p) ? [p] : [p, p + '.html']) {
    try {
      const f = resolve(root, '.' + decodeURIComponent(c));
      if (!f.startsWith(root + '/')) throw Error();
      return { bytes: await readFile(f), type: types[extname(f)] || 'application/octet-stream' };
    } catch {
      /* next candidate */
    }
  }
  return null;
};
const server = createServer(async (q, s) => {
  const p = new URL(q.url, 'http://x').pathname;
  const hit = await serve(p === '/' ? '/index.html' : p);
  if (!hit) {
    s.writeHead(404);
    s.end();
    return;
  }
  s.writeHead(200, { 'Content-Type': hit.type });
  s.end(hit.bytes);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const HOME = new URL(base).host;

/** The words of one element, as one line, for a comparison that does not care about markup. */
function words(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

const lines = [];
let failed = 0;
const check = async (name, fn) => {
  const box = { value: '' };
  let value;
  try {
    value = (await fn(box)) ?? box.value;
  } catch (e) {
    const first = String(e.message).split('\n')[0];
    value = box.value ? `${box.value} — ${first}` : first;
    failed++;
    console.log('FAIL', name, '-', value);
    lines.push(`FAIL  ${name} · ${value}`);
    return;
  }
  console.log('PASS', name, '-', value);
  lines.push(`PASS  ${name} · ${value}`);
};

/**
 * Installed on the page once. It reads the page and answers nothing about the data: every judgement is
 * made here in Node, so a page that renders differently is described rather than assumed broken.
 */
const DEFINE = () => {
  const qa = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
  const q = (sel, scope) => (scope || document).querySelector(sel);
  const flat = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const nameOf = (el) => {
    const cls = typeof el.className === 'string' ? flat(el.className).split(' ')[0] : '';
    return String(el.tagName).toLowerCase() + (cls ? '.' + cls : '');
  };
  const labelOf = (el) =>
    nameOf(el) + ' "' + (flat(el.textContent).slice(0, 30) || flat(el.getAttribute && el.getAttribute('aria-label')).slice(0, 30)) + '"';

  /** An element shows when no ancestor shuts it and the opacities multiply to something above nothing. */
  const eff = (el) => {
    let o = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || n.hasAttribute('hidden')) return 0;
      o *= Number(cs.opacity);
      if (n === document.documentElement) break;
    }
    return o;
  };
  const shown = (el) => {
    if (!el || eff(el) < 0.02) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  /** Any colour as four numbers, whichever notation the sheet wrote it in. */
  const rgbOf = (value) => {
    let s = String(value || '');
    if (!/^rgba?\(/i.test(s)) {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;left:-9999px;top:0;color:' + s;
      document.body.appendChild(d);
      s = getComputedStyle(d).color;
      d.remove();
    }
    const m = /rgba?\(([^)]+)\)/i.exec(s);
    if (!m) return null;
    const n = m[1].split(/[,\s/]+/).filter((x) => x !== '').map(Number);
    if (n.some((x) => !Number.isFinite(x))) return null;
    return [n[0], n[1], n[2], n[3] === undefined ? 1 : n[3]];
  };

  const TEXT = 'h1,h2,h3,h4,h5,h6,p,li,dd,dt,span,a,summary,figcaption,button,blockquote,strong,em,time,td,th';
  const textEls = () =>
    qa(TEXT).filter(
      (el) =>
        !el.closest('svg') &&
        !el.closest('style,script,noscript,template') &&
        flat(el.textContent).length > 0,
    );

  /** The name of one part of a chapter: the section "c-sec c-why" reads "why", as ./render.js names it. */
  const partKey = (sec) => (flat(sec.className).split(' ').filter((c) => c.indexOf('c-') === 0 && c !== 'c-sec')[0] || '').replace(/^c-/, '');

  /** What the pieces, their labels, the form, the garment and their flight were built out of, class by class. */
  const GONE = [
    '.c-cut', '.c-piece-svg', '.c-piece-path', '.c-piece-label', '.c-piece-name', '.c-piece-amount',
    'path.c-fill', 'path.c-cut', 'path.c-notch', 'path.c-grain',
    'svg.c-dress', '.c-worn', '.c-slot', '.c-stand',
    '.c-form', '.c-form-wrap', '.c-form-panel', '.c-form-stage', '.c-form-count', '.c-dock-btn', '.c-dock-label',
    '.c-garment', '#garment', '.c-finished', '.c-fly', '[class*="fly"]', '[class*="clone"]', '[data-fly]',
  ];

  /** The words those parts printed. The report's own text says none of them, so one on the page is one left over. */
  const GONE_WORDS = [
    'The finished garment', 'One garment, five pieces', 'Dress form',
    'Bodice front', 'Bodice back', 'Sleeve', 'Skirt panel', 'Collar',
  ];

  /** The page's own headings and labels: what the design writes, not what the report data brings. */
  const LABEL = 'h1,h2,h3,h4,h5,h6,.c-kicker,.c-h,.c-chap,.c-sub,.c-title,.c-message,.c-facts,.c-foot a,button';
  const labelEls = () =>
    qa(LABEL).filter(
      (el) =>
        !el.closest('svg') &&
        !el.closest('style,script,noscript,template') &&
        !el.closest('.c-sec-body, .c-questions') &&
        flat(el.textContent).length > 0,
    );

  /** Everything the removed parts could leave on the page, in one reading: a reading, not a verdict. */
  const bare = () => {
    const left = {};
    GONE.forEach((sel) => {
      const n = qa(sel).length;
      if (n) left[sel] = n;
    });
    const text = flat(document.body.textContent);
    const said = GONE_WORDS.filter((w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(text));
    const named = labelEls().filter((el) => /\bgarments?\b/i.test(flat(el.textContent)));
    return {
      left,
      selectors: GONE.length,
      cutLabel: (text.match(/\bcut\s*\d+\b/gi) || []).slice(0, 4),
      cutLabelN: (text.match(/\bcut\s*\d+\b/gi) || []).length,
      counted: (text.match(/\b\d+\s+of\s+\d+\s+pieces?\b/gi) || []).slice(0, 4),
      said: said.slice(0, 6),
      garmentLabels: named.slice(0, 4).map(labelOf),
      garmentN: named.length,
      garmentWords: (text.match(/\bgarments?\b/gi) || []).length,
      svg: qa('main#pc svg').length,
      libs: { gsap: !!window.gsap, st: !!window.ScrollTrigger, draw: !!window.DrawSVGPlugin, path: !!window.MotionPathPlugin },
    };
  };

  /** What is on screen now, at rest: boxes that cross the window, corners that hit a stranger, own-box cuts. */
  const audit = async () => {
    const els = textEls();
    const first = els.map((el) => el.getBoundingClientRect());
    await new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 240));
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const out = [];
    const covered = [];
    const clipped = [];
    let moving = 0;
    let seen = 0;
    els.forEach((el, i) => {
      const a = first[i];
      const b = el.getBoundingClientRect();
      if (
        Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1 ||
        Math.abs(a.width - b.width) > 1 || Math.abs(a.height - b.height) > 1
      ) {
        moving++;
        return;
      }
      if (eff(el) < 0.02 || b.width < 1 || b.height < 1) return;
      seen++;
      if (b.right > vw + 1 || b.left < -1) out.push(labelOf(el) + ' x ' + Math.round(b.left) + '..' + Math.round(b.right));
      if (b.top < -1 || b.bottom > vh + 1 || b.height > vh + 1) return;
      for (const pt of [[b.left + 2, b.top + 2], [b.right - 2, b.top + 2], [b.left + 2, b.bottom - 2], [b.right - 2, b.bottom - 2]]) {
        const x = pt[0];
        const y = pt[1];
        if (x < 0 || y < 0 || x > vw - 1 || y > vh - 1) continue;
        const hit = document.elementFromPoint(x, y);
        if (!hit) {
          covered.push(labelOf(el) + ' at ' + Math.round(x) + ',' + Math.round(y) + ' → nothing');
          break;
        }
        if (hit !== el && !el.contains(hit) && !hit.contains(el)) {
          covered.push(labelOf(el) + ' at ' + Math.round(x) + ',' + Math.round(y) + ' → ' + nameOf(hit));
          break;
        }
      }
      const cs = getComputedStyle(el);
      const hideX = cs.overflowX !== 'visible';
      const hideY = cs.overflowY !== 'visible';
      if ((hideX && el.scrollWidth - el.clientWidth > 1) || (hideY && el.scrollHeight - el.clientHeight > 1)) {
        clipped.push(labelOf(el) + ' ' + el.scrollWidth + '/' + el.clientWidth + ' × ' + el.scrollHeight + '/' + el.clientHeight + ' ' + cs.overflowX + '/' + cs.overflowY);
      }
    });
    return {
      seen,
      moving,
      doc: document.documentElement.scrollWidth,
      view: vw,
      body: document.body.scrollWidth,
      out: out.slice(0, 6),
      covered: covered.slice(0, 6),
      clipped: clipped.slice(0, 6),
      outN: out.length,
      coveredN: covered.length,
      clippedN: clipped.length,
    };
  };

  /** Every element that is moved right now: the same list twice, 6 s apart, says whether anything loops. */
  const snapshot = () => {
    const els = qa('main#pc *, .c-foot *, .pilot-bar, body > *');
    const parts = [];
    els.forEach((el, i) => {
      const cs = getComputedStyle(el);
      if (cs.transform !== 'none' || cs.translate !== 'none' || cs.rotate !== 'none' || cs.scale !== 'none') {
        parts.push(i + ':' + cs.transform + '|' + cs.translate + '|' + cs.rotate + '|' + cs.scale);
      }
    });
    return {
      parts,
      moved: parts.length,
      els: els.length,
      y: Math.round(window.scrollY),
      htmlClass: document.documentElement.className,
      anims: document.getAnimations ? document.getAnimations().length : -1,
    };
  };

  const loops = () => {
    const all = document.getAnimations ? document.getAnimations() : [];
    const running = all.filter((a) => a.playState === 'running');
    const endless = running.filter((a) => {
      try {
        return a.effect.getTiming().iterations === Infinity;
      } catch {
        return false;
      }
    });
    return { total: all.length, running: running.length, endless: endless.length, who: endless.slice(0, 4).map((a) => (a.effect && a.effect.target ? nameOf(a.effect.target) : 'animation')) };
  };

  /**
   * How one chapter opens, read where it stands: its head, what stands first and second in it, and how far the
   * label and the title sit below the top edge of the chapter. The two gaps are taken between boxes on one screen,
   * so they say nothing about where the page is scrolled; they say everything about where the head starts. What the
   * slide still holds is counted in the head alone, since the parts of a chapter below it enter later, by design.
   * Each held element carries its own top in the document, so the caller can bring it into the window: a top under
   * the 88% line js/slide.js releases at is the slide waiting for a reader, and nothing read here says otherwise.
   */
  const headAt = (index) => {
    const ch = qa('main#pc .c-chapter')[index];
    if (!ch) return null;
    const head = q('.c-chapter-head', ch);
    const label = q('.c-chapter-head .c-kicker', ch);
    const title = q('.c-chapter-head .c-h', ch);
    const top = (el) => el.getBoundingClientRect().top;
    const base = top(ch);
    const first = head ? head.firstElementChild : null;
    const second = head ? head.children[1] : null;
    const held = head ? qa('[data-slide]', head).filter((el) => el.classList.contains('slide-pending')) : [];
    return {
      chapter: ch.dataset.strand || ch.id,
      present: !!head,
      opensWithHead: !!head && ch.firstElementChild === head,
      before: ch.firstElementChild ? nameOf(ch.firstElementChild) : '',
      first: first ? nameOf(first) : '',
      firstIsLabel: !!first && first.classList.contains('c-kicker'),
      secondIsTitle: !!second && second.classList.contains('c-h'),
      kids: head ? qa(':scope > *', head).map(nameOf).join(', ') : '',
      labelText: label ? flat(label.textContent) : '',
      titleText: title ? flat(title.textContent) : '',
      labelShown: !!label && shown(label),
      titleShown: !!title && shown(title),
      labelOpacity: label ? Number(eff(label).toFixed(3)) : 0,
      titleOpacity: title ? Number(eff(title).toFixed(3)) : 0,
      labelGap: label ? Math.round((top(label) - base) * 10) / 10 : null,
      titleGap: title ? Math.round((top(title) - base) * 10) / 10 : null,
      pending: held.length,
      pendingWho: held.slice(0, 3).map(nameOf),
      pendingTops: held.map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY)),
    };
  };

  /** What stands in front of one element where it shows: the same corner test the audit uses, for one element. */
  const coveredAt = (el) => {
    const b = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const pt of [[b.left + 2, b.top + 2], [b.right - 2, b.top + 2], [b.left + 2, b.bottom - 2], [b.right - 2, b.bottom - 2]]) {
      const x = pt[0];
      const y = pt[1];
      if (x < 0 || y < 0 || x > vw - 1 || y > vh - 1) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit) return 'nothing';
      if (hit !== el && !el.contains(hit) && !hit.contains(el)) return nameOf(hit);
    }
    return '';
  };

  /** One text element inside a part: whether it reads, whether it is cut, and whether anything stands in front. */
  const itemOf = (el) => {
    const cs = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    const cutX = cs.overflowX !== 'visible' ? el.scrollWidth - el.clientWidth : 0;
    const cutY = cs.overflowY !== 'visible' ? el.scrollHeight - el.clientHeight : 0;
    const onScreen = b.width > 1 && b.height > 1 && b.bottom > 0 && b.top < window.innerHeight;
    return {
      label: labelOf(el),
      opacity: Number(eff(el).toFixed(3)),
      shown: shown(el),
      clip: Math.max(cutX, cutY),
      onScreen,
      covered: onScreen ? coveredAt(el) : '',
      text: flat(el.textContent).length,
    };
  };

  /**
   * One part of a chapter, as it stands: its button, the body its aria-controls names, and every text element
   * inside that body. The rows of a case that is still shut are counted apart, since ./main.js keeps those cases
   * closed everywhere and check 8 reads them one by one.
   *
   * The part itself is one item of the shared slide-in (js/slide.js), so it is read as well: whether it is still
   * slide-pending, and the opacity it has come to. Neither says anything about whether the reader opened it —
   * that is aria-expanded and the body's own state.
   */
  const partAt = (index) => {
    const sec = qa('main#pc .c-sec')[index];
    if (!sec) return null;
    const button = q('.c-sec-btn', sec);
    const body = q('.c-sec-body', sec);
    const chapter = sec.closest('.c-chapter');
    const id = button ? button.getAttribute('aria-controls') || '' : '';
    const target = id ? document.getElementById(id) : null;
    const inside = body ? qa(TEXT, body).filter((el) => !el.closest('svg') && !el.closest('style,script,noscript,template') && flat(el.textContent).length > 0) : [];
    const shutCase = (el) => {
      const c = el.closest('.c-case-body');
      return !!c && c.hasAttribute('hidden');
    };
    const live = inside.filter((el) => !shutCase(el));
    const b = body ? body.getBoundingClientRect() : null;
    const slides = (sec.matches('[data-slide]') ? [sec] : []).concat(qa('[data-slide]', sec));
    const held = slides.filter((s) => s.classList.contains('slide-pending'));
    return {
      index,
      chapter: chapter ? chapter.dataset.strand || chapter.id : '',
      key: partKey(sec),
      btn: !!button,
      btnText: button ? flat(button.textContent) : '',
      btnH: button ? Math.round(button.getBoundingClientRect().height) : 0,
      expanded: button ? button.getAttribute('aria-expanded') : '',
      controls: id,
      resolved: !!body && target === body,
      hidden: body ? body.hasAttribute('hidden') : null,
      display: body ? getComputedStyle(body).display : '',
      shown: body ? shown(body) : false,
      slideItems: slides.length,
      slidePending: held.length,
      slidePendingWho: held.slice(0, 3).map(nameOf),
      opacity: Number(eff(sec).toFixed(3)),
      bodyH: b ? Math.round(b.height) : 0,
      bodyTop: b ? Math.round(b.top + window.scrollY) : 0,
      items: live.map((el) => itemOf(el)),
      shutItems: inside.filter(shutCase).length,
      shutCases: body ? qa('.c-case-body[hidden]', body).length : 0,
    };
  };

  /** Every item of the page's slide-in and how many js/slide.js is still holding back: a reading, not a verdict. */
  const slides = () => {
    const all = qa('main#pc [data-slide]');
    const held = all.filter((el) => el.classList.contains('slide-pending'));
    return {
      total: all.length,
      pending: held.length,
      who: held.slice(0, 5).map((el) => nameOf(el) + ' "' + flat(el.textContent).slice(0, 24) + '"'),
    };
  };

  /** Every part of every chapter, and the one line each chapter keeps while its parts are shut. */
  const parts = () => {
    const list = qa('main#pc .c-sec').map((_, i) => partAt(i)).filter(Boolean);
    const leads = qa('main#pc .c-chapter').map((ch) => {
      const lead = q('.c-lead', ch);
      return {
        chapter: ch.dataset.strand || ch.id,
        text: lead ? flat(lead.textContent) : '',
        shown: lead ? shown(lead) : false,
        h: lead ? Math.round(lead.getBoundingClientRect().height) : 0,
      };
    });
    return { list, leads, doc: document.documentElement.scrollHeight };
  };

  /** Everything the page holds, once, as plain readings. */
  const structure = () => {
    const chapters = qa('main#pc .c-chapter').map((el) => {
      const bgs = [];
      const push = (v) => {
        if (!v || v === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(v)) return;
        const c = rgbOf(v);
        if (!c || c[3] < 0.99) return;
        const key = Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]);
        if (key !== '0,0,0' && bgs.indexOf(key) < 0) bgs.push(key);
      };
      push(getComputedStyle(el).backgroundColor);
      push(getComputedStyle(el, '::before').backgroundColor);
      push(getComputedStyle(el, '::after').backgroundColor);
      qa('*', el).slice(0, 220).forEach((d) => push(getComputedStyle(d).backgroundColor));
      return {
        id: el.id,
        strand: el.dataset ? el.dataset.strand || '' : '',
        bands: flat(el.className).split(' ').filter((c) => c.indexOf('band') === 0).join(' '),
        bgs,
        title: flat(q('.c-h', el) ? q('.c-h', el).textContent : ''),
        kicker: flat(q('.c-chapter-head .c-kicker', el) ? q('.c-chapter-head .c-kicker', el).textContent : ''),
        chap: flat(q('.c-chap', el) ? q('.c-chap', el).textContent : ''),
        head: !!q('.c-chapter-head', el),
        whyHead: flat(q('.c-why .c-sub', el) ? q('.c-why .c-sub', el).textContent : ''),
        why: qa('.c-why p', el).length,
        didHead: flat(q('.c-did .c-sub', el) ? q('.c-did .c-sub', el).textContent : ''),
        cases: qa('.c-case', el).length,
        caseBtns: qa('.c-case-btn', el).length,
        caseBodies: qa('.c-case-body', el).length,
        caseIds: qa('.c-case-btn', el).map((b) => b.getAttribute('aria-controls') || ''),
        caseResolved: qa('.c-case-btn', el).map((b) => {
          const id = b.getAttribute('aria-controls');
          const body = id ? document.getElementById(id) : null;
          return body ? '1' : '0';
        }).join(''),
        caseBtnText: qa('.c-case-btn', el).map((b) => flat(b.textContent).slice(0, 60)),
        casePages: qa('.c-case-body .c-page', el).length,
        transferHead: flat(q('.c-transfer .c-sub', el) ? q('.c-transfer .c-sub', el).textContent : ''),
        transfers: qa('.c-transfer li', el).length,
        transferPages: qa('.c-transfer .c-page', el).length,
        stepsHead: flat(q('.c-steps .c-sub', el) ? q('.c-steps .c-sub', el).textContent : ''),
        steps: qa('.c-step', el).length,
        stepNums: qa('.c-step .c-num', el).length,
        stepPages: qa('.c-step .c-page', el).length,
        stepText: qa('.c-step', el).map((s) => flat(s.textContent).length),
        resHead: flat(q('.c-res .c-sec-btn', el) ? q('.c-res .c-sec-btn', el).textContent : ''),
        resItems: qa('.c-res li', el).length,
        resMeta: qa('.c-res .c-res-meta', el).length,
        parts: qa('.c-sec', el).map((sec) => {
          const button = q('.c-sec-btn', sec);
          const body = q('.c-sec-body', sec);
          const id = button ? button.getAttribute('aria-controls') || '' : '';
          const target = id ? document.getElementById(id) : null;
          return {
            key: partKey(sec),
            btn: !!button,
            head: flat(q('.c-sub', sec) ? q('.c-sub', sec).textContent : ''),
            btnText: button ? flat(button.textContent) : '',
            expanded: button ? button.getAttribute('aria-expanded') : '',
            controls: id,
            body: !!body,
            resolved: !!body && target === body,
            hidden: body ? body.hasAttribute('hidden') : null,
            text: body ? flat(body.textContent).length : 0,
          };
        }),
        lead: q('.c-lead', el) ? { text: flat(q('.c-lead', el).textContent), shown: shown(q('.c-lead', el)) } : null,
        sheet: !!q('.c-sheet', el),
        text: flat(el.textContent).length,
      };
    });

    const openEl = q('.c-open');
    const openH1 = openEl ? q('.c-title', openEl) : null;
    /* the owner took the kicker from over the h1 and the bracketed tagline out of the opener: lines the slide cut
       inside the title itself are not above it, so its own subtree is passed over */
    const openAbove = !openH1
      ? ['the opener holds no h1.c-title to open with']
      : qa('*', openEl)
          .filter((el) => !el.contains(openH1) && !openH1.contains(el))
          .filter((el) => (el.compareDocumentPosition(openH1) & Node.DOCUMENT_POSITION_FOLLOWING) === Node.DOCUMENT_POSITION_FOLLOWING)
          .filter((el) => flat(el.textContent).length > 0)
          .slice(0, 3)
          .map((el) => nameOf(el) + ' "' + flat(el.textContent).slice(0, 40) + '"');
    const openBrackets = openEl
      ? qa(TEXT, openEl)
          .filter((el) => !el.closest('svg') && /\[[^\]]*\]/.test(flat(el.textContent)))
          .slice(0, 3)
          .map((el) => nameOf(el) + ' "' + flat(el.textContent).slice(0, 40) + '"')
      : [];
    const fig = openEl ? q('figure.c-photo', openEl) : null;
    const img = fig ? q('img', fig) : null;
    const cap = fig ? q('figcaption a', fig) : null;
    return {
      htmlClass: document.documentElement.className,
      bodyClass: document.body.className,
      main: !!q('main#pc'),
      mainKids: qa('main#pc > *').map(nameOf).join(','),
      pilot: !!q('.pilot-bar'),
      open: openEl
        ? {
            above: openAbove,
            brackets: openBrackets,
            title: flat(openH1 ? openH1.textContent : ''),
            message: flat(q('.c-message', openEl) ? q('.c-message', openEl).textContent : ''),
            facts: flat(q('.c-facts', openEl) ? q('.c-facts', openEl).textContent : ''),
            photo: img ? { src: img.getAttribute('src'), alt: flat(img.alt), w: img.naturalWidth, complete: img.complete } : null,
            caption: cap ? flat(cap.textContent) : '',
            captionHref: cap ? cap.getAttribute('href') : '',
          }
        : null,
      shapes: qa('img.c-shape').map((s) => ({ src: s.getAttribute('src'), alt: s.alt, hidden: s.getAttribute('aria-hidden'), shown: shown(s) })),
      prints: qa('figure.c-print').map((f) => {
        const i = q('img', f);
        const a = q('figcaption a', f);
        return { src: i ? i.getAttribute('src') : null, alt: i ? flat(i.alt) : '', w: i ? i.naturalWidth : 0, credit: a ? flat(a.textContent) : '', href: a ? a.getAttribute('href') : '' };
      }),
      chapters,
      cards: qa('.c-card').map((el) => ({
        h: flat(q('h4', el) ? q('h4', el).textContent : ''),
        found: flat(q('.c-card-found', el) ? q('.c-card-found', el).textContent : ''),
        act: flat(q('.c-card-act', el) ? q('.c-card-act', el).textContent : ''),
        text: flat(el.textContent).length,
      })),
      labelHead: flat(q('.c-label .c-sub') ? q('.c-label .c-sub').textContent : ''),
      questions: qa('.c-questions li').map((li) => flat(li.textContent)),
      closeKicker: flat(q('.c-close .c-kicker') ? q('.c-close .c-kicker').textContent : ''),
      closeTitle: flat(q('.c-close .c-h') ? q('.c-close .c-h').textContent : ''),
      foot: qa('.c-foot a').map((a) => ({ href: a.getAttribute('href'), text: flat(a.textContent) })),
      noscript: flat(q('noscript') ? q('noscript').textContent : ''),
      stepOpacity: qa('.c-step').map((e) => Number(eff(e).toFixed(3))),
      cardOpacity: qa('.c-card').map((e) => Number(eff(e).toFixed(3))),
      scripts: qa('script').map((s) => ({ src: s.getAttribute('src') || '', type: s.getAttribute('type') || '' })),
      sheets: qa('.c-sheet').map((e) => ({ text: flat(e.textContent).length, opacity: Number(eff(e).toFixed(3)) })),
    };
  };

  /** One point of the wheel pass: where we are and what is on screen. */
  const step = async () => {
    const close = q('.c-close, #close');
    return {
      y: Math.round(window.scrollY),
      doc: Math.round(document.documentElement.scrollHeight),
      view: window.innerHeight,
      audit: await audit(),
      atEnd: close ? close.getBoundingClientRect().bottom <= window.innerHeight + 2 : false,
    };
  };

  /** The whole page at rest at the end of the pass. */
  const finish = async () => ({
    y: Math.round(window.scrollY),
    doc: Math.round(document.documentElement.scrollHeight),
    audit: await audit(),
    stepOpacity: qa('.c-step').map((e) => Number(eff(e).toFixed(3))),
    cardOpacity: qa('.c-card').map((e) => Number(eff(e).toFixed(3))),
    loops: loops(),
  });

  /** The settled state under reduced motion, and anywhere the base page must simply be finished. */
  const settled = () => {
    const bodies = qa('.c-case-body').map((el) => ({
      shown: shown(el),
      opacity: Number(eff(el).toFixed(3)),
      hidden: el.hasAttribute('hidden'),
      display: getComputedStyle(el).display,
      h: Math.round(el.getBoundingClientRect().height),
      clip: el.scrollHeight - el.clientHeight,
      text: flat(el.textContent).length,
    }));
    const paras = qa('main#pc p, main#pc li, main#pc h1, main#pc h2, main#pc h3, main#pc h4, main#pc summary, main#pc figcaption').map((el) => {
      const cs = getComputedStyle(el);
      const cutX = cs.overflowX !== 'visible' ? el.scrollWidth - el.clientWidth : 0;
      const cutY = cs.overflowY !== 'visible' ? el.scrollHeight - el.clientHeight : 0;
      return {
        label: labelOf(el),
        shown: shown(el),
        opacity: Number(eff(el).toFixed(3)),
        clip: Math.max(cutX, cutY),
      };
    });
    const secs = qa('main#pc .c-sec').map((sec) => {
      const button = q('.c-sec-btn', sec);
      const body = q('.c-sec-body', sec);
      const id = button ? button.getAttribute('aria-controls') || '' : '';
      const target = id ? document.getElementById(id) : null;
      return {
        key: partKey(sec),
        expanded: button ? button.getAttribute('aria-expanded') : '',
        resolved: !!body && target === body,
        hidden: body ? body.hasAttribute('hidden') : null,
        shown: body ? shown(body) : false,
        h: body ? Math.round(body.getBoundingClientRect().height) : 0,
        opacity: body ? Number(eff(body).toFixed(3)) : 0,
        text: body ? flat(body.textContent).length : 0,
      };
    });
    return {
      htmlClass: document.documentElement.className,
      bodies,
      secs,
      paras,
      leads: qa('main#pc .c-lead').map((el) => ({ text: flat(el.textContent), shown: shown(el) })),
      expanded: qa('.c-case-btn').map((b) => b.getAttribute('aria-expanded')).join(','),
      bare: bare(),
      loops: loops(),
      doc: document.documentElement.scrollWidth,
      view: window.innerWidth,
    };
  };

  window.__pcc = {
    structure, step, finish, settled, audit, snapshot, loops, bare, shown, eff, nameOf, labelOf, rgbOf, parts, partAt, headAt, slides, coveredAt,
  };
};

/** Opens /playbook-c, waits for the rendered chapters and installs the reader. */
const open = async (browser, width, height, opts = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, ...opts });
  const log = { errors: [], requests: [], status: [], console: [], hosts: new Set() };
  page.on('pageerror', (e) => log.errors.push(String(e.message || e)));
  page.on('requestfailed', (r) => log.requests.push(`${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.status.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') log.console.push(m.text().split('\n')[0]);
  });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'http:' || u.protocol === 'https:') log.hosts.add(u.host);
  });
  await page.goto(base + '/playbook-c');
  const gone = await page
    .waitForSelector('main#pc .c-chapter', { timeout: 25000 })
    .then(() => null)
    .catch(() =>
      page.evaluate(() => {
        const m = document.getElementById('pc');
        if (!m) return 'there is no main#pc in the document';
        const kids = Array.from(m.children).map((c) => `${c.tagName.toLowerCase()}.${String(c.className || '').trim().split(/\s+/)[0]}`);
        return `main#pc holds ${m.children.length} element(s)${kids.length ? ': ' + kids.slice(0, 6).join(', ') : ''} and ${m.textContent.replace(/\s+/g, ' ').trim().length} characters`;
      }),
    );
  if (gone) {
    await page.close();
    throw Error(`the page never rendered its chapters — ${gone}`);
  }
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(800);
  await page.evaluate(DEFINE);
  return { page, log };
};

/** The pictures: one tall shot when the browser will make one, viewport-high slices when it will not. */
const fullShot = async (page, label) => {
  const doc = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const file = `${label}.png`;
  if (doc <= 14000) {
    try {
      await page.screenshot({ path: resolve(OUT, file), fullPage: true, timeout: 120000 });
      return file;
    } catch {
      /* sliced below */
    }
  }
  const h = await page.evaluate(() => window.innerHeight);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  const wrote = [];
  let n = 0;
  for (let y = 0; y < doc && n < 14; y += Math.max(200, h - 60)) {
    n += 1;
    await page.evaluate((t) => window.scrollTo(0, t), y);
    await page.waitForTimeout(340);
    const f = `${label}-${String(n).padStart(2, '0')}.png`;
    try {
      await page.screenshot({ path: resolve(OUT, f), timeout: 60000 });
      wrote.push(f);
    } catch {
      /* this slice is lost, the rest still speak */
    }
    if (y + h >= doc) break;
  }
  if (!wrote.length) return `${file} (no picture came out)`;
  return `${wrote.length} slices from ${wrote[0]} to ${wrote[wrote.length - 1]}`;
};

/** One picture per chapter and per closing part, each taken where the page is at rest. */
const chapterShots = async (page, label) => {
  const marks = await page
    .evaluate(() => {
      const key = (el) => (el.dataset && el.dataset.strand) || el.id || 'chapter';
      return {
        chapters: Array.from(document.querySelectorAll('main#pc .c-chapter')).map(key),
        closings: ['.c-label, .c-garment', '.c-close'].filter((s) => document.querySelector(s)),
      };
    })
    .catch(() => ({ chapters: [], closings: [] }));
  const wrote = [];
  const save = async (loc, file) => {
    try {
      await loc.screenshot({ path: resolve(OUT, file), timeout: 90000 });
      return file;
    } catch {
      try {
        await page.screenshot({ path: resolve(OUT, file), timeout: 90000 });
        return `${file} (viewport)`;
      } catch {
        return null;
      }
    }
  };
  for (let i = 0; i < marks.chapters.length; i += 1) {
    const loc = page.locator('main#pc .c-chapter').nth(i);
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(1100);
    const f = `${label}-chapter-${i + 1}-${String(marks.chapters[i]).replace(/[^a-z0-9_-]/gi, '')}.png`;
    const shot = await save(loc, f);
    if (shot) wrote.push(shot);
  }
  for (const sel of marks.closings) {
    const loc = page.locator(sel).first();
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(900);
    const f = `${label}${sel.split(',')[0].trim().replace(/[.#]/g, '-')}.png`;
    const shot = await save(loc, f);
    if (shot) wrote.push(shot);
  }
  return wrote;
};

/** Wheel down the page in steps, waiting at each, and read it at every rest. */
const wheelThrough = async (page, height) => {
  const seen = { out: new Set(), covered: new Set(), clipped: new Set() };
  const width = await page.evaluate(() => window.innerWidth);
  await page.mouse.move(Math.round(width / 2), Math.round(height / 2));
  const stepPx = Math.round(height * 0.62);
  let stuck = 0;
  let fallback = false;
  let steps = 0;
  let last = null;
  let cap = 240;
  for (let i = 0; i < cap; i += 1) {
    const st = await page.evaluate(() => window.__pcc.step());
    last = st;
    if (st.doc > 0) cap = Math.max(cap, Math.ceil(st.doc / stepPx) + 40);
    for (const k of ['out', 'covered', 'clipped']) for (const s of st.audit[k]) seen[k].add(s);
    if (st.y + height >= st.doc - 2) break;
    const before = st.y;
    await page.mouse.wheel(0, stepPx);
    await page.waitForTimeout(520);
    let now = await page.evaluate(() => Math.round(window.scrollY));
    if (now <= before + 2) {
      stuck += 1;
      if (stuck >= 2) {
        fallback = true;
        await page.evaluate((t) => window.scrollTo(0, t), before + stepPx);
        await page.waitForTimeout(520);
        now = await page.evaluate(() => Math.round(window.scrollY));
      }
    } else {
      stuck = 0;
    }
    steps += 1;
    if (now <= before + 2 && stuck >= 3) break;
  }
  await page.waitForTimeout(900);
  return { seen, last, steps, fallback, atBottom: !!(last && last.y + height >= last.doc - 2) };
};

const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
try {
  for (const [label, width, height] of [
    ['360x740', 360, 740],
    ['800x900', 800, 900],
    ['1440x900', 1440, 900],
  ]) {
    const { page, log } = await open(browser, width, height);

    /* 1 — the page is there, on the motion side, with its module loaded the way the page writes it */
    await check(`1 load · /playbook-c ${label}`, async (box) => {
      const s = await page.evaluate(() => window.__pcc.structure());
      const libs = await page.evaluate(() => ({
        gsap: !!window.gsap,
        st: !!window.ScrollTrigger,
        draw: !!window.DrawSVGPlugin,
        path: !!window.MotionPathPlugin,
        lenis: !!window.Lenis,
        reader: !!window.__pcc,
      }));
      const moduleAt = s.scripts.findIndex((x) => /js\/playbook-c\/main\.js/.test(x.src));
      const vendorAt = s.scripts.map((x, i) => (/[\\/]vendor[\\/](gsap|matter|lenis)[\\/]/.test(x.src) ? i : -1)).filter((i) => i >= 0);
      box.value = `${s.chapters.length} chapters, html class "${words(s.htmlClass)}", body "${words(s.bodyClass)}", main#pc > ${s.mainKids}, gsap ${libs.gsap} ScrollTrigger ${libs.st} DrawSVG ${libs.draw} MotionPath ${libs.path}, ${s.main ? 'mount' : 'no mount'}`;
      assert.equal(s.chapters.length, STRANDS.length, `${s.chapters.length} .c-chapter for ${STRANDS.length} strands in the data`);
      assert.ok(s.main, 'no main#pc');
      assert.match(s.htmlClass, /(^|\s)motion(\s|$)/, `<html class="${s.htmlClass}"> is not on the motion side`);
      assert.ok(moduleAt > -1, 'the page loads no js/playbook-c/main.js by script tag');
      assert.ok(vendorAt.every((i) => i < moduleAt), `a vendor library is loaded after the page module (module at ${moduleAt}, vendor at ${vendorAt.join(',')})`);
      box.value = `${s.chapters.length} chapters, html class "${words(s.htmlClass)}", main#pc > ${s.mainKids}, gsap ${libs.gsap} ScrollTrigger ${libs.st} DrawSVG ${libs.draw} MotionPath ${libs.path}, ${s.prints.length} prints, ${s.shapes.length} shapes`;
    });

    /* 2 — the book: five chapters in the report's order, their steps and cases, the label and the questions */
    await check(`2 structure · /playbook-c ${label}`, async (box) => {
      const s = await page.evaluate(() => window.__pcc.structure());
      const bad = [];
      s.chapters.forEach((c, i) => {
        const d = STRANDS[i];
        if (c.strand !== d.id) bad.push(`chapter ${i + 1} is data-strand "${c.strand}", the data puts ${d.id} there`);
        if (c.id !== 'piece-' + d.id) bad.push(`chapter ${i + 1} has id "${c.id}", the contract names it piece-${d.id}`);
        if (!c.bands.includes('band--' + d.id)) bad.push(`chapter ${i + 1} carries bands "${c.bands}", not band--${d.id}`);
        const rgb = BAND[d.id].join(',');
        if (c.bgs.indexOf(rgb) < 0) bad.push(`chapter ${i + 1} shows no ${d.id} colour ${rgb} on it (${c.bgs.slice(0, 4).join(' | ') || 'no background at all'})`);
        if (!(words(c.title).includes(d.title) || d.title.includes(words(c.title)))) bad.push(`chapter ${i + 1} is titled "${c.title}", the data names chapter ${d.number} "${d.title}"`);
        if (!c.head) bad.push(`chapter ${i + 1} has no .c-chapter-head`);
        if (!new RegExp('Chapter\\s*' + d.number, 'i').test(c.chap)) bad.push(`chapter ${i + 1} reads "${c.chap}", want the chapter number ${d.number}`);
        if (!c.chap.includes(String(d.pages[0])) || !c.chap.includes(String(d.pages[1]))) bad.push(`chapter ${i + 1} reads "${c.chap}", the data pages are ${d.pages[0]}–${d.pages[1]}`);
        if (!new RegExp('pp\\.\\s*' + d.pages[0] + '\\s*[–-]\\s*' + d.pages[1], 'i').test(c.chap)) bad.push(`chapter ${i + 1} page span "${c.chap}" is not the "pp. ${d.pages[0]}–${d.pages[1]}" the contract prints`);
        if (!c.kicker.includes(d.name)) bad.push(`chapter ${i + 1} kicker is "${c.kicker}", the strand is named "${d.name}"`);
        if (!c.sheet) bad.push(`chapter ${i + 1} has no div.c-sheet for its printed text`);
        if (c.whyHead !== 'Why it matters') bad.push(`chapter ${i + 1} heads its why with "${c.whyHead}"`);
        if (c.didHead !== 'What CRAFT-IT4SD did') bad.push(`chapter ${i + 1} heads its cases with "${c.didHead}"`);
        if (c.transferHead !== 'What transfers') bad.push(`chapter ${i + 1} heads its transfers with "${c.transferHead}"`);
        if (c.stepsHead !== 'How to replicate') bad.push(`chapter ${i + 1} heads its steps with "${c.stepsHead}"`);
        const gotKeys = c.parts.map((p) => p.key).join(',');
        if (gotKeys !== d.keys.join(',')) bad.push(`chapter ${i + 1} cuts its parts as "${gotKeys || 'none'}", the data holds "${d.keys.join(',')}"`);
        c.parts.forEach((p) => {
          const want = PARTS.find(([key]) => key === p.key);
          const at = `chapter ${i + 1} part "${p.key || 'unnamed'}"`;
          if (!want) return bad.push(`${at} is not one of the five parts of the sheet`);
          if (!p.btn) bad.push(`${at} has no button to open it`);
          if (!p.head.startsWith(want[1])) bad.push(`${at} heads with "${p.head}", want "${want[1]}"`);
          if (!p.body) bad.push(`${at} has no .c-sec-body`);
          if (!p.resolved) bad.push(`${at} points aria-controls "${p.controls || 'nothing'}" at no body`);
          if (!['true', 'false'].includes(p.expanded)) bad.push(`${at} carries aria-expanded "${p.expanded}"`);
          if (p.expanded === 'true' && p.hidden !== false) bad.push(`${at} says it is open while its body is hidden`);
          if (p.expanded === 'false' && p.hidden !== true) bad.push(`${at} says it is shut while its body shows`);
          if (p.text < 40) bad.push(`${at} holds only ${p.text} characters`);
        });
        if (c.cases !== d.cases) bad.push(`chapter ${i + 1} holds ${c.cases} .c-case for ${d.cases} cases in the data`);
        if (c.caseBtns !== d.cases) bad.push(`chapter ${i + 1} holds ${c.caseBtns} case buttons for ${d.cases} cases`);
        if (c.caseBodies !== d.cases) bad.push(`chapter ${i + 1} holds ${c.caseBodies} case bodies for ${d.cases} cases`);
        if (/^0+$/.test(c.caseResolved) || c.caseResolved.includes('0')) bad.push(`chapter ${i + 1} has a case button whose aria-controls finds nothing (${c.caseResolved || 'no buttons'})`);
        if (c.casePages < d.cases) bad.push(`chapter ${i + 1} puts a page on ${c.casePages} of ${d.cases} cases`);
        if (c.transfers !== d.transfers) bad.push(`chapter ${i + 1} holds ${c.transfers} transfers for ${d.transfers} in the data`);
        if (c.transferPages < d.transfers) bad.push(`chapter ${i + 1} puts a page on ${c.transferPages} of ${d.transfers} transfers`);
        if (c.steps !== d.steps) bad.push(`chapter ${i + 1} holds ${c.steps} .c-step for ${d.steps} replicate items in the data`);
        if (c.stepNums !== d.steps) bad.push(`chapter ${i + 1} numbers ${c.stepNums} of ${d.steps} steps`);
        if (c.stepPages < d.steps) bad.push(`chapter ${i + 1} puts a page on ${c.stepPages} of ${d.steps} steps`);
        if (c.stepText.some((n) => n < 20)) bad.push(`chapter ${i + 1} has a step of ${Math.min(...c.stepText)} characters`);
        if (!/^Resources \(\d+\)$/i.test(c.resHead)) bad.push(`chapter ${i + 1} opens its resources with "${c.resHead}", want "Resources (N)"`);
        if (c.resHead.replace(/\D+/g, '') !== String(d.resources)) bad.push(`chapter ${i + 1} counts "${c.resHead}" for ${d.resources} resources in the data`);
        if (c.resItems !== d.resources) bad.push(`chapter ${i + 1} lists ${c.resItems} resources for ${d.resources} in the data`);
        if (c.resMeta !== d.resources) bad.push(`chapter ${i + 1} gives ${c.resMeta} resource rows their "type · p. N" line`);
        if (c.text < 400) bad.push(`chapter ${i + 1} carries only ${c.text} characters`);
      });
      assert.deepEqual(bad, [], `${bad.length} reading(s) differ from the data or the contract: ${bad.slice(0, 5).join(' | ')}`);

      const tail = [];
      if (words(s.open && s.open.title) !== 'The pattern book') tail.push(`the opening titles "${s.open && s.open.title}", the design fixes the h1 as "The pattern book"`);
      if (s.open && s.open.above.length) tail.push(`${s.open.above.length} line(s) stand above the opening title (${s.open.above.slice(0, 2).join(' | ')}), the opener was cut to open on its h1 with nothing over it`);
      if (s.open && s.open.brackets.length) tail.push(`${s.open.brackets.length} line in square brackets is left in the opener (${s.open.brackets.slice(0, 2).join(' | ')}), the bracketed tagline was taken out`);
      if (words(s.open && s.open.message) !== words(DATA.meta.message)) tail.push(`the message reads "${s.open && s.open.message}"`);
      if (!s.open || !s.open.facts) tail.push('the opening carries no facts line');
      const p1 = PHOTOS['stop-1'];
      if (!s.open || !s.open.photo) tail.push('the opening has no figure.c-photo');
      else {
        if (!String(s.open.photo.src || '').endsWith(p1.file.split('/').pop())) tail.push(`the opening photograph is "${s.open.photo.src}", stop-1 is ${p1.file}`);
        if (s.open.photo.w === 0) tail.push('the opening photograph never loaded');
        if (!s.open.caption) tail.push('the opening photograph has no credit link');
      }
      if (s.prints.length !== 2) tail.push(`${s.prints.length} figure.c-print, the contract puts one after chapters 2 and 4`);
      ['stop-2', 'stop-3'].forEach((k, i) => {
        const f = s.prints[i];
        if (!f) return;
        if (!String(f.src || '').endsWith(PHOTOS[k].file.split('/').pop())) tail.push(`print ${i + 1} is "${f.src}", ${k} is ${PHOTOS[k].file}`);
        if (!words(f.credit).includes(PHOTOS[k].credit)) tail.push(`print ${i + 1} credits "${f.credit}", the data says "${PHOTOS[k].credit}"`);
      });
      if (!words(s.closeKicker)) tail.push('the close has no kicker');
      if (!words(s.closeTitle)) tail.push('the close has no h2.c-h');
      if (!s.shapes.length) tail.push('the opener has no paper .c-shape cut into it');
      if (s.shapes.some((x) => x.alt !== '' || x.hidden !== 'true')) tail.push('a .c-shape is not decorative (alt/aria-hidden)');
      if (s.labelHead !== 'What the pilot exercise showed') tail.push(`the label is headed "${s.labelHead}"`);
      const wantCards = CARDS ? CARDS.length : 6;
      if (s.cards.length !== wantCards) tail.push(`${s.cards.length} .c-card for the ${wantCards} of content.js`);
      if (s.cards.some((c) => !c.h || !c.found || !c.act)) tail.push('a label card is missing its title, finding or action');
      const wantQ = QUESTIONS ? QUESTIONS.length : 2;
      if (s.questions.length !== wantQ) tail.push(`${s.questions.length} question(s), ${wantQ} expected`);
      if (s.questions.some((q) => q.length < 12)) tail.push('a question has no words');
      const foldedHere = width <= PHONE_MAX;
      const allShut = s.chapters.filter((c) => c.parts.length && c.parts.every((p) => p.expanded === 'false' && p.hidden === true));
      const allOpen = s.chapters.filter((c) => c.parts.length && c.parts.every((p) => p.expanded === 'true' && p.hidden === false));
      if (foldedHere) {
        if (allShut.length !== s.chapters.length) tail.push(`${s.chapters.length - allShut.length} chapter(s) start with a part open at ${label}, a phone folds all five behind their buttons`);
        const noLead = s.chapters
          .map((c, i) => ({ c, want: !!STRANDS[i] && STRANDS[i].counts.why > 0 }))
          .filter(({ c, want }) => (want ? !c.lead || !c.lead.shown || !c.lead.text : c.lead && c.lead.shown));
        if (noLead.length) tail.push(`${noLead.length} chapter(s) get their one folded line wrong while shut`);
        const long = s.chapters.filter((c) => c.lead && c.lead.text.length > 140);
        if (long.length) tail.push(`a folded chapter keeps ${Math.max(...long.map((c) => c.lead.text.length))} characters in its one line`);
      } else {
        if (allOpen.length !== s.chapters.length) tail.push(`${s.chapters.length - allOpen.length} chapter(s) shut their parts at ${label}, wider than 760px keeps them open`);
        const leadShown = s.chapters.filter((c) => c.lead && c.lead.shown);
        if (leadShown.length) tail.push(`${leadShown.length} chapter(s) still show the folded line at ${label}, where the parts stand open`);
      }
      assert.deepEqual(tail, [], `${tail.length} reading(s) miss the contract: ${tail.slice(0, 5).join(' | ')}`);

      box.value = `${s.chapters.length} chapters ${s.chapters.map((c) => c.strand).join(',')} · ${s.chapters.reduce((n, c) => n + c.parts.length, 0)} parts behind buttons, ${allShut.length} of them shut at start · ${s.chapters.reduce((n, c) => n + c.steps, 0)} steps, ${s.chapters.reduce((n, c) => n + c.cases, 0)} cases, ${s.chapters.reduce((n, c) => n + c.transfers, 0)} transfers, ${s.chapters.reduce((n, c) => n + c.resItems, 0)} resources · ${s.cards.length} cards, ${s.questions.length} questions · ${s.prints.length} prints, ${s.shapes.length} shapes`;
      return box.value;
    });

    /* 2b — the fold: a phone keeps a chapter to its title and one line, and each part opens by its button */
    await check(`2b fold · /playbook-c ${label}`, async (box) => {
      const start = await page.evaluate(() => window.__pcc.parts());
      const wantPair = STRANDS.flatMap((d) => d.keys.map((k) => `${d.id}:${k}`));
      const gotPair = start.list.map((p) => `${p.chapter}:${p.key}`);
      assert.ok(wantPair.length > 0, 'the data holds no part of a chapter at all');
      assert.deepEqual(
        gotPair,
        wantPair,
        `${gotPair.length} .c-sec part(s) on the page where the data cuts ${wantPair.length}${gotPair.filter((g, i) => g !== wantPair[i]).length ? `: ${gotPair.filter((g, i) => g !== wantPair[i]).slice(0, 4).join(', ')}` : ''}`,
      );
      const noBtn = start.list.filter((p) => !p.btn).map((p) => `${p.chapter}.${p.key}`);
      assert.deepEqual(noBtn, [], `${noBtn.length} part(s) have no button: ${noBtn.join(', ')}`);
      const small = start.list.filter((p) => p.btnH < 44).map((p) => `${p.chapter}.${p.key} ${p.btnH}px`);
      assert.deepEqual(small, [], `${small.length} part button(s) are under 44px tall: ${small.slice(0, 4).join(', ')}`);

      /**
       * The shared slide-in brings a part in only once its own turn in the group's stagger and the rise itself
       * have run — up to a second or more after the part reaches the window — so a part is polled until it has
       * come in rather than read at one fixed wait. Where it never comes in, this hands back its last reading.
       */
      const comeIn = async (i, ms = 5000) => {
        const until = Date.now() + ms;
        let now = null;
        while (Date.now() < until) {
          now = await page.evaluate((n) => window.__pcc.partAt(n), i);
          if (now && !now.slidePending && now.opacity >= 0.99) return now;
          await page.waitForTimeout(200);
        }
        return now;
      };

      const foldedHere = width <= PHONE_MAX;
      if (foldedHere) {
        const open = start.list.filter((p) => p.expanded !== 'false' || p.hidden !== true || p.shown);
        assert.deepEqual(
          open.map((p) => `${p.chapter}.${p.key} aria-expanded ${p.expanded}, hidden ${p.hidden}`),
          [],
          `${open.length} part(s) stand open at ${label} before any button is pressed, a phone folds all five`,
        );
        const noLead = start.leads
          .map((l, i) => ({ l, want: !!STRANDS[i] && STRANDS[i].counts.why > 0 }))
          .filter(({ l, want }) => (want ? !l.shown || !l.text : l.shown))
          .map(({ l, want }) => `${l.chapter} ${want ? 'keeps no short line while shut' : 'keeps a line it has no reason to cut'}`);
        assert.deepEqual(noLead, [], `${noLead.length} chapter(s) get their one line wrong while shut: ${noLead.slice(0, 3).join(' | ')}`);
        const long = start.leads.filter((l) => l.text.length > 140);
        assert.equal(long.length, 0, `${long.length} folded line(s) run to ${Math.max(0, ...long.map((l) => l.text.length))} characters`);
      } else {
        /*
         * A wide screen keeps every part open, but the slide-in the site shares holds each part back at opacity 0
         * until the reader reaches it — so opacity says nothing about whether the part is open here. Open is read
         * from the button and the body alone, and then each part is brought into the window and read there.
         */
        const shut = start.list.filter((p) => p.expanded !== 'true' || p.hidden !== false || p.display === 'none');
        assert.deepEqual(
          shut.map((p) => `${p.chapter}.${p.key} aria-expanded ${p.expanded}, hidden ${p.hidden}, display ${p.display}`),
          [],
          `${shut.length} part(s) are shut at ${label}, wider than 760px keeps every part open`,
        );
        const lead = start.leads.filter((l) => l.shown);
        assert.deepEqual(lead.map((l) => l.chapter), [], `${lead.length} chapter(s) still show a folded line at ${label}`);

        const bad = [];
        let reached = 0;
        for (let i = 0; i < start.list.length; i += 1) {
          const name = `${start.list[i].chapter}.${start.list[i].key}`;
          const before = bad.length;
          await page.evaluate((n) => {
            const sec = document.querySelectorAll('main#pc .c-sec')[n];
            const r = sec.getBoundingClientRect();
            window.scrollTo(0, Math.max(0, Math.round(r.top + window.scrollY - window.innerHeight * 0.3)));
          }, i);
          const now = await comeIn(i);
          if (!now) {
            bad.push(`${name} is gone from the page`);
            continue;
          }
          if (now.expanded !== 'true') bad.push(`${name} reads aria-expanded "${now.expanded}" once it is in the window`);
          if (now.hidden !== false) bad.push(`${name} body is hidden once it is in the window`);
          if (now.display === 'none') bad.push(`${name} body reads display:none once it is in the window`);
          if (now.slidePending) bad.push(`${name} is still slide-pending once it is in the window (${now.slidePendingWho.join(', ')})`);
          if (now.opacity < 0.99) bad.push(`${name} reaches opacity ${now.opacity} once it is in the window`);
          if (!now.shown || now.bodyH < 1) bad.push(`${name} body shows at ${now.bodyH}px once it is in the window`);
          if (bad.length === before) reached += 1;
        }
        const pageSlide = await page.evaluate(() => window.__pcc.slides());
        assert.deepEqual(
          bad,
          [],
          `${bad.length} part(s) do not come in once they are scrolled to at ${label}: ${bad.slice(0, 4).join(' | ')}`,
        );
        box.value = `${start.list.length} part(s) of ${STRANDS.length} chapters open at ${label} with no button pressed, ${reached} scrolled into the window at opacity 1 and none slide-pending (${pageSlide.total} slide items on the page, ${pageSlide.pending} still held), ${start.leads.length} folded line(s) on the page`;
        return box.value;
      }

      /**
       * The part read where it stands, at every stop that brings its whole body into the window. An item counts as
       * read only at a stop where the whole of it is inside the window, and one that can never be read there fails.
       */
      const readAt = async (i, ys) => {
        const reads = [];
        await comeIn(i);
        for (const y of ys) {
          await page.evaluate((t) => window.scrollTo(0, t), y);
          await page.waitForTimeout(430);
          const now = await page.evaluate((n) => window.__pcc.partAt(n), i);
          if (!now) throw Error(`part ${i} is gone from the page`);
          reads.push(now);
        }
        const items = reads[0].items.map((_, k) => {
          const seen = reads.map((r) => r.items[k]).filter(Boolean);
          const clear = seen.filter((s) => s.onScreen);
          return {
            label: seen[0].label,
            opacity: Math.min(...seen.map((s) => s.opacity)),
            clip: Math.max(...seen.map((s) => s.clip)),
            readable: clear.length > 0,
            covered: (clear.find((s) => s.covered) || {}).covered || '',
          };
        });
        return { last: reads[reads.length - 1], items, stops: reads.length };
      };

      const bad = [];
      let opened = 0;
      let items = 0;
      let stops = 0;
      for (let i = 0; i < start.list.length; i += 1) {
        const btn = page.locator('main#pc .c-sec').nth(i).locator('.c-sec-btn');
        const name = `${start.list[i].chapter}.${start.list[i].key}`;
        await page.evaluate((n) => {
          const b = document.querySelectorAll('main#pc .c-sec')[n].querySelector('.c-sec-btn');
          const r = b.getBoundingClientRect();
          window.scrollTo(0, Math.max(0, Math.round(r.top + window.scrollY - window.innerHeight * 0.3)));
        }, i);
        await page.waitForTimeout(420);
        await btn.click();
        await page.waitForTimeout(520);
        if (i === 0) {
          await btn.click();
          await page.waitForTimeout(420);
          const shut = await page.evaluate(() => window.__pcc.partAt(0));
          if (shut.expanded !== 'false' || shut.hidden !== true || shut.shown) {
            bad.push(`${name} shut again reads aria-expanded ${shut.expanded}, hidden ${shut.hidden}, shown ${shut.shown}`);
          }
          await btn.click();
          await page.waitForTimeout(420);
          const again = await page.evaluate(() => window.__pcc.partAt(0));
          if (again.expanded !== 'true' || again.hidden !== false || !again.shown) {
            bad.push(`${name} opened a second time reads aria-expanded ${again.expanded}, hidden ${again.hidden}, shown ${again.shown}`);
          }
        }
        const after = await page.evaluate((n) => window.__pcc.partAt(n), i);
        if (!after) {
          bad.push(`${name} is gone from the page after its button was pressed`);
          continue;
        }
        if (after.expanded !== 'true') bad.push(`${name} aria-expanded reads "${after.expanded}" once opened`);
        if (after.hidden !== false) bad.push(`${name} body is still hidden once opened`);
        if (!after.resolved) bad.push(`${name} aria-controls "${after.controls || 'nothing'}" finds no body`);
        if (!after.shown || after.bodyH < 1) bad.push(`${name} body shows at ${after.bodyH}px once opened`);

        const usable = height;
        const hi = Math.max(0, after.bodyTop - 12);
        const lo = Math.max(0, after.bodyTop + after.bodyH - usable);
        const from = Math.min(hi, lo);
        const to = Math.max(hi, lo);
        const ys = [];
        for (let y = from; y < to; y += Math.round(usable * 0.7)) ys.push(y);
        ys.push(to);
        const read = await readAt(i, ys);
        const faded = read.items.filter((it) => it.opacity < 0.99);
        const cut = read.items.filter((it) => it.clip > 1);
        const covered = read.items.filter((it) => it.covered);
        const unread = read.items.filter((it) => !it.readable);
        if (faded.length) bad.push(`${name}: ${faded.length} item(s) below opacity 1 (${faded.slice(0, 2).map((f) => `${f.label} ${f.opacity}`).join(', ')})`);
        if (cut.length) bad.push(`${name}: ${cut.length} item(s) cut by their own box (${cut.slice(0, 2).map((f) => f.label).join(', ')})`);
        if (covered.length) bad.push(`${name}: ${covered.length} item(s) covered (${covered.slice(0, 2).map((f) => `${f.label} → ${f.covered}`).join(', ')})`);
        if (unread.length) bad.push(`${name}: ${unread.length} item(s) never read clear of the window (${unread.slice(0, 2).map((f) => f.label).join(', ')})`);
        if (read.last.slidePending) {
          bad.push(`${name}: the part is still slide-pending after its body was read (${read.last.slidePendingWho.join(', ')})`);
        }
        if (read.last.opacity < 0.99) bad.push(`${name}: the part itself reaches opacity ${read.last.opacity}`);
        opened += 1;
        items += read.items.length;
        stops += read.stops;
      }

      const folded = await page.evaluate(() => window.__pcc.parts());
      const pageSlide = await page.evaluate(() => window.__pcc.slides());
      const left = folded.leads.filter((l) => l.shown);
      assert.deepEqual(bad, [], `${bad.length} reading(s) of the parts once opened: ${bad.slice(0, 4).join(' | ')}`);
      assert.equal(left.length, 0, `${left.length} chapter(s) still show their folded line with every part open (${left.map((l) => l.chapter).join(', ')})`);
      box.value = `${opened} part(s) opened by their own buttons at ${label}, ${items} item(s) read at opacity 1, uncut and uncovered over ${stops} stop(s), ${folded.doc}px of page, ${left.length} folded line(s) left, ${pageSlide.total} slide items on the page with ${pageSlide.pending} still held`;
      return box.value;
    });

    /* 3 — the whole page, wheel in steps with waits */
    let pass = null;
    await check(`3 scroll · /playbook-c ${label}`, async (box) => {
      pass = await wheelThrough(page, height);
      box.value = `${pass.steps} wheel steps to ${pass.last ? pass.last.y : 0} of ${pass.last ? pass.last.doc : '?'}px${pass.fallback ? ' (window.scrollTo where the wheel did not move)' : ''}`;
      assert.ok(pass, 'the pass never ran');
      assert.ok(pass.atBottom, `the page never reached its end (at ${pass.last ? pass.last.y : 0} of ${pass.last ? pass.last.doc : 0}px)`);
      assert.ok(pass.steps >= 2, `only ${pass.steps} step(s) to read the page`);
      // the prints are loading="lazy": the walk brings them into view, so read whether they loaded only now
      await page
        .waitForFunction(
          () => {
            const imgs = Array.from(document.querySelectorAll('figure.c-print img'));
            return imgs.length === 2 && imgs.every((i) => i.naturalWidth > 0);
          },
          null,
          { timeout: 10000 },
        )
        .catch(() => {});
      const printW = await page.evaluate(() => Array.from(document.querySelectorAll('figure.c-print img')).map((i) => i.naturalWidth));
      assert.equal(printW.length, 2, `${printW.length} figure.c-print to read after the walk`);
      assert.ok(printW.every((w) => w > 0), `the lazy prints did not load after the walk (${printW.join(', ')}px wide)`);
      box.value += `; ${printW.length} prints loaded after the walk`;
      return box.value;
    });

    /* 4 — nothing sideways, nothing outside, nothing covered or cut */
    await check(`4 fit · /playbook-c ${label}`, async (box) => {
      const f = await page.evaluate(() => window.__pcc.finish());
      const a = f.audit;
      const read = pass ? pass.seen : { out: [], covered: [], clipped: [] };
      const out = [...read.out, ...a.out];
      const covered = [...read.covered, ...a.covered];
      const clipped = [...read.clipped, ...a.clipped];
      box.value = `scrollWidth ${a.doc} of ${a.view}, body ${a.body}; ${a.seen} text element(s) read at rest, ${a.moving} left moving; ${out.length} outside the window (${out.slice(0, 2).join(' | ') || 'none'}), ${covered.length} covered (${covered.slice(0, 2).join(' | ') || 'none'}), ${clipped.length} cut by their own box (${clipped.slice(0, 2).join(' | ') || 'none'})`;
      assert.ok(a.doc <= a.view, `the document is ${a.doc - a.view}px wider than the window`);
      assert.ok(a.body <= a.view, `the body is ${a.body - a.view}px wider than the window`);
      assert.deepEqual(out, [], `${out.length} text element(s) cross the window: ${out.slice(0, 4).join(' | ')}`);
      assert.deepEqual(covered, [], `${covered.length} text element(s) sit under something unrelated or outside what shows them: ${covered.slice(0, 4).join(' | ')}`);
      assert.deepEqual(clipped, [], `${clipped.length} text element(s) are cut off by their own box: ${clipped.slice(0, 4).join(' | ')}`);
      return box.value;
    });

    /* 5 — everything the page printed is legible at the end of the read */
    await check(`5 legible · /playbook-c ${label}`, async (box) => {
      const f = await page.evaluate(() => window.__pcc.finish());
      const low = (list) => list.filter((o) => o < 0.99).length;
      const worst = Math.min(1, ...f.stepOpacity, ...f.cardOpacity);
      box.value = `${f.stepOpacity.length} .c-step and ${f.cardOpacity.length} .c-card, lowest effective opacity ${worst}`;
      assert.ok(f.stepOpacity.length >= 1, 'the page holds no .c-step to read');
      assert.ok(f.cardOpacity.length >= 1, 'the page holds no .c-card to read');
      assert.equal(low(f.stepOpacity), 0, `${low(f.stepOpacity)} step(s) below opacity 1 (lowest ${Math.min(...f.stepOpacity)})`);
      assert.equal(low(f.cardOpacity), 0, `${low(f.cardOpacity)} label card(s) below opacity 1 (lowest ${Math.min(...f.cardOpacity)})`);
      return box.value;
    });

    /* 8 — a case opens and shuts, by pointer and by keyboard */
    await check(`8 toggle · /playbook-c ${label}`, async (box) => {
      const read = () =>
        page.evaluate(() => {
          const b = document.querySelector('main#pc .c-case-btn');
          if (!b) return { missing: true };
          const id = b.getAttribute('aria-controls');
          const body = id ? document.getElementById(id) : null;
          const cs = body ? getComputedStyle(body) : null;
          const r = body ? body.getBoundingClientRect() : null;
          return {
            expanded: b.getAttribute('aria-expanded'),
            controls: id || '',
            exists: !!body,
            hidden: body ? body.hasAttribute('hidden') : null,
            display: cs ? cs.display : 'none',
            opacity: body ? Number(window.__pcc.eff(body).toFixed(2)) : 0,
            h: r ? Math.round(r.height) : 0,
          };
        });
      const openNow = (s) => s.exists && !s.hidden && s.display !== 'none' && s.h > 0 && s.opacity > 0.99;
      const btn = page.locator('main#pc .c-case-btn').first();
      await btn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      const start = await read();
      assert.ok(!start.missing, 'the page holds no case button to open');
      assert.ok(start.exists, `the case button names aria-controls "${start.controls}", which finds nothing`);
      await btn.click();
      await page.waitForTimeout(400);
      const clicked = await read();
      await btn.click();
      await page.waitForTimeout(400);
      const closed = await read();
      await btn.focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const entered = await read();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const afterEnter = await read();
      await page.keyboard.press('Space');
      await page.waitForTimeout(400);
      const spaced = await read();
      await page.keyboard.press('Space');
      await page.waitForTimeout(400);
      const afterSpace = await read();
      const seq = [start, clicked, closed, entered, afterEnter, spaced, afterSpace];
      const honest = seq.filter((s) => openNow(s) !== (s.expanded === 'true')).length;
      box.value = `start ${start.expanded}${openNow(start) ? ' open' : ' shut'} → click ${clicked.expanded}${openNow(clicked) ? ' open' : ' shut'} → click ${closed.expanded}; Enter → ${entered.expanded}; Space → ${spaced.expanded}; body follows aria-expanded on ${seq.length - honest} of ${seq.length} readings (${start.controls})`;
      assert.ok(
        ['true', 'false'].includes(start.expanded),
        `the case button carries aria-expanded "${start.expanded}"`,
      );
      assert.notEqual(clicked.expanded, start.expanded, `a click left aria-expanded at ${clicked.expanded}, it was ${start.expanded}`);
      assert.equal(closed.expanded, start.expanded, `the second click left aria-expanded at ${closed.expanded}, not back at ${start.expanded}`);
      assert.notEqual(entered.expanded, start.expanded, `Enter left aria-expanded at ${entered.expanded}`);
      assert.equal(afterEnter.expanded, start.expanded, `the second Enter left aria-expanded at ${afterEnter.expanded}`);
      assert.notEqual(spaced.expanded, start.expanded, `Space left aria-expanded at ${spaced.expanded}`);
      assert.equal(afterSpace.expanded, start.expanded, `the second Space left aria-expanded at ${afterSpace.expanded}`);
      assert.equal(honest, 0, `${honest} reading(s) show a body that disagrees with aria-expanded`);
      return box.value;
    });

    /* 9 — six seconds of nothing: nothing moves on its own */
    await check(`9 idle · /playbook-c ${label}`, async (box) => {
      await page.evaluate(() => window.__pcc.snapshot());
      await page.waitForTimeout(800);
      const a = await page.evaluate(() => window.__pcc.snapshot());
      await page.waitForTimeout(6000);
      const b = await page.evaluate(() => window.__pcc.snapshot());
      const loop = await page.evaluate(() => window.__pcc.loops());
      let diff = '';
      if (a.parts.join('|') !== b.parts.join('|')) {
        const n = Math.max(a.parts.length, b.parts.length);
        for (let i = 0; i < n; i += 1) {
          if (a.parts[i] !== b.parts[i]) {
            diff = `${a.parts[i] || 'none'} → ${b.parts[i] || 'none'}`;
            break;
          }
        }
      }
      box.value = `${a.moved} transformed element(s) of ${a.els}, ${a.anims} animation(s) on the page, ${loop.running} running, ${loop.endless} endless (${loop.who.join(', ') || 'none'}), scroll held at ${a.y}px${diff ? ', first change: ' + diff.slice(0, 90) : ''}`;
      assert.equal(a.parts.join('|'), b.parts.join('|'), diff ? `a transform changed while nothing happened: ${diff.slice(0, 160)}` : 'a transform changed while nothing happened');
      assert.equal(a.y, b.y, `the page moved itself from ${a.y}px to ${b.y}px`);
      assert.equal(loop.endless, 0, `${loop.endless} endless animation(s) run: ${loop.who.join(', ')}`);
      return box.value;
    });

    /* 10 and 11 — the console is quiet and nothing leaves this server */
    await check(`10 quiet · /playbook-c ${label}`, async (box) => {
      box.value = `${log.errors.length} page errors, ${log.console.length} console errors, ${log.requests.length} failed requests, ${log.status.length} responses >= 400`;
      assert.deepEqual(log.errors, [], `page errors: ${log.errors.join(' | ')}`);
      assert.deepEqual(log.console, [], `console errors: ${log.console.join(' | ')}`);
      assert.deepEqual(log.requests, [], `failed requests: ${log.requests.join(' | ')}`);
      assert.deepEqual(log.status, [], `HTTP >= 400: ${log.status.join(' | ')}`);
      return box.value;
    });
    await check(`11 hosts · /playbook-c ${label}`, async (box) => {
      const away = [...log.hosts].filter((h) => h !== HOME);
      box.value = `hosts ${[...log.hosts].join(', ') || 'none'}`;
      assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')} (of ${[...log.hosts].join(', ')})`);
      return box.value;
    });

    /* the pictures, last: the page has been read, opened and shut by now */
    await check(`shot · /playbook-c ${label}`, async (box) => {
      const names = [];
      names.push(await fullShot(page, `pc-${label}-full`));
      if (width === 360 || width === 1440) names.push(...(await chapterShots(page, `pc-${label}`)));
      box.value = names.join(', ');
      assert.ok(names.length >= 1, 'no picture came out of this size');
      return box.value;
    });

    await page.close();
  }

  /* 12 — what the page is before any script runs */
  await check('12 delivered · scripts off: the pilot bar, the noscript link and the footer', async (box) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(base + '/playbook-c');
    const m = await page.evaluate(() => ({
      pilot: !!document.querySelector('.pilot-bar'),
      pilotText: (document.querySelector('.pilot-bar') || {}).textContent || '',
      noscript: Array.from(document.querySelectorAll('noscript a')).map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim() })),
      noscriptShown: Array.from(document.querySelectorAll('noscript a')).filter((a) => a.getBoundingClientRect().height > 0).length,
      main: document.getElementById('pc') ? document.getElementById('pc').children.length : -1,
      foot: Array.from(document.querySelectorAll('.c-foot a')).map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim() })),
    }));
    const want = [['/playbook-a', 'Version A'], ['/playbook-b', 'Version B'], ['/versions', 'All versions'], ['/', 'pilot']];
    const missing = want.filter(([href, text]) => !m.foot.some((f) => f.href === href && f.text.toLowerCase().includes(text.toLowerCase())));
    box.value = `pilot bar ${m.pilot ? 'there' : 'missing'}, main#pc ${m.main} child(ren) with scripts off, noscript ${m.noscript.map((n) => `${n.href} "${n.text}"`).join(', ') || 'none'} (${m.noscriptShown} shown), footer ${m.foot.map((f) => f.href).join(', ')}`;
    assert.ok(m.pilot, 'the pilot bar is not in the document');
    assert.match(m.pilotText, /Pilot demo/i, 'the pilot bar does not say it is a pilot demo');
    assert.ok(m.noscript.length >= 1, 'the page carries no noscript link');
    assert.ok(m.noscript.some((n) => n.href === '/playbook'), `the noscript link goes to ${m.noscript.map((n) => n.href).join(', ')}, not /playbook`);
    assert.equal(m.noscriptShown, m.noscript.length, 'the noscript link is there but does not show with scripts off');
    assert.deepEqual(missing, [], `the footer is missing ${missing.map(([h, t]) => `${t} → ${h}`).join(', ')}`);
    await ctx.close();
    return box.value;
  });

  /* 13 — with reduced motion the book is simply finished, at a desk and on a phone */
  for (const [label, width, height] of [
    ['1440x900', 1440, 900],
    ['360x740', 360, 740],
  ]) {
    await check(`13 still · /playbook-c ${label} with reduced motion`, async (box) => {
      const { page, log } = await open(browser, width, height, { reducedMotion: 'reduce' });
      try {
        const b = await page.evaluate(() => window.__pcc.settled());
        const shutBodies = b.bodies.filter((x) => !x.shown || x.hidden || x.display === 'none' || x.h <= 0).length;
        const fadedParas = b.paras.filter((p) => !p.shown || p.opacity < 0.99).map((p) => p.label);
        const cutParas = b.paras.filter((p) => p.shown && p.clip > 1).map((p) => p.label);
        const shutParts = b.secs.filter((p) => p.expanded !== 'true' || p.hidden !== false || !p.shown || p.opacity < 0.99 || p.h <= 0);
        const shutCases = b.expanded.split(',').filter((c) => c !== 'true').length;
        const leadsShown = b.leads.filter((l) => l.shown);
        const wantPartCount = STRANDS.reduce((n, d) => n + d.keys.length, 0);
        box.value = `html class "${b.htmlClass}", ${b.secs.length} parts of a chapter (${shutParts.length} shut, ${wantPartCount} expected), ${b.bodies.length} case bodies (${shutBodies} shut), ${b.paras.length} paragraphs (${fadedParas.length} faded, ${cutParas.length} cut), ${shutCases} case button(s) not expanded, ${leadsShown.length} folded line(s) shown, ${Object.keys(b.bare.left).length} piece/form/garment element(s) left, ${b.loops.running} running animation(s), scrollWidth ${b.doc} of ${b.view}`;
        box.value = `${box.value}; ${await fullShot(page, `pc-still-${label}`)}`;
        assert.match(b.htmlClass, /(^|\s)still(\s|$)/, `<html class="${b.htmlClass}"> does not say still`);
        assert.ok(!/motion/.test(b.htmlClass), `<html class="${b.htmlClass}"> runs motion as well`);
        assert.equal(shutBodies, 0, `${shutBodies} case body(s) are shut with reduced motion`);
        assert.deepEqual(fadedParas, [], `${fadedParas.length} paragraph(s) are hidden by an opacity: ${fadedParas.slice(0, 4).join(' | ')}`);
        assert.deepEqual(cutParas, [], `${cutParas.length} paragraph(s) are cut by their own box: ${cutParas.slice(0, 4).join(' | ')}`);
        assert.deepEqual(b.secs.map((p) => p.key), STRANDS.flatMap((d) => d.keys), `the still page cuts ${b.secs.map((p) => p.key).join(',')} where the data cuts ${STRANDS.flatMap((d) => d.keys).join(',')}`);
        assert.deepEqual(
          shutParts.map((p) => `${p.key} aria-expanded ${p.expanded}, hidden ${p.hidden}, shown ${p.shown}, opacity ${p.opacity}, ${p.h}px`),
          [],
          `${shutParts.length} part(s) of a chapter are shut or faded with reduced motion`,
        );
        assert.deepEqual(b.secs.filter((p) => !p.resolved).map((p) => p.key), [], 'a part of a chapter points aria-controls at no body with reduced motion');
        assert.deepEqual(b.secs.filter((p) => p.text < 40).map((p) => `${p.key} ${p.text}`), [], 'a part of a chapter holds no report text with reduced motion');
        assert.equal(shutCases, 0, `${shutCases} case button(s) are not expanded with reduced motion`);
        assert.deepEqual(leadsShown.map((l) => l.text.slice(0, 40)), [], `${leadsShown.length} folded line(s) show with reduced motion, where every part stands open`);
        assert.deepEqual(Object.keys(b.bare.left), [], `the still page still carries what the drawings were built from: ${JSON.stringify(b.bare.left)}`);
        assert.equal(b.bare.cutLabelN, 0, `the still page still prints a piece label ("${b.bare.cutLabel.join('", "')}", want none)`);
        assert.equal(b.bare.said.length, 0, `the still page still says "${b.bare.said.join('", "')}", the words of the parts that went`);
        assert.equal(b.loops.running, 0, `${b.loops.running} animation(s) still run with reduced motion`);
        assert.ok(b.doc <= b.view, `the document is ${b.doc - b.view}px wider than the window`);
        assert.deepEqual(log.errors, [], `page errors: ${log.errors.join(' | ')}`);
        assert.deepEqual(log.console, [], `console errors: ${log.console.join(' | ')}`);
        assert.deepEqual(log.requests, [], `failed requests: ${log.requests.join(' | ')}`);
        const away = [...log.hosts].filter((h) => h !== HOME);
        assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')}`);
        assert.deepEqual(log.status, [], `HTTP >= 400: ${log.status.join(' | ')}`);
      } finally {
        await page.close();
      }
      return box.value;
    });
  }

  /* 14 — how short a folded phone page is, and that the whole report is still in it */
  await check('14 height · /playbook-c 375x812 with every part shut', async (box) => {
    const { page, log } = await open(browser, 375, 812);
    try {
      const m = await page.evaluate(() => {
        const main = document.getElementById('pc');
        const parts = Array.from(document.querySelectorAll('main#pc .c-sec'));
        const cases = Array.from(document.querySelectorAll('main#pc .c-case'));
        return {
          doc: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
          wide: document.documentElement.scrollWidth,
          view: window.innerWidth,
          htmlClass: document.documentElement.className,
          chapters: document.querySelectorAll('main#pc .c-chapter').length,
          parts: parts.length,
          shut: parts.filter((p) => {
            const b = p.querySelector('.c-sec-btn');
            const body = p.querySelector('.c-sec-body');
            return !!b && b.getAttribute('aria-expanded') === 'false' && !!body && body.hasAttribute('hidden');
          }).length,
          cases: cases.length,
          shutCases: cases.filter((c) => {
            const b = c.querySelector('.c-case-btn');
            return !!b && b.getAttribute('aria-expanded') === 'false';
          }).length,
          leads: Array.from(document.querySelectorAll('main#pc .c-lead')).filter((l) => l.getBoundingClientRect().height > 0).length,
          text: main ? main.textContent.replace(/\s+/g, ' ').trim() : '',
        };
      });
      const wantParts = STRANDS.reduce((n, d) => n + d.keys.length, 0);
      const wantLeads = STRANDS.filter((d) => d.counts.why > 0).length;
      const missing = REPORT_WORDS.filter((w) => !m.text.includes(w));
      box.value = `${m.doc}px tall at ${m.view}x812 with ${m.shut} of ${m.parts} parts shut and ${m.shutCases} of ${m.cases} cases shut, ${m.leads} folded line(s) shown, ${m.text.length} characters in main#pc, ${missing.length} of ${REPORT_WORDS.length} report string(s) missing, scrollWidth ${m.wide}`;
      box.value = `${box.value}; ${await fullShot(page, 'pc-375x812-folded')}`;
      assert.match(m.htmlClass, /(^|\s)motion(\s|$)/, `<html class="${m.htmlClass}"> is not on the motion side at 375x812`);
      assert.equal(m.parts, wantParts, `${m.parts} part(s) on a 375px page, the data cuts ${wantParts}`);
      assert.equal(m.shut, m.parts, `${m.parts - m.shut} part(s) stand open at 375x812, a phone folds all five`);
      assert.equal(m.shutCases, m.cases, `${m.cases - m.shutCases} case(s) stand open at 375x812`);
      assert.equal(m.leads, wantLeads, `${m.leads} folded line(s) shown where ${wantLeads} chapter(s) have a reason to cut one`);
      assert.ok(m.doc <= 15000, `the folded page is ${m.doc}px tall at 375x812, at most 15000px`);
      assert.ok(m.wide <= m.view, `the document is ${m.wide - m.view}px wider than a 375px window`);
      assert.deepEqual(
        missing.slice(0, 3),
        [],
        `${missing.length} of ${REPORT_WORDS.length} report string(s) are not in the document while every part is shut: ${missing.slice(0, 2).map((w) => `"${w.slice(0, 40)}…"`).join(' | ')}`,
      );
      assert.deepEqual(log.errors, [], `page errors: ${log.errors.join(' | ')}`);
      assert.deepEqual(log.console, [], `console errors: ${log.console.join(' | ')}`);
      assert.deepEqual(log.requests, [], `failed requests: ${log.requests.join(' | ')}`);
      assert.deepEqual(log.status, [], `HTTP >= 400: ${log.status.join(' | ')}`);
      const away = [...log.hosts].filter((h) => h !== HOME);
      assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')}`);
    } finally {
      await page.close();
    }
    return box.value;
  });

  /* 15 and 16 — at a phone and at a desk: the drawings are off the page, and each chapter opens on its label and title */
  for (const [label, width, height] of [
    ['375x812', 375, 812],
    ['1280x900', 1280, 900],
  ]) {
    const { page, log } = await open(browser, width, height);
    try {
      /* 15 — nothing of the pieces, the form, the garment or their flight is left on the page */
      await check(`15 bare · /playbook-c ${label}`, async (box) => {
        const b = await page.evaluate(() => window.__pcc.bare());
        const left = Object.entries(b.left).map(([k, n]) => `${k} ×${n}`).join(', ');
        box.value = `${Object.keys(b.left).length} of ${b.selectors} removed-part selector(s) still match (${left || 'none'}), ${b.cutLabelN} "CUT n" label(s) ("${b.cutLabel.join('", "')}"), piece count(s) "${b.counted.join('", "') || 'none'}", ${b.said.length} word(s) of the parts said (${b.said.map((w) => `"${w}"`).join(', ') || 'none'}), ${b.garmentN} heading(s) or label(s) of ${b.garmentWords} "garment" word(s) on the page (${b.garmentLabels.join(', ') || 'none'}), ${b.svg} svg(s) in main#pc, gsap ${b.libs.gsap} ScrollTrigger ${b.libs.st} DrawSVG ${b.libs.draw} MotionPath ${b.libs.path}`;
        box.value = `${box.value}; ${await fullShot(page, `pc-bare-${label}`)}`;
        assert.deepEqual(Object.keys(b.left), [], `the page still carries what the pieces, the form, the garment and their flight were built from: ${left}`);
        assert.equal(b.cutLabelN, 0, `the page still prints the piece label "${b.cutLabel.join('", "')}", want no "CUT n" anywhere on it`);
        assert.deepEqual(b.counted, [], `the page still counts the pieces: "${b.counted.join('", "')}"`);
        assert.deepEqual(b.said, [], `the page still says ${b.said.map((w) => `"${w}"`).join(', ')}, words only the removed parts ever printed`);
        assert.deepEqual(b.garmentLabels, [], `${b.garmentN} of the page's own headings, kickers, labels or buttons still say "garment" (${b.garmentLabels.join(', ')}); the word belongs to the report's own prose, which the data brings and check 14 demands, not to the page's furniture`);
        assert.deepEqual(log.errors, [], `page errors: ${log.errors.join(' | ')}`);
        assert.deepEqual(log.console, [], `console errors: ${log.console.join(' | ')}`);
        assert.deepEqual(log.requests, [], `failed requests: ${log.requests.join(' | ')}`);
        assert.deepEqual(log.status, [], `HTTP >= 400: ${log.status.join(' | ')}`);
        const away = [...log.hosts].filter((h) => h !== HOME);
        assert.deepEqual(away, [], `requests left the pilot: ${away.join(', ')}`);
        return box.value;
      });

      /* 16 — with the drawing gone the head opens on the label and the title, at one spacing in every chapter */
      await check(`16 head · /playbook-c ${label}`, async (box) => {
        /** The head read where the page stands, polled until the slide has let all of it in. */
        const readHead = async (i) => {
          const until = Date.now() + 5000;
          let now = null;
          while (Date.now() < until) {
            now = await page.evaluate((n) => window.__pcc.headAt(n), i);
            if (now && !now.pending && now.labelOpacity >= 0.99 && now.titleOpacity >= 0.99) break;
            await page.waitForTimeout(200);
          }
          await page.waitForTimeout(220);
          return page.evaluate((n) => window.__pcc.headAt(n), i);
        };
        const rows = [];
        for (let i = 0; i < STRANDS.length; i += 1) {
          await page.evaluate(([n, h]) => {
            const ch = document.querySelectorAll('main#pc .c-chapter')[n];
            if (ch) window.scrollTo(0, Math.max(0, Math.round(ch.getBoundingClientRect().top + window.scrollY - h * 0.18)));
          }, [i, height]);
          // the head rides in with the shared slide, so it is polled where it stands until it has come in
          const at = await readHead(i);
          /*
           * js/slide.js lets an item in only once its top passes 88% of the window, and the stop above puts the
           * chapter top at 18% of it — so a tall title can leave the last line of the head under that line with the
           * slide right to be waiting there. Each line still held is brought up into the window and polled again;
           * no slide-pending is required until every one of them has had its turn in front of the reader. The two
           * distances are read at the 18% stop above, before any of this scrolling, so they say what they said.
           */
          let rest = at;
          for (let n = 0; n < 6 && rest && rest.pending; n += 1) {
            const lowest = Math.max(...rest.pendingTops);
            await page.evaluate((t) => window.scrollTo(0, Math.max(0, Math.round(t - window.innerHeight * 0.3))), lowest);
            const came = await readHead(i);
            if (!came || came.pending >= rest.pending) {
              rest = came || rest;
              break;
            }
            rest = came;
          }
          rows.push({ d: STRANDS[i], at, rest });
        }
        const bad = [];
        rows.forEach(({ d, at, rest }) => {
          if (!at) return bad.push(`${d.id} has no .c-chapter on the page`);
          if (!at.present) return bad.push(`${d.id} has no .c-chapter-head to open it`);
          if (!at.opensWithHead) bad.push(`${d.id} opens with "${at.before}" before its .c-chapter-head (${at.kids || 'no head'})`);
          if (!at.firstIsLabel) bad.push(`${d.id} puts "${at.first}" first in its head, want the strand's label .c-kicker there (${at.kids})`);
          if (!at.secondIsTitle) bad.push(`${d.id} puts no title .c-h under its label (${at.kids})`);
          if (!words(at.labelText)) bad.push(`${d.id} has no words in its chapter label`);
          if (!words(at.titleText)) bad.push(`${d.id} has no words in its chapter title`);
          if (!at.labelShown || at.labelOpacity < 0.99) bad.push(`${d.id} keeps its label "${at.labelText}" at opacity ${at.labelOpacity}`);
          if (!at.titleShown || at.titleOpacity < 0.99) bad.push(`${d.id} keeps its title "${at.titleText}" at opacity ${at.titleOpacity}`);
          if (rest.pending) bad.push(`${d.id} is still held by the slide in ${rest.pending} place(s) of its head after each was brought into the window (${rest.pendingWho.join(', ')})`);
        });
        const gaps = (key) => rows.map((r) => (r.at ? r.at[key] : null)).filter((v) => Number.isFinite(v));
        const spread = (a) => (a.length ? Math.round((Math.max(...a) - Math.min(...a)) * 10) / 10 : 0);
        const labelGaps = gaps('labelGap');
        const titleGaps = gaps('titleGap');
        const brought = rows.reduce((n, r) => n + (r.at ? r.at.pending : 0), 0);
        box.value = `${rows.length} chapter(s) read at ${label}, every one opening ${rows.every((r) => r.at && r.at.firstIsLabel && r.at.secondIsTitle) ? 'on its label and its title' : 'otherwise'} · the label ${labelGaps.join('px, ')}px and the title ${titleGaps.join('px, ')}px under the top of its chapter, ${spread(labelGaps)}px and ${spread(titleGaps)}px apart · ${brought} head line(s) stood under the 88% line js/slide.js releases at and were brought into the window, ${rows.reduce((n, r) => n + (r.rest ? r.rest.pending : 0), 0)} left held`;
        assert.deepEqual(bad, [], `${bad.length} chapter(s) do not open on their label and title: ${bad.slice(0, 4).join(' | ')}`);
        assert.equal(labelGaps.length, STRANDS.length, `${labelGaps.length} of ${STRANDS.length} chapters let its label be measured`);
        assert.equal(titleGaps.length, STRANDS.length, `${titleGaps.length} of ${STRANDS.length} chapters let its title be measured`);
        assert.ok(spread(labelGaps) <= 1, `the label sits ${labelGaps.join('px, ')}px under the top of its chapter, ${spread(labelGaps)}px apart: every chapter must open its label at the same spacing`);
        assert.ok(spread(titleGaps) <= 1, `the title sits ${titleGaps.join('px, ')}px under the top of its chapter, ${spread(titleGaps)}px apart: every chapter must open its title at the same spacing`);
        return box.value;
      });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(resolve(OUT, 'report.txt'), `${lines.join('\n')}\n${failed ? `PLAYBOOK C CHECK FAIL (${failed})` : 'PLAYBOOK C CHECK PASS'}\n`);
}
console.log(failed ? `PLAYBOOK C CHECK FAIL (${failed})` : 'PLAYBOOK C CHECK PASS');
process.exitCode = failed ? 1 : 0;
