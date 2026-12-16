import type { Link, Task } from '@ganttlane/core';

// A beekeeper's spring, in March 2026 (the 2nd is a Monday). Fit shows all of it at once.
export const tasks: Task[] = [
  { id: 'checks', name: 'Hive checks', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'frames', name: 'Frame order', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'building', name: 'Frame building', start: '2026-03-09', end: '2026-03-20', progress: 60 },
  { id: 'feeding', name: 'Spring feeding', start: '2026-03-16', end: '2026-03-27', progress: 30 },
  { id: 'swarm', name: 'Swarm watch', start: '2026-03-18', end: '2026-03-31', progress: 10 },
  { id: 'queens', name: 'New queens', start: '2026-03-23', end: '2026-03-27' },
  { id: 'paint', name: 'Hive painting', start: '2026-03-23', end: '2026-03-31' },
  { id: 'supers', name: 'Honey supers', start: '2026-03-23', end: '2026-03-27' },
  { id: 'jars', name: 'Jar order', start: '2026-03-23', end: '2026-03-27' },
  { id: 'honey', name: 'First honey', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'frames', target: 'building' },
  { source: 'checks', target: 'feeding' },
  { source: 'building', target: 'supers' },
  { source: 'supers', target: 'honey' },
];
