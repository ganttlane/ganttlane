import type { Link, Task } from '@ganttlane/core';

// A street party, with bad input on purpose. The chart never throws on it: it reports each problem
// as an `Issue` (`gantt.getIssues()`, `onIssues`), keeps the rest of the data, and draws what it
// can.
// 2026-03-02 is a Monday; a task with an `end` ends on that day (inclusive).
export const tasks: Task[] = [
  { id: 'permit', name: 'Permit', start: '2026-03-02', end: '2026-03-06' },
  { id: 'posters', name: 'Posters', start: '2026-03-09', end: '2026-03-13' },

  // `end-before-start` (error): the end is a day before the start. The task has no bar.
  { id: 'band', name: 'Band', start: '2026-03-16', end: '2026-03-12' },

  // `invalid-date` (error): the start is no date. The task has no bar.
  { id: 'games', name: 'Games', start: 'next tuesday', duration: 3 },

  // `misaligned` (warning): the data step is a day, and 10:30 is not a multiple of it. The task
  // is kept, and its start is aligned (`scheduling.alignInput`); `suggested` says to what.
  { id: 'food', name: 'Food order', start: '2026-03-16T10:30', duration: 2 },

  // Two tasks that wait for each other, see the links.
  { id: 'stalls', name: 'Stalls', start: '2026-03-09', end: '2026-03-11' },
  { id: 'layout', name: 'Layout', start: '2026-03-11', end: '2026-03-13' },

  // Nothing wrong with these two.
  { id: 'budget', name: 'Budget', start: '2026-03-02', end: '2026-03-06' },
  { id: 'shop', name: 'Shopping', start: '2026-03-09', end: '2026-03-13' },
];

export const links: Link[] = [
  { source: 'permit', target: 'posters' },
  // `unknown-link-task` (error): there is no task `ghost`. The link is dropped.
  { source: 'posters', target: 'ghost' },
  // `cycle` (error): the Layout waits for the Stalls, which wait for it. The links are kept and
  // drawn, dashed and red, and scheduling ignores them.
  { source: 'stalls', target: 'layout' },
  { source: 'layout', target: 'stalls' },
  { source: 'budget', target: 'shop' },
];

// The same plan without the mistakes: what the button puts in.
export const fixedTasks: Task[] = [
  { id: 'permit', name: 'Permit', start: '2026-03-02', end: '2026-03-06' },
  { id: 'posters', name: 'Posters', start: '2026-03-09', end: '2026-03-13' },
  { id: 'band', name: 'Band', start: '2026-03-16', end: '2026-03-18' },
  { id: 'games', name: 'Games', start: '2026-03-17', duration: 3 },
  { id: 'food', name: 'Food order', start: '2026-03-16', duration: 2 },
  { id: 'stalls', name: 'Stalls', start: '2026-03-09', end: '2026-03-11' },
  { id: 'layout', name: 'Layout', start: '2026-03-12', end: '2026-03-14' },
  { id: 'budget', name: 'Budget', start: '2026-03-02', end: '2026-03-06' },
  { id: 'shop', name: 'Shopping', start: '2026-03-09', end: '2026-03-13' },
];

export const fixedLinks: Link[] = [
  { source: 'permit', target: 'posters' },
  { source: 'posters', target: 'band' },
  { source: 'stalls', target: 'layout' },
  { source: 'budget', target: 'shop' },
];
