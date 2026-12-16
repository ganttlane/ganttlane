import type { GanttOptions } from '@ganttlane/dom';
import type { ToolbarOptions } from '@ganttlane/dom/toolbar';

/** What the toolbar shows. Leave both out for every control and every view mode of the chart. */
export const toolbarOptions = {
  items: ['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit'],
  viewModes: ['day', 'week', 'month'],
} satisfies ToolbarOptions;

export const options = {
  // Weeks, so that the whole plan is in view. The switcher changes it.
  viewMode: 'week',
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions>;
