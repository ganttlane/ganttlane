---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Whole bars and header cells can be drawn by your own code.

- `display.renderBar` returns a node for a bar, in place of the drawn track and progress, and
  `display.renderHeaderCell` a string or a node for a header cell, in place of its label. `null` leaves
  the chart's own. The chart keeps the drag, the resize, the handles, the links, the selection, the
  focus and the tooltip, and a button in a bar keeps its own press.
- In React they are the props `renderBar` and `renderHeaderCell`, which return a `ReactNode` with the
  guarantees of the other slots: your context, kept state, errors in `onError`.
- A bar has three new classes with such content: `gantt__bar-hit`, `gantt__bar-content` (the part
  `barContent` of `classNames`) and `gantt__bar-box`. A stylesheet of your own needs a rule for the last
  two, see the unstyled contract in the README of `@ganttlane/dom`.
- In React a bar that enters or leaves the window no longer renders the labels of the others.
