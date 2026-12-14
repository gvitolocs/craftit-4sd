/**
 * The seat chooser ("Where do you sit in the ecosystem?") shows its twelve
 * options in three category columns. The grouping is presentation only: option
 * ids, routing and scoring all stay in journey.json and pathfinder.js.
 *
 * Groups are keyed by option id. An option no group names still appears, in the
 * last column, in its original order, so a new seat added to the data is never lost.
 */

export const SEAT_GROUPS = [
  {
    id: 'making',
    title: 'Making and learning',
    ids: ['craftsperson', 'designer-artist', 'student', 'several'],
  },
  {
    id: 'running',
    title: 'Running and connecting',
    ids: ['sme', 'entrepreneur', 'cluster-manager', 'incubator'],
  },
  {
    id: 'shaping',
    title: 'Shaping the ecosystem',
    ids: ['policymaker', 'regional-agency', 'researcher', 'project-coordinator'],
  },
];

/**
 * Split seat options into the three columns. Returns [{ id, title, options }],
 * dropping a column that ends up empty. Unmapped options go to the last column.
 */
export function groupSeatOptions(options, groups = SEAT_GROUPS) {
  const byId = new Map(options.map((option) => [option.id, option]));
  const mapped = new Set(groups.flatMap((group) => group.ids));

  const columns = groups.map((group) => ({
    id: group.id,
    title: group.title,
    options: group.ids.map((id) => byId.get(id)).filter(Boolean),
  }));

  const rest = options.filter((option) => !mapped.has(option.id));
  if (rest.length && columns.length) columns[columns.length - 1].options.push(...rest);

  return columns.filter((column) => column.options.length);
}
