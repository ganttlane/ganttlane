import type { Link, Task } from '@ganttlane/core';

/** What `task.data` holds: who owns the task. A label can read it from `task.data`. */
export interface Meta {
  owner: 'Ann' | 'Bo' | 'Cy' | 'Di';
}

// 2026-03-02 is a Monday. In the week view a day is 20 px wide, so a bar of five days is 100 px:
// "Research" fits in its bar, "Conservation checks" does not, and `display.barLabel: 'auto'`
// puts each label where it fits.
export const tasks: Task<Meta>[] = [
  {
    id: 'research',
    name: 'Research',
    start: '2026-03-02',
    end: '2026-03-11',
    progress: 100,
    data: { owner: 'Ann' },
  },
  {
    id: 'conservation',
    name: 'Conservation checks',
    start: '2026-03-09',
    end: '2026-03-13',
    progress: 60,
    data: { owner: 'Di' },
  },
  {
    id: 'design',
    name: 'Exhibition design',
    start: '2026-03-12',
    end: '2026-03-20',
    progress: 45,
    data: { owner: 'Bo' },
  },
  {
    id: 'texts',
    name: 'Wall texts',
    start: '2026-03-12',
    end: '2026-03-13',
    progress: 20,
    data: { owner: 'Bo' },
  },
  {
    id: 'climate',
    name: 'Climate control setup',
    start: '2026-03-16',
    end: '2026-03-20',
    progress: 80,
    data: { owner: 'Cy' },
  },
  {
    id: 'build',
    name: 'Gallery build',
    start: '2026-03-16',
    end: '2026-03-23',
    progress: 30,
    data: { owner: 'Ann' },
  },
  {
    id: 'catalogue',
    name: 'Catalogue',
    start: '2026-03-18',
    end: '2026-03-20',
    progress: 0,
    data: { owner: 'Di' },
  },
  {
    id: 'lighting',
    name: 'Lighting',
    start: '2026-03-23',
    end: '2026-03-25',
    progress: 0,
    data: { owner: 'Cy' },
  },
  {
    id: 'hanging',
    name: 'Artwork hanging',
    start: '2026-03-24',
    end: '2026-03-25',
    progress: 0,
    data: { owner: 'Cy' },
  },
  {
    id: 'opening',
    name: 'Opening night',
    type: 'milestone',
    start: '2026-03-26',
    data: { owner: 'Ann' },
  },
  {
    id: 'workshops',
    name: 'School workshops',
    start: '2026-03-27',
    end: '2026-04-03',
    progress: 0,
    data: { owner: 'Di' },
  },
  {
    id: 'survey',
    name: 'Visitor survey',
    start: '2026-03-27',
    end: '2026-03-31',
    progress: 0,
    data: { owner: 'Bo' },
  },
  {
    id: 'audio',
    name: 'Audio tour',
    start: '2026-03-30',
    end: '2026-04-03',
    progress: 0,
    data: { owner: 'Ann' },
  },
];

export const links: Link[] = [
  { source: 'research', target: 'design' },
  { source: 'design', target: 'build', type: 'SS' }, // start to start
  { source: 'build', target: 'hanging' },
  { source: 'catalogue', target: 'hanging', type: 'FF' }, // finish to finish
  { source: 'hanging', target: 'opening' },
];
