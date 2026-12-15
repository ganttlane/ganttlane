---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

A click on an empty part of the chart clears the selected tasks wherever a click selects them:
`selection.clearOnEmptyClick` is on with `selection.onClick` now, where it had to be turned on apart.

**Behaviour change.** A chart with `selection: { onClick: true }` used to keep its selection on such a
click. To keep it that way, set `selection: { onClick: true, clearOnEmptyClick: false }`.
