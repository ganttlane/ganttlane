import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. A short plan with two groups, two milestones, a spread of progress and
// weekends, so that the bars, the task list, the links, the days off and the today line all have
// something for a theme to colour.
export const tasks: Task[] = [
  { id: 'design', name: 'Design', start: '2026-03-03', end: '2026-03-09', progress: 90 },
  {
    id: 'research',
    name: 'User research',
    parentId: 'design',
    start: '2026-03-03',
    end: '2026-03-04',
    progress: 100,
  },
  {
    id: 'wireframes',
    name: 'Wireframes',
    parentId: 'design',
    start: '2026-03-05',
    end: '2026-03-09',
    progress: 80,
  },
  {
    id: 'sign-off',
    name: 'Sign-off',
    type: 'milestone',
    parentId: 'design',
    start: '2026-03-10',
  },
  { id: 'build', name: 'Build', start: '2026-03-11', end: '2026-03-23', progress: 45 },
  {
    id: 'api',
    name: 'API',
    parentId: 'build',
    start: '2026-03-11',
    end: '2026-03-18',
    progress: 60,
  },
  {
    id: 'web',
    name: 'Web app',
    parentId: 'build',
    start: '2026-03-13',
    end: '2026-03-20',
    progress: 35,
  },
  { id: 'qa', name: 'QA', parentId: 'build', start: '2026-03-19', end: '2026-03-23', progress: 0 },
  { id: 'launch', name: 'Launch', type: 'milestone', start: '2026-03-24' },
];

export const links: Link[] = [
  { source: 'research', target: 'wireframes' },
  { source: 'wireframes', target: 'sign-off' },
  { source: 'sign-off', target: 'api' },
  { source: 'api', target: 'web', type: 'SS' }, // start to start
  { source: 'web', target: 'qa', type: 'FF' }, // finish to finish
  { source: 'qa', target: 'launch' },
];
