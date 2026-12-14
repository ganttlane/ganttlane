import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  viewMode: 'week',
  scroll: { initial: 'first-task', align: 0.05, behavior: 'smooth' },
  // The button over a chart that shows no task (the default).
  display: { backToTasks: true },
} satisfies Partial<GanttOptions>;
