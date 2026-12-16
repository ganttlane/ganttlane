import type { Link, Task } from '@ganttlane/core';

// The plan as the server last saved it. Dependent tasks keep following their predecessors, so one
// drag of Kitchen plans moves the ovens, the counter and what comes after them as well.
export const tasks: Task[] = [
  { id: 'plans', name: 'Kitchen plans', start: '2026-03-02', end: '2026-03-06', progress: 60 },
  { id: 'suppliers', name: 'Flour suppliers', start: '2026-03-04', end: '2026-03-13' },
  { id: 'ovens', name: 'Oven install', start: '2026-03-09', end: '2026-03-18' },
  { id: 'counter', name: 'Counter and shelves', start: '2026-03-09', end: '2026-03-17' },
  { id: 'hiring', name: 'Hire bakers', start: '2026-03-11', end: '2026-03-19' },
  { id: 'recipes', name: 'Recipe trials', start: '2026-03-16', end: '2026-03-20' },
  { id: 'signage', name: 'Shop sign', start: '2026-03-18', end: '2026-03-25' },
  { id: 'training', name: 'Staff training', start: '2026-03-23', duration: 5 },
  { id: 'opening', name: 'Opening day', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'plans', target: 'ovens' },
  { source: 'plans', target: 'counter' },
  { source: 'suppliers', target: 'recipes' },
  { source: 'ovens', target: 'training' },
  { source: 'counter', target: 'signage' },
  { source: 'hiring', target: 'training' },
  { source: 'training', target: 'opening' },
];
