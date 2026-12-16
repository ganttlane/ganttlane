import type { Link, Task } from '@ganttlane/core';

// The starting point of the application's own state: the chart never changes these arrays.
export const tasks: Task[] = [
  { id: 'lease', name: 'Lease and permits', start: '2026-03-02', end: '2026-03-06', progress: 60 },
  { id: 'hiring', name: 'Hiring', start: '2026-03-04', end: '2026-03-17', progress: 40 },
  { id: 'fit-out', name: 'Room fit-out', start: '2026-03-09', end: '2026-03-20' },
  { id: 'records', name: 'Patient records', start: '2026-03-12', end: '2026-03-19' },
  { id: 'equipment', name: 'Equipment delivery', start: '2026-03-16', end: '2026-03-20' },
  { id: 'booking', name: 'Online booking', start: '2026-03-18', end: '2026-03-27' },
  { id: 'training', name: 'Staff training', start: '2026-03-23', duration: 5 },
  { id: 'inspection', name: 'Inspection', start: '2026-03-23', end: '2026-03-27' },
  { id: 'opening', name: 'Opening day', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'lease', target: 'fit-out' },
  { source: 'fit-out', target: 'inspection' },
  { source: 'equipment', target: 'inspection' },
  { source: 'hiring', target: 'training' },
  { source: 'training', target: 'opening' },
  { source: 'inspection', target: 'opening' },
];
