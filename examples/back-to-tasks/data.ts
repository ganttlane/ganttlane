import type { Link, Task } from '@ganttlane/core';

// A sailing regatta, in two stretches of work with half a year between them: the preparations in
// the spring and the racing in September. Moorings is listed last, so that a spring bar is at the foot
// of the chart as it opens.
export const tasks: Task[] = [
  { id: 'notice', name: 'Notice of race', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'sponsors', name: 'Sponsors', start: '2026-03-09', end: '2026-03-27', progress: 60 },
  { id: 'safety', name: 'Safety plan', start: '2026-03-16', end: '2026-03-20', progress: 40 },
  { id: 'entries', name: 'Entry system', start: '2026-03-23', end: '2026-03-26', progress: 20 },
  { id: 'open', name: 'Entries open', type: 'milestone', start: '2026-03-27' },
  { id: 'volunteers', name: 'Volunteers', start: '2026-03-16', end: '2026-04-03' },
  { id: 'course', name: 'Race course', start: '2026-03-23', end: '2026-04-02' },
  { id: 'racing', name: 'Autumn series', start: '2026-09-07', end: '2026-09-18' },
  { id: 'haulout', name: 'Haul-out', start: '2026-09-21', end: '2026-10-02' },
  { id: 'moorings', name: 'Moorings', start: '2026-03-09', end: '2026-03-27', progress: 30 },
];

export const links: Link[] = [
  { source: 'notice', target: 'safety' },
  { source: 'safety', target: 'entries' },
  { source: 'entries', target: 'open' },
  { source: 'racing', target: 'haulout' },
];
