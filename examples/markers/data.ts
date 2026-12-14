import type { Link, Task } from '@ganttlane/core';

// March 2026 (the 2nd is a Monday). The markers in `options.ts` stand among these dates.
export const tasks: Task[] = [
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'backend', name: 'Backend', start: '2026-03-09', end: '2026-03-20', progress: 60 },
  { id: 'frontend', name: 'Frontend', start: '2026-03-16', end: '2026-03-27', progress: 30 },
  { id: 'docs', name: 'Docs', start: '2026-03-23', end: '2026-03-31' },
  { id: 'qa', name: 'QA', start: '2026-03-25', end: '2026-04-03' },
  { id: 'release', name: 'Release', type: 'milestone', start: '2026-04-07' },
];

export const links: Link[] = [
  { source: 'design', target: 'frontend' },
  { source: 'backend', target: 'qa' },
  { source: 'qa', target: 'release' },
];
