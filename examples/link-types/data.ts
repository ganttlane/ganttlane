import type { Link, Task } from '@ganttlane/core';

// Painting a mural. One source, Sketch (Monday 2026-03-09 to Thursday 2026-03-12), and nine tasks
// linked to it: two for each link type, one with a lag (a gap after the anchor, positive) and one
// with a lead (a negative lag: the anchors overlap), and one whose link names neither a type nor a
// lag.
//
// A link joins an edge of the source to an edge of the target, `lag` apart:
//   FS  the end of the source   to the start of the target
//   SS  the start of the source to the start of the target
//   FF  the end of the source   to the end of the target
//   SF  the start of the source to the end of the target
// A task with an `end` ends on that day (inclusive); a task with a `duration` lasts that many days.
// The last two hang from targets, not from Sketch: they move because their sources do.
export const tasks: Task[] = [
  { id: 'sketch', name: 'Sketch', start: '2026-03-09', end: '2026-03-12' },

  // FS: starts 2 days after Sketch ends, and 2 days before it ends.
  { id: 'scaffold', name: 'Scaffold · FS +2d', start: '2026-03-15', duration: 3 },
  { id: 'paint', name: 'Paint · FS -2d', start: '2026-03-11', duration: 3 },

  // SS: starts 2 days after Sketch starts, and 2 days before it starts.
  { id: 'priming', name: 'Priming · SS +2d', start: '2026-03-11', duration: 3 },
  { id: 'permit', name: 'Permit · SS -2d', start: '2026-03-07', duration: 3 },

  // FF: ends 2 days after Sketch ends, and 2 days before it ends.
  { id: 'funding', name: 'Funding · FF +2d', start: '2026-03-11', end: '2026-03-14' },
  { id: 'survey', name: 'Wall survey · FF -2d', start: '2026-03-07', end: '2026-03-10' },

  // SF: ends 2 days after Sketch starts, and 2 days before it starts.
  { id: 'helpers', name: 'Helpers · SF +2d', start: '2026-03-07', end: '2026-03-10' },
  { id: 'rinse', name: 'Rinse · SF -2d', start: '2026-03-04', end: '2026-03-06' },

  // No type and no lag: the type is `scheduling.defaultLinkType`, the lag the gap it has now.
  { id: 'posters', name: 'Posters · no type', start: '2026-03-15', duration: 3 },

  // FS: each starts a day after its source ends.
  { id: 'repairs', name: 'Repairs · after Rinse', start: '2026-03-08', duration: 4 },
  { id: 'briefing', name: 'Briefing · after Helpers', start: '2026-03-12', duration: 5 },
];

export const links: Link[] = [
  { source: 'sketch', target: 'scaffold', type: 'FS', lag: 2 },
  { source: 'sketch', target: 'paint', type: 'FS', lag: -2 },
  { source: 'sketch', target: 'priming', type: 'SS', lag: 2 },
  { source: 'sketch', target: 'permit', type: 'SS', lag: -2 },
  { source: 'sketch', target: 'funding', type: 'FF', lag: 2 },
  { source: 'sketch', target: 'survey', type: 'FF', lag: -2 },
  { source: 'sketch', target: 'helpers', type: 'SF', lag: 2 },
  { source: 'sketch', target: 'rinse', type: 'SF', lag: -2 },
  { source: 'sketch', target: 'posters' },
  { source: 'rinse', target: 'repairs', type: 'FS', lag: 1 },
  { source: 'helpers', target: 'briefing', type: 'FS', lag: 1 },
];
