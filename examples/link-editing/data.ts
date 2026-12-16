import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. Some tasks, such as the plant order and the lighting, have no links yet:
// draw some.
export const tasks: Task[] = [
  { id: 'plan', name: 'Garden plan', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'fence', name: 'Fence repair', start: '2026-03-04', end: '2026-03-11', progress: 80 },
  { id: 'paths', name: 'Paths', start: '2026-03-09', end: '2026-03-13', progress: 60 },
  { id: 'watering', name: 'Irrigation', start: '2026-03-09', end: '2026-03-17', progress: 30 },
  { id: 'pond', name: 'Pond', start: '2026-03-11', end: '2026-03-19' },
  { id: 'plants', name: 'Plant order', start: '2026-03-16', end: '2026-03-19' },
  { id: 'beds', name: 'Soil and beds', start: '2026-03-18', end: '2026-03-24' },
  { id: 'shed', name: 'Tool shed', start: '2026-03-20', end: '2026-03-27' },
  { id: 'planting', name: 'Planting', start: '2026-03-25', end: '2026-03-27' },
  { id: 'lights', name: 'Lighting', start: '2026-03-27', end: '2026-03-30' },
  { id: 'open-day', name: 'Open day', type: 'milestone', start: '2026-03-31' },
];

export const links: Link[] = [
  { source: 'plan', target: 'paths' },
  { source: 'plan', target: 'watering' },
  { source: 'paths', target: 'beds' },
  { source: 'watering', target: 'beds' },
  { source: 'beds', target: 'planting' },
  // `editable: false`: the menu of this link does not offer to remove it (the click still selects).
  { source: 'planting', target: 'open-day', editable: false },
];
