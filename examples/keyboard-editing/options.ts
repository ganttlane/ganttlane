import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  viewMode: 'day',
  scroll: { initial: 'first-task' },
  calendar: { weekends: [0, 6] },
  // The bars take the focus by themselves. With `edit` the arrows change the one that has it, and with
  // `announce` a screen reader hears what is selected.
  keyboard: { edit: true, announce: true },
  layout: { rowHeight: 36, barHeight: 24 },
} satisfies Partial<GanttOptions>;
