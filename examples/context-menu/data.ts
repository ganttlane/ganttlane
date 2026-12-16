import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. The plan has no weekends (see `options.ts`).
export const tasks: Task[] = [
  { id: 'release', name: 'Release', start: '2026-03-02', end: '2026-03-24' },
  { id: 'design', name: 'Design', parentId: 'release', start: '2026-03-02', end: '2026-03-06' },
  {
    id: 'build',
    name: 'Build',
    parentId: 'release',
    start: '2026-03-07',
    end: '2026-03-14',
    progress: 40,
  },
  { id: 'docs', name: 'Docs', parentId: 'release', start: '2026-03-12', end: '2026-03-17' },
  // A locked task: nothing may change it, so its menu has its items disabled.
  {
    id: 'qa',
    name: 'QA',
    parentId: 'release',
    start: '2026-03-18',
    end: '2026-03-21',
    locked: true,
  },
  { id: 'launch', name: 'Launch', type: 'milestone', parentId: 'release', start: '2026-03-24' },
  { id: 'marketing', name: 'Marketing', start: '2026-03-09', end: '2026-04-03' },
  { id: 'site', name: 'Website', parentId: 'marketing', start: '2026-03-09', end: '2026-03-17' },
  {
    id: 'video',
    name: 'Demo video',
    parentId: 'marketing',
    start: '2026-03-18',
    end: '2026-03-25',
  },
  { id: 'press', name: 'Press kit', parentId: 'marketing', start: '2026-03-23', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'design', target: 'build' },
  { source: 'build', target: 'docs', type: 'SS' },
  { source: 'build', target: 'qa' },
  { source: 'qa', target: 'launch' },
  { source: 'site', target: 'video' },
];
