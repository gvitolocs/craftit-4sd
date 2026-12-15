/**
 * The full-bleed photograph behind the stage.
 *
 * The poster is appended immediately and fades in as soon as it can paint
 * (360 ms), instead of waiting for a decode before anything appears. The next
 * stop's photograph is warmed in the background, so a stop change never waits
 * on a cold image. The old photograph stays visible until the new one is
 * ready, then the two cross-fade.
 */

import { pictureEl, warmPicture, introVideo, mediaUrl } from '../media.js';
import { motionOff } from '../motion.js';

// Split-wipe: the new photo rises from the bottom while its image counter-moves, as if revealed by a moving mask.
// The old photo drifts up more slowly. Same upward flow as the questions, and no zoom.
const FADE_MS = 1200;
const SLIDE_EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';

export class Stage {
  constructor(el, manifest, order = []) {
    this.el = el;
    this.manifest = manifest;
    this.order = order;
    this.key = null;
    this.serial = 0;

    this.warm('intro');
    this.warm('results');
    this.preloadNext('intro');
  }

  entryFor(key) {
    if (key === 'intro') {
      const { intro, results } = this.manifest;
      if (!intro?.posterLast) return results || null;
      return { ...intro, wide: intro.posterLast };
    }
    if (key === 'results') return this.manifest.results;
    return this.manifest.strands[key];
  }

  warm(key) {
    warmPicture(this.entryFor(key));
  }

  /** Warm the photograph the journey will need after `currentId`. */
  preloadNext(currentId) {
    const index = this.order.indexOf(currentId);
    const nextId = index >= 0 ? this.order[index + 1] : this.order[0];
    if (nextId) warmPicture(this.manifest.strands[nextId]);
  }

  /** `instant` lands the still with no split-wipe: a film that is about to cover it must not slide out from under it. */
  async show(key, { instant = false } = {}) {
    if (this.key === key) return;

    const serial = ++this.serial;
    const from = this.key;
    this.key = key;

    const entry = this.entryFor(key);
    if (!entry) return;

    this.preloadNext(key);

    const picture = pictureEl(entry, { className: 'jr-still', eager: true });
    const image = picture.querySelector('img');
    const old = [...this.el.children];

    if (instant) picture.style.opacity = '1';
    else if (!motionOff()) picture.style.opacity = '0';
    this.el.append(picture);

    const reveal = () => {
      if (serial !== this.serial) return;

      if (instant) {
        picture.style.opacity = '1';
      } else if (motionOff()) {
        picture.style.opacity = '1';
      } else if (old.length === 0) {
        picture.style.opacity = '1';
        picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease', fill: 'backwards' });
      } else {
        picture.style.opacity = '1';
        const timing = { duration: FADE_MS, easing: SLIDE_EASE, fill: 'both' };
        picture.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], timing);
        image.animate([{ transform: 'translateY(-55%)' }, { transform: 'translateY(0)' }], timing);
        for (const element of old) {
          element.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-22%)' }], timing);
        }
      }

      setTimeout(() => {
        for (const element of old) {
          element.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
          element.remove();
        }
      }, instant || motionOff() ? 0 : FADE_MS + 20);
    };

    const ready = image.decode ? image.decode() : Promise.resolve();
    ready.then(reveal, reveal);

    const intro = this.manifest.intro;
    const clip = key === 'intro' ? intro : entry.clip || this.manifest.transitions?.[`${from}-${key}`];
    if (clip && !motionOff() && (clip.mp4 || clip.webm)) {
      const video = introVideo(clip);
      video.loop = key === 'intro';
      video.poster = mediaUrl(clip.posterFirst || intro?.posterLast);
      this.el.append(video);
      video.addEventListener('error', () => video.remove(), { once: true });
      video.addEventListener('ended', () => video.remove(), { once: true });
      video.play().catch(() => video.remove());
    }
  }
}
