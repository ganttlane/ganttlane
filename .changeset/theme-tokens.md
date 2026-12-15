---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Every visible part of the default look can be changed with a token. The default look is the same.

- **New optional tokens** for type, header cells, today marker, grid lines, bars, group bars and
  milestones, handles, links, popover, buttons and the task list. The full table is in the README of
  `@ganttlane/dom`, section "Optional tokens". The stylesheet declares none of them: each is read with
  its default where it is used, so it can be set on the chart or on any element above it, and no
  existing token changes its name or its value.
- **A centred header label stays in view.** With `--gantt-header-cell-justify: center` the name of a
  long month holds on to both edges of the chart, not only to the leading one, also while the start of
  the month is in view and its middle is not: up to two labels of a header row have `data-sticky` now.
- **`data-group` on the bar of a task with children**, so a stylesheet can give groups their own
  look (`--gantt-group-bar-color` does it without one).
- **The radius of a bar can be set in CSS** with `--gantt-bar-radius`. It replaces the
  `layout.barRadius` option and is capped at half the bar, so a large value makes pills. The renderer
  writes `--gantt-bar-layout-radius` and `--gantt-bar-max-radius` on each bar rectangle for this; a
  stylesheet of your own that copies the bar rules copies that `rx` / `ry` rule too. Row height and
  bar height stay options, because layout and pointer handling depend on them.
