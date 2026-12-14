/**
 * The drop (Change CF-C072): each stage of the bench lets its tools fall once, the first time the reader
 * reaches it.
 *
 * There is nothing to place and nothing to measure here. The fall itself is the `b-fall` keyframe in
 * css/playbook-b.css, which carries a tool from above its stage's clipped top edge down to the place the
 * flex row gave it; this module only decides when one stage starts. A stage it arms is put in `b-waiting`,
 * which holds its tools above the edge, and one IntersectionObserver per stage watches for the moment it
 * is reached: the first time that happens the module waits for the stage's own images to decode — 1.5 s at
 * the most, so a slow picture cannot leave a stage empty — and then adds `b-dropped`, which lets them go.
 * The observer goes with it: a stage drops once and is never dropped again, and a tool that has landed
 * keeps its place for the rest of the visit.
 *
 * Every `<img>` on a stage carries its width and height already, so a picture that arrives late holds the
 * space it was given and moves nothing: waiting for the decode is a courtesy to the fall's first frame,
 * not a guard against a shifting layout.
 *
 * The six stages are armed the same way, the tabletop with the five stations. A page with no
 * IntersectionObserver lets them all fall at once; motion off, script absent or this module failing to
 * load leaves every tool standing in its layout place, and the report is complete either way.
 */

/* A stage is reached when a tenth of the window below it is already on show, so a tool is falling by the
   time the reader's eye arrives. */
const REACH = '0px 0px -10% 0px';

const STAGES = '.b-table-stage, .b-station .b-stage';

const DECODE_WAIT = 1500;

/** The stage's own pictures, decoded — or `DECODE_WAIT` past, whichever comes first. */
const decoded = (stage) => {
  const ready = Promise.all(
    Array.from(stage.querySelectorAll('img')).map((img) =>
      typeof img.decode === 'function' ? img.decode().catch(() => null) : null,
    ),
  );
  const cap = new Promise((resolve) => setTimeout(resolve, DECODE_WAIT));
  return Promise.race([ready, cap]);
};

export function armFalls(root) {
  if (typeof window === 'undefined') return;
  const host = root instanceof Element ? root : null;
  if (!host) return;

  const stages = Array.from(host.querySelectorAll(STAGES)).filter((stage) => stage.childElementCount);
  if (!stages.length) return;

  /* `b-waiting` is what the sheet holds a stage's tools out of sight on, and `b-dropped` is what lets them
     fall. Both are put here and nowhere else, so a page whose drop never got armed shows its tools
     standing in place instead of waiting for a release that is not coming. */
  for (const stage of stages) stage.classList.add('b-waiting');

  const drop = (stage) => stage.classList.add('b-dropped');

  if (!('IntersectionObserver' in window)) {
    for (const stage of stages) drop(stage);
    return;
  }

  for (const stage of stages) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        decoded(stage).then(() => drop(stage));
      },
      { rootMargin: REACH, threshold: 0 },
    );
    observer.observe(stage);
  }
}
