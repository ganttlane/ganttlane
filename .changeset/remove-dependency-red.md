---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

"Remove dependency" in the menu of a link is red, as an action that takes something away: it is a
`destructive` action now and has `data-destructive`. A destructive button stays red under the pointer
too, where it used to take the hover look of any button. `--gantt-control-destructive-text-color`,
`--gantt-control-destructive-background-color`, `--gantt-control-destructive-border-color`,
`--gantt-control-destructive-hover-text-color` and `--gantt-control-destructive-hover-background-color`
change that look.
