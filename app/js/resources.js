/**
 * Repository page (resources.html).
 *
 * Renders all resources as a filterable card list, newest first (byNewest).
 * Unpublished and
 * soon-to-be-published resources stay in the list with a small label;
 * cards without a link get no link button. Filters (free-text search,
 * strand, stage, impact, type) are kept in the URL query string so a filtered
 * view can be shared.
 *
 * Presentation: warm dark library with the live count, strand filter as colour
 * chips with recoloured shapes, picture cards
 * slightly towards the pointer (max 4 degrees, desktop only), and spin their
 * strand glyph on hover. Filtering fades the list out and back in.
 */

import { applyEmbed, isEmbed, postHeight, watchHeight } from './embed.js';
import { tierOf, statusLabel, byNewest } from './recommend.js';
import { resourceCardMarkup, armCardImages, setStockPhotos } from './resource-card.js';
import { esc } from './journey/panel.js';
import { installCursors } from './cursors.js';
import { motionMode, motionOff } from './motion.js';

installCursors(); // the pointer glove, before anything else is drawn

const STRANDS_URL = new URL('../data/strands.json', import.meta.url);
const RESOURCES_URL = new URL('../data/resources.json', import.meta.url);
const IMAGES_URL = new URL('../data/resource-images.json', import.meta.url);
const STOCK_URL = new URL('../data/stock-images.json', import.meta.url);

const SHAPE_URL = {
  asterisk: new URL('../assets/brand/shape-asterisk.svg', import.meta.url).href,
  paper: new URL('../assets/brand/shape-paper.svg', import.meta.url).href,
  burst: new URL('../assets/brand/shape-burst.svg', import.meta.url).href,
  coral: new URL('../assets/brand/shape-coral.svg', import.meta.url).href,
  dots: new URL('../assets/brand/shape-dots.svg', import.meta.url).href,
};

const STAGES = [
  { id: 'early', label: 'Early' },
  { id: 'developing', label: 'Developing' },
  { id: 'advanced', label: 'Advanced' },
];
const IMPACTS = [
  { id: 'participant', label: 'Participant' },
  { id: 'system', label: 'System' },
];

// This page has no head script of its own, so it writes the attribute here: the stored choice, or the device while
// nobody has chosen. The stylesheet's motion blocks and the card animations below then answer to the same one source.
document.documentElement.setAttribute('data-motion', motionMode());
const reduceMotion = motionOff();

let strands = [];
let resources = [];
let images = {};

const state = { q: '', strand: '', stage: '', impact: '', type: '' };

const list = document.getElementById('resource-list');
const count = document.getElementById('result-count');
const heroCount = document.getElementById('hero-count');
const searchInput = document.getElementById('search');
const strandSelect = document.getElementById('filter-strand');
const stageSelect = document.getElementById('filter-stage');
const impactSelect = document.getElementById('filter-impact');
const typeSelect = document.getElementById('filter-type');
const clearBtn = document.getElementById('clear-filters');
const chipGroup = document.getElementById('strand-chips');

let fadeTimer = null;

async function loadJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

function init() {
  applyEmbed();
  // The resource pictures are optional: without one a card takes a stock photo of its strand (also optional), and
  // without that the themed card (no photo).
  const imagesRequest = loadJSON(IMAGES_URL).catch(() => ({}));
  const stockRequest = loadJSON(STOCK_URL).catch(() => ({})).then(setStockPhotos);
  return Promise.all([loadJSON(STRANDS_URL), loadJSON(RESOURCES_URL), imagesRequest, stockRequest])
    .then(([s, r, pictures]) => {
      strands = s;
      resources = r;
      images = pictures;
      populateFilters();
      buildChips();
      readStateFromURL();
      bindEvents();
      render();
      window.addEventListener('resize', postHeight);
      watchHeight();
    })
    .catch((err) => {
      list.innerHTML = '';
      const p = document.createElement('p');
      p.textContent = 'Could not load resources: ' + (err.message || err);
      list.appendChild(p);
      console.error(err);
    });
}

function populateFilters() {
  // The six scored things are "areas" to the visitor; "strand" stays only in the data.
  const strandOpts = [opt('all', 'All areas')];
  strands.forEach((s) => strandOpts.push(opt(s.id, s.name)));
  strandSelect.innerHTML = strandOpts.join('');

  const stageOpts = [opt('all', 'All stages')];
  STAGES.forEach((s) => stageOpts.push(opt(s.id, s.label)));
  stageSelect.innerHTML = stageOpts.join('');

  const impactOpts = [opt('all', 'All impact levels')];
  IMPACTS.forEach((s) => impactOpts.push(opt(s.id, s.label)));
  impactSelect.innerHTML = impactOpts.join('');

  const types = [...new Set(resources.map((r) => r.type).filter(Boolean))].sort();
  const typeOpts = [opt('all', 'All types')];
  types.forEach((t) => typeOpts.push(opt(t, spacedType(t))));
  typeSelect.innerHTML = typeOpts.join('');
}

/** The type as the bank writes it uses uneven spaces around the slash; the option shows it spaced. */
function spacedType(t) {
  return String(t).replace(/\s*\/\s*/g, ' / ');
}

function opt(value, label) {
  const safe = String(label).replace(/"/g, '&quot;');
  return `<option value="${value}">${safe}</option>`;
}

function buildChips() {
  // A chip per strand (all six, matching the a11y select). Each chip is a
  // real <button> with aria-pressed so it is fully keyboard-operable.
  strands.forEach((s) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip chip-strand';
    chip.dataset.strand = s.id;
    chip.setAttribute('aria-pressed', 'false');
    chip.style.setProperty('--strand', s.color);
    const shape = document.createElement('span');
    shape.className = 'chip-shape';
    shape.style.setProperty('--shape-img', `url(${SHAPE_URL[s.shape] || SHAPE_URL.asterisk})`);
    chip.appendChild(shape);
    chip.appendChild(document.createTextNode(s.short));
    chip.addEventListener('click', () => {
      const active = chip.getAttribute('aria-pressed') === 'true';
      setStrandFilter(active ? '' : s.id);
    });
    chipGroup.appendChild(chip);
  });
}

function syncChips() {
  chipGroup.querySelectorAll('.chip-strand').forEach((chip) => {
    const on = chip.dataset.strand === state.strand;
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const allChip = chipGroup.querySelector('.chip-all');
  if (allChip) allChip.setAttribute('aria-pressed', state.strand === '' ? 'true' : 'false');
}

function setStrandFilter(id) {
  state.strand = id;
  strandSelect.value = id || 'all';
  syncChips();
  pushStateToURL();
  render();
}

function bindEvents() {
  let t;
  searchInput.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.q = searchInput.value.trim().toLowerCase();
      pushStateToURL();
      render();
    }, 150);
  });
  strandSelect.addEventListener('change', () => {
    state.strand = strandSelect.value === 'all' ? '' : strandSelect.value;
    syncChips();
    pushStateToURL();
    render();
  });
  stageSelect.addEventListener('change', () => {
    state.stage = stageSelect.value === 'all' ? '' : stageSelect.value;
    pushStateToURL();
    render();
  });
  impactSelect.addEventListener('change', () => {
    state.impact = impactSelect.value === 'all' ? '' : impactSelect.value;
    pushStateToURL();
    render();
  });
  typeSelect.addEventListener('change', () => {
    state.type = typeSelect.value === 'all' ? '' : typeSelect.value;
    pushStateToURL();
    render();
  });
  clearBtn.addEventListener('click', () => {
    state.q = state.strand = state.stage = state.impact = state.type = '';
    syncControls();
    pushStateToURL();
    render();
  });
}

function readStateFromURL() {
  const params = new URLSearchParams(location.search);
  state.q = (params.get('q') || '').trim().toLowerCase();
  state.strand = params.get('strand') || '';
  state.stage = params.get('stage') || '';
  state.impact = params.get('impact') || '';
  state.type = params.get('type') || '';
  syncControls();
}

/** Show the current filter state in the search box, selects and chips. */
function syncControls() {
  searchInput.value = state.q;
  strandSelect.value = state.strand || 'all';
  stageSelect.value = state.stage || 'all';
  impactSelect.value = state.impact || 'all';
  typeSelect.value = state.type || 'all';
  syncChips();
}

function pushStateToURL() {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.strand) params.set('strand', state.strand);
  if (state.stage) params.set('stage', state.stage);
  if (state.impact) params.set('impact', state.impact);
  if (state.type) params.set('type', state.type);
  if (isEmbed()) params.set('embed', '1');
  const qs = params.toString();
  const url = location.pathname + (qs ? '?' + qs : '') + location.hash;
  history.replaceState(null, '', url);
}

/**
 * The visible rows: the filters applied, newest first (byNewest: date desc,
 * null last, then name A-Z). There is no sort control, so newest first is
 * simply the order.
 */
function filtered() {
  return resources
    .filter((r) => {
      if (state.strand && !(r.strands || []).includes(state.strand)) return false;
      if (state.stage) {
        if (state.stage === 'none') {
          if (r.stage) return false;
        } else if (r.stage !== state.stage) return false;
      }
      if (state.impact) {
        const imp = r.impact || [];
        if (imp.length === 0) return false;
        if (!imp.includes(state.impact)) return false;
      }
      if (state.type && r.type !== state.type) return false;
      if (state.q) {
        const hay = ((r.name || '') + ' ' + (r.description || '')).toLowerCase();
        if (!hay.includes(state.q)) return false;
      }
      return true;
    })
    .sort(byNewest);
}

function strandColor(id) {
  const s = strands.find((x) => x.id === id);
  return s ? s.color : '#EDEDED';
}

function strandLabel(id) {
  const s = strands.find((x) => x.id === id);
  return s ? s.name : id;
}

function strandShape(id) {
  const s = strands.find((x) => x.id === id);
  return s ? s.shape : 'asterisk';
}

let lastCount = -1;

function render() {
  const rows = filtered();
  const n = rows.length;
  if (n !== lastCount) {
    count.textContent = `${n} of ${resources.length} resources`;
    if (heroCount) {
      heroCount.textContent = n === 1 ? `${n} resource` : `${n} resources`;
    }
    lastCount = n;
  }

  // Fade the list out, swap the cards in, fade back in.
  const swap = () => {
    list.innerHTML = '';
    if (n === 0) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'No resources match the current filters.';
      list.appendChild(p);
    } else {
      list.innerHTML = rows.map(cardHTML).join('');
      armCardImages(list);
    }
    postHeight();
  };

  if (reduceMotion) {
    swap();
    return;
  }

  list.classList.add('is-fade');
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    swap();
    requestAnimationFrame(() => {
      list.classList.remove('is-fade');
    });
  }, 150);
}

/** One library card: the shared picture card, with the strand shapes over the picture. */
function cardHTML(r) {
  const shapes = (r.strands || [])
    .map(
      (id) =>
        `<span class="rc-shape" title="${esc(strandLabel(id))}" style="--shape-img:url(${SHAPE_URL[strandShape(id)] || SHAPE_URL.asterisk});--strand:${esc(strandColor(id))}"></span>`,
    )
    .join('');
  const bits = [];
  // the resource's own display word when the labels file gives one, else the spreadsheet type
  if (r.kind || r.type) bits.push(r.kind || r.type);
  if (r.stage) bits.push(cap(r.stage));
  if ((r.impact || []).length) bits.push(r.impact.map(cap).join(' + '));
  const tier = tierOf(r.category);
  if (tier) bits.push(tier.tier);
  return resourceCardMarkup(r, {
    images,
    strands,
    heading: 'h2',
    meta: bits.join(' · '),
    badges: shapes ? `<span class="rc-shapes">${shapes}</span>` : '',
    status: statusLabel(r.status) || '',
  });
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

init();
