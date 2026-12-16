import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. The tasks last 1, 2, 3, 5, 10 and 12 working days, so that
// the tooltip's "working days" line meets the plural forms of a language: Ukrainian says
// "1 робочий день", "3 робочі дні" and "5 робочих днів" (and "12 робочих днів").
export const tasks: Task[] = [
  { id: 'script', name: 'Script lock', start: '2026-03-02', end: '2026-03-02', progress: 100 },
  { id: 'casting', name: 'Casting', start: '2026-03-03', end: '2026-03-05', progress: 100 },
  { id: 'sets', name: 'Set building', start: '2026-03-09', end: '2026-03-13', progress: 90 },
  {
    id: 'shoot',
    name: 'Principal photography',
    start: '2026-03-09',
    end: '2026-03-24',
    progress: 35,
  },
  { id: 'second-unit', name: 'Second unit', start: '2026-03-16', end: '2026-03-20', progress: 60 },
  { id: 'score', name: 'Original score', start: '2026-03-16', end: '2026-03-27', progress: 20 },
  { id: 'rough-cut', name: 'Rough cut', start: '2026-03-25', end: '2026-03-26', progress: 0 },
  { id: 'screening', name: 'Cast screening', type: 'milestone', start: '2026-03-27' },
  { id: 'trailer', name: 'Teaser trailer', start: '2026-03-25', end: '2026-03-31', progress: 0 },
];

export const links: Link[] = [
  { source: 'script', target: 'casting' },
  { source: 'casting', target: 'shoot' },
  { source: 'shoot', target: 'second-unit', type: 'SS' },
  { source: 'shoot', target: 'rough-cut' },
  { source: 'rough-cut', target: 'screening' },
];
