import { videoEdition, visitKey } from './journey/edition.js';
/**
 * Page entry point: load the question bank, media manifest and resources,
 * then drive the intro, the one-question stage, the results and the report.
 *
 * All routing and scoring lives in pathfinder.js; this file only wires the
 * state to the stage, panel, rail and report modules.
 */

import {
  createJourney,
  getSituation,
  answer,
  undo,
  replay,
  optionIds,
  isComplete,
} from './pathfinder.js';
import { loadManifest } from './media.js';
import { injectShapeSprite, shapeEl } from './shapes.js';
import { drift, motionMode, motionOff, setMotionMode, storedMotionChoice } from './motion.js';
import { applyEmbed, postHeight, watchHeight } from './embed.js';
import { Panel, kickerText, captionText } from './journey/panel.js';
import { Stage } from './journey/stage.js';
import { Story } from './journey/story.js';
import { Rail, LABELS } from './journey/rail.js';
import { createHand } from './journey/hand.js';
import { installStickers } from './journey/stickers.js';
import { showReport, forgetSize } from './journey/report.js';
import { forgetShare } from './journey/share.js';
import { normaliseConfig } from './responses.js';
import { setActive, resumableIds } from './journey/visit.js';
import { setStockPhotos } from './resource-card.js';
import { installCursors } from './cursors.js';

if (videoEdition) {
  document.title = 'CRAFT-IT4SD · Video self-assessment';
  const bar = document.querySelector('.pilot-bar');
  bar.innerHTML = '<strong>Video pilot</strong><a href="/self-assessment-tool">Original assessment</a><a href="/videos">Films</a>';
} else {
  // The animated edition is the same questionnaire over the keyframes, so the top bar offers the switch both ways.
  document.querySelector('.pilot-bar')?.insertAdjacentHTML(
    'beforeend',
    '<a href="/self-assessment-video">Animated edition</a>',
  );
}
installCursors(); // the pointer glove, before anything else is drawn

const STORAGE_KEY = visitKey('craftit.journey.v1');
const $ = (selector) => document.querySelector(selector);

/** window.sessionStorage and window.localStorage can throw on access when storage is blocked. */
function storage(name) {
  try {
    return window[name];
  } catch {
    return null;
  }
}

// #begin is on screen long before this module, its imports and the data have loaded, but its onclick is only
// wired in init(). An inline script right after the button in index.html records a tap from the moment the
// button exists (window.__craftitBeginTap) and marks it aria-busy; init() replays it once ready, so it is never
// lost. Further taps while waiting are ignored, not queued. This listener only covers a page without that script.
const beginButton = $('#begin');
beginButton.addEventListener('click', () => {
  if (window.__craftitBeginWired || window.__craftitBeginTap) return;
  window.__craftitBeginTap = true;
  beginButton.setAttribute('aria-busy', 'true');
});

// The same early treatment for the header's Reduce motion control: it is on screen with the intro, wired here rather
// than in init(), and it switches the page without a reload. A reveal that is halfway through lands where it was
// going: every reveal animates backwards from styles that are already the final state, so cancelling the animation
// shows the finished screen at once, and nothing on screen restarts.
const motionButton = $('#motion-toggle');
if (motionButton) {
  const paint = () => motionButton.setAttribute('aria-pressed', motionMode() === 'reduce' ? 'true' : 'false');
  paint();
  motionButton.addEventListener('click', () => {
    setMotionMode(motionMode() === 'reduce' ? 'full' : 'reduce');
    paint();
    if (!motionOff()) return;
    document.getAnimations().forEach((animation) => animation.cancel());
    document.querySelectorAll('video').forEach((video) => video.pause());
  });
}

function deskShortLabel(bank, state) {
  const firstAnswer = state.history[0];
  if (!firstAnswer) return 'Your view';

  const seat = bank.scenarios.find((scenario) => scenario.id === bank.seat);
  const option = seat?.options.find((item) => item.id === firstAnswer.optionId);
  const desk = option ? bank.desks[option.desk] : null;
  return desk ? desk.label.split(':')[0] : 'Your view';
}

function kickerFor(bank, state, situation, strand, index) {
  if (!strand) {
    return situation.id === 'seat' ? 'Your seat' : 'Your network';
  }
  const context = situation.kind === 'followup' ? 'A closer look' : deskShortLabel(bank, state);
  return kickerText(LABELS[index], context);
}

function captionFor(strand, index, situationId) {
  // The seat is the visitor's place; the scope is how far their own circle of people reaches.
  if (!strand) return situationId === 'scope' ? 'Choose how far your network reaches.' : 'Choose your seat.';
  // The space belongs to the count, so the count and the stop name do not run together in copied text; the phone
  // rule in style.css takes its width back off the margin, so nothing moves.
  return captionText(index, LABELS[index]);
}

async function loadData() {
  const names = ['journey', 'strands', 'resources'];
  const requests = names.map((name) =>
    fetch(`data/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${name}`);
      return response.json();
    }),
  );
  // Collection is off unless this file says otherwise; a missing or broken file means off.
  const collectionRequest = fetch('data/collection.json')
    .then((response) => (response.ok ? response.json() : null))
    .then(normaliseConfig)
    .catch(() => normaliseConfig(null));
  // Pictures of the resources, local copies named by data/resource-images.json. Optional: without them a card takes a
  // stock photo of its strand (data/stock-images.json, also optional), and without that the themed card (no photo).
  const imagesRequest = fetch('data/resource-images.json')
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}));
  const stockRequest = fetch('data/stock-images.json')
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}))
    .then(setStockPhotos);
  // Estimates for the AU statements a route does not ask. Optional: without them those statements stay "not asked".
  const estimatesRequest = fetch('data/au-estimates.json')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  // Vectors for nearest-neighbour resources in the report. Optional: without them the report keeps the classic order.
  const vectorsRequest = fetch('data/resource-vectors.json')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  // The optional company-size step of the report: the size model and the resources' size labels. Either missing
  // means no size step and an unchanged ranking.
  const sizeModelRequest = fetch('data/size-model.json')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  const resourceSizesRequest = fetch('data/resource-sizes.json')
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  // The picture story: where the camera goes and what is marked on each photograph. Optional: without it the
  // stage shows its photographs as they are, with no camera and no marks.
  // The animated edition shows one keyframe per stop, so a camera move or a callout written for the photographs of a
  // stop would point at pixels that are not there. It never fetches the story.
  const storyRequest = videoEdition
    ? Promise.resolve(null)
    : fetch('data/story.json')
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
  const [bank, strands, resources, manifest, collectionConfig, images, estimates, vectors, , sizeModel, resourceSizes, storyData] =
    await Promise.all([
      ...requests,
      loadManifest(),
      collectionRequest,
      imagesRequest,
      estimatesRequest,
      vectorsRequest,
      stockRequest,
      sizeModelRequest,
      resourceSizesRequest,
      storyRequest,
    ]);
  return { bank, strands, resources, manifest, collectionConfig, images, estimates, vectors, sizeModel, resourceSizes, storyData };
}

function installReducedMotionListener() {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', (event) => {
    // The stored choice is the source of truth: the device only speaks while nobody has chosen, and a device change
    // must not put a choice in storage that the person never made.
    if (storedMotionChoice()) return;
    document.documentElement.setAttribute('data-motion', event.matches ? 'reduce' : 'full');
    if (!event.matches) return;
    document.getAnimations().forEach((animation) => animation.cancel());
    document.querySelectorAll('video').forEach((video) => video.pause());
  });
}

async function init() {
  const {
    bank,
    strands,
    resources,
    manifest,
    collectionConfig,
    images,
    estimates,
    vectors,
    sizeModel,
    resourceSizes,
    storyData,
  } = await loadData();

  applyEmbed();
  injectShapeSprite();
  installReducedMotionListener();

  // The only network use beyond loading data is the optional share button, and only when enabled.
  const collection = { config: collectionConfig, fetchFn: (...args) => fetch(...args) };
  if (collectionConfig.enabled) {
    $('#intro-foot').textContent =
      'A self-assessment for craft and fashion ecosystems that want to take up the CRAFT-IT4SD approach. Answer 14 to 16 short questions and you get a score for six areas, what to build on and what to explore next, and project resources matched to your answers. Use the report to start a conversation with your partners and to plan your next steps. Your answers stay in your browser unless you choose to share them.';
  }

  const root = $('#journey');
  const stageEl = $('.jr-stage');
  const StageType = videoEdition ? (await import('./journey/film-stage.js')).FilmStage : Stage;
  const stage = new StageType(
    $('#stage-media'),
    manifest,
    strands.map((strand) => strand.id),
  );
  const intro = $('#intro');
  const resultEl = $('#results');
  const reportEl = $('#report');
  const screens = [intro, $('#panel'), resultEl, reportEl];
  let lastScreen = null;

  // The hand that holds the current stop's shape is the cursor over the whole stage.
  const hand = createHand(stageEl);
  const stickers = installStickers({ stage: stageEl, root, hand });

  let state = createJourney(bank);
  let started = false;
  let changing = false;
  let remembered = {};

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(optionIds(state)));
    } catch {
      /* storage may be disabled; the journey still works in memory */
    }
  };

  // A question on its way out leaves the page at the moment it is answered, not when its fade ends: the panel keeps it
  // in view through the sticker carry and the fade, and nobody should be left reading a question that is already done.
  const retireOutgoing = () => {
    const leaving = $('#panel').firstElementChild;
    if (!leaving) return;
    leaving.toggleAttribute('inert', true);
    leaving.setAttribute('aria-hidden', 'true');
  };

  const panel = new Panel($('#panel'), {
    hand,
    onAnswer: async (id) => {
      if (changing) return;
      changing = true;
      remembered[state.current] = id;
      state = answer(bank, state, id);
      save();
      retireOutgoing();
      await panel.hide();
      render();
      changing = false;
    },
    onBack: async () => {
      if (changing) return;
      changing = true;
      retireOutgoing();
      if (!state.history.length) {
        started = false;
        setActive(storage('sessionStorage'), false);
        // Returning to the intro: the question is already done, so the panel is emptied here rather than left to
        // fade out an empty stage before the intro can take its place.
        $('#panel').replaceChildren();
        render();
      } else {
        state = undo(bank, state);
        save();
        await panel.hide();
        render();
      }
      changing = false;
    },
  });

  const rail = new Rail($('#rail'), strands, (id) => {
    if (changing) return;
    const index = state.history.findIndex((entry) => entry.strand === id);
    if (index < 0) return;
    state = replay(bank, optionIds(state).slice(0, index));
    save();
    render();
  });

  // The camera and the marks on the photograph. It reads the journey state and never writes it.
  const story = new Story({
    root,
    stage: $('#journey .jr-stage'),
    media: $('#stage-media'),
    caption: $('#stage-caption'),
    bank,
    strands,
    data: storyData,
    getState: () => state,
  });

  const ornament = shapeEl('asterisk', 'stage-ornament');
  stageEl.append(ornament);
  drift(ornament, { x: 24, y: 20, r: 35, duration: 28000 });

  function renderIntro() {
    intro.querySelector('.resume-link')?.remove();
    try {
      const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!ids.length) return;

      const resume = document.createElement('button');
      resume.className = 'quiet-link resume-link';
      resume.textContent = 'Continue my saved visit →';
      resume.onclick = () => {
        state = replay(bank, ids);
        started = true;
        setActive(storage('sessionStorage'), true);
        render();
      };
      // The link is part of the intro's head, next to the other way in, and it is inside the sheet: absolutely under
      // the card it fell outside the stage on a short window. The sheet's own scroll starts below it, so a window that
      // cannot hold the whole paragraph still shows both ways to begin (fit-check rules 4 and 5).
      intro.querySelector('#definition-open').after(resume);
    } catch {
      /* ignore a broken saved visit */
    }
  }

  function renderComplete() {
    stage.show('results');
    rail.el.hidden = true;
    $('#stage-caption').textContent = '';
    showReport({
      bank,
      state,
      strands,
      resources,
      images,
      estimates,
      vectors,
      sizeModel,
      resourceSizes,
      resultEl,
      reportEl,
      collection,
      onRestart: () => {
        forgetShare();
        forgetSize();
        stickers.clear();
        state = createJourney(bank);
        remembered = {};
        save();
        started = false;
        setActive(storage('sessionStorage'), false);
        // A restart leaves the report it came from, so the #report hash goes with it: left in place it would make the
        // browser offer to jump back to a section that is no longer on the page.
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        window.scrollTo(0, 0);
        render();
      },
    });

    $('#results-back').onclick = () => {
      state = undo(bank, state);
      save();
      window.scrollTo(0, 0);
      render();
    };

    watchHeight();
    document.fonts.ready.then(postHeight);
    requestAnimationFrame(postHeight);
  }

  function renderQuestion() {
    const situation = getSituation(bank, state);
    const raw = bank.scenarios.find((scenario) => scenario.id === situation.id);
    situation.emph = raw.emph;
    situation.options = situation.options.map((option) => ({
      ...option,
      sub: raw.options.find((item) => item.id === option.id)?.sub,
    }));

    const strand = strands.find((item) => item.id === situation.strand);
    const index = strands.indexOf(strand);
    root.style.setProperty('--strand', strand?.color || '#d9b13b');
    root.dataset.stop = strand?.id || '';
    stage.show(situation.strand || 'intro');
    rail.update(situation.strand, state.history);
    $('#stage-caption').innerHTML = captionFor(strand, index, situation.id);

    panel.show(situation, {
      strand,
      kicker: kickerFor(bank, state, situation, strand, index),
      remembered: remembered[situation.id],
    });
  }

  /** The stage for the current state, and the picture story that reads it. */
  function render() {
    renderStage();
    story.update();
  }

  function renderStage() {
    const complete = started && isComplete(state);
    document.body.classList.toggle('has-report', complete);

    let mode = 'travel';
    if (!started) mode = 'intro';
    else if (complete) mode = 'results';
    else if (state.current === 'seat') mode = 'seat';
    root.dataset.mode = mode;
    if (mode === 'intro' || mode === 'results') root.dataset.stop = '';

    intro.hidden = started;
    $('#panel').hidden = !started || complete;
    resultEl.hidden = !complete;
    reportEl.hidden = !complete;

    // One screen at a time. `hidden` alone leaves a reader exposed to a screen that is only on its way out: the panel
    // keeps its question mounted through the whole hold and fade, and the stage cross-fades for 1.2 s. Everything that
    // is not the current screen is therefore inert and hidden from assistive tech, and the current screen is neither.
    // The results screen is the panel's replacement, so the report below it belongs to it.
    const current = mode === 'intro' ? [intro] : mode === 'results' ? [resultEl, reportEl] : [$('#panel')];
    for (const screen of screens) {
      const isCurrent = current.includes(screen);
      screen.toggleAttribute('inert', !isCurrent);
      if (isCurrent) screen.removeAttribute('aria-hidden');
      else screen.setAttribute('aria-hidden', 'true');
    }

    // Where the reader goes next is where the screen starts, not where the old one left off. The question panel does
    // this itself (panel.js focuses the question text); the intro and the results are moved here, after the screen has
    // been drawn — the results heading only exists once the report has been built. The first render of a visit is not
    // a change of screen: nobody is being moved anywhere yet.
    const leaving = lastScreen;
    lastScreen = mode;
    const focusScreen = () => {
      if (leaving === null || leaving === mode || mode === 'seat' || mode === 'travel') return;
      const heading = (mode === 'results' ? resultEl : intro).querySelector('h1');
      if (!heading) return;
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    };

    if (!started) {
      renderIntro();
      stage.show('intro');
      rail.el.hidden = true;
      $('#stage-caption').textContent = videoEdition ? 'CRAFT-IT4SD · Animated edition' : 'Photos: CRAFT-IT4SD';
      focusScreen();
      return;
    }

    if (complete) {
      renderComplete();
      focusScreen();
      return;
    }

    renderQuestion();
  }

  // Begin always starts a fresh journey and saves it at once, so the stored answers match the screen. Otherwise
  // a reload before the first answer would bring back an older saved visit (the tab is already marked active).
  const startJourney = () => {
    forgetSize();
    stickers.clear();
    state = createJourney(bank);
    remembered = {};
    started = true;
    save();
    setActive(storage('sessionStorage'), true);
    render();
  };

  const dialog = $('#definition');
  $('#definition-open').onclick = () => dialog.showModal();
  $('.dialog-close').onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) dialog.close();
  };

  // A reload in the same tab goes straight back to the question; a new visit opens on the intro. The review
  // URL never resumes, so the fit and contrast checks always start from the intro. This is decided before a
  // tap recorded during loading is replayed: that tap marks the tab active, and must not resume an old visit.
  const reviewing = new URLSearchParams(location.search).has('review');
  const saved = reviewing ? null : resumableIds(storage('sessionStorage'), storage('localStorage'), STORAGE_KEY);
  if (saved) {
    state = saved.length ? replay(bank, saved) : createJourney(bank);
    started = true;
  }

  // Everything is wired now: the waiting state ends. A tap recorded before the data had loaded starts the
  // journey through the same path as a normal click, unless this tab is resuming a visit (then it is dropped).
  beginButton.onclick = startJourney;
  window.__craftitBeginWired = true;
  beginButton.removeAttribute('aria-busy');
  const tapped = window.__craftitBeginTap === true;
  window.__craftitBeginTap = false;
  if (tapped && !saved) startJourney();
  else render();

  // Read-only fixture access is enabled only for the local fit checker.
  if (['localhost', '127.0.0.1'].includes(location.hostname) && reviewing) {
    window.craftitReview = {
      bank,
      show(id, scope = 'cross-border') {
        started = true;
        state = { ...replay(bank, ['craftsperson', scope]), current: id };
        if (id === 'seat') state = createJourney(bank);
        render();
      },
      get state() {
        return state;
      },
    };
  }
}

init().catch((error) => {
  console.error(error);
  beginButton.removeAttribute('aria-busy');
  window.__craftitBeginTap = false;
  $('#intro').innerHTML =
    '<h1>The assessment could not load.</h1><p>Please reload to try again.</p>';
});
