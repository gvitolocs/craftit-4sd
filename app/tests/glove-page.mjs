/**
 * A page for the pointer glove, standing before `js/motion.js` is loaded.
 *
 * motion.js decides once, at import, whether it is on a window at all, so a test that wants the glove to behave the
 * way it does on a desktop cannot put a page in afterwards. This module is imported above the import of
 * `js/cursors.js` and says, until a test says otherwise, what a bare Node process said: no fine pointer, no reduced
 * motion, no intro on the page. The tests of the drawn gestures are then unaffected by it.
 *
 * It fakes only what the glove touches: `window.matchMedia`, `document.hidden`, `document.getElementById('journey')`,
 * the `visibilitychange` event and `MutationObserver` — and a clock, which is `node:test`'s own fake timers.
 */

const page = {
  fine: false, // (hover: hover) and (pointer: fine)
  reduced: false, // prefers-reduced-motion: reduce
  hidden: false, // document.hidden
  journey: null, // the #journey element, on the pages that have one
};

const listeners = new Map(); // event type -> the handlers the pages installed
const observers = []; // every MutationObserver that is watching something

const fire = (type) => {
  for (const fn of [...(listeners.get(type) || [])]) fn({ type });
};

globalThis.window = {
  matchMedia: (query) => ({
    get matches() {
      if (query.includes('prefers-reduced-motion')) return page.reduced;
      if (query.includes('pointer: fine')) return page.fine;
      return false; // print and anything else this page does not report
    },
  }),
  addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) || []), fn]),
  removeEventListener: (type, fn) => listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)),
};

globalThis.Element = class Element {
  animate() {
    return null;
  }
};

globalThis.document = {
  get hidden() {
    return page.hidden;
  },
  get visibilityState() {
    return page.hidden ? 'hidden' : 'visible';
  },
  getElementById: (id) => (id === 'journey' ? page.journey : null),
  addEventListener: globalThis.window.addEventListener,
  removeEventListener: globalThis.window.removeEventListener,
};

globalThis.MutationObserver = class MutationObserver {
  constructor(fn) {
    this.fn = fn;
  }

  observe(target) {
    this.target = target;
    observers.push(this);
  }

  disconnect() {
    const at = observers.indexOf(this);
    if (at >= 0) observers.splice(at, 1);
  }
};

/**
 * The page a test looks at: `root()` is the element the glove is installed on, which records every property it is
 * written; the rest is what the visitor does with the page.
 */
export const glovePage = {
  /** A root element that says what it was handed, and nothing else. */
  root() {
    const writes = [];
    return {
      writes,
      dataset: {},
      style: { setProperty: (name, value) => writes.push([name, value]), removeProperty: () => {} },
      /** The values `--hand-wave` was written with, oldest first. */
      waves: () => writes.filter(([name]) => name === '--hand-wave').map(([, value]) => value),
    };
  },

  /** Whether a mouse is what is holding the page. */
  fine(value) {
    page.fine = value;
  },

  /** Whether the visitor asked for reduced motion. */
  reduced(value) {
    page.reduced = value;
  },

  /** Put #journey on the page showing `mode`, or take the journey away altogether. */
  journey(mode) {
    page.journey = mode === null ? null : { dataset: { mode } };
    return page.journey;
  },

  /** Show `mode` the way the app does: the attribute changes, so whoever watches it is called. */
  show(mode) {
    if (!page.journey) this.journey(mode);
    else page.journey.dataset.mode = mode;
    for (const observer of [...observers]) observer.fn([{ type: 'attributes' }]);
  },

  /** The page goes out of sight, or comes back into it, with the event a browser sends with it. */
  hide() {
    page.hidden = true;
    fire('visibilitychange');
  },
  reveal() {
    page.hidden = false;
    fire('visibilitychange');
  },

  /** How many handlers of this event type are left on the page. */
  watchers: (type) => (listeners.get(type) || []).length,

  /** Back to the quiet page, so one test leaves nothing for the next. */
  reset() {
    page.fine = false;
    page.reduced = false;
    page.hidden = false;
    page.journey = null;
    listeners.clear();
    observers.length = 0;
  },
};
