import type { Link, Task } from '@ganttlane/core';

export const tasks: Task[] = [
  { id: 'floor-plan', name: 'Floor plan', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'movers', name: 'Book the movers', start: '2026-03-09', end: '2026-03-10', progress: 100 },
  { id: 'cabling', name: 'Network cabling', start: '2026-03-09', end: '2026-03-18', progress: 60 },
  {
    id: 'furniture',
    name: 'Furniture order',
    start: '2026-03-09',
    end: '2026-03-20',
    progress: 40,
  },
  { id: 'packing', name: 'Packing', start: '2026-03-16', end: '2026-03-23', progress: 25 },
  { id: 'passes', name: 'Door passes', start: '2026-03-20', end: '2026-03-24' },
  { id: 'move', name: 'Moving day', start: '2026-03-24', end: '2026-03-25' },
  { id: 'unpacking', name: 'Unpacking', start: '2026-03-26', end: '2026-03-30' },
  { id: 'opening', name: 'Office open', type: 'milestone', start: '2026-03-31' },
];

export const links: Link[] = [
  { source: 'floor-plan', target: 'cabling' },
  { source: 'floor-plan', target: 'furniture' },
  { source: 'cabling', target: 'passes' },
  { source: 'packing', target: 'move' },
  { source: 'move', target: 'unpacking' },
  { source: 'unpacking', target: 'opening' },
];
