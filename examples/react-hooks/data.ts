import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday.
export const tasks: Task[] = [
  { id: 'brief', name: 'Brief', start: '2026-03-02', end: '2026-03-04', progress: 100 },
  { id: 'design', name: 'Stand design', start: '2026-03-05', end: '2026-03-13', progress: 70 },
  { id: 'build', name: 'Stand build', start: '2026-03-16', end: '2026-03-27', progress: 40 },
  { id: 'graphics', name: 'Graphics', start: '2026-03-16', end: '2026-04-03', progress: 20 },
  { id: 'giveaways', name: 'Giveaways', start: '2026-03-09', end: '2026-03-18', progress: 50 },
  { id: 'travel', name: 'Travel booking', start: '2026-03-11', end: '2026-03-19' },
  { id: 'demo', name: 'Product demo', start: '2026-03-18', end: '2026-03-27' },
  { id: 'leaflets', name: 'Leaflets', start: '2026-03-25', end: '2026-04-01' },
  { id: 'team', name: 'Team briefing', start: '2026-03-30', end: '2026-04-03' },
  { id: 'setup', name: 'Setup on site', start: '2026-04-06', end: '2026-04-10' },
  { id: 'fair', name: 'Fair opens', type: 'milestone', start: '2026-04-13' },
];

export const links: Link[] = [
  { source: 'brief', target: 'design' },
  { source: 'design', target: 'build' },
  { source: 'design', target: 'graphics' },
  { source: 'build', target: 'setup' },
  { source: 'graphics', target: 'setup' },
  { source: 'leaflets', target: 'setup' },
  { source: 'setup', target: 'fair' },
];
