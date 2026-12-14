/**
 * Content for playbook version B (/playbook-b), Change CF-C072.
 *
 * CARDS and QUESTIONS are the pilot-exercise findings and the closing questions, held verbatim.
 * OBJECTS names the workbench pieces: the tools that stand on the top table, and three to five
 * objects for each of the five stations, drawn from the SVGs in app/media/workbench/objects/.
 * `src` is relative to app/, so render.js can point an <img> straight at it.
 */

export const CARDS = [
  {
    title: 'Learning and skills',
    found: 'Learning communities and active knowledge exchange were common strengths.',
    act: 'Share ways to turn informal exchange into structured learning.',
  },
  {
    title: 'Sustainability in business',
    found: 'Impact measurement and the viability of circular models were recurring challenges.',
    act: 'Compare repair, reuse and impact-measurement practices.',
  },
  {
    title: 'Leveraging regulation',
    found: 'Several ecosystems saw regulation mainly through the lens of compliance.',
    act: 'Exchange practical examples of regulation supporting innovation.',
  },
  {
    title: 'Digital maturity',
    found: 'Makerspaces, tools and platforms were already available in some ecosystems.',
    act: 'Build on existing tools for skills development and joint work.',
  },
  {
    title: 'Heritage-driven innovation',
    found: 'Practices varied in how living heritage was used as a source of innovation.',
    act: 'Compare ways to work with local materials and knowledge holders.',
  },
  {
    title: 'Ethical governance',
    found: 'Inclusion received attention. Formal consent and governance were areas for reflection.',
    act: 'Share practices for accessible participation and responsible knowledge use.',
  },
];

export const QUESTIONS = [
  'Which practice could your ecosystem share?',
  'Which area would you like to learn about from a peer?',
];

const OBJ = 'media/workbench/objects/';

export const OBJECTS = {
  table: [
    { src: `${OBJ}circularity-needle.svg`, label: 'Needle' },
    { src: `${OBJ}circularity-thread.svg`, label: 'Thread' },
    { src: `${OBJ}circularity-patch.svg`, label: 'Patch' },
    { src: `${OBJ}legislation-paper.svg`, label: 'Stamped paper' },
    { src: `${OBJ}legislation-ruler.svg`, label: 'Ruler' },
    { src: `${OBJ}platforms-laptop.svg`, label: 'Laptop' },
    { src: `${OBJ}platforms-printer.svg`, label: '3D printer' },
    { src: `${OBJ}learning-notebook.svg`, label: 'Notebook' },
    { src: `${OBJ}heritage-swatch.svg`, label: 'Fish-leather swatch' },
    { src: `${OBJ}heritage-tool.svg`, label: 'Hand tool' },
  ],
  business: [
    { src: `${OBJ}circularity-garment.svg`, label: 'Garment' },
    { src: `${OBJ}circularity-needle.svg`, label: 'Needle' },
    { src: `${OBJ}circularity-patch.svg`, label: 'Patch' },
    { src: `${OBJ}circularity-scissors.svg`, label: 'Scissors' },
  ],
  legislation: [
    { src: `${OBJ}legislation-ruler.svg`, label: 'Ruler' },
    { src: `${OBJ}legislation-paper.svg`, label: 'Stamped paper' },
    { src: `${OBJ}legislation-folded-sheet.svg`, label: 'Folded sheet' },
    { src: `${OBJ}legislation-stamp.svg`, label: 'Stamp' },
  ],
  digital: [
    { src: `${OBJ}platforms-laptop.svg`, label: 'Laptop' },
    { src: `${OBJ}platforms-screen.svg`, label: 'Screen' },
    { src: `${OBJ}platforms-printer.svg`, label: '3D printer' },
    { src: `${OBJ}platforms-cable.svg`, label: 'Cable' },
  ],
  learning: [
    { src: `${OBJ}learning-notebook.svg`, label: 'Notebook' },
    { src: `${OBJ}learning-table.svg`, label: 'Table' },
    { src: `${OBJ}learning-chair.svg`, label: 'Chair' },
  ],
  heritage: [
    { src: `${OBJ}heritage-textile.svg`, label: 'Textile' },
    { src: `${OBJ}heritage-swatch.svg`, label: 'Fish-leather swatch' },
    { src: `${OBJ}heritage-tool.svg`, label: 'Hand tool' },
    { src: `${OBJ}heritage-thread.svg`, label: 'Thread' },
  ],
};