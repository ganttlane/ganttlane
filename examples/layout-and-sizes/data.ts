import type { Link, Task } from '@ganttlane/core';

// A new tank for an aquarium, ten tasks in March and April 2026: enough rows to be taller than the chart, bars of different lengths,
// progress (the filled part of a bar follows its corners), and a milestone.
export const tasks: Task[] = [
  { id: 'concept', name: 'Concept', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'tank-plan', name: 'Tank plan', start: '2026-03-09', end: '2026-03-13', progress: 100 },
  { id: 'test-tank', name: 'Test tank', start: '2026-03-12', end: '2026-03-20', progress: 70 },
  { id: 'filtration', name: 'Filtration', start: '2026-03-16', end: '2026-03-31', progress: 40 },
  { id: 'rockwork', name: 'Rockwork', start: '2026-03-23', end: '2026-04-07', progress: 25 },
  { id: 'signage', name: 'Signage', start: '2026-03-23', end: '2026-04-03', progress: 10 },
  { id: 'publicity', name: 'Publicity', start: '2026-03-30', end: '2026-04-10' },
  { id: 'water', name: 'Water test', start: '2026-04-08', end: '2026-04-14' },
  { id: 'stocking', name: 'Stocking', start: '2026-04-15', end: '2026-04-16' },
  { id: 'opening', name: 'Opening', type: 'milestone', start: '2026-04-20' },
];

export const links: Link[] = [
  { source: 'concept', target: 'tank-plan' },
  { source: 'tank-plan', target: 'test-tank' },
  { source: 'test-tank', target: 'filtration' },
  { source: 'test-tank', target: 'rockwork' },
  { source: 'filtration', target: 'water' },
  { source: 'rockwork', target: 'water' },
  { source: 'water', target: 'stocking' },
  { source: 'stocking', target: 'opening' },
];
