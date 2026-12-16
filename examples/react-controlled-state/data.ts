import type { Link, Task } from '@ganttlane/core';

// A summer camp; 2026-03-02 is a Monday. The tasks are written in four different shapes on purpose: when a drag
// is written back into them with `patchTasks`, each one keeps the shape it has (an ISO string
// stays an ISO string, a `duration` stays a `duration`, a `Date` stays a `Date`, epoch ms stay a
// number), and the inspector under the chart shows that.
//
// `new Date(2026, 2, 16)` is local midnight of 16 March. A number is read the same way, through
// the local clock, so it is made from a `Date` here: an epoch literal would land on another day
// in some time zone.
export const tasks: Task[] = [
  // Phase: Programme, with two children. ISO strings, and a `duration` instead of an `end`.
  { id: 'programme', name: 'Programme', start: '2026-03-02', end: '2026-03-13' },
  {
    id: 'activities',
    name: 'Activities',
    parentId: 'programme',
    start: '2026-03-02',
    end: '2026-03-06',
  },
  { id: 'menus', name: 'Menus', parentId: 'programme', start: '2026-03-09', duration: 5 },
  // Phase: Camp setup. Epoch milliseconds, and `Date` objects.
  { id: 'setup', name: 'Camp setup', start: '2026-03-16', end: '2026-03-27' },
  {
    id: 'tents',
    name: 'Tents',
    parentId: 'setup',
    start: new Date(2026, 2, 16).getTime(),
    end: new Date(2026, 2, 27).getTime(),
  },
  {
    id: 'kitchen',
    name: 'Field kitchen',
    parentId: 'setup',
    start: new Date(2026, 2, 18),
    end: new Date(2026, 2, 27),
  },
  { id: 'arrival', name: 'Arrival day', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'activities', target: 'menus' },
  { source: 'programme', target: 'setup' },
  { source: 'setup', target: 'arrival' },
];
