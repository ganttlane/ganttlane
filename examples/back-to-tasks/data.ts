import type { Link, Task } from '@ganttlane/core';

// Two stretches of work with half a year between them.
export const tasks: Task[] = [
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'build', name: 'Build', start: '2026-03-16', end: '2026-03-31', progress: 60 },
  { id: 'launch', name: 'Launch', type: 'milestone', start: '2026-04-02' },
  { id: 'review', name: 'Review', start: '2026-09-07', end: '2026-09-18' },
  { id: 'upgrade', name: 'Upgrade', start: '2026-09-21', end: '2026-10-02' },
];

export const links: Link[] = [
  { source: 'design', target: 'build' },
  { source: 'build', target: 'launch' },
  { source: 'review', target: 'upgrade' },
];
