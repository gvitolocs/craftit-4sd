/**
 * The "Original AU survey" view: the old Aarhus-style survey as the respondent
 * would have filled it in, with the values calculated from this journey.
 *
 * Pure: no DOM. Every value comes from auVectorWithEstimates() in pathfinder.js:
 * the mean of the 1..5 values the scored answers map to ('answered'), or, for a
 * statement no answer on this route speaks to, an estimate from the table
 * made with 1000 simulated respondents ('estimated'). Without a table such a
 * statement has value null and is shown as not asked, never guessed. An answered
 * value is never changed by an estimate.
 *
 * Each dimension's AU survey score uses the survey's own formula,
 * round((mean - 1) x 25), over all the statements that have a value, answered
 * and estimated, and says how many of each it rests on. It is a different
 * scale from this tool's strand score (mean of 0..3 rungs over 3, answered only,
 * never estimated), so the two can differ.
 */

import { auVectorWithEstimates, scores, toCSVTable } from './pathfinder.js';

/** The value as shown on the 1..5 form: the nearest whole step. */
export const stepOf = (value) => (value === null ? null : Math.min(5, Math.max(1, Math.round(value))));

/**
 * The survey's own score, round((mean - 1) x 25), computed exactly: the values are taken to hundredths (they never
 * have more), summed as integers and rounded half up with integer division. Doubles cannot be used here: with
 * estimates to one decimal, exact halves (a mean of 2.3 gives 32.5) are common, and doubles round those either way.
 * The same formula is proved within 0..=100 in tools/craftit-verify/src/verified.rs (au_score).
 *
 * @param {Array<number|null>} values statement values on the 1..5 scale; null and anything outside 1..5 are left out
 */
export function auScoreOf(values) {
  const given = values.filter((value) => typeof value === 'number' && value >= 1 && value <= 5).map((value) => Math.round(value * 100));
  if (given.length === 0) return null;
  const sum = given.reduce((total, value) => total + value, 0);
  return Math.floor((sum - 98 * given.length) / (4 * given.length));
}

/**
 * @param {object} bank
 * @param {object} state
 * @param {object|null} [estimates] the parsed data/au-estimates.json; without it nothing is estimated
 * @returns {{
 *   sections: Array<{id: string, name: string, title: string, total: number,
 *     answered: number, estimated: number, auScore: number|null, toolScore: number|null,
 *     items: Array<{id: string, text: string, value: number|null, source: 'answered'|'estimated'|null,
 *       step: number|null, label: string|null}>}>,
 *   answered: number, estimated: number, total: number
 * }}
 */
export function auSurvey(bank, state, estimates = null) {
  const vector = auVectorWithEstimates(bank, state, estimates);
  const toolScores = scores(bank, state);
  const sections = bank.auSections.map((section) => {
    const items = bank.auItems
      .filter((item) => item.strand === section.id)
      .map((item) => {
        const { value, source } = vector[item.id];
        const step = stepOf(value);
        return { id: item.id, text: item.text, value, source, step, label: step === null ? null : bank.auScale[step] };
      });
    return {
      id: section.id,
      name: section.name,
      title: section.title,
      items,
      answered: items.filter((item) => item.source === 'answered').length,
      estimated: items.filter((item) => item.source === 'estimated').length,
      total: items.length,
      auScore: auScoreOf(items.map((item) => item.value)),
      toolScore: toolScores[section.id],
    };
  });
  return {
    sections,
    answered: sections.reduce((sum, section) => sum + section.answered, 0),
    estimated: sections.reduce((sum, section) => sum + section.estimated, 0),
    total: sections.reduce((sum, section) => sum + section.total, 0),
  };
}

/** This view as CSV: one row per statement, blank value, label and source when not asked on the route. */
export function auSurveyCSV(survey) {
  const headers = ['dimension', 'statement_id', 'statement', 'value', 'label', 'source'];
  const rows = survey.sections.flatMap((section) =>
    section.items.map((item) => [section.name, item.id, item.text, item.value === null ? '' : item.value, item.label ?? '', item.source ?? '']),
  );
  return toCSVTable(headers, rows);
}
