import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday.
export const tasks: Task[] = [
  { id: 'brief', name: 'Brief', start: '2026-03-02', end: '2026-03-04', progress: 100 },
  { id: 'design', name: 'Design', start: '2026-03-05', end: '2026-03-13', progress: 70 },
  { id: 'permits', name: 'Fire permits', start: '2026-03-09', end: '2026-03-13', progress: 50 },
  { id: 'racking', name: 'Racking', start: '2026-03-16', end: '2026-03-20', progress: 20 },
  { id: 'doors', name: 'Dock doors', start: '2026-03-10', end: '2026-03-18', progress: 40 },
  { id: 'wiring', name: 'Power and data', start: '2026-03-16', end: '2026-03-20' },
  { id: 'scanners', name: 'Scanner order', start: '2026-03-06', end: '2026-03-12', progress: 90 },
  { id: 'hiring', name: 'Hire pickers', start: '2026-03-09', end: '2026-03-19', progress: 30 },
  { id: 'marking', name: 'Floor marking', start: '2026-03-13', end: '2026-03-19' },
  { id: 'training', name: 'Safety course', start: '2026-03-04', end: '2026-03-11', progress: 60 },
  { id: 'trial', name: 'Trial run', start: '2026-04-06', end: '2026-04-10' },
  { id: 'go-live', name: 'Go live', type: 'milestone', start: '2026-04-13' },
];

export const links: Link[] = [
  { source: 'brief', target: 'design' },
  { source: 'design', target: 'racking' },
  { source: 'design', target: 'wiring' },
  { source: 'racking', target: 'trial' },
  { source: 'wiring', target: 'trial' },
  { source: 'hiring', target: 'trial' },
  { source: 'trial', target: 'go-live' },
];
