import type { GanttOptions, MarkerInput } from '@ganttlane/dom';

/** Lines at dates: each one has an `id` and a `date`, and usually a `label`. */
export const MARKERS: MarkerInput[] = [
  {
    id: 'freeze',
    date: '2026-03-13',
    // A date without a time is where the day begins; 'end' puts the line where it is over.
    edge: 'end',
    label: 'Design freeze',
    color: '#7c3aed',
  },
  // With no `color` a marker takes the theme's.
  { id: 'beta', date: '2026-03-30', label: 'Beta' },
  { id: 'launch', date: '2026-04-07', label: 'Launch', color: '#c2410c' },
];

export const options = {
  markers: MARKERS,
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions>;
