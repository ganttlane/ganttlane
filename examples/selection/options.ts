import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  viewMode: 'week',
  scroll: { initial: 'first-task' },
  // A click selects the bar and a click beside the bars clears the selection by default. With
  // `multiple`, Ctrl or Cmd adds a bar or takes it out.
  selection: { multiple: true },
  // Smaller rows, so that all eight rows are in view at once.
  layout: { rowHeight: 36, barHeight: 24 },
} satisfies Partial<GanttOptions>;
