/**
 * Version B of the playbook (/playbook), Change CF-C072: the physical workbench.
 *
 * This module owns the page's wiring. It puts the motion/still class on <html>, loads the report and the
 * photos, and hands them to ./render.js, which draws the whole page. The report is drawn complete and
 * open — every section of every chapter, every case — so the still version is the whole report and
 * printing only has to be told so. When motion is on, this module shuts the cases and, on a phone, the
 * five sections of each chapter, then brings in the two motion pieces, ./stations.js and ./drag.js, each
 * behind its own .catch, so one being absent or throwing leaves the drawn page standing and switches
 * <html> back to still. render.js and ./content.js are the page's own contract and are imported directly.
 *
 * The page scrolls natively and nothing on it is pinned: there is no smooth scroller and no fade tied to
 * the scroll position. The words come in with the site's shared slide-in (js/slide.js), which this module
 * arms once, after render.js has drawn them: each element waits for its own top to pass 88% of the window
 * and comes in once, never replayed. Everything else that moves is CSS and has no physics behind it: a
 * stage's tools fall by one keyframe the moment the stage is reached (./stations.js), and the tools on the
 * table follow a pointer and glide back to their own place when it lets go (./drag.js). Where a tool ends
 * is the place the sheet laid it out in, at every width, so nothing here computes a resting position and
 * the buttons — which open and shut the report in place and ask ScrollTrigger to measure the page again —
 * are the last of it.
 *
 * No word of the report is written here: it all comes from data/playbook.json. If that fetch fails the
 * page says so and points at the public report.
 */

import { motionOff } from '../motion.js';
import { initSlide } from '../slide.js';
import { render } from './render.js';
import { CARDS, QUESTIONS, OBJECTS } from './content.js';

const htmlEl = document.documentElement;
const root = document.getElementById('pb');

const DATA = new URL('../../data/playbook.json', import.meta.url);
const PHOTOS = new URL('../../data/playbook-photos.json', import.meta.url);

/* Below this width a chapter keeps only its title, its objects and its one line, and the five sections of
   the report sit behind buttons. The sheet cuts the page at the same mark. */
const PHONE = 760;

const loadJSON = async (url) => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${url.href} (${res.status})`);
  return res.json();
};

const setMode = (on) => {
  htmlEl.classList.remove('motion', 'still');
  htmlEl.classList.add(on ? 'motion' : 'still');
};

const onPhone = () => (window.innerWidth || document.documentElement.clientWidth || 0) < PHONE;

/** Open or shut one kind of panel in place: the words stay in the DOM either way. */
const panel = (buttons, open) => {
  for (const button of buttons) {
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    const body = document.getElementById(button.getAttribute('aria-controls') || '');
    if (body) body.hidden = !open;
  }
};

const sections = () => Array.from(root.querySelectorAll('.b-sec[aria-controls]'));
const cases = () => Array.from(root.querySelectorAll('button.b-tag[aria-controls]'));

/** Every case body shown and every report section open — the state printing needs and the still version keeps. */
const openAll = () => {
  panel(sections(), true);
  panel(cases(), true);
};

/** The same shut: the starting state of the motion version on a phone, before the stations drop in. */
const closeAll = () => {
  panel(cases(), false);
  if (onPhone()) panel(sections(), false);
};

const refreshTriggers = () => window.ScrollTrigger?.refresh?.();

let refreshTimer = 0;
const scheduleRefresh = () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshTriggers, 150);
};

/** Measure once the photos have loaded and the fonts have settled, so the pieces are measured at the
 *  heights the page really gives them. */
const whenSettled = async () => {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        img.complete ||
        new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        }),
    ),
  );
  try {
    await document.fonts?.ready;
  } catch {
    /* the Fonts API is unavailable: measure without waiting for it */
  }
  refreshTriggers();
};

/** A phone turned into a wider window keeps its chapters open, and the other way about: the sections take
 *  the state their width asks for, and nothing else on the page is touched. */
let onResizeTimer = 0;
const watchWidth = () => {
  let was = onPhone();
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(onResizeTimer);
      onResizeTimer = setTimeout(() => {
        const now = onPhone();
        if (now === was) return;
        was = now;
        panel(sections(), !now);
        scheduleRefresh();
      }, 160);
    },
    { passive: true },
  );
};

const main = async () => {
  if (!root) return;

  const motionOn = !motionOff();
  setMode(motionOn);

  let data;
  let photos;
  try {
    [data, photos] = await Promise.all([loadJSON(DATA), loadJSON(PHOTOS)]);
  } catch {
    setMode(false);
    root.innerHTML =
      '<p class="b-fail">The playbook data could not be loaded. The report reads whole at ' +
      '<a href="https://craft-it4sd.eu/wp-content/uploads/2026/08/D4.4_Playbook-02-CCSI-for-sustainability-updated-for-replication.pdf">the playbook report (PDF)</a>.</p>';
    return;
  }

  render(root, data, photos, { CARDS, QUESTIONS, OBJECTS, line: motionOn });

  // The slide-in reads the DOM render.js has just drawn, so it is armed here: once, before anything folds the page away.
  initSlide();

  root.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.b-tag, .b-sec')) scheduleRefresh();
  });
  window.addEventListener('beforeprint', openAll);

  if (!motionOn) {
    whenSettled();
    return;
  }

  /* Only the motion version folds a chapter away, so only it watches the width: the still page keeps
     every section open at every size. */
  watchWidth();
  closeAll();

  const [dropMod, dragMod] = await Promise.all([
    import('./stations.js').catch(() => null),
    import('./drag.js').catch(() => null),
  ]);

  try {
    dropMod?.armFalls?.(root);
    dragMod?.armDrag?.(root.querySelector('.b-table-stage'));
  } catch {
    /* The motion did not arm: the page goes back to still, every tool standing in its own place. */
    setMode(false);
    openAll();
  }

  whenSettled();
};

main().catch(() => {
  setMode(false);
  if (root && !root.children.length) {
    root.innerHTML =
      '<p class="b-fail">This page could not be drawn. The report reads whole at ' +
      '<a href="https://craft-it4sd.eu/wp-content/uploads/2026/08/D4.4_Playbook-02-CCSI-for-sustainability-updated-for-replication.pdf">the playbook report (PDF)</a>.</p>';
  }
});