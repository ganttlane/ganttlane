import type { Link, Task } from '@ganttlane/core';

// A season of a podcast: twelve tasks in one quarter. The plan is short on purpose: the chart is
// about what happens when you scroll past its end.
export const tasks: Task[] = [
  { id: 'design', name: 'Season design', start: '2026-03-02', end: '2026-03-13', progress: 100 },
  { id: 'guests', name: 'Guest booking', start: '2026-03-09', end: '2026-03-27', progress: 70 },
  { id: 'scripts', name: 'Episode scripts', start: '2026-03-16', end: '2026-04-03', progress: 50 },
  { id: 'artwork', name: 'Cover art', start: '2026-03-16', end: '2026-03-20', progress: 80 },
  { id: 'recording', name: 'Recording', start: '2026-03-30', end: '2026-04-06' },
  { id: 'trailer', name: 'Trailer', start: '2026-03-23', end: '2026-03-30', progress: 20 },
  { id: 'pilot', name: 'Pilot edit', start: '2026-03-23', end: '2026-04-03', progress: 30 },
  { id: 'teaser', name: 'Trailer out', type: 'milestone', start: '2026-03-31' },
  { id: 'episodes', name: 'Weekly episodes', start: '2026-04-13', end: '2026-06-12' },
  {
    id: 'sponsors',
    name: 'Sponsor outreach',
    start: '2026-03-09',
    end: '2026-04-03',
    progress: 40,
  },
  { id: 'page', name: 'Show page', start: '2026-03-23', end: '2026-03-31' },
  { id: 'listings', name: 'Listings', start: '2026-04-01', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'design', target: 'scripts' },
  { source: 'design', target: 'artwork' },
  { source: 'guests', target: 'recording' },
  { source: 'artwork', target: 'trailer' },
  { source: 'artwork', target: 'page' },
  { source: 'trailer', target: 'teaser' },
  { source: 'pilot', target: 'episodes' },
  { source: 'page', target: 'listings' },
];
