import type { GanttOptions, GanttRow } from '@ganttlane/dom';

/** The height of the chart in px: the nine rows of the plan fit in it in every theme. */
export const CHART_HEIGHT = 450;

/** The width of the task list in px. */
export const LIST_WIDTH = 220;

export const options = {
  // 'auto' (the default) follows `prefers-color-scheme`; 'light' and 'dark' force one. It is only
  // the `data-theme` attribute of the chart's root, so it can change at any time for free.
  theme: 'auto',
  // A fixed "today", so that the today line is on the plan whenever you read this. An application
  // leaves `now` out: the chart then uses the clock.
  now: () => '2026-03-18',
  viewMode: 'day',
  // A click on a bar selects it, and a click on empty space clears the selection.
  selection: { onClick: true, clearOnEmptyClick: true },
  layout: { height: CHART_HEIGHT },
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions>;

/** The columns of the task list, text only, so the same for both renderers. */
export const columns = [
  { id: 'name', header: 'Task' },
  {
    id: 'progress',
    header: 'Done',
    // Wide enough for the header in the widest face of the themes.
    width: 72,
    align: 'end',
    value: ({ record }: GanttRow) =>
      record.task.type === 'milestone' ? '' : `${Math.round(record.progress)}%`,
  },
] as const;

/**
 * The size of rows and bars is not a token: it is the `layout` option, because the renderer needs
 * the numbers to place every bar. So a theme of another density has two halves, its stylesheet
 * and these sizes. `default` has the library's colours in rows a little tighter than its own 48
 * and 30 px, so that the whole plan is in view.
 */
const sizes = {
  default: { rowHeight: 40, barHeight: 24, headerRowHeight: [45, 30] },
  planner: { rowHeight: 26, barHeight: 16, headerRowHeight: [22, 20] },
  native: { rowHeight: 34, barHeight: 22, headerRowHeight: [30, 26] },
  signal: { rowHeight: 36, barHeight: 24, headerRowHeight: [40, 28] },
} satisfies Record<string, NonNullable<GanttOptions['layout']>>;

/**
 * The themes of the example. `id` names the class `theme-<id>` on the element around the list and
 * the chart, which the theme's stylesheet selects on, and `layout` is its density.
 */
export const themes = [
  { id: 'default', label: 'Default', layout: sizes.default, note: 'The library’s own look.' },
  {
    id: 'planner',
    label: 'Planner',
    layout: sizes.planner,
    note: 'A dense working schedule: ruled cells, tight rows, colour that carries status.',
  },
  {
    id: 'native',
    label: 'Native',
    layout: sizes.native,
    note: 'Part of a desktop application: the header is the page, bars are calendar events.',
  },
  {
    id: 'signal',
    label: 'Signal',
    layout: sizes.signal,
    note: 'A game’s interface: acid on black, flat blocks, wide capitals, monospaced text.',
  },
] as const;

export type ThemeId = (typeof themes)[number]['id'];
