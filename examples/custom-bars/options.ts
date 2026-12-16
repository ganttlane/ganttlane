import type { GanttOptions } from '@ganttlane/dom';

import type { Meta } from './data';

export const options = {
  // What a bar and a header cell are is `display.renderBar` and `display.renderHeaderCell`
  // (vanilla.ts) or the `renderBar` and `renderHeaderCell` props (react.tsx). The bars say the name,
  // so the chart is told to put its own label inside them, where it gives way.
  display: { barLabel: 'inside' },
  // Bars high enough for two lines.
  layout: { rowHeight: 52, barHeight: 38 },
  viewMode: 'week',
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions<Meta>>;
