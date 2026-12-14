/** Run from the repo root: node work/review-shots/rerank-eval.mjs [routes=2000] [sample=40]
 *
 * Compares the report's resource picks with and without the nearest-neighbour ranking over simulated routes:
 * - reach: how many published resources can ever be shown, per strand and in total;
 * - duplicates: how often the two picks of one stop are near-duplicates (cosine >= DUPLICATE);
 * - a blind sample for a relevance judgment: cases where the two rankings differ, with the respondent's answers in
 *   that strand and the two pick sets in random order as A and B. Written to work/rerank-eval/sample.json, with the
 *   key in work/rerank-eval/key.json.
 * Routes are random answers through the real router with a fixed seed, so reruns give the same numbers.
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createJourney, getSituation, answer, isComplete, scores, profile } from '../../app/js/pathfinder.js';
import { stageFor, recommend, gapsFor, decodeVector, DUPLICATE } from '../../app/js/recommend.js';

const ROUTES = Number(process.argv[2] || 2000);
const SAMPLE = Number(process.argv[3] || 40);
const load = async (name) => JSON.parse(await readFile(`app/data/${name}.json`, 'utf8'));
const [bank, strands, resources, vectors] = await Promise.all(['journey', 'strands', 'resources', 'resource-vectors'].map(load));
const strandList = Array.isArray(strands) ? strands : strands.strands;

let seed = 20261107;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

function route() {
  let state = createJourney(bank);
  for (let i = 0; i < 60 && !isComplete(state); i++) {
    const options = getSituation(bank, state).options;
    state = answer(bank, state, options[Math.floor(rand() * options.length)].id);
  }
  return state;
}

/** The report's picks for every strand, in report order, sharing one "already shown" set like report.js. */
function picks(state, withGaps) {
  const scoreById = scores(bank, state);
  const prof = profile(bank, state);
  const used = new Set();
  const out = {};
  for (const strand of strandList) {
    const stage = stageFor(scoreById[strand.id]);
    const gaps = withGaps ? gapsFor(state.history, strand.id, vectors, bank.maxStrength) : [];
    const list = stage ? recommend(resources, strand.id, stage, prof.impact, 2, used, gaps, withGaps ? vectors : null) : [];
    list.forEach((r) => used.add(r.id));
    out[strand.id] = list;
  }
  return out;
}

const vec = (id) => (vectors.resources[id] ? decodeVector(vectors.resources[id]) : null);
const cos = (a, b) => (a && b ? a.reduce((s, x, i) => s + x * b[i], 0) : -1);
const tally = () => ({ shown: new Map(), pairs: 0, dupPairs: 0 });
const stats = { old: tally(), new: tally() };
const differing = [];

for (let n = 0; n < ROUTES; n++) {
  const state = route();
  const sets = { old: picks(state, false), new: picks(state, true) };
  for (const kind of ['old', 'new']) {
    for (const [strandId, list] of Object.entries(sets[kind])) {
      for (const r of list) stats[kind].shown.set(`${strandId}:${r.id}`, (stats[kind].shown.get(`${strandId}:${r.id}`) || 0) + 1);
      if (list.length === 2) {
        stats[kind].pairs++;
        if (cos(vec(list[0].id), vec(list[1].id)) >= DUPLICATE) stats[kind].dupPairs++;
      }
    }
  }
  for (const strand of strandList) {
    const a = sets.old[strand.id].map((r) => r.id).join(',');
    const b = sets.new[strand.id].map((r) => r.id).join(',');
    if (a && b && a !== b) differing.push({ state, strand, old: sets.old[strand.id], new: sets.new[strand.id] });
  }
}

const eligibleIds = resources.filter((r) => r.status === 'Published' && r.link).map((r) => r.id);
const reach = (kind) => new Set([...stats[kind].shown.keys()].map((k) => k.split(':')[1]));
console.log(`routes ${ROUTES}; published resources ${eligibleIds.length}`);
for (const kind of ['old', 'new']) {
  const s = stats[kind];
  console.log(`${kind.padEnd(3)} reach ${reach(kind).size}/${eligibleIds.length}; near-duplicate pairs ${s.dupPairs}/${s.pairs}`);
}
for (const strand of strandList) {
  const count = (kind) => [...stats[kind].shown.keys()].filter((k) => k.startsWith(`${strand.id}:`)).length;
  const pool = resources.filter((r) => r.strands.includes(strand.id) && r.status === 'Published' && r.link).length;
  console.log(`  ${strand.id.padEnd(12)} pool ${String(pool).padStart(2)}  old ${String(count('old')).padStart(2)}  new ${String(count('new')).padStart(2)}`);
}
console.log(`stops where the picks differ: ${differing.length} of ${ROUTES * strandList.length}`);

// Blind sample: spread over strands, A/B order random.
const byId = new Map(resources.map((r) => [r.id, r]));
const card = (r) => ({ title: r.name, type: r.type, description: r.description || '', stage: r.stage });
const sample = [];
const key = [];
const perStrand = Math.ceil(SAMPLE / strandList.length);
for (const strand of strandList) {
  const pool = differing.filter((d) => d.strand.id === strand.id);
  for (let i = 0; i < perStrand && pool.length; i++) {
    const d = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const flip = rand() < 0.5;
    const answers = d.state.history
      .filter((h) => h.strand === strand.id)
      .map((h) => ({ topic: bank.scenarios.find((s) => s.id === h.scenarioId)?.topic, answer: h.label }));
    const A = (flip ? d.new : d.old).map((r) => card(byId.get(r.id)));
    const B = (flip ? d.old : d.new).map((r) => card(byId.get(r.id)));
    sample.push({ case: sample.length + 1, strand: strand.name, stageOfRespondent: stageFor(scores(bank, d.state)[strand.id]), answers, A, B });
    key.push({ case: key.length + 1, newIs: flip ? 'A' : 'B' });
  }
}
await mkdir('work/rerank-eval', { recursive: true });
await writeFile('work/rerank-eval/sample.json', JSON.stringify(sample, null, 1));
await writeFile('work/rerank-eval/key.json', JSON.stringify(key, null, 1));
console.log(`blind sample: ${sample.length} cases in work/rerank-eval/sample.json`);
