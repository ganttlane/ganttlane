import type { GanttClassNames } from '@ganttlane/dom';
import type { TaskListClassNames } from '@ganttlane/dom/task-list';

/** The surface of the chart: the paper, and the tokens that many parts read. */
const SURFACE =
  'bg-white dark:bg-stone-950 [--gantt-link-color:var(--color-stone-500)] [--gantt-row-hover-color:transparent]';

/**
 * The classes of the chart, by part. A bar is SVG, so it takes `fill-*` and `stroke-*`, not `bg-*`
 * and `border-*`; the header and the tooltip are HTML.
 */
export const chart: GanttClassNames = {
  root: `${SURFACE} [--gantt-bar-radius:2px]`,
  header: 'bg-white dark:bg-stone-950 border-stone-400 dark:border-stone-600',
  headerRow: 'border-stone-200 dark:border-stone-800',
  // The states of a part are its `data-*` attributes, which Tailwind has variants for.
  headerCell:
    'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 data-current:bg-stone-100 dark:data-current:bg-stone-900',
  headerLabel: 'text-xs tabular-nums',
  headerRange: 'bg-teal-600/15 dark:bg-teal-400/20',
  gridline: 'stroke-stone-200 dark:stroke-stone-800',
  nonworkingDay: 'fill-stone-100 dark:fill-stone-900',
  today: 'stroke-teal-700 dark:stroke-teal-400',
  todayMarker: 'bg-teal-700 dark:bg-teal-400',
  barLabel: 'text-xs font-medium',
  popover: 'rounded-none border-stone-900 dark:border-stone-400 shadow-none',
  popoverTitle: 'font-semibold',
  popoverSubtitle: 'tabular-nums',
};

/** The shapes the select offers. `setOptions({ classNames })` changes only the parts it names. */
export const SHAPES = {
  square: { root: `${SURFACE} [--gantt-bar-radius:2px]` },
  round: { root: `${SURFACE} [--gantt-bar-radius:10px]` },
} satisfies Record<string, GanttClassNames>;
export type Shape = keyof typeof SHAPES;

/** The classes of the task list, by part: all of it is HTML. */
export const list: TaskListClassNames = {
  root: 'border-stone-400 dark:border-stone-600 bg-white dark:bg-stone-950 text-sm text-stone-900 dark:text-stone-100 [--gantt-row-hover-color:transparent]',
  header: 'bg-white dark:bg-stone-950',
  headerRow: 'border-stone-400 dark:border-stone-600',
  headerCell: 'text-xs font-normal text-stone-600 dark:text-stone-400',
  row: 'data-hovered:bg-stone-100 dark:data-hovered:bg-stone-900',
};
