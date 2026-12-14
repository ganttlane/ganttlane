import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  // The menu of a bar is `contextMenu.render` (React: `renderContextMenu`). It closes over the
  // example's own chart and status line, so it is in `vanilla.ts` and in `react.tsx`.

  // Bars take the keyboard focus, so that the ContextMenu key and Shift + F10 reach them.
  keyboard: { barFocus: true },
  // No days off, so that moving a task by a week lands where it is put.
  calendar: { weekends: [] },
  viewMode: 'week',
  scroll: { initial: 'first-task', align: 0.05 },
} satisfies Partial<GanttOptions>;
