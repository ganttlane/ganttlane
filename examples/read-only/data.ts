import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. Two kinds of task are out of the user's reach, on top of what the
// `editing` option says for the whole chart:
//  - `locked: true` cannot be moved, resized or given progress, but links may start and end at it;
//  - `linkable: false` cannot be linked at all, but it can be dragged like any other bar.
export const tasks: Task[] = [
  // Finished work is locked: the user cannot drag it, and propagation never moves it either.
  {
    id: 'survey',
    name: 'Site survey',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 100,
    locked: true,
  },
  {
    id: 'design',
    name: 'Load design',
    start: '2026-03-09',
    end: '2026-03-13',
    progress: 100,
    locked: true,
  },
  {
    id: 'traffic',
    name: 'Traffic diversion',
    start: '2026-03-09',
    end: '2026-03-20',
    progress: 70,
  },
  { id: 'steel', name: 'Steel order', start: '2026-03-11', end: '2026-03-18', progress: 50 },
  { id: 'piers', name: 'Pier repair', start: '2026-03-16', end: '2026-03-27', progress: 40 },
  { id: 'deck', name: 'Deck repair', start: '2026-03-16', end: '2026-03-25', progress: 25 },
  // Agreed with the river authority: no dependency may be drawn to or from it.
  {
    id: 'permit',
    name: 'River permit',
    start: '2026-03-18',
    end: '2026-03-20',
    progress: 0,
    linkable: false,
  },
  { id: 'drains', name: 'Drainage', start: '2026-03-19', end: '2026-03-26', progress: 0 },
  { id: 'bearings', name: 'Bearings', start: '2026-03-23', end: '2026-03-27', progress: 0 },
  { id: 'railings', name: 'Railings', start: '2026-03-26', end: '2026-03-27', progress: 0 },
  { id: 'load-test', name: 'Load test', start: '2026-03-30', end: '2026-03-30', progress: 0 },
  { id: 'reopening', name: 'Reopening', type: 'milestone', start: '2026-03-31' },
];

export const links: Link[] = [
  { source: 'survey', target: 'design' },
  { source: 'design', target: 'piers' },
  { source: 'design', target: 'deck' },
  { source: 'deck', target: 'railings' },
  { source: 'piers', target: 'load-test' },
  { source: 'railings', target: 'load-test' },
  { source: 'load-test', target: 'reopening' },
];
