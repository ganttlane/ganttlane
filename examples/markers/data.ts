import type { Link, Task } from '@ganttlane/core';

// March 2026 (the 2nd is a Monday), the recording of an album. The markers in `options.ts` stand
// among these dates.
export const tasks: Task[] = [
  { id: 'songs', name: 'Songwriting', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'demos', name: 'Demo takes', start: '2026-03-04', end: '2026-03-13', progress: 100 },
  { id: 'drums', name: 'Drum tracks', start: '2026-03-16', end: '2026-03-19', progress: 60 },
  { id: 'bass', name: 'Bass tracks', start: '2026-03-18', end: '2026-03-24', progress: 30 },
  { id: 'guitars', name: 'Guitars', start: '2026-03-19', end: '2026-03-25', progress: 10 },
  { id: 'vocals', name: 'Vocals', start: '2026-03-23', end: '2026-03-26' },
  { id: 'mix', name: 'Mixing', start: '2026-03-27', end: '2026-03-30' },
  { id: 'out', name: 'Album out', type: 'milestone', start: '2026-03-31' },
  { id: 'artwork', name: 'Cover artwork', start: '2026-03-09', end: '2026-03-25', progress: 40 },
  { id: 'photos', name: 'Press photos', start: '2026-03-23', end: '2026-03-27' },
];

export const links: Link[] = [
  { source: 'songs', target: 'drums' },
  { source: 'drums', target: 'vocals' },
  { source: 'vocals', target: 'mix' },
  { source: 'mix', target: 'out' },
];
