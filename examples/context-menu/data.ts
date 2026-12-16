import type { Link, Task } from '@ganttlane/core';

// An evening pottery course. 2026-03-02 is a Monday. The plan has no weekends (see `options.ts`).
export const tasks: Task[] = [
  { id: 'course', name: 'Course', start: '2026-03-02', end: '2026-03-24' },
  { id: 'clay', name: 'Clay order', parentId: 'course', start: '2026-03-02', end: '2026-03-06' },
  {
    id: 'classes',
    name: 'Classes',
    parentId: 'course',
    start: '2026-03-07',
    end: '2026-03-14',
    progress: 40,
  },
  { id: 'glazing', name: 'Glazing', parentId: 'course', start: '2026-03-12', end: '2026-03-17' },
  // A locked task: nothing may change it, so its menu has its items disabled.
  {
    id: 'firing',
    name: 'Kiln firing',
    parentId: 'course',
    start: '2026-03-18',
    end: '2026-03-21',
    locked: true,
  },
  { id: 'show', name: 'Show night', type: 'milestone', parentId: 'course', start: '2026-03-24' },
  { id: 'promo', name: 'Promotion', start: '2026-03-09', end: '2026-04-03' },
  { id: 'flyers', name: 'Flyers', parentId: 'promo', start: '2026-03-09', end: '2026-03-17' },
  {
    id: 'video',
    name: 'Short video',
    parentId: 'promo',
    start: '2026-03-18',
    end: '2026-03-25',
  },
  { id: 'intake', name: 'Next intake', parentId: 'promo', start: '2026-03-23', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'clay', target: 'classes' },
  { source: 'classes', target: 'glazing', type: 'SS' },
  { source: 'classes', target: 'firing' },
  { source: 'firing', target: 'show' },
  { source: 'flyers', target: 'video' },
];
