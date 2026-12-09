import type { GanttOptions } from '@ganttlane/dom';

import type { Meta } from './data';

export const options = {
  // The scale of the timeline. (<Gantt> takes it as `viewMode`, controlled, or as
  // `defaultViewMode`, which the chart then owns: see `react.tsx`.)
  viewMode: 'week',
  // Open on the plan. The default, 'today', is far from these dates.
  scroll: { initial: 'first-task' },
  // A click opens the tooltip and keeps it open, so that the buttons in it can be pressed. The
  // default, 'hover', is for reading: a hover tooltip takes no pointer events.
  tooltip: { trigger: 'click' },
  // 'auto' reads the width of a React label once React has rendered it and puts it beside the bar
  // when it does not fit. 'inside' keeps the owner's chip on the bar, clipped where the bar is short.
  display: { barLabel: 'inside' },
} satisfies Partial<GanttOptions<Meta>>;
