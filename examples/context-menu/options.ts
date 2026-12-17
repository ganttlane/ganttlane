import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  // The menu of a bar is `contextMenu.render` (React: `renderContextMenu`). It closes over the
  // example's own chart and status line, so it is in `vanilla.ts` and in `react.tsx`.

  // Opening a menu selects its task, as a click does. This example has no use for a selection, so
  // neither selects here; the bar of an open menu is outlined either way.
  selection: { onClick: false },
  // No days off, so that moving a task by a week lands where it is put.
  calendar: { weekends: [] },
  viewMode: 'week',
  scroll: { initial: 'first-task', align: 0.05 },
} satisfies Partial<GanttOptions>;
