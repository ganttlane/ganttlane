---
'@ganttlane/core': minor
'@ganttlane/dom': minor
---

Expected progress and sticky bar labels. Both are off by default; turning one on was an
`unsupported-option` issue before and now draws it.

- `display.expectedProgress` draws a band under the done part of every task bar, parents included:
  the share of the task's time that has passed by `now`, in working or calendar time and in whole
  steps of `scheduling.granularity` (with day data, today counts once it is over). The default
  tooltip and the name of a focused bar say it, `tooltip.render` receives
  `context.expectedProgress`, the new string is `strings.expectedProgress`, and
  `--gantt-bar-expected-color` colours it.
- `display.stickyBarLabels` keeps a label inside its bar in view while the bar scrolls out at the
  start of the chart. The stylesheet does the holding: a sheet that replaces `styles.css` copies
  its rules that name `data-stuck`.
- `fromFrappeGanttOptions` maps `show_expected_progress` and `auto_move_label` to the two options,
  instead of reporting them as unsupported.
