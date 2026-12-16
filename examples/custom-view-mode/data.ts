import type { Link, Task } from '@ganttlane/core';

// A season in a vineyard, planned in two-week sprints that start on a Monday: sprint 5 is 9 to 20
// March, sprint 6 23 March to 3 April, and so on. Most tasks fill whole sprints; the three long ones
// (the upkeep of the vines, the cellar door season and the hiring of pickers) are what the quarter
// view is for.
export const tasks: Task[] = [
  { id: 'pruning', name: 'Pruning', start: '2026-03-09', end: '2026-03-20', progress: 100 },
  { id: 'ties', name: 'Tying canes', start: '2026-03-23', end: '2026-04-03', progress: 70 },
  { id: 'trellis', name: 'Trellis repairs', start: '2026-03-09', end: '2026-04-03', progress: 60 },
  { id: 'budbreak', name: 'Bud break', type: 'milestone', start: '2026-04-06' },
  { id: 'spraying', name: 'First spray', start: '2026-04-06', end: '2026-04-17' },
  { id: 'bottling', name: 'Bottling', start: '2026-03-23', end: '2026-04-17', progress: 40 },
  { id: 'shoots', name: 'Shoot thinning', start: '2026-04-20', end: '2026-05-01' },
  { id: 'planting', name: 'New vines', start: '2026-04-06', end: '2026-05-01', progress: 10 },
  { id: 'wires', name: 'Canopy wires', start: '2026-05-04', end: '2026-05-15' },
  { id: 'harvest', name: 'Harvest', type: 'milestone', start: '2026-09-07' },

  { id: 'upkeep', name: 'Vineyard upkeep', start: '2026-03-09', end: '2026-08-21', progress: 30 },
  { id: 'tours', name: 'Cellar door season', start: '2026-04-20', end: '2026-09-04' },
  { id: 'pickers', name: 'Hiring pickers', start: '2026-03-09', end: '2026-07-24', progress: 20 },
];

export const links: Link[] = [
  { source: 'pruning', target: 'ties' },
  { source: 'ties', target: 'budbreak' },
  { source: 'ties', target: 'spraying' },
  { source: 'trellis', target: 'planting' },
  { source: 'spraying', target: 'shoots' },
  { source: 'shoots', target: 'wires' },
  { source: 'wires', target: 'harvest' },
];
