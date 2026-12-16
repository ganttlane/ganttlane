import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. Four weeks of getting a conference ready around a fixed "today"
// (2026-03-18, see `options.ts`), so the today line crosses the middle of the plan and the
// weekends show.
export const tasks: Task[] = [
  { id: 'cfp', name: 'Call for talks', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'venue', name: 'Venue booking', start: '2026-03-02', end: '2026-03-04', progress: 100 },
  { id: 'selection', name: 'Talk selection', start: '2026-03-09', end: '2026-03-13', progress: 90 },
  { id: 'sponsors', name: 'Sponsor deals', start: '2026-03-12', end: '2026-03-24', progress: 55 },
  { id: 'travel', name: 'Speaker travel', start: '2026-03-16', end: '2026-03-25', progress: 25 },
  { id: 'programme', name: 'Printed programme', start: '2026-03-18', end: '2026-03-24' },
  { id: 'catering', name: 'Catering order', start: '2026-03-19', end: '2026-03-27' },
  { id: 'av', name: 'Sound and screens', start: '2026-03-23', end: '2026-03-27' },
  { id: 'badges', name: 'Badges', start: '2026-03-25', end: '2026-03-27' },
  { id: 'rehearsal', name: 'Rehearsal', start: '2026-03-26', end: '2026-03-27' },
  { id: 'doors', name: 'Doors open', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'cfp', target: 'selection' },
  { source: 'selection', target: 'travel' },
  { source: 'sponsors', target: 'rehearsal' },
  { source: 'travel', target: 'rehearsal' },
  { source: 'rehearsal', target: 'doors' },
];
