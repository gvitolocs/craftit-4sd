/**
 * The answer panel: one question, its quiet detail line, the answers and the
 * soft choices. Questions arrive with a short masked word reveal; emphasis
 * phrases are matched as whole phrases, so "natural dye" underlines as one
 * term rather than two separate words.
 *
 * Timing budget (measured from the answer click):
 * - word reveal: about 0.6 s, however long the prompt;
 * - answers: start with the heading at 0.12 s, fully visible by about 0.7 s;
 * - the hint slides in from the side at 0.2 s;
 * - the outgoing question clears in about 280 ms.
 */

import { motionOff, EASE, splitWords } from '../motion.js';
import { shapeEl } from '../shapes.js';
import { groupSeatOptions } from './seat-groups.js';
import { seatIcon } from './seat-icons.js';
import { sticker } from './hand.js';

/** How long a chosen answer stays on screen with its sticker before the next question, ms. */
const STICKER_HOLD = 520;

/** The seat question has no stop yet: its hand holds the gold asterisk. */
const SEAT_HAND = { shape: 'asterisk', color: '#d9b13b' };

const WORD_DURATION = 400;
const WORD_STAGGER_BUDGET = 220;
const OPTION_DURATION = 360;
const OPTION_STAGGER_BUDGET = 200;
const HINT_DURATION = 360;
const HINT_DELAY = 200;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The kicker above a question names the stop, then the desk the answer comes from. Where the two are the same word
 * (the Business stop answered from the Business desk) the word is printed once, not twice.
 */
export const kickerText = (stop, context) =>
  !context || context.toLowerCase() === stop.toLowerCase() ? stop : `${stop} · ${context}`;

/**
 * The count that sits over a stop's card. The space after "06" belongs to the count, so text copied out of the page
 * reads "01 / 06 Learning" rather than "01 / 06Learning"; style.css gives back the width the space costs on the
 * sizes where the count and the name share a line.
 */
export const captionText = (index, name) =>
  `<span class="cap-num">${String(index + 1).padStart(2, '0')} / 06 </span>${name}`;

/** Escape text for use in HTML attributes and text nodes. */
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]),
  );

function optionMarkup(option, remembered, withIcon = false) {
  const pressed = option.id === remembered ? 'true' : 'false';
  const sub = option.sub ? `<span class="jr-opt-sub">${esc(option.sub)}</span>` : '';
  const icon = withIcon ? seatIcon(option.id) : '';
  return (
    `<button class="jr-opt${icon ? ' has-icon' : ''}" data-id="${esc(option.id)}" aria-pressed="${pressed}">` +
    icon +
    `<span class="jr-opt-label">${esc(option.label)}</span>${sub}` +
    '</button>'
  );
}

/** The seat chooser: three category columns, each a named group with its own stack of tiles. */
function seatColumnsMarkup(hardOptions, remembered) {
  return groupSeatOptions(hardOptions)
    .map(
      (column) =>
        `<div class="seat-col" role="group" aria-labelledby="seat-col-${column.id}">` +
        `<h3 class="seat-col-title" id="seat-col-${column.id}">${esc(column.title)}</h3>` +
        '<div class="seat-col-tiles">' +
        column.options.map((option) => optionMarkup(option, remembered, true)).join('') +
        '</div></div>',
    )
    .join('');
}

function questionMarkup(sit, kicker, hardOptions, softOptions, isChooser, remembered) {
  const why = sit.why ? `<p class="jr-q-why">${esc(sit.why)}</p>` : '';
  const longClass = sit.prompt.length > 115 ? ' is-long' : '';
  const columnsClass = isChooser ? ' is-columns' : '';
  const options = isChooser
    ? seatColumnsMarkup(hardOptions, remembered)
    : hardOptions.map((option) => optionMarkup(option, remembered)).join('');
  return (
    `<section class="jr-q${longClass}" aria-labelledby="question-title">` +
    `<p class="jr-kicker jr-q-kicker">${esc(kicker)}</p>` +
    why +
    '<h2 class="jr-q-prompt" id="question-title" tabindex="-1"></h2>' +
    `<p class="jr-q-detail">${esc(sit.detail)}</p>` +
    `<fieldset class="jr-opts${columnsClass}">` +
    `<legend class="sr-only">${esc(sit.prompt)}</legend>` +
    options +
    '</fieldset>' +
    '<div class="jr-q-foot">' +
    '<button class="quiet-link" data-back>← Back</button>' +
    '<div class="soft-options">' +
    softOptions
      .map((option) => {
        // A soft choice is framed as an answer tile (style.css, frost section 6), so it carries the pressed state
        // the tiles above it do: revisiting a question shows which one was taken.
        const pressed = option.id === remembered ? 'true' : 'false';
        return (
          `<button class="quiet-link" data-id="${esc(option.id)}" aria-pressed="${pressed}">` +
          `${esc(option.label)}</button>`
        );
      })
      .join('') +
    '</div>' +
    '</div>' +
    '</section>'
  );
}

/**
 * Split the prompt into masked word units and slide them up. The stagger is
 * shared across the whole prompt, so a long question never takes longer than
 * the fixed budget.
 */
function revealPrompt(promptEl, emphasis) {
  const units = splitWords(promptEl, { emph: emphasis, max: 1 });
  if (motionOff() || units.length === 0) return;

  const each = units.length > 1 ? Math.min(42, WORD_STAGGER_BUDGET / (units.length - 1)) : 0;
  units.forEach((unit, index) => {
    unit.animate(
      [{ transform: 'translateY(108%)' }, { transform: 'none' }],
      {
        duration: WORD_DURATION,
        delay: index * each,
        easing: EASE.out,
        fill: 'backwards',
      },
    );
  });

  promptEl.querySelectorAll('.w-emph .w-t').forEach((term) => {
    term.animate(
      [{ opacity: 0.55 }, { opacity: 1 }],
      { duration: WORD_DURATION, easing: EASE.out, fill: 'backwards' },
    );
  });
}

/**
 * Bring the answer buttons in quickly; they are clickable while they settle. They start at 120 ms, close behind the
 * question heading, so the glass never sits empty and dark for a beat before the answers land in it.
 */
function revealOptions(panelEl) {
  if (motionOff()) return;
  const options = [...panelEl.querySelectorAll('.jr-opt')];
  options.forEach((option, index) => {
    option.animate(
      [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      {
        duration: OPTION_DURATION,
        delay: Math.min(120 + index * 45, 120 + OPTION_STAGGER_BUDGET),
        easing: EASE.out,
        fill: 'backwards',
      },
    );
  });
}

/** The detail line is a hint: shortly after the question starts, it slides in from the side. */
function revealHint(panelEl) {
  if (motionOff()) return;
  const hint = panelEl.querySelector('.jr-q-detail');
  if (!hint) return;
  hint.animate(
    [{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }],
    { duration: HINT_DURATION, delay: HINT_DELAY, easing: EASE.out, fill: 'backwards' },
  );
}

function burst(event, button, strand) {
  const rect = button.getBoundingClientRect();
  const x = event.detail ? event.clientX : rect.x + rect.width / 2;
  const y = event.detail ? event.clientY : rect.y + rect.height / 2;
  const effects = document.getElementById('effects');

  const star = shapeEl(strand.shape, 'click-shape');
  star.style.cssText = `left:${x}px;top:${y}px;color:${strand.color}`;
  effects.append(star);
  star
    .animate(
      [
        { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(1.5) rotate(190deg)', opacity: 0 },
      ],
      { duration: 620, easing: EASE.out },
    )
    .finished.then(() => star.remove());

  for (let i = 0; i < 9; i += 1) {
    const fibre = document.createElement('i');
    fibre.className = 'fibre';
    fibre.style.cssText = `left:${x}px;top:${y}px;background:${strand.color}`;
    effects.append(fibre);

    const angle = (i / 9) * Math.PI * 2;
    const distance = 26 + (i % 3) * 15;
    fibre
      .animate(
        [
          { transform: `rotate(${angle}rad) scaleX(.1)`, opacity: 1 },
          {
            transform: `translate(${Math.cos(angle) * distance}px,${Math.sin(angle) * distance}px) rotate(${angle}rad) scaleX(.6)`,
            opacity: 0,
          },
        ],
        { duration: 600, easing: EASE.out },
      )
      .finished.then(() => fibre.remove());
  }
}

/**
 * The tile beside the current one in direction `dir` (1 = right, -1 = left): among the tiles strictly on that
 * side, the one on the closest row, then the closest column. Null when nothing lies that way (a stacked phone
 * layout, or the edge), so the key does nothing rather than jumping somewhere unexpected.
 */
function neighbourAcross(options, index, dir) {
  const here = options[index].getBoundingClientRect();
  const cx = here.left + here.width / 2;
  const cy = here.top + here.height / 2;
  let best = null;
  let bestScore = Infinity;
  options.forEach((option, i) => {
    if (i === index) return;
    const rect = option.getBoundingClientRect();
    const dx = (rect.left + rect.width / 2 - cx) * dir;
    if (dx <= here.width / 2) return;
    const dy = Math.abs(rect.top + rect.height / 2 - cy);
    const score = dy * 4 + dx;
    if (score < bestScore) {
      bestScore = score;
      best = option;
    }
  });
  return best;
}

export class Panel {
  constructor(el, { onAnswer, onBack, hand }) {
    Object.assign(this, { el, onAnswer, onBack, hand });
  }

  show(sit, { kicker, strand, remembered }) {
    this.locked = false;

    const isChooser = sit.id === 'seat';
    this.el.classList.toggle('is-chooser', isChooser);

    const hardOptions = sit.options.filter((option) => !option.soft);
    const softOptions = sit.options.filter((option) => option.soft);
    this.el.innerHTML = questionMarkup(sit, kicker, hardOptions, softOptions, isChooser, remembered);

    const prompt = this.el.querySelector('h2');
    prompt.textContent = sit.prompt;
    revealPrompt(prompt, sit.emph || []);
    prompt.focus({ preventScroll: true });

    const question = this.el.firstElementChild;
    if (!motionOff()) {
      question.animate(
        [
          { opacity: 0, transform: 'translateX(36px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260, easing: EASE.out },
      );
    }
    revealOptions(this.el);
    revealHint(this.el);

    const held = strand ? { shape: strand.shape, color: strand.color } : SEAT_HAND;
    this.hand.hold(held);

    this.el.onclick = async (event) => {
      const button = event.target.closest('button');
      if (!button || this.locked) return;
      if (button.hasAttribute('data-back')) return this.onBack();

      this.locked = true;
      button.classList.add('is-chosen');
      button.setAttribute('aria-pressed', 'true');
      if (button.classList.contains('jr-opt')) {
        // The hand lets go: the index finger and thumb open in two steps and the shape drops onto the tile.
        this.hand.open();
        sticker(event, button, held.shape, held.color);
        this.stickerAt = performance.now();
      }
      else if (!motionOff() && strand) burst(event, button, strand);
      this.onAnswer(button.dataset.id);
    };

    this.el.onkeydown = (event) => {
      const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'];
      if (!keys.includes(event.key)) return;
      const options = [...this.el.querySelectorAll('[data-id]')];
      const index = options.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();

      // Seat columns: left and right cross to the nearest tile in that direction (the same row of the next
      // column); up and down follow reading order, so the end of one column continues into the next.
      if (isChooser && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const target = neighbourAcross(options, index, event.key === 'ArrowRight' ? 1 : -1);
        if (target) target.focus();
        return;
      }

      const step = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1;
      options[(index + step + options.length) % options.length].focus();
    };
  }

  async hide() {
    const question = this.el.firstElementChild;
    if (!question) return;
    // Let a sticker land and be seen before the question leaves.
    const hold = (this.stickerAt || 0) + STICKER_HOLD - performance.now();
    this.stickerAt = 0;
    if (hold > 0 && !motionOff()) await wait(hold);
    if (!motionOff()) {
      const animation = question.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateX(-24px)' },
        ],
        { duration: 280, easing: EASE.out, fill: 'forwards' },
      );
      await Promise.race([animation.finished.catch(() => {}), wait(120)]);
    }
    this.el.replaceChildren();
  }
}
