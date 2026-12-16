import type { Link, Task } from '@ganttlane/core';

/** Who owns a task. The chart does not know people: this is the application's own id. */
export type PersonId = 'ann' | 'bo' | 'cy';

/** What `task.data` holds. It is the type of `record.task.data` in every slot. */
export interface Meta {
  owner: PersonId;
}

// 2026-03-02 is a Monday.
export const tasks: Task<Meta>[] = [
  {
    id: 'route',
    name: 'Route plan',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 100,
    data: { owner: 'ann' },
  },
  {
    id: 'permits',
    name: 'Road permits',
    start: '2026-03-09',
    end: '2026-03-18',
    progress: 55,
    data: { owner: 'bo' },
  },
  {
    id: 'sponsors',
    name: 'Sponsors',
    start: '2026-03-09',
    end: '2026-03-20',
    progress: 35,
    data: { owner: 'cy' },
  },
  {
    id: 'signup',
    name: 'Sign-up page',
    start: '2026-03-12',
    end: '2026-03-18',
    data: { owner: 'ann' },
  },
  {
    id: 'volunteers',
    name: 'Volunteers',
    start: '2026-03-10',
    end: '2026-03-19',
    progress: 40,
    data: { owner: 'cy' },
  },
  {
    id: 'shirts',
    name: 'Shirts and medals',
    start: '2026-03-16',
    end: '2026-03-25',
    data: { owner: 'bo' },
  },
  {
    id: 'water',
    name: 'Water stations',
    start: '2026-03-18',
    end: '2026-03-27',
    data: { owner: 'ann' },
  },
  {
    id: 'marshals',
    name: 'Marshals',
    start: '2026-03-23',
    end: '2026-03-27',
    data: { owner: 'cy' },
  },
  { id: 'race', name: 'Race week', start: '2026-03-30', end: '2026-04-03', data: { owner: 'bo' } },
];

export const links: Link[] = [
  { source: 'route', target: 'permits' },
  { source: 'route', target: 'sponsors' },
  { source: 'permits', target: 'marshals' },
  { source: 'sponsors', target: 'marshals' },
  { source: 'signup', target: 'marshals' },
  { source: 'marshals', target: 'race' },
];
