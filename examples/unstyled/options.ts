import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  viewMode: 'week',
  // A click on a bar selects it, a click beside the bars clears that: `data-selected` is drawn.
  selection: { onClick: true, clearOnEmptyClick: true },
  scroll: { initial: 'first-task' },
  // A fixed "today", so that the today line is on the plan whenever you read this. An application
  // leaves `now` out.
  now: () => '2026-03-18',
  // The renderer writes the sizes of rows and bars into the SVG, so a stylesheet does not set them.
  // Thin, square bars are sizes too.
  layout: { rowHeight: 36, barHeight: 12, barRadius: 0 },
  display: {
    // The bars are lines, so the names stand beside them.
    barLabel: 'outside',
    // Only the lines of time: the rows are told apart by their space.
    gridLines: 'vertical',
    // Square turns for the links.
    linkCurveRadius: 0,
  },
} satisfies Partial<GanttOptions>;
