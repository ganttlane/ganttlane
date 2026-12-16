import type { Link, Task } from '@ganttlane/core';

// Planning a wedding. 2026-03-02 is a Monday. A task with an `end` ends on that day (inclusive);
// a task with a `duration` lasts that many days.
export const tasks: Task[] = [
  { id: 'venue', name: 'Venue', start: '2026-03-02', end: '2026-03-06', progress: 60 },
  { id: 'guests', name: 'Guest list', start: '2026-03-09', end: '2026-03-18', progress: 40 },
  { id: 'invites', name: 'Invitations', start: '2026-03-09', end: '2026-03-20', progress: 10 },
  { id: 'seating', name: 'Seating plan', start: '2026-03-19', end: '2026-03-27' },
  { id: 'rsvp', name: 'RSVPs', start: '2026-03-23', duration: 5 },
  { id: 'outfits', name: 'Outfits', start: '2026-03-20', end: '2026-03-27' },
  { id: 'wedding', name: 'Wedding day', type: 'milestone', start: '2026-03-30' },
  { id: 'photos', name: 'Photos', start: '2026-03-30', duration: 2 },
  { id: 'album', name: 'Album', start: '2026-04-01', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'venue', target: 'invites' }, // finish-to-start, the default type
  { source: 'invites', target: 'rsvp' },
  { source: 'rsvp', target: 'wedding' },
  { source: 'guests', target: 'seating' },
  { source: 'outfits', target: 'photos' },
  { source: 'photos', target: 'album' },
];
