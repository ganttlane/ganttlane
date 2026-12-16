import type { Link, Task } from '@ganttlane/core';

// Organising a cycling tour: fourteen tasks from February to July 2026, wide enough to scroll in
// both directions, and tall enough that scrolling to a task moves the rows too. "Today" is pinned to
// 15 April (see `options.ts`), which is in the middle of the plan.
export const tasks: Task[] = [
  { id: 'sponsors', name: 'Sponsor search', start: '2026-02-02', end: '2026-06-19', progress: 55 },
  { id: 'route', name: 'Route design', start: '2026-03-16', end: '2026-04-17', progress: 80 },
  { id: 'permits', name: 'Road permits', start: '2026-03-23', end: '2026-05-01', progress: 60 },
  { id: 'hotels', name: 'Hotel bookings', start: '2026-04-06', end: '2026-05-08', progress: 30 },
  { id: 'entries', name: 'Rider entries', start: '2026-03-30', end: '2026-05-15', progress: 40 },
  { id: 'jerseys', name: 'Jersey order', start: '2026-03-30', end: '2026-04-17', progress: 50 },
  { id: 'van', name: 'Support van', start: '2026-04-20', end: '2026-05-01' },
  { id: 'marshals', name: 'Marshals', start: '2026-04-13', end: '2026-05-08', progress: 10 },
  { id: 'review', name: 'Route review', start: '2026-05-11', end: '2026-05-22' },
  { id: 'testride', name: 'Test ride', start: '2026-05-25', end: '2026-06-05' },
  { id: 'roadbook', name: 'Road book', start: '2026-06-08', end: '2026-06-19' },
  { id: 'start', name: 'Tour start', type: 'milestone', start: '2026-06-22' },
  { id: 'tour', name: 'Tour week', start: '2026-06-23', end: '2026-06-26' },
  { id: 'retro', name: 'Debrief', start: '2026-06-29', end: '2026-07-03' },
];

export const links: Link[] = [
  { source: 'route', target: 'van' },
  { source: 'permits', target: 'review' },
  { source: 'hotels', target: 'review' },
  { source: 'marshals', target: 'review' },
  { source: 'entries', target: 'roadbook' },
  { source: 'review', target: 'testride' },
  { source: 'testride', target: 'roadbook' },
  { source: 'roadbook', target: 'start' },
  { source: 'start', target: 'tour' },
  { source: 'tour', target: 'retro' },
];
