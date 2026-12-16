import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday.
export const tasks: Task[] = [
  { id: 'courses', name: 'Course list', start: '2026-03-02', end: '2026-03-04', progress: 100 },
  { id: 'timetable', name: 'Timetable', start: '2026-03-05', end: '2026-03-11', progress: 80 },
  { id: 'lessons', name: 'Lesson plans', start: '2026-03-12', end: '2026-03-20', progress: 30 },
  // Locked: the arrow keys leave it to the chart, which scrolls.
  { id: 'audit', name: 'Room audit', start: '2026-03-12', end: '2026-03-18', locked: true },
  { id: 'books', name: 'Textbook order', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'rota', name: 'Staff rota', start: '2026-03-04', end: '2026-03-10', progress: 60 },
  { id: 'it', name: 'Pupil accounts', start: '2026-03-09', end: '2026-03-17' },
  { id: 'clubs', name: 'Club sign-ups', start: '2026-03-09', end: '2026-03-13' },
  { id: 'buses', name: 'Bus routes', start: '2026-03-10', end: '2026-03-13' },
  { id: 'packs', name: 'Welcome packs', start: '2026-03-11', end: '2026-03-16' },
  { id: 'canteen', name: 'Canteen menu', start: '2026-03-13', end: '2026-03-18' },
  { id: 'library', name: 'Library restock', start: '2026-03-16', end: '2026-03-19' },
  { id: 'parents', name: 'Parent meetings', start: '2026-03-12', end: '2026-03-18' },
  { id: 'induction', name: 'Induction', start: '2026-03-23', end: '2026-03-25' },
  { id: 'term', name: 'Term starts', type: 'milestone', start: '2026-03-26' },
];

export const links: Link[] = [
  { source: 'courses', target: 'timetable' },
  { source: 'timetable', target: 'lessons' },
  { source: 'lessons', target: 'induction' },
  { source: 'induction', target: 'term' },
  { source: 'books', target: 'library' },
];
