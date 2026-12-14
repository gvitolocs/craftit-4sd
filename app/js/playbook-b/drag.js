/**
 * The tabletop's one gesture (Change CF-C072): a tool follows the pointer, and on release it glides back
 * to the place its flex row gave it.
 *
 * That is all the bench lets a reader do to a tool. There is no throw and nothing to come to rest: the
 * offset is written through the separate CSS `translate` property, which the fall's `transform` never
 * shares, and the trip home is the transition css/playbook-b.css sets on the same property — about
 * 450 ms, easing out. A tool caught mid-glide is picked up from the offset it is actually standing at, so
 * it starts from there rather than jumping to where the release had left it.
 *
 * Only a press that lands on a tool is taken. The stage itself keeps every other press, so a thumb on the
 * empty tabletop scrolls the page exactly as it does on the rest of the report, and `touch-action` is
 * lifted onto a tool only while this module has put `b-draggable` on the stage: no gesture is ever
 * swallowed by a page whose dragging never started.
 */

const HELD = 'b-held';

/** How far a tool stands from its place, read from the CSS rather than remembered, so a mid-glide grab
 *  continues the glide that is on screen at that moment. */
const offsetOf = (el) => {
  const parts = String(getComputedStyle(el).translate ?? '').split(/\s+/).filter(Boolean);
  const at = (n) => {
    const value = Number.parseFloat(parts[n]);
    return Number.isFinite(value) ? value : 0;
  };
  return { x: at(0), y: parts.length > 1 ? at(1) : 0 };
};

export function armDrag(stageEl) {
  if (!(stageEl instanceof Element)) return;
  if (typeof window === 'undefined' || !window.PointerEvent) return;
  if (!stageEl.querySelector('img.b-obj')) return;

  let held = null;

  const onDown = (event) => {
    if (held || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const el = event.target instanceof Element ? event.target.closest('img.b-obj') : null;
    if (!el || !stageEl.contains(el)) return; // the page keeps this press and scrolls
    event.preventDefault();

    const at = offsetOf(el);
    held = { el, id: event.pointerId, px: event.clientX, py: event.clientY, from: at };
    /* Pin the tool at the offset it is standing at, then take the transition away: grabbed mid-glide it
       continues from where it is on screen rather than snapping home and starting from there. */
    el.style.translate = `${Math.round(at.x)}px ${Math.round(at.y)}px`;
    el.classList.add(HELD);
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* capture is a convenience: the window listeners below still see the move */
    }
  };

  const onMove = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const x = held.from.x + (event.clientX - held.px);
    const y = held.from.y + (event.clientY - held.py);
    held.el.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  };

  const onUp = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const el = held.el;
    held = null;
    // The class leaves first, so the transition is back on when the offset is taken away.
    el.classList.remove(HELD);
    el.style.translate = '';
  };

  stageEl.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('lostpointercapture', onUp);
  stageEl.classList.add('b-draggable');
}
