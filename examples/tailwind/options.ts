import type { GanttOptions, GanttRow } from '@ganttlane/dom';

import { chart } from './classes';

export const options = {
  classNames: chart,
  // The sizes of the rows and the bars are options, not classes: the layout is computed from them.
  layout: { rowHeight: 36, barHeight: 20, headerRowHeight: 28 },
  viewMode: 'week',
  scroll: { initial: '2026-03-19' },
  now: () => '2026-03-31',
} satisfies Partial<GanttOptions>;

/** The share of a task that is done, for its column. */
const doneOf = ({ record }: GanttRow): string =>
  record.type === 'milestone' ? '' : `${String(record.progress)}%`;

/** The columns of the task list: `className` is on the header cell and on the cell of every row. */
export const columns = [
  { id: 'name', header: 'Task', className: 'font-medium' },
  {
    id: 'done',
    header: 'Done',
    width: 64,
    align: 'end',
    className: 'tabular-nums text-stone-600 dark:text-stone-400',
    value: doneOf,
  },
] as const;
