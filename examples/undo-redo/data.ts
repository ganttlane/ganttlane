import type { Link, Task } from '@ganttlane/core';

// Making a board game. 2026-03-02 is a Monday. Drag a few bars, draw a link, then undo them one
// by one.
export const tasks: Task[] = [
  { id: 'rules', name: 'Rules draft', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'art', name: 'Artwork', start: '2026-03-04', end: '2026-03-10', progress: 80 },
  { id: 'tests', name: 'Playtests', start: '2026-03-09', end: '2026-03-13', progress: 50 },
  { id: 'cards', name: 'Card layout', start: '2026-03-09', end: '2026-03-17', progress: 30 },
  { id: 'box', name: 'Box design', start: '2026-03-12', end: '2026-03-19' },
  { id: 'rulebook', name: 'Rulebook', start: '2026-03-16', end: '2026-03-19' },
  { id: 'proof', name: 'Proofs', start: '2026-03-18', end: '2026-03-20' },
  { id: 'signoff', name: 'Sign-off', start: '2026-03-23', end: '2026-03-24' },
  { id: 'print', name: 'To the printer', type: 'milestone', start: '2026-03-25' },
  { id: 'teaser', name: 'Teaser', start: '2026-03-24', end: '2026-03-27' },
  { id: 'orders', name: 'Pre-orders', start: '2026-03-27', end: '2026-04-03' },
  { id: 'expo', name: 'Expo', start: '2026-04-01', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'rules', target: 'tests' },
  { source: 'rules', target: 'cards' },
  { source: 'tests', target: 'proof' },
  { source: 'cards', target: 'proof' },
  { source: 'proof', target: 'signoff' },
  { source: 'signoff', target: 'print' },
];
