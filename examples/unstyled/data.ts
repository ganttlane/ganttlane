import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. A festival, with every kind of thing a stylesheet has to draw: phases
// with children, finished work that is locked (`data-locked`), a milestone, links of
// two types, and one bar that starts on a Saturday, a day off, so that it is in conflict
// (`data-conflict`).
export const tasks: Task[] = [
  {
    id: 'programme',
    name: 'Programme',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 100,
    locked: true,
  },
  {
    id: 'headliners',
    name: 'Headliners',
    parentId: 'programme',
    start: '2026-03-02',
    end: '2026-03-03',
    progress: 100,
    locked: true,
  },
  {
    id: 'timetable',
    name: 'Timetable',
    parentId: 'programme',
    start: '2026-03-04',
    end: '2026-03-06',
    progress: 100,
    locked: true,
  },
  { id: 'site', name: 'Site build', start: '2026-03-09', end: '2026-03-20', progress: 45 },
  {
    id: 'stages',
    name: 'Stages',
    parentId: 'site',
    start: '2026-03-09',
    end: '2026-03-17',
    progress: 70,
  },
  {
    id: 'power',
    name: 'Power and light',
    parentId: 'site',
    start: '2026-03-11',
    end: '2026-03-20',
    progress: 30,
  },
  {
    id: 'fencing',
    name: 'Fencing',
    parentId: 'site',
    start: '2026-03-16',
    end: '2026-03-20',
    progress: 10,
  },
  // Starts on a Saturday: a day off, so the bar is in conflict.
  { id: 'volunteers', name: 'Volunteer day', start: '2026-03-21', end: '2026-03-24', progress: 10 },
  { id: 'stalls', name: 'Food stalls', start: '2026-03-18', end: '2026-03-25', progress: 20 },
  { id: 'signs', name: 'Signs and maps', start: '2026-03-23', end: '2026-03-26', progress: 0 },
  { id: 'safety', name: 'Safety check', start: '2026-03-25', end: '2026-03-27', progress: 0 },
  { id: 'gates', name: 'Gates open', type: 'milestone', start: '2026-03-30' },
];

export const links: Link[] = [
  { source: 'programme', target: 'site' },
  { source: 'stages', target: 'power', type: 'SS' }, // start to start
  { source: 'site', target: 'safety' },
  { source: 'volunteers', target: 'safety' },
  { source: 'safety', target: 'gates' },
];
