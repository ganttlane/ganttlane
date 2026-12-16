import type { Link, Task } from '@ganttlane/core';

// An orchestra's concert season. 2026-03-30 is a Monday. A bare date is a whole day (an `end` is
// the last day, inclusive); a date with a time is a timed task. So the plan has two scales in it:
// days of work, and concert day (Tuesday 14 April) hour by hour. The concert-day tasks are slivers
// in the week view and real bars in the hour view: switch the view mode to see both.
export const tasks: Task[] = [
  { id: 'scores', name: 'Scores', start: '2026-03-30', end: '2026-04-01', progress: 100 },
  { id: 'strings', name: 'Strings', start: '2026-04-02', end: '2026-04-08', progress: 100 },
  { id: 'winds', name: 'Winds', start: '2026-04-02', end: '2026-04-09', progress: 80 },
  { id: 'tickets', name: 'Ticket sales', start: '2026-04-06', end: '2026-04-17', progress: 40 },
  { id: 'tutti', name: 'Tutti', start: '2026-04-10', end: '2026-04-13', progress: 30 },

  { id: 'stage', name: 'Stage setup', start: '2026-04-14T08:00', end: '2026-04-14T09:00' },
  { id: 'soundcheck', name: 'Sound check', start: '2026-04-14T09:00', end: '2026-04-14T10:30' },
  { id: 'dress', name: 'Dress rehearsal', start: '2026-04-14T10:30', end: '2026-04-14T12:00' },
  { id: 'doors', name: 'Doors open', start: '2026-04-14T13:00', end: '2026-04-14T14:00' },
  { id: 'concert', name: 'Concert', type: 'milestone', start: '2026-04-14T14:00' },

  { id: 'recording', name: 'Recording edit', start: '2026-04-15', end: '2026-04-24' },
  { id: 'tour', name: 'Tour planning', start: '2026-04-20', end: '2026-04-30' },
  { id: 'wrap', name: 'Wrap-up', start: '2026-04-27', end: '2026-04-30' },
];

export const links: Link[] = [
  { source: 'scores', target: 'strings' },
  { source: 'scores', target: 'winds' },
  { source: 'strings', target: 'tutti' },
  { source: 'winds', target: 'tutti' },
  { source: 'tutti', target: 'stage' },
  { source: 'stage', target: 'soundcheck' },
  { source: 'soundcheck', target: 'dress' },
  { source: 'dress', target: 'doors' },
  { source: 'doors', target: 'concert' },
  { source: 'concert', target: 'recording' },
  { source: 'recording', target: 'wrap' },
];
