import type { Link, Task } from '@ganttlane/core';

// The same plan as `locale-and-strings`, with names in Arabic. The dates are what they are in any
// language: ISO strings, and a task that starts later has a later date, whichever way the chart
// runs. 2026-03-02 is a Monday; the weekend of the locale (Friday and Saturday for `ar-EG`) is
// shaded, and the days of the tasks below do not depend on it.
export const tasks: Task[] = [
  { id: 'brief', name: 'الإحاطة', start: '2026-03-02', end: '2026-03-02', progress: 100 },
  { id: 'design', name: 'التصميم', start: '2026-03-03', end: '2026-03-05', progress: 100 },
  { id: 'build', name: 'البناء', start: '2026-03-09', end: '2026-03-24', progress: 35 },
  { id: 'docs', name: 'التوثيق', start: '2026-03-16', end: '2026-03-20', progress: 60 },
  { id: 'review', name: 'المراجعة', start: '2026-03-25', end: '2026-03-26', progress: 0 },
  { id: 'launch', name: 'الإطلاق', type: 'milestone', start: '2026-03-27' },
];

export const links: Link[] = [
  { source: 'brief', target: 'design' },
  { source: 'design', target: 'build' },
  { source: 'build', target: 'docs', type: 'SS' },
  { source: 'build', target: 'review' },
  { source: 'review', target: 'launch' },
];
