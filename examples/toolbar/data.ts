import type { Link, Task } from '@ganttlane/core';

// March 2026 (the 2nd is a Monday). Fit shows all of it at once.
export const tasks: Task[] = [
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'schema', name: 'Data model', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'backend', name: 'Backend', start: '2026-03-09', end: '2026-03-20', progress: 60 },
  { id: 'frontend', name: 'Frontend', start: '2026-03-16', end: '2026-03-27', progress: 30 },
  { id: 'mobile', name: 'Mobile', start: '2026-03-18', end: '2026-03-31', progress: 10 },
  { id: 'security', name: 'Security review', start: '2026-03-23', end: '2026-03-27' },
  { id: 'docs', name: 'Docs', start: '2026-03-23', end: '2026-03-31' },
  { id: 'qa', name: 'QA', start: '2026-03-25', end: '2026-04-03' },
  { id: 'training', name: 'Training', start: '2026-03-30', end: '2026-04-06' },
  { id: 'release', name: 'Release', type: 'milestone', start: '2026-04-07' },
];

export const links: Link[] = [
  { source: 'schema', target: 'backend' },
  { source: 'design', target: 'frontend' },
  { source: 'backend', target: 'qa' },
  { source: 'qa', target: 'release' },
];
