/**
 * Company size, for choosing resources only.
 *
 * Pure logic, no DOM. The size never reaches the route, the saved answers, the scores or the AU values: the report
 * passes it to recommend() and nothing else. The model (data/size-model.json) is written by
 * `size-evidence --emit-app` from public Eurostat figures; see docs/design/COMPANY-SIZE.md.
 */

export const SIZE_BANDS = ['micro', 'small', 'medium', 'large'];

/** The desks that get the optional size step. */
export const sizeDesks = ['business', 'make'];

/**
 * P(size | answers) for the four bands: the prior times, for each answered question in the model, the share of that
 * answer's level at each size, normalised. Questions the model does not know, and option ids that are not a level
 * (such as "unsure"), are ignored.
 *
 * @param {object} model  data/size-model.json
 * @param {Record<string, string>} answers  scenario id -> option id
 * @returns {number[]}  four probabilities, micro first
 */
export function posterior(model, answers) {
  const post = [...model.prior];
  for (const [id, levels] of Object.entries(model.questions || {})) {
    const level = answers ? answers[id] : undefined;
    if (typeof level !== 'string' || !Object.hasOwn(levels, level)) continue;
    levels[level].forEach((share, i) => {
      post[i] *= share;
    });
  }
  const total = post.reduce((sum, v) => sum + v, 0);
  return post.map((v) => v / total);
}

/**
 * The most probable band for this desk and answers, when it is likely enough.
 *
 * @returns {{size: string, p: number}|null}  null when the desk has no size step, the model is missing, or the most
 *          probable band is below `model.threshold`
 */
export function estimateSize(model, desk, answers) {
  if (!sizeDesks.includes(desk) || !model) return null;
  const post = posterior(model, answers);
  let best = 0;
  post.forEach((p, i) => {
    if (p > post[best]) best = i;
  });
  return post[best] >= model.threshold ? { size: SIZE_BANDS[best], p: post[best] } : null;
}

/**
 * The size used for ranking: the respondent's own choice when it is a band, else the estimate, else none.
 *
 * @returns {{size: string|null, basis: 'chosen'|'estimated'|'none'}}
 */
export function effectiveSize(chosen, estimate) {
  if (SIZE_BANDS.includes(chosen)) return { size: chosen, basis: 'chosen' };
  if (estimate && SIZE_BANDS.includes(estimate.size)) return { size: estimate.size, basis: 'estimated' };
  return { size: null, basis: 'none' };
}
