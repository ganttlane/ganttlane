---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

The range of the hovered bar is highlighted in the last row of the header only (the days, in the day
view), no longer over the month above it. The renderer writes the `top` of `.gantt__header-range`; a
stylesheet that pins it to the top and bottom of the header needs no change. `--gantt-header-range-inset`
keeps it off the edges of its row, for a pill with `--gantt-header-range-radius`.
