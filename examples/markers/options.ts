import type { GanttOptions, MarkerInput } from '@ganttlane/dom';

/** Lines at dates: each one has an `id` and a `date`, and usually a `label`. */
export const MARKERS: MarkerInput[] = [
  {
    id: 'freeze',
    date: '2026-03-13',
    // A date without a time is where the day begins; 'end' puts the line where it is over.
    edge: 'end',
    label: 'Songs locked',
    color: '#7c3aed',
  },
  // With no `color` a marker takes the theme's.
  { id: 'wrap', date: '2026-03-27', label: 'Studio wrap' },
  { id: 'release', date: '2026-03-31', label: 'Release', color: '#c2410c' },
];

export const options = {
  markers: MARKERS,
  // Weeks, so that every marker is in view.
  viewMode: 'week',
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions>;
