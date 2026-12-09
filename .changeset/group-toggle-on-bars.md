---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

A chevron on the bar of a group opens and shuts it, so a chart with no task list can do it.

- **New `display.groupToggle`, on by default.** The bar of a task with children has a chevron, right
  while the group is shut and down while it is open. It sits inside the bar at its start (a bar
  narrower than 62 px and a milestone have it just before the bar) and, while the start of the bar is
  scrolled out of view, it stays at the edge of the view until the end of the bar takes it away. A
  label gives way to it: a label inside the bar is centred in what is left, a sticky one is held
  past it, and any other that scrolls under it is cut where it ends. `display: { groupToggle: false }`
  gives the old bars back, with no chevron, no `aria-expanded` and no keys. A chart that has groups
  and a stylesheet of its own: the chevron is `g.gantt__toggle` (`rect.gantt__toggle-hit` and
  `path.gantt__toggle-icon`, state in `data-open`), and a label under it is cut by
  `.gantt__bar-label[data-clipped] { clip-path: inset(0 0 0 var(--gantt-bar-label-clip, 0px)) view-box }`
  (with the rules for `data-stuck`, also `text.gantt__bar-label[data-clipped]`, which measures the
  cut from the box of the text): copy those rules and the `touch-action` selector of the shipped
  sheet, which now leaves the toggle out.
- **Pointer.** A click on it calls `toggle(id)`, so `onExpandedChange`, `hierarchy.expandedKeys` (a
  controlled one decides, as for any change) and a task list beside the chart follow, and the undo
  history is not touched. It is no click on the task: nothing is selected, there is no `taskClick`,
  and two clicks are never a `taskDoubleClick`. No drag or link starts from it, it opens no tooltip,
  and a touch that starts on it scrolls (a tap toggles). The row that is toggled stays where it is.
  `TaskPart` has the new value `'toggle'`, so an exhaustive `switch` over it needs one more case.
- **Keyboard.** With `keyboard.barFocus` the bar of a group says `aria-expanded`, and on the focused
  bar `+`, `=` and Right open the group and `-` and Left shut it (Right and Left only while
  `keyboard.edit` is off, when they would scroll; a key that changes nothing is left to the browser).
  The new state is read with the bar, so nothing is announced on top of it.
