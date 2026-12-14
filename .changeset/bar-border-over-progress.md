---
'@ganttlane/dom': patch
---

The border of a bar, and the outlines of a hovered, selected, invalid or conflicting one, are no
longer covered by the done part. They are now painted by a new `rect.gantt__bar-border` over the
track and the progress. A stylesheet that reads or overrides the stroke of `.gantt__bar-track` should
target `.gantt__bar-border` instead. A stylesheet that replaces the library's one should set
`stroke: none` on `.gantt__bar-track`, or the stroke is painted twice.
