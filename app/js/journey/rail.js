/**
 * The six-stop rail. Labels and the travelling shape share the same anchors;
 * earlier, visited stops can be clicked to replay the journey up to them.
 */

import { shapeSVG } from '../shapes.js';
import { motionOff, EASE } from '../motion.js';

export const LABELS = ['Learning', 'Business', 'Regulation', 'Digital', 'Heritage', 'Ethics'];

const STOP_COUNT = LABELS.length;

function railMarkup(strands) {
  const stops = strands
    .map(
      (strand, index) =>
        `<li style="left:${(index / (STOP_COUNT - 1)) * 100}%">` +
        `<button data-stop="${strand.id}" disabled>` +
        '<span class="stop-dot"></span>' +
        `<span>${LABELS[index]}</span>` +
        '</button></li>',
    )
    .join('');

  return `<div class="jr-rail-track"></div><ol>${stops}</ol><span class="jr-bead"></span>`;
}

export class Rail {
  constructor(el, strands, onJump) {
    this.el = el;
    this.strands = strands;
    this.at = 0;
    this.el.innerHTML = railMarkup(strands);
    this.bead = el.querySelector('.jr-bead');

    el.onclick = (event) => {
      const button = event.target.closest('button');
      if (button && !button.disabled) onJump(button.dataset.stop);
    };
  }

  update(id, history) {
    const at = this.strands.findIndex((strand) => strand.id === id);
    this.el.hidden = at < 0;
    if (at < 0) return;

    const strand = this.strands[at];
    const previous = this.at;
    this.bead.innerHTML = shapeSVG(strand.shape);
    this.bead.style.color = strand.color;
    this.bead.style.left = `${(at / (STOP_COUNT - 1)) * 100}%`;

    if (!motionOff() && previous !== at) {
      const travel = ((previous - at) * this.el.clientWidth) / (STOP_COUNT - 1);
      this.bead.animate(
        [
          { transform: `translateX(${travel}px) rotate(-230deg)` },
          { transform: 'translateX(0) rotate(0deg)' },
        ],
        { duration: 1400, easing: EASE.out },
      );
    }

    this.at = at;
    [...this.el.querySelectorAll('button')].forEach((button, index) => {
      button.disabled = index >= at || !history.some((entry) => entry.strand === button.dataset.stop);
      button.setAttribute('aria-current', index === at ? 'step' : 'false');
    });
  }
}
