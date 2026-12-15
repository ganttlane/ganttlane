---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

`--gantt-bar-progress-end-radius` sets the corners of the end of the done part (and of the expected
part): `0px` draws a straight edge inside a pill. Both parts are cut to the shape of the bar now, so a
small progress no longer sticks out of the round start of a pill. For this the renderer writes
`--gantt-bar-rest` on them, and `--gantt-bar-layout-radius` there is the radius of the whole bar; a
stylesheet of your own that copies the bar rules copies the `clip-path` too.
