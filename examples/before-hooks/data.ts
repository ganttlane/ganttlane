import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. The script is finished (100%); Premiere is a frozen group: Premiere
// itself and its two children cannot be dragged, and the link hook of the example refuses links
// into them.
export const tasks: Task[] = [
  { id: 'script', name: 'Script', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'set', name: 'Set build', start: '2026-03-09', end: '2026-03-13', progress: 60 },
  { id: 'costumes', name: 'Costumes', start: '2026-03-09', end: '2026-03-17', progress: 30 },
  { id: 'lighting', name: 'Lighting plan', start: '2026-03-11', end: '2026-03-18' },
  { id: 'posters', name: 'Posters', start: '2026-03-16', end: '2026-03-19' },
  { id: 'rehearsal', name: 'Rehearsal', start: '2026-03-18', end: '2026-03-20' },
  { id: 'premiere', name: 'Premiere', start: '2026-03-23', end: '2026-03-27', locked: true },
  {
    id: 'previews',
    name: 'Previews',
    parentId: 'premiere',
    start: '2026-03-23',
    end: '2026-03-24',
    locked: true,
  },
  {
    id: 'run',
    name: 'Opening run',
    parentId: 'premiere',
    start: '2026-03-25',
    end: '2026-03-27',
    locked: true,
  },
];

export const links: Link[] = [
  { source: 'script', target: 'set' },
  { source: 'script', target: 'costumes' },
  { source: 'set', target: 'rehearsal' },
  { source: 'costumes', target: 'rehearsal' },
];

/** The tasks of the frozen group: Premiere and its children. */
export const frozen: ReadonlySet<Task['id']> = new Set(
  tasks
    .filter((task) => task.id === 'premiere' || task.parentId === 'premiere')
    .map((task) => task.id),
);
