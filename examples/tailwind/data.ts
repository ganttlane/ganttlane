import type { Link, Task } from '@ganttlane/core';

/*
 * A status is a few utilities on the bar. Each sets a token of the library, so the track, the part
 * that is done and a milestone all follow it. The names are written out whole: Tailwind finds class
 * names by reading the files, and cannot find one that is put together at run time.
 */
const DONE =
  '[--gantt-bar-color:var(--color-stone-300)] [--gantt-bar-progress-color:var(--color-stone-400)] [--gantt-bar-label-color:var(--color-stone-900)]';
const ACTIVE =
  '[--gantt-bar-color:var(--color-teal-700)] [--gantt-bar-progress-color:var(--color-teal-900)]';
const LATE =
  '[--gantt-bar-color:var(--color-orange-700)] [--gantt-bar-progress-color:var(--color-orange-900)]';
const PLANNED =
  '[--gantt-bar-color:var(--color-stone-500)] [--gantt-bar-progress-color:var(--color-stone-700)]';

/** A row that needs a look: a tint, with an alpha so that the grid shows through. */
const LATE_ROW = 'fill-orange-500/10';

/** The links that set the end date. */
const CRITICAL = '[--gantt-link-color:var(--color-orange-600)]';

export const tasks: Task[] = [
  {
    id: 'survey',
    name: 'Survey',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 100,
    className: DONE,
  },
  {
    id: 'drawings',
    name: 'Drawings',
    start: '2026-03-09',
    end: '2026-03-20',
    progress: 100,
    className: DONE,
  },
  {
    id: 'permit',
    name: 'Permit',
    start: '2026-03-16',
    end: '2026-04-03',
    progress: 40,
    className: LATE,
    rowClassName: LATE_ROW,
  },
  {
    id: 'setup',
    name: 'Site setup',
    start: '2026-03-23',
    end: '2026-03-27',
    progress: 100,
    className: DONE,
  },
  {
    id: 'excavation',
    name: 'Excavation',
    start: '2026-03-19',
    end: '2026-03-27',
    progress: 100,
    className: DONE,
  },
  {
    id: 'foundation',
    name: 'Foundation',
    start: '2026-03-23',
    end: '2026-04-10',
    progress: 55,
    className: ACTIVE,
  },
  {
    id: 'timber',
    name: 'Timber order',
    start: '2026-03-23',
    end: '2026-04-03',
    progress: 70,
    className: ACTIVE,
  },
  {
    id: 'windows',
    name: 'Window order',
    start: '2026-03-26',
    end: '2026-04-09',
    progress: 30,
    className: ACTIVE,
  },
  {
    id: 'drainage',
    name: 'Drainage',
    start: '2026-03-30',
    end: '2026-04-08',
    progress: 20,
    className: ACTIVE,
  },
  {
    id: 'utilities',
    name: 'Utilities',
    start: '2026-03-30',
    end: '2026-04-10',
    progress: 10,
    className: ACTIVE,
  },
  {
    id: 'inspection',
    name: 'Inspection',
    start: '2026-04-03',
    type: 'milestone',
    className: PLANNED,
  },
  {
    id: 'scaffolding',
    name: 'Scaffolding',
    start: '2026-04-06',
    end: '2026-04-10',
    progress: 0,
    className: PLANNED,
  },
  {
    id: 'floor',
    name: 'Floor slab',
    start: '2026-04-06',
    end: '2026-04-10',
    progress: 0,
    className: PLANNED,
  },
  {
    id: 'frame',
    name: 'Timber frame',
    start: '2026-04-13',
    end: '2026-05-01',
    progress: 0,
    className: PLANNED,
  },
  {
    id: 'roof',
    name: 'Roof',
    start: '2026-05-04',
    end: '2026-05-15',
    progress: 0,
    className: PLANNED,
  },
  {
    id: 'handover',
    name: 'Handover',
    start: '2026-05-18',
    type: 'milestone',
    className: PLANNED,
  },
];

export const links: Link[] = [
  { source: 'survey', target: 'drawings' },
  { source: 'excavation', target: 'foundation', type: 'SS' },
  { source: 'timber', target: 'frame' },
  { source: 'drawings', target: 'foundation' },
  { source: 'foundation', target: 'frame' },
  { source: 'permit', target: 'frame', className: CRITICAL },
  { source: 'frame', target: 'roof', className: CRITICAL },
  { source: 'roof', target: 'handover', className: CRITICAL },
];
